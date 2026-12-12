#!/usr/bin/env node
/*
  Taklifnoma API: tilaklar devori va ishtirok javoblari.
  Hech qanday kutubxona kerak emas, faqat Node 18+.

  Ishga tushirish (serverda, DEPLOY.md, 7-qadam):
    PORT=3095 DATA_DIR=/var/lib/taklifnoma ADMIN_KEY=<maxfiy-kalit> pm2 start /opt/taklifnoma/server/api.js --name taklifnoma-api

  Yo'llar (nginx /api/ ni shu dasturga uzatadi):
    GET  /api/tilaklar                 -> hammaga ko'rinadigan tilaklar
    POST /api/tilaklar  {ism, matn}    -> yangi tilak
    POST /api/javob     {ism, javob}   -> ishtirok javobi (ha | balki | yoq)
    GET  /api/javoblar?kalit=KALIT     -> tashkilotchi uchun javoblar ro'yxati (ADMIN_KEY kerak)
    GET  /api/javoblar.csv?kalit=KALIT -> o'sha ro'yxat Excel uchun
    DELETE /api/tilaklar/<id>?kalit=KALIT -> nomaqbul tilakni o'chirish

  Ma'lumotlar DATA_DIR ichidagi tilaklar.json va javoblar.json fayllarida.
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3095;
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const ADMIN_KEY = process.env.ADMIN_KEY || '';

const LIMITS = { ism: 40, matn: 200, tilakJami: 3000, javobJami: 5000, korsatish: 300 };

fs.mkdirSync(DATA_DIR, { recursive: true });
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

function isAdmin(url) {
  if (!ADMIN_KEY) return false;
  const k = Buffer.from(url.searchParams.get('kalit') || '');
  const a = Buffer.from(ADMIN_KEY);
  return k.length === a.length && crypto.timingSafeEqual(k, a);
}

const publicWish = w => ({ id: w.id, ism: w.ism, matn: w.matn, vaqt: w.vaqt });
const csvCell = v => '"' + String(v).replace(/"/g, '""') + '"';
const NOMLAR = { ha: 'Albatta', balki: 'Ehtimol', yoq: "Afsus, yo'q" };

// Har bir odamning oxirgi javobi (ism bo'yicha, katta-kichik harf farqsiz)
function latestAnswers() {
  const m = new Map();
  for (const j of javoblar) m.set(j.ism.toLowerCase(), j);
  return [...m.values()].sort((a, b) => a.ism.localeCompare(b.ism));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname.replace(/\/+$/, '');
  const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '');
  try {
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
    const del = p.match(/^\/api\/tilaklar\/([a-f0-9]{12})$/);
    if (del && req.method === 'DELETE') {
      if (!isAdmin(url)) return send(res, 403, { xato: 'Kalit noto\'g\'ri' });
      const before = tilaklar.length;
      tilaklar = tilaklar.filter(w => w.id !== del[1]);
      save('tilaklar.json', tilaklar);
      return send(res, 200, { ochirildi: before - tilaklar.length });
    }
    if (p === '/api/javob' && req.method === 'POST') {
      if (limited(ip, 'javob', 10, 10 * 60e3)) return send(res, 429, { xato: "Juda ko'p urinish, birozdan keyin qayta yuboring." });
      const b = await readBody(req);
      const ism = clean(b.ism, 60), javob = String(b.javob || '');
      if (!ism || !NOMLAR[javob]) return send(res, 400, { xato: 'Ism va javobni tanlang.' });
      javoblar.push({ ism, javob, vaqt: new Date().toISOString(), ip });
      if (javoblar.length > LIMITS.javobJami) javoblar = javoblar.slice(-LIMITS.javobJami);
      save('javoblar.json', javoblar);
      return send(res, 201, { ok: true });
    }
    if ((p === '/api/javoblar' || p === '/api/javoblar.csv') && req.method === 'GET') {
      if (!isAdmin(url)) return send(res, 403, { xato: 'Kalit noto\'g\'ri' });
      const list = latestAnswers();
      if (p.endsWith('.csv')) {
        const rows = [['Ism', 'Javob', 'Vaqt']].concat(list.map(j => [j.ism, NOMLAR[j.javob], j.vaqt]));
        return send(res, 200, '﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv; charset=utf-8');
      }
      const count = { ha: 0, balki: 0, yoq: 0 };
      for (const j of list) count[j.javob]++;
      return send(res, 200, { jami: list.length, hisob: { [NOMLAR.ha]: count.ha, [NOMLAR.balki]: count.balki, [NOMLAR.yoq]: count.yoq }, royxat: list.map(j => ({ ism: j.ism, javob: NOMLAR[j.javob], vaqt: j.vaqt })) });
    }
    if (p === '/api/salomatlik') return send(res, 200, { ok: true, tilaklar: tilaklar.length, javoblar: javoblar.length });
    send(res, 404, { xato: 'Topilmadi' });
  } catch (e) {
    send(res, 400, { xato: "So'rov noto'g'ri" });
  }
});

server.listen(PORT, HOST, () => console.log(`Taklifnoma API: http://${HOST}:${PORT} (ma'lumotlar: ${DATA_DIR})${ADMIN_KEY ? '' : ' — ADMIN_KEY berilmagan, javoblar ro\'yxati yopiq'}`));
