#!/usr/bin/env node
/*
  Taklifnoma API: tilaklar devori, ishtirok javoblari, rasm archasi (rasm va video yuklash) va admin panel.
  Hech qanday kutubxona kerak emas, faqat Node 18+.

  Ishga tushirish (serverda, DEPLOY.md, 7-qadam):
    PORT=3095 DATA_DIR=/var/lib/taklifnoma ADMIN_KEY=<maxfiy-kalit> pm2 start /opt/taklifnoma/server/api.js --name taklifnoma-api
  Admin panel login va paroli: ADMIN_LOGIN va ADMIN_PAROL (DEPLOY.md, 7-qadam: /etc/taklifnoma.env faylida).
  Ixtiyoriy: VIDEO_SONIYA (standart 15), VIDEO_MB (standart 50).

  Yo'llar (nginx /api/ ni shu dasturga uzatadi):
    GET  /api/tilaklar                     -> hammaga ko'rinadigan tilaklar
    POST /api/tilaklar  {ism, matn}        -> yangi tilak
    POST /api/javob     {javob, qurilma}   -> ishtirok javobi (ha | balki | yoq), bir qurilmadan oxirgisi hisoblanadi
    GET  /api/rasmlar                      -> archadagi rasm va videolar
    POST /api/rasmlar?ism=..&izoh=..       -> yangi rasm yoki video (so'rov tanasi: faylning o'zi, Content-Type bilan)
    GET  /api/media/<fayl>                 -> yuklangan fayl (video uchun Range qo'llanadi)
    POST /api/admin/kirish {login, parol}  -> admin panelga kirish, javobda token (12 soat)
    Admin (Authorization: Bearer <token>, ?tk=<token> yoki ?kalit=ADMIN_KEY):
      GET    /api/admin/holat              -> javoblar soni, barcha rasmlar (yashirinlari bilan)
      PATCH  /api/rasmlar/<id> {ism, izoh, yashirin}
      DELETE /api/rasmlar/<id>
      DELETE /api/tilaklar/<id>
      GET    /api/javoblar , /api/javoblar.csv

  Ma'lumotlar DATA_DIR ichida: tilaklar.json, javoblar.json, rasmlar.json va media/ papkasi.
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3095;
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const ADMIN_LOGIN = process.env.ADMIN_LOGIN || '';
const ADMIN_PAROL = process.env.ADMIN_PAROL || '';
// Token imzosi uchun maxfiy qiymat: login/parol yoki kalit o'zgarsa, eski tokenlar ham bekor bo'ladi
const SECRET = (ADMIN_KEY || ADMIN_LOGIN || ADMIN_PAROL) ? crypto.createHash('sha256').update(ADMIN_KEY + '|' + ADMIN_LOGIN + '|' + ADMIN_PAROL).digest() : null;
const VIDEO_SONIYA = Number(process.env.VIDEO_SONIYA) || 15;
const VIDEO_MB = Number(process.env.VIDEO_MB) || 50;

const LIMITS = {
  ism: 40, matn: 200, izoh: 120, tilakJami: 3000, javobJami: 5000, korsatish: 300,
  rasmBayt: 15 * 1024 * 1024, videoBayt: VIDEO_MB * 1024 * 1024,
  mediaSoni: 1500, mediaJamiBayt: 8 * 1024 * 1024 * 1024
};

fs.mkdirSync(MEDIA_DIR, { recursive: true });
const file = name => path.join(DATA_DIR, name);

function load(name) {
  try {
    const v = JSON.parse(fs.readFileSync(file(name), 'utf8'));
    return Array.isArray(v) ? v : [];
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(`[${name}] o'qib bo'lmadi:`, e.message);
    return [];
  }
}
// Avval vaqtinchalik faylga yoziladi, keyin almashtiriladi: yozish chala qolsa ham eski fayl buzilmaydi
function save(name, data) {
  const tmp = file(name + '.tmp');
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, file(name));
}

let tilaklar = load('tilaklar.json');
let javoblar = load('javoblar.json');
let rasmlar = load('rasmlar.json');

// Bir manzildan juda ko'p yozuvni cheklash (spam)
const hits = new Map();
function limited(ip, kind, max, windowMs) {
  const key = kind + '|' + ip, now = Date.now();
  const arr = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr); return false;
}
setInterval(() => { const now = Date.now(); for (const [k, a] of hits) if (!a.some(t => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();

const clean = (v, max) => String(v == null ? '' : v)
  .replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, max);

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 4096) { reject(new Error('katta')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

/* ---------- admin: parol = ADMIN_KEY, kirgandan keyin 12 soatlik imzolangan token ---------- */
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sign = exp => crypto.createHmac('sha256', SECRET).update('admin.' + exp).digest('hex');
const makeToken = () => { const exp = Date.now() + 12 * 3600e3; return exp + '.' + sign(exp); };
function isAdmin(req, url) {
  if (!SECRET) return false;
  const k = url.searchParams.get('kalit');
  if (k && ADMIN_KEY && same(k, ADMIN_KEY)) return true;
  const raw = String(req.headers.authorization || '').replace(/^Bearer /, '') || url.searchParams.get('tk') || '';
  const m = raw.match(/^(\d+)\.([a-f0-9]{64})$/);
  return !!m && Number(m[1]) > Date.now() && same(m[2], sign(m[1]));
}

