/* =====================================================================
   3D archa: shinam xona maketi (kamin, oyna, kreslo, sovg'alar) ichida
   foydalanuvchilar yuklagan rasm va videolar osilgan archa.
   - Faqat «3D» tugmasi bosilganda yuklanadi (index.html → open3d).
   - Three.js CDN dan olinadi (serverga hech narsa o'rnatish shart emas).
   - Rasm/video qancha ko'p bo'lsa, archa shuncha baland bo'ladi.
   ===================================================================== */
const CDN = [
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
  'https://unpkg.com/three@0.170.0/build/three.module.min.js'
];
let THREE = null;
async function loadThree() {
  for (const u of CDN) { try { return await import(u); } catch (e) { /* keyingisi */ } }
  throw new Error('three.js yuklanmadi');
}

/* oddiy takrorlanuvchi tasodifiy son (har ochilganda bir xil ko'rinish) */
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export async function start(host, api) {
  THREE = THREE || await loadThree();
  const T = THREE, lite = !!api.lite, items = api.items(), R = rnd(2027);
  const disposables = [], videos = [], cleanups = [];
  const keep = o => (disposables.push(o), o);

  /* ---------- renderer ---------- */
  const renderer = new T.WebGLRenderer({ antialias: !lite, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 200);

  /* ---------- yordamchilar ---------- */
  const std = (color, o = {}) => keep(new T.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o }));
  const tex = (w, h, draw, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) => {
    const m = new T.Mesh(keep(geo), mat); m.position.set(x, y, z);
    m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, parent, shadow) => mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent, shadow);

  /* ---------- teksturalar ---------- */
  const woodFloor = tex(512, 512, (g, w, h) => {
    const rows = 8, rh = h / rows;
    for (let i = 0; i < rows; i++) {
      let x = -R() * 200;
      while (x < w) {
        const len = 160 + R() * 180, l = 30 + R() * 12;
        g.fillStyle = `hsl(${24 + R() * 6},${38 + R() * 10}%,${l}%)`; g.fillRect(x, i * rh, len, rh);
        g.strokeStyle = 'rgba(30,15,6,.25)'; g.lineWidth = 1;
        for (let k = 0; k < 5; k++) { g.beginPath(); const yy = i * rh + 4 + R() * (rh - 8); g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + 3, x + len * .6, yy - 3, x + len, yy); g.stroke(); }
        g.fillStyle = 'rgba(20,10,4,.75)'; g.fillRect(x, i * rh, 2, rh); x += len;
      }
      g.fillStyle = 'rgba(20,10,4,.8)'; g.fillRect(0, i * rh, w, 2);
    }
  }, [2, 2]);
  const stone = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#5d564f'; g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rh = 34 + R() * 26; let x = -R() * 60;
      while (x < w) {
        const rw = 50 + R() * 70, l = 52 + R() * 22;
        g.fillStyle = `hsl(${30 + R() * 15},${6 + R() * 6}%,${l}%)`;
        g.beginPath(); g.roundRect(x + 3, y + 3, rw - 6, rh - 6, 8); g.fill();
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 6, y + 5, rw - 14, 4);
        x += rw;
      }
      y += rh;
    }
  }, [1, 2]);
  const wallpaper = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#262a50'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.035)';
    for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 14, h);
  }, [4, 2]);
  const fabric = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#7a2d3f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.stroke(); }
  }, [3, 1]);
  const words = (api.text && api.text.lavha) || ['Yangi yil', 'muborak!'];
  const board = tex(512, 320, (g, w, h) => {
    g.fillStyle = '#1d2321'; g.fillRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * .7); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4efe2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 700 74px "Segoe Script","Brush Script MT","Comic Sans MS",cursive'; g.fillText(words[0] || '', w / 2, h * .36);
    g.fillStyle = '#ffd166'; g.font = 'italic 700 64px "Segoe Script","Brush Script MT","Comic Sans MS",cursive'; g.fillText(words[1] || '', w / 2, h * .7);
  });

  /* ---------- materiallar ---------- */
  const M = {
    floor: std('#ffffff', { map: woodFloor, roughness: .65 }),
    floorSide: std('#4a2f1d'),
    wallIn: std('#ffffff', { map: wallpaper, roughness: .95 }),
    wallOut: std('#d9c7ad', { roughness: .9 }),
    trim: std('#e6d3b6', { roughness: .7 }),
    stone: std('#ffffff', { map: stone, roughness: .95 }),
    soot: std('#140b08', { roughness: 1 }),
    wood: std('#6a4128', { roughness: .7 }),
    darkWood: std('#3e2616', { roughness: .75 }),
    velvet: std('#ffffff', { map: fabric, roughness: .95 }),
    glass: keep(new T.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffefcf', emissiveIntensity: 1.25, roughness: .2 })),
    board: std('#ffffff', { map: board, roughness: .9 }),
    china: std('#f3f1ec', { roughness: .35 }),
    green: std('#1f6b3c', { flatShading: true, roughness: .85 }),
    green2: std('#2a7f47', { flatShading: true, roughness: .85 }),
    gold: std('#e8b84a', { metalness: .85, roughness: .28, emissive: '#7a5410', emissiveIntensity: .25 }),
    frameRed: std('#c8102e', { roughness: .5 }),
    bulb: keep(new T.MeshBasicMaterial({ color: '#ffe9a8' }))
  };

  /* ---------- xona: pol va ikki devor ---------- */
  const S = 6;                                   // xona yarim o'lchami (12 x 12)
  box(S * 2 + .6, .6, S * 2 + .6, [M.floorSide, M.floorSide, M.floor, M.floorSide, M.floorSide, M.floorSide], 0, -.3, 0, scene, false);

  const backG = new T.Group(), leftG = new T.Group(); scene.add(backG, leftG);
  const WH = 7;
  box(S * 2 + .6, WH, .5, [M.wallOut, M.wallOut, M.wallOut, M.wallOut, M.wallIn, M.wallOut], 0, WH / 2, -S - .05, backG, false);
  box(S * 2 + 1.1, .28, .8, M.trim, -.25, WH + .14, -S - .05, backG, false);
  box(.5, WH, S * 2 + .6, [M.wallIn, M.wallOut, M.wallOut, M.wallOut, M.wallOut, M.wallOut], -S - .05, WH / 2, 0, leftG, false);
  box(.8, .28, S * 2 + .6, M.trim, -S - .05, WH + .14, 0, leftG, false);
  // pol plintuslari
  box(S * 2, .3, .08, M.trim, 0, .15, -S + .24, backG, false);
  box(.08, .3, S * 2, M.trim, -S + .24, .15, 0, leftG, false);

  /* ---------- oyna (orqa devorda) ---------- */
  const wx = 3.1, wy = 3.7, ww = 3.6, wh = 3.4, wz = -S + .21;
  box(ww, wh, .04, M.glass, wx, wy, wz, backG, false);
  const fr = .16;
  box(ww + fr * 2, fr, .22, M.trim, wx, wy + wh / 2 + fr / 2, wz + .06, backG);
  box(ww + fr * 2, fr, .22, M.trim, wx, wy - wh / 2 - fr / 2, wz + .06, backG);
  box(fr, wh, .22, M.trim, wx - ww / 2 - fr / 2, wy, wz + .06, backG);
  box(fr, wh, .22, M.trim, wx + ww / 2 + fr / 2, wy, wz + .06, backG);
  box(.09, wh, .14, M.trim, wx, wy, wz + .05, backG);
  box(ww, .09, .14, M.trim, wx, wy + .2, wz + .05, backG);
  box(ww + .8, .14, .7, M.trim, wx, wy - wh / 2 - .25, wz + .3, backG);
  // oyna oldidagi o'rindiq va yostiq
  box(ww + .6, 1.1, 1.2, M.wallOut, wx, .55, wz + .62, backG);
  box(ww + .4, .25, 1.05, std('#efe4d2', { roughness: 1 }), wx, 1.22, wz + .62, backG);

  /* ---------- kamin (chap devorda) ---------- */
  const fz = -1.2, fxw = -S + .2, depth = 1.35, cx = fxw + depth / 2, opW = 2.1, opH = 1.8, chW = 3.8;
  box(depth, opH, (chW - opW) / 2, M.stone, cx, opH / 2, fz - opW / 2 - (chW - opW) / 4, leftG);
  box(depth, opH, (chW - opW) / 2, M.stone, cx, opH / 2, fz + opW / 2 + (chW - opW) / 4, leftG);
  box(depth, WH - opH, chW, M.stone, cx, opH + (WH - opH) / 2, fz, leftG);
  box(.3, opH, opW, M.soot, fxw + .15, opH / 2, fz, leftG, false);
  box(depth - .25, .05, opW, M.soot, cx + .1, .03, fz, leftG, false);
  box(1.0, .2, chW + .5, std('#8c867c', { roughness: .9 }), fxw + depth + .3, .1, fz, leftG);       // o'choq oldi
  box(depth + .45, .24, chW + .4, M.wood, cx + .2, opH + .12, fz, leftG);                            // tokcha
  // lavha
  const bx = fxw + depth + .01;
  box(.06, 1.45, 2.2, M.darkWood, bx, 3.35, fz, leftG);
  const bp = mesh(new T.PlaneGeometry(2.0, 1.25), M.board, bx + .035, 3.35, fz, leftG, false); bp.rotation.y = Math.PI / 2;
  // o'tinlar va olov
  for (let i = 0; i < 3; i++) {
    const l = mesh(new T.CylinderGeometry(.13, .13, 1.4, 8), M.wood, cx + .05 + (i === 2 ? 0 : 0), .16 + (i === 2 ? .2 : 0), fz + (i - 1) * .22, leftG);
    l.rotation.x = Math.PI / 2; l.rotation.z = i === 2 ? .25 : 0;
  }
  const flames = [];
  const fCols = ['#ff6a1a', '#ffa21f', '#ffd36b'];
  for (let i = 0; i < 9; i++) {
    const c = fCols[i % 3], h = .5 + R() * .5;
    const fm = keep(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false }));
    const f = mesh(new T.ConeGeometry(.16 + R() * .1, h, 7), fm, cx + .05 + (R() - .5) * .3, .3 + h / 2, fz + (R() - .5) * 1.1, leftG, false);
    f.userData = { h, p: R() * 6.28, sp: 6 + R() * 6 }; flames.push(f);
  }
  const fireL = new T.PointLight('#ff8a35', 26, 14, 1.6); fireL.position.set(cx + .9, .9, fz); leftG.add(fireL);
  if (!lite) { fireL.castShadow = true; fireL.shadow.mapSize.set(512, 512); fireL.shadow.bias = -.004; }
  // tokchadagi gulchambar (sallanib turuvchi yashil chiziq va chiroqchalar)
  const gPts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, z = fz - chW / 2 - .1 + t * (chW + .2); gPts.push(new T.Vector3(fxw + depth + .55, opH + .12 - Math.sin(t * Math.PI * 3) ** 2 * .35, z)); }
  const gCurve = new T.CatmullRomCurve3(gPts);
  mesh(new T.TubeGeometry(gCurve, 80, .11, 6), M.green2, 0, 0, 0, leftG);
  const bulbGeo = keep(new T.SphereGeometry(.05, 8, 6));
  for (let i = 0; i <= 26; i++) { const p = gCurve.getPoint(i / 26); mesh(bulbGeo, M.bulb, p.x + .08, p.y - .05, p.z, leftG, false); }
  // o'tin savati
  const bask = mesh(new T.CylinderGeometry(.62, .5, .6, 16, 1, true), std('#b48a52', { side: T.DoubleSide }), -3.7, .3, 1.6);
  bask.material.roughness = 1;
  for (let i = 0; i < 4; i++) { const l = mesh(new T.CylinderGeometry(.11, .11, 1.1, 8), M.wood, -3.9 + i * .14, .55 + (i % 2) * .12, 1.6 + (i - 1.5) * .12); l.rotation.z = Math.PI / 2 - .2; }

  /* ---------- kreslo, gilam, stolcha ---------- */
  const rug = mesh(new T.CylinderGeometry(2.4, 2.4, .03, 48), std('#ffffff', {
    map: tex(256, 256, (g, w) => { const cols = ['#c9a77c', '#a8322f', '#e9d8b8', '#a8322f', '#c9a77c']; cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - i * 22, 0, 6.3); g.fill(); }); }), roughness: 1
  }), -.6, .015, 1.6, scene, false);
  rug.receiveShadow = true;
  const chair = new T.Group(); chair.position.set(-1.1, 0, 2.0); chair.rotation.y = -Math.PI * .78; scene.add(chair);
  box(1.7, .35, 1.5, M.velvet, 0, .38, 0, chair);
  box(1.6, .3, 1.35, M.velvet, 0, .7, .05, chair);
  box(1.7, 1.75, .38, M.velvet, 0, 1.25, -.62, chair);
  box(.32, .55, 1.5, M.velvet, -.82, .82, 0, chair);
  box(.32, .55, 1.5, M.velvet, .82, .82, 0, chair);
  for (const [lx, lz] of [[-.7, -.6], [.7, -.6], [-.7, .6], [.7, .6]]) mesh(new T.CylinderGeometry(.05, .04, .22, 8), M.darkWood, lx, .11, lz, chair);
  const table = new T.Group(); table.position.set(.9, 0, 2.9); scene.add(table);
  mesh(new T.CylinderGeometry(.55, .55, .07, 28), std('#8e8aa8', { roughness: .5 }), 0, 1.02, 0, table);
  mesh(new T.CylinderGeometry(.05, .05, 1, 10), M.darkWood, 0, .5, 0, table);
  mesh(new T.CylinderGeometry(.3, .34, .05, 20), M.darkWood, 0, .03, 0, table);
  for (const [px, pz] of [[-.2, -.1], [.18, .14]]) {
    mesh(new T.CylinderGeometry(.16, .16, .02, 18), M.china, px, 1.07, pz, table);
    mesh(new T.CylinderGeometry(.09, .07, .14, 16), M.china, px, 1.15, pz, table);
  }

  /* ---------- archa ---------- */
  const n = items.length, rows = api.rowsFor ? api.rowsFor(n) : 4;
  const Ht = Math.min(12.5, 5.2 + Math.max(0, rows - 4) * .7);    // rasm ko'paysa archa o'sadi
  const tx = 2.1, tz = -2.1, baseR = Math.min(3.1, 1.55 + Ht * .17);
  const tree = new T.Group(); tree.position.set(tx, 0, tz); scene.add(tree);
  mesh(new T.CylinderGeometry(.9, 1.05, .12, 24), std('#9e1b2a', { roughness: .9 }), 0, .06, 0, tree);        // archa osti mato
  mesh(new T.CylinderGeometry(.2, .26, .9, 10), M.wood, 0, .45, 0, tree);
  // archa bitta umumiy konus bo'ylab qavatlanadi: har qavat sal chiqib turadi, ramkalar qavat yuziga yotadi
  const FS = Math.min(1.25, .8 + Ht * .03), y0 = .55, topY = Ht;
  const k = Math.max(4, Math.min(12, Math.round((topY - y0 - .8) / (FS * 1.3)))), step = (topY - y0 - .8) / k;
  const env = y => baseR * (1 - (y - y0) / (topY - y0));
  const tiers = [];
  for (let i = 0; i < k; i++) {
    const yb = y0 + i * step, r = env(yb) * 1.16 + .05, h = (topY - yb) * .9;
    const g = new T.ConeGeometry(r, h, 11, 2);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) { if (pos.getY(v) < h / 2 - .01) { const s = 1 + (R() - .5) * .14; pos.setX(v, pos.getX(v) * s); pos.setZ(v, pos.getZ(v) * s); pos.setY(v, pos.getY(v) + (R() - .5) * .08); } }
    g.computeVertexNormals();
    const c = mesh(g, i % 2 ? M.green2 : M.green, 0, yb + h / 2, 0, tree);
    c.rotation.y = i * .7;
    tiers.push({ yb, r, h });
  }
  const peak = Math.max(...tiers.map(t => t.yb + t.h));
  const slopeAt = y => { let m = 0, sl = 1; for (const t of tiers) if (y >= t.yb && y <= t.yb + t.h) { const v = t.r * (1 - (y - t.yb) / t.h); if (v > m) { m = v; sl = t.r / t.h; } } return sl; };
  const radiusAt = y => { let m = 0; for (const t of tiers) if (y >= t.yb && y <= t.yb + t.h) m = Math.max(m, t.r * (1 - (y - t.yb) / t.h)); return m; };
  // yulduz
  const sh = new T.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? .17 : .42; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const starM = keep(new T.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb627', emissiveIntensity: 1.4, metalness: .4, roughness: .3 }));
  const star = mesh(new T.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), starM, 0, peak + .32, -.06, tree, false);
  const starL = new T.PointLight('#ffd27a', 6, 6, 2); starL.position.set(0, peak + .3, .4); tree.add(starL);
  // chiroqchalar (spiral) va shar o'yinchoqlar
  const nL = lite ? 90 : 150 + rows * 10, lights = new T.InstancedMesh(keep(new T.SphereGeometry(.045, 8, 6)), keep(new T.MeshBasicMaterial({ color: '#fff0b8' })), nL);
  const dm = new T.Object3D();
  for (let i = 0; i < nL; i++) {
    const t = i / nL, y = y0 + .2 + t * (topY - y0 - .55), a = t * Math.PI * 2 * (5 + rows * .5), r = radiusAt(y) * .98 + .03;
    dm.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dm.updateMatrix(); lights.setMatrixAt(i, dm.matrix);
  }
  tree.add(lights);
  const ballCols = ['#6b5bd6', '#c9ccd6', '#d9ad3c', '#b3263a', '#3a62c4'];
  const nB = 24 + rows * 3, balls = new T.InstancedMesh(keep(new T.SphereGeometry(.12, 14, 10)), std('#ffffff', { metalness: .7, roughness: .22 }), nB);
  const col = new T.Color();
  for (let i = 0; i < nB; i++) {
    const y = y0 + .3 + R() * (topY - y0 - 1), a = R() * Math.PI * 2, r = radiusAt(y) * .9;
    dm.position.set(Math.cos(a) * r, y - .08, Math.sin(a) * r); dm.scale.setScalar(.7 + R() * .6); dm.updateMatrix(); balls.setMatrixAt(i, dm.matrix);
    balls.setColorAt(i, col.set(ballCols[i % ballCols.length]));
  }
  balls.castShadow = true; tree.add(balls); dm.scale.setScalar(1);
  const treeL = new T.PointLight('#ffcf7a', 7, 9, 1.8); treeL.position.set(0, Ht * .45, 1.2); tree.add(treeL);

  /* ---------- rasm va video ramkalari ---------- */
  const loader = new T.TextureLoader();
  const frames = [], fs = FS;
  const frameGeo = keep(new T.BoxGeometry(fs + .14, fs + .14, .05)), photoGeo = keep(new T.PlaneGeometry(fs, fs));
  const playTex = tex(128, 128, (g) => { g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(64, 64, 60, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(48, 36); g.lineTo(96, 64); g.lineTo(48, 92); g.fill(); });
  const playM = keep(new T.MeshBasicMaterial({ map: playTex, transparent: true }));
  const cover = (t, w, h) => { const a = w / h; t.repeat.set(a > 1 ? 1 / a : 1, a > 1 ? 1 : a); t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2); };
  let playing = 0;
  /* ramkalar qavatma-qavat joylashadi: ko'pi xona tomonga (kameraga) qaraydi, qolgani archa ortida */
  const slots = [];
  {
    // har qavat (konus) chetidan ramka o'yinchoqdek osiladi; ko'pi kamera tomonga qaraydi
    const front = Math.atan2(Math.cos(Math.PI * .26), Math.sin(Math.PI * .26));
    const lv = tiers.slice(0, -1).map(t => { const y = t.yb + step * .52; return { y, R: radiusAt(y) + .07, sl: t.r / t.h }; }).filter(l => l.R > fs * .7);
    const cap = lv.map(l => Math.max(1, Math.floor(2 * Math.PI * l.R / (fs * 1.18))));
    const capAll = cap.reduce((x, y) => x + y, 0) || 1;
    const want = cap.map(c => Math.min(c, Math.round(n * c / capAll)));
    let sum = want.reduce((x, y) => x + y, 0);
    for (let q = 0; sum < n && q < 999; q++) { const j2 = q % want.length; if (want[j2] < cap[j2]) { want[j2]++; sum++; } }
    for (let q = want.length - 1; sum > n && q < 999; q = (q - 1 + want.length) % want.length) { if (want[q] > 0) { want[q]--; sum--; } }
    lv.forEach((l, j2) => {
      const m = want[j2], step = (fs * 1.18) / l.R, full = m >= cap[j2];
      for (let q = 0; q < m; q++) { const a = front + (full ? q * 2 * Math.PI / m : (q - (m - 1) / 2) * step) + (j2 % 2 ? step / 2 : 0); slots.push({ y: l.y, a, R: l.R, sl: l.sl }); }
    });
    const off = p => Math.abs(Math.atan2(Math.sin(p.a - front), Math.cos(p.a - front)));
    slots.sort((p, q) => off(p) - off(q) || q.y - p.y);
  }
  items.forEach((it, i) => {
    const sl = slots[i] || { y: y0 + .9 + R() * (topY - 2), a: R() * 6.28, R: 1, sl: .5 }, y = sl.y, a = sl.a, r = sl.R, tilt = Math.min(.9, sl.sl);
    const g = new T.Group(); g.position.set(tx + Math.cos(a) * r, y, tz + Math.sin(a) * r);
    g.lookAt(tx + Math.cos(a) * (r + 5), y + 5 * tilt, tz + Math.sin(a) * (r + 5));
    g.rotateZ((R() - .5) * .25);
    scene.add(g);
    mesh(frameGeo, i % 3 === 1 ? M.frameRed : M.gold, 0, 0, 0, g);
    const pm = keep(new T.MeshBasicMaterial({ color: '#f3ece2' }));
    const p = mesh(photoGeo, pm, 0, 0, .03, g, false); p.userData.item = it;
    frames.push(p);
    if (it.tur === 'video') {
      const v = document.createElement('video');
      v.src = it.url; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.crossOrigin = 'anonymous';
      const vt = keep(new T.VideoTexture(v)); vt.colorSpace = T.SRGBColorSpace;
      v.addEventListener('loadedmetadata', () => { cover(vt, v.videoWidth || 1, v.videoHeight || 1); pm.map = vt; pm.color.set('#ffffff'); pm.needsUpdate = true; });
      if (playing < (lite ? 3 : 6)) { playing++; v.play().catch(() => {}); } else v.currentTime = .1;
      videos.push(v);
      const pl = mesh(keep(new T.PlaneGeometry(fs * .32, fs * .32)), playM, fs * .28, -fs * .28, .04, g, false); pl.userData.item = it; frames.push(pl);
    } else {
      loader.load(it.url, tt => { keep(tt); tt.colorSpace = T.SRGBColorSpace; const im = tt.image; cover(tt, im.width || 1, im.height || 1); pm.map = tt; pm.color.set('#ffffff'); pm.needsUpdate = true; });
    }
    // ramka ilgagi
    mesh(keep(new T.CylinderGeometry(.012, .012, .3, 4)), M.gold, 0, fs / 2 + .2, 0, g, false);
  });

  /* ---------- archa ostidagi sovg'alar ---------- */
  const giftCols = [['#1d2a4d', '#d9ad3c'], ['#efe6d6', '#b3263a'], ['#6e1a2a', '#e8c46a'], ['#2b5a3f', '#f1e2c2'], ['#20243f', '#c9ccd6']];
  const nG = Math.min(16, 6 + Math.floor(rows * .8));
  for (let i = 0; i < nG; i++) {
    const [bc, rc] = giftCols[i % giftCols.length], w = .45 + R() * .45, h = .35 + R() * .45, d = .45 + R() * .4;
    const a = -Math.PI * .1 + (i / nG) * Math.PI * 1.35 + (R() - .5) * .3, rr = baseR * 1.18 + .25 + R() * .7;
    const gg = new T.Group(); gg.position.set(tx + Math.cos(a) * rr, 0, tz + Math.sin(a) * rr); gg.rotation.y = R() * 3; scene.add(gg);
    const bm = std(bc, { roughness: .6 }), rm = std(rc, { metalness: .5, roughness: .35 });
    box(w, h, d, bm, 0, h / 2, 0, gg);
    box(w + .01, h + .01, .07, rm, 0, h / 2, 0, gg);
    box(.07, h + .01, d + .01, rm, 0, h / 2, 0, gg);
    const bow = new T.TorusGeometry(.09, .03, 6, 14);
    const b1 = mesh(bow, rm, -.07, h + .05, 0, gg); b1.rotation.set(0, Math.PI / 2, .6);
    const b2 = mesh(bow, rm, .07, h + .05, 0, gg); b2.rotation.set(0, Math.PI / 2, -.6);
  }

  /* ---------- yorug'lik ---------- */
  scene.add(new T.HemisphereLight('#ffe8d2', '#2a1022', .75));
  const key = new T.DirectionalLight('#fff0db', 1.5); key.position.set(9, 14, 7); key.target.position.set(0, 1, -1);
  scene.add(key, key.target);
  if (!lite) { key.castShadow = true; key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 12, bottom: -8, near: 1, far: 40 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; }
  const winL = new T.PointLight('#ffeacc', 9, 10, 1.6); winL.position.set(wx, wy, wz + 1.2); backG.add(winL);

  /* ---------- sehrli uchqunlar ---------- */
  const nP = lite ? 70 : 160, pPos = new Float32Array(nP * 3), pSp = new Float32Array(nP);
  for (let i = 0; i < nP; i++) { pPos[i * 3] = (R() - .5) * 11; pPos[i * 3 + 1] = R() * (Ht + 1); pPos[i * 3 + 2] = (R() - .5) * 11; pSp[i] = .15 + R() * .35; }
  const pGeo = keep(new T.BufferGeometry()); pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  const dust = new T.Points(pGeo, keep(new T.PointsMaterial({ color: '#ffd98a', size: .07, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false })));
  scene.add(dust);

  /* ---------- devorlar kamera ortida qolsa shaffof bo'ladi ---------- */
  const fadeGroups = [[backG, () => camera.position.z < -S + .5], [leftG, () => camera.position.x < -S + .5]].map(([g, hid]) => {
    const mats = new Set(); g.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); });
    // umumiy materiallarni nusxalash: boshqa joyda ishlatilganlari shaffof bo'lib qolmasin
    const map = new Map(); for (const m0 of mats) { const c = keep(m0.clone()); c.userData.op = m0.opacity; map.set(m0, c); }
    g.traverse(o => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(m => map.get(m)) : map.get(o.material); });
    return { g, hid, mats: [...map.values()], a: 1 };
  });

  /* ---------- kamera boshqaruvi (aylantirish, yaqinlashtirish) ---------- */
  const target = new T.Vector3(.9, Math.min(Ht, WH + 2) * .42, -.9);
  const fitD = Math.max(22, Ht * 2.45);
  const orb = { th: Math.PI * .26, ph: 1.08, d: fitD * 1.25, vth: 0, vph: 0, td: fitD };
  const minD = 7, maxD = fitD * 1.6;
  let idle = 0, autoSpin = true;
  const el = renderer.domElement, ptrs = new Map();
  let downAt = 0, downX = 0, downY = 0, pinch0 = 0, d0 = 0, moved = 0;
  const onDown = e => { el.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); idle = 0; autoSpin = false;
    if (ptrs.size === 1) { downAt = performance.now(); downX = e.clientX; downY = e.clientY; moved = 0; }
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); d0 = orb.td; } };
  const onMove = e => { const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; idle = 0;
    moved = Math.max(moved, Math.hypot(e.clientX - downX, e.clientY - downY));
    if (ptrs.size === 1) { orb.th -= dx * .0065; orb.ph = Math.min(1.42, Math.max(.32, orb.ph - dy * .005)); orb.vth = -dx * .0025; orb.vph = 0; }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const dd = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) orb.td = Math.min(maxD, Math.max(minD, d0 * pinch0 / dd)); } };
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const onUp = e => { const single = ptrs.size === 1; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0;
    if (single && moved < 8 && performance.now() - downAt < 450) {
      const rc = el.getBoundingClientRect(); ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
      ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(frames, false)[0];
      if (hit && hit.object.userData.item) api.open(hit.object.userData.item);
    } };
  const onWheel = e => { e.preventDefault(); idle = 0; orb.td = Math.min(maxD, Math.max(minD, orb.td * (1 + Math.sign(e.deltaY) * .1))); };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false });
  cleanups.push(() => { el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp); el.removeEventListener('wheel', onWheel); });

  /* ---------- o'lcham ---------- */
  const resize = () => { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w / h < .8 ? 44 : 30; camera.updateProjectionMatrix(); };
  resize(); const ro = new ResizeObserver(resize); ro.observe(host); cleanups.push(() => ro.disconnect());

  /* ---------- animatsiya ---------- */
  let alive = true, last = performance.now();
  const loop = now => {
    if (!alive) return;
    requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    idle += dt; if (idle > 5) autoSpin = true;
    if (autoSpin && !ptrs.size) orb.vth += (.0016 - orb.vth) * .05;
    if (!ptrs.size) { orb.th += orb.vth; orb.ph = Math.min(1.42, Math.max(.32, orb.ph + orb.vph)); orb.vth *= .9; orb.vph *= .85; }
    orb.d += (orb.td - orb.d) * .08;
    camera.position.set(target.x + orb.d * Math.sin(orb.ph) * Math.sin(orb.th), target.y + orb.d * Math.cos(orb.ph), target.z + orb.d * Math.sin(orb.ph) * Math.cos(orb.th));
    camera.lookAt(target);
    for (const f of fadeGroups) {
      const goal = f.hid() ? .08 : 1; f.a += (goal - f.a) * .12;
      const tr = f.a < .99; f.g.visible = f.a > .03; for (const m of f.mats) { const want = tr || m.userData.op < 1; if (m.transparent !== want) { m.transparent = want; m.needsUpdate = true; } m.opacity = f.a * m.userData.op; m.depthWrite = !tr; }
    }
    for (const f of flames) { const u = f.userData, s = .75 + Math.sin(t * u.sp + u.p) * .2 + Math.sin(t * u.sp * 2.3 + u.p) * .08; f.scale.set(1, s, 1); f.position.y = .3 + u.h * s / 2; }
    fireL.intensity = 22 + Math.sin(t * 13) * 4 + Math.sin(t * 7.3) * 3;
    star.rotation.y = Math.sin(t * .8) * .5; starM.emissiveIntensity = 1.2 + Math.sin(t * 3) * .35;
    lights.material.color.setHSL(.13, 1, .8 + Math.sin(t * 4) * .08);
    const pa = pGeo.attributes.position;
    for (let i = 0; i < nP; i++) { let y = pa.getY(i) + pSp[i] * dt; if (y > Ht + 1) y = 0; pa.setY(i, y); pa.setX(i, pa.getX(i) + Math.sin(t + i) * .002); }
    pa.needsUpdate = true;
    renderer.render(scene, camera);
  };
  requestAnimationFrame(loop);

  return {
    stop() {
      alive = false; cleanups.forEach(f => f());
      for (const v of videos) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { } }
      for (const d of disposables) { try { d.dispose && d.dispose(); } catch (e) { } }
      renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove();
    }
  };
}