const publicWish = w => ({ id: w.id, ism: w.ism, matn: w.matn, vaqt: w.vaqt });
const publicMedia = r => ({ id: r.id, url: 'api/media/' + r.fayl, tur: r.tur, ism: r.ism, izoh: r.izoh, vaqt: r.vaqt });
const adminMedia = r => Object.assign(publicMedia(r), { yashirin: !!r.yashirin, hajm: r.hajm });
const csvCell = v => '"' + String(v).replace(/"/g, '""') + '"';
const NOMLAR = { ha: 'Albatta', balki: 'Ehtimol', yoq: "Afsus, yo'q" };

// Har bir qurilmaning (eski yozuvlarda ismning) oxirgi javobi
function latestAnswers() {
  const m = new Map();
  for (const j of javoblar) m.set(j.qurilma || ('ism:' + String(j.ism || '').toLowerCase()) || j.ip, j);
  return [...m.values()].sort((a, b) => String(a.vaqt).localeCompare(String(b.vaqt)));
}
function answerCount() {
  const list = latestAnswers(), c = { ha: 0, balki: 0, yoq: 0 };
  for (const j of list) c[j.javob]++;
  return { list, hisob: { [NOMLAR.ha]: c.ha, [NOMLAR.balki]: c.balki, [NOMLAR.yoq]: c.yoq } };
}

/* ---------- media ---------- */
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
// Fayl turini kengaytma yoki Content-Type emas, birinchi baytlar bo'yicha aniqlaymiz
function sniff(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (b.toString('latin1', 0, 4) === 'GIF8') return 'gif';
  if (b.toString('latin1', 4, 8) === 'ftyp') return b.toString('latin1', 8, 10) === 'qt' ? 'mov' : 'mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  return null;
}
// mp4/mov davomiyligi 'mvhd' qutisidan (soniya). Topilmasa null
function mp4Seconds(fd, size) {
  const CH = 1 << 20, buf = Buffer.alloc(CH + 64);
  for (let pos = 0; pos < size; pos += CH) {
    const n = fs.readSync(fd, buf, 0, Math.min(CH + 64, size - pos), pos);
    const i = buf.subarray(0, n).indexOf('mvhd');
    if (i >= 0 && i + 36 <= n) {
      const v = buf[i + 4];
      if (v === 1) { const ts = buf.readUInt32BE(i + 24), d = Number(buf.readBigUInt64BE(i + 28)); return ts ? d / ts : null; }
      const ts = buf.readUInt32BE(i + 16), d = buf.readUInt32BE(i + 20); return ts ? d / ts : null;
    }
  }
  return null;
}
const mediaBytes = () => rasmlar.reduce((s, r) => s + (r.hajm || 0), 0);

function upload(req, res, url, ip) {
  const declared = Number(req.headers['content-length'] || 0);
  const isVideo = /^video\//.test(String(req.headers['content-type'] || ''));
  const max = isVideo ? LIMITS.videoBayt : LIMITS.rasmBayt;
  const tooBig = isVideo ? `Video ${VIDEO_MB} MB dan oshmasin.` : 'Rasm juda katta.';
  if (declared > max) { req.resume(); return send(res, 413, { xato: tooBig }); }
  if (rasmlar.length >= LIMITS.mediaSoni || mediaBytes() > LIMITS.mediaJamiBayt) { req.resume(); return send(res, 507, { xato: "Archa to'ldi, boshqa rasm sig'maydi." }); }
  const id = crypto.randomBytes(8).toString('hex');
  const tmp = path.join(MEDIA_DIR, id + '.part');
  const out = fs.createWriteStream(tmp, { flags: 'wx' });
  let size = 0, failed = false;
  const fail = (code, msg) => { if (failed) return; failed = true; out.destroy(); fs.rm(tmp, { force: true }, () => {}); send(res, code, { xato: msg }); req.destroy(); };
  req.on('data', c => { size += c.length; if (size > max) fail(413, tooBig); });
  req.on('error', () => fail(400, "Yuklash uzildi."));
  req.pipe(out);
  out.on('error', () => fail(500, "Faylni saqlab bo'lmadi."));
  out.on('finish', () => {
    if (failed) return;
    if (size < 100) return fail(400, "Fayl bo'sh.");
    const fd = fs.openSync(tmp, 'r');
    try {
      const head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, 0);
      const ext = sniff(head);
      if (!ext) return fail(415, 'Faqat rasm (JPG, PNG, WEBP, GIF) yoki video (MP4, MOV, WEBM) yuklang.');
      const tur = MIME[ext].startsWith('video/') ? 'video' : 'rasm';
      if (tur === 'rasm' && size > LIMITS.rasmBayt) return fail(413, 'Rasm juda katta.');
      if (tur === 'video' && (ext === 'mp4' || ext === 'mov')) {
        const sec = mp4Seconds(fd, size);
        if (sec != null && sec > VIDEO_SONIYA + 0.6) return fail(400, `Video ${VIDEO_SONIYA} soniyadan oshmasin (sizniki ${Math.round(sec)} soniya).`);
      }
      const fayl = id + '.' + ext;
      fs.renameSync(tmp, path.join(MEDIA_DIR, fayl));
      const item = { id, fayl, tur, ism: clean(url.searchParams.get('ism'), LIMITS.ism), izoh: clean(url.searchParams.get('izoh'), LIMITS.izoh), vaqt: new Date().toISOString(), ip, hajm: size, yashirin: false };
      rasmlar.push(item);
      save('rasmlar.json', rasmlar);
      send(res, 201, { item: publicMedia(item) });
    } finally { fs.closeSync(fd); }
  });
}

function serveMedia(req, res, name) {
  if (!/^[a-f0-9]{16}\.(jpg|png|webp|gif|mp4|mov|webm)$/.test(name)) return send(res, 404, { xato: 'Topilmadi' });
  const r = rasmlar.find(x => x.fayl === name);
  if (!r || (r.yashirin && !isAdmin(req, new URL(req.url, 'http://x')))) return send(res, 404, { xato: 'Topilmadi' });
  const fp = path.join(MEDIA_DIR, name);
  let st; try { st = fs.statSync(fp); } catch (e) { return send(res, 404, { xato: 'Topilmadi' }); }
  const headers = { 'Content-Type': MIME[name.split('.').pop()], 'Accept-Ranges': 'bytes', 'Cache-Control': r.yashirin ? 'no-store' : 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' };
  const m = String(req.headers.range || '').match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : st.size - Number(m[2]), end = m[1] && m[2] ? Number(m[2]) : st.size - 1;
    if (start < 0) start = 0; if (end >= st.size) end = st.size - 1;
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, Object.assign(headers, { 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 }));
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(fp, { start, end }).pipe(res);
  }
  res.writeHead(200, Object.assign(headers, { 'Content-Length': st.size }));
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(fp).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname.replace(/\/+$/, '');
  const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '');
  const forbid = () => send(res, 403, { xato: "Ruxsat yo'q. Admin panelga qayta kiring." });
  try {
    /* tilaklar */
    if (p === '/api/tilaklar' && req.method === 'GET') {
      return send(res, 200, { items: tilaklar.slice(0, LIMITS.korsatish).map(publicWish) });
    }
    if (p === '/api/tilaklar' && req.method === 'POST') {
      if (limited(ip, 'tilak', 5, 10 * 60e3)) return send(res, 429, { xato: "Juda ko'p tilak yubordingiz, birozdan keyin urinib ko'ring." });
      const b = await readBody(req);
      const ism = clean(b.ism, LIMITS.ism), matn = clean(b.matn, LIMITS.matn);
      if (!ism || !matn) return send(res, 400, { xato: 'Ism va tilakni yozing.' });
      const item = { id: crypto.randomBytes(6).toString('hex'), ism, matn, vaqt: new Date().toISOString(), ip };
      tilaklar.unshift(item);
      if (tilaklar.length > LIMITS.tilakJami) tilaklar.length = LIMITS.tilakJami;
      save('tilaklar.json', tilaklar);
      return send(res, 201, { item: publicWish(item) });
    }
    const delW = p.match(/^\/api\/tilaklar\/([a-f0-9]{12})$/);
    if (delW && req.method === 'DELETE') {
      if (!isAdmin(req, url)) return forbid();
      const before = tilaklar.length;
      tilaklar = tilaklar.filter(w => w.id !== delW[1]);
      save('tilaklar.json', tilaklar);
      return send(res, 200, { ochirildi: before - tilaklar.length });
    }

    /* ishtirok */
    if (p === '/api/javob' && req.method === 'POST') {
      if (limited(ip, 'javob', 10, 10 * 60e3)) return send(res, 429, { xato: "Juda ko'p urinish, birozdan keyin qayta yuboring." });
      const b = await readBody(req);
      const javob = String(b.javob || ''), qurilma = String(b.qurilma || '').replace(/[^a-z0-9]/gi, '').slice(0, 32);
      if (!NOMLAR[javob]) return send(res, 400, { xato: 'Javobni tanlang.' });
      javoblar.push({ qurilma: qurilma || ('ip:' + ip), ism: clean(b.ism, 60), javob, vaqt: new Date().toISOString(), ip });
      if (javoblar.length > LIMITS.javobJami) javoblar = javoblar.slice(-LIMITS.javobJami);
      save('javoblar.json', javoblar);
      return send(res, 201, { ok: true });
    }
    if ((p === '/api/javoblar' || p === '/api/javoblar.csv') && req.method === 'GET') {
      if (!isAdmin(req, url)) return forbid();
      const { list, hisob } = answerCount();
      if (p.endsWith('.csv')) {
        const rows = [['Javob', 'Vaqt', 'Ism']].concat(list.map(j => [NOMLAR[j.javob], j.vaqt, j.ism || '']));
        return send(res, 200, '﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv; charset=utf-8');
      }
      return send(res, 200, { jami: list.length, hisob, royxat: list.map(j => ({ javob: NOMLAR[j.javob], vaqt: j.vaqt, ism: j.ism || '' })) });
    }

    /* rasm archasi */
    if (p === '/api/rasmlar' && req.method === 'GET') {
      return send(res, 200, { items: rasmlar.filter(r => !r.yashirin).map(publicMedia), video: { mb: VIDEO_MB, soniya: VIDEO_SONIYA } });
    }
    if (p === '/api/rasmlar' && req.method === 'POST') {
      if (limited(ip, 'rasm', 20, 3600e3)) { req.resume(); return send(res, 429, { xato: "Bir soatda juda ko'p fayl yukladingiz, birozdan keyin urinib ko'ring." }); }
      return upload(req, res, url, ip);
    }
    const media = p.match(/^\/api\/media\/([^/]+)$/);
    if (media && (req.method === 'GET' || req.method === 'HEAD')) return serveMedia(req, res, media[1]);
    const one = p.match(/^\/api\/rasmlar\/([a-f0-9]{16})$/);
    if (one && (req.method === 'PATCH' || req.method === 'DELETE')) {
      if (!isAdmin(req, url)) return forbid();
      const r = rasmlar.find(x => x.id === one[1]);
      if (!r) return send(res, 404, { xato: 'Topilmadi' });
      if (req.method === 'DELETE') {
        rasmlar = rasmlar.filter(x => x !== r);
        save('rasmlar.json', rasmlar);
        fs.rm(path.join(MEDIA_DIR, r.fayl), { force: true }, () => {});
        return send(res, 200, { ochirildi: 1 });
      }
      const b = await readBody(req);
      if ('ism' in b) r.ism = clean(b.ism, LIMITS.ism);
      if ('izoh' in b) r.izoh = clean(b.izoh, LIMITS.izoh);
      if ('yashirin' in b) r.yashirin = !!b.yashirin;
      save('rasmlar.json', rasmlar);
      return send(res, 200, { item: adminMedia(r) });
    }

    /* admin panel */
    if (p === '/api/admin/kirish' && req.method === 'POST') {
      if (limited(ip, 'kirish', 6, 15 * 60e3)) return send(res, 429, { xato: "Juda ko'p urinish. 15 daqiqadan keyin qayta urinib ko'ring." });
      const b = await readBody(req);
      if (!ADMIN_LOGIN || !ADMIN_PAROL) return send(res, 503, { xato: 'Serverda ADMIN_LOGIN va ADMIN_PAROL berilmagan (DEPLOY.md, 7-qadam).' });
      const okLogin = same(String(b.login || '').trim(), ADMIN_LOGIN), okParol = same(String(b.parol || ''), ADMIN_PAROL);
      if (!okLogin || !okParol) return send(res, 403, { xato: "Login yoki parol noto'g'ri." });
      return send(res, 200, { token: makeToken() });
    }
    if (p === '/api/admin/holat' && req.method === 'GET') {
      if (!isAdmin(req, url)) return forbid();
      const { list, hisob } = answerCount();
      return send(res, 200, { javoblar: { jami: list.length, hisob }, tilaklar: tilaklar.slice(0, LIMITS.korsatish).map(publicWish), rasmlar: rasmlar.slice().reverse().map(adminMedia) });
    }

    if (p === '/api/salomatlik') return send(res, 200, { ok: true, tilaklar: tilaklar.length, javoblar: javoblar.length, rasmlar: rasmlar.length });
    send(res, 404, { xato: 'Topilmadi' });
  } catch (e) {
    if (!res.headersSent) send(res, 400, { xato: "So'rov noto'g'ri" });
  }
});
server.requestTimeout = 10 * 60e3; // sekin internetda 50 MB video yuklanib ulgursin

// Chala qolgan yuklashlar (.part) ishga tushganda tozalanadi
for (const f of fs.readdirSync(MEDIA_DIR)) if (f.endsWith('.part')) fs.rmSync(path.join(MEDIA_DIR, f), { force: true });

server.listen(PORT, HOST, () => console.log(`Taklifnoma API: http://${HOST}:${PORT} (ma'lumotlar: ${DATA_DIR})${ADMIN_LOGIN && ADMIN_PAROL ? '' : " — ADMIN_LOGIN/ADMIN_PAROL berilmagan, admin panel yopiq"}`));
