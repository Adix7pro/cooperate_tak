/* =====================================================================
   3D archa: shinam xona (ravoqli kamin va jonli olov, tungi qorli oyna,
   pardalar, kreslo, sovg'alar) ichida foydalanuvchilar yuklagan rasm va
   videolar osilgan tabiiy archa.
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

/* takrorlanuvchi tasodifiy son (har ochilganda bir xil ko'rinish) */
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export async function start(host, api) {
  THREE = THREE || await loadThree();
  const T = THREE, lite = !!api.lite, items = api.items(), R = rnd(2027);
  const disposables = [], videos = [], cleanups = [], tickers = [];
  const keep = o => (disposables.push(o), o);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- renderer ---------- */
  const renderer = new T.WebGLRenderer({ antialias: !lite, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 200);

  /* ---------- atrof yorug'ligi (yaltiroq sharlarda iliq aks) ---------- */
  {
    const pm = new T.PMREMGenerator(renderer), es = new T.Scene(), bg = new T.BoxGeometry(1, 1, 1);
    const roomM = new T.MeshBasicMaterial({ color: '#2a140e', side: T.BackSide });
    const room = new T.Mesh(bg, roomM); room.scale.setScalar(30); es.add(room);
    const lampMs = [];
    const lamp = (c, k, x, y, z, sx, sy, sz) => { const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) }); lampMs.push(m); const o = new T.Mesh(bg, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); es.add(o); };
    lamp('#ff9a50', 7, -13, 1, 0, .5, 5, 7);     // kamin tomoni
    lamp('#cfe0ff', 3, 5, 5, -14, 7, 6, .5);     // oyna (tun)
    lamp('#ffd9a0', 2.2, 0, 13, 0, 10, .5, 10);   // shift
    lamp('#ffcf80', 3, 10, 3, 10, 3, 3, 3);       // iliq chiroq
    const rt = pm.fromScene(es, .04);
    scene.environment = rt.texture; scene.environmentIntensity = .55;
    disposables.push(rt, pm, bg, roomM, ...lampMs);
  }

  /* ---------- yordamchilar ---------- */
  const std = (color, o = {}) => keep(new T.MeshStandardMaterial({ color, roughness: .8, metalness: 0, ...o }));
  const canvasOf = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const tex = (w, h, draw, rep) => {
    const t = keep(new T.CanvasTexture(canvasOf(w, h, draw))); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const rep = (t, x, y) => { const c = keep(t.clone()); c.wrapS = c.wrapT = T.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) => {
    const m = new T.Mesh(keep(geo), mat); m.position.set(x, y, z);
    m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, parent, shadow) => mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent, shadow);
  // qirralari yumaloq quti
  const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const rboxGeo = (w, h, d, b = .05) => { b = Math.min(b, w / 2.2, h / 2.2, d / 2.2);
    const g = new T.ExtrudeGeometry(rr(w - 2 * b, h - 2 * b, b * .6), { depth: Math.max(.002, d - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: lite ? 2 : 3, curveSegments: 3 });
    g.translate(0, 0, -(d - 2 * b) / 2); return g; };
  const rbox = (w, h, d, b, mat, x, y, z, parent, shadow) => mesh(rboxGeo(w, h, d, b), mat, x, y, z, parent, shadow);

  /* ---------- teksturalar ---------- */
  const glowTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const flameTex = tex(64, 128, (g) => { g.save(); g.scale(1, 2); const gr = g.createRadialGradient(32, 40, 0, 32, 40, 30); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.3, 'rgba(255,200,80,.9)'); gr.addColorStop(.65, 'rgba(255,110,20,.45)'); gr.addColorStop(1, 'rgba(200,40,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); g.restore(); });
  // archa shoxchasi: o'rtada novda, yon tarafda ignalar (shaffof fonda)
  const sprigTex = tex(256, 160, (g, w, h) => {
    const cy = h / 2;
    const needle = (x, y, ang, len, l) => { g.strokeStyle = `hsl(${132 + R() * 20},${40 + R() * 20}%,${l}%)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke(); };
    const twig = (x0, y0, ang, L, wid) => {             // ignalar bilan qoplangan shoxcha
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let t = 0; t < L; t += 1.6) { const x = x0 + ca * t, y = y0 + sa * t, k = t / L, ln = wid * (1 - k * .55) * (.75 + R() * .5), lt = 14 + R() * 12 + k * 16;
        g.lineWidth = 1.7; needle(x, y, ang + 1.05 + (R() - .5) * .5, ln, lt); needle(x, y, ang - 1.05 + (R() - .5) * .5, ln, lt); }
      g.strokeStyle = '#2f2410'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + ca * L * .9, y0 + sa * L * .9); g.stroke();
    };
    g.lineCap = 'round';
    for (let x = 10; x < w - 30; x += 11) {               // yon shoxchalar
      const k = x / w, L = lerp(62, 22, k) * (.8 + R() * .35);
      twig(x, cy, -.75 - R() * .25, L, lerp(11, 7, k)); twig(x + 5, cy, .75 + R() * .25, L, lerp(11, 7, k));
    }
    twig(0, cy, 0, w - 4, 12);                            // asosiy novda
  });
  const woodFloor = tex(512, 512, (g, w, h) => {
    const rows = 8, rh = h / rows;
    for (let i = 0; i < rows; i++) {
      let x = -R() * 200;
      while (x < w) {
        const len = 160 + R() * 180, l = 28 + R() * 12;
        g.fillStyle = `hsl(${22 + R() * 8},${40 + R() * 12}%,${l}%)`; g.fillRect(x, i * rh, len, rh);
        g.strokeStyle = 'rgba(30,15,6,.22)'; g.lineWidth = 1;
        for (let k = 0; k < 7; k++) { g.beginPath(); const yy = i * rh + 3 + R() * (rh - 6); g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + 3, x + len * .6, yy - 3, x + len, yy); g.stroke(); }
        g.fillStyle = 'rgba(20,10,4,.75)'; g.fillRect(x, i * rh, 2, rh); x += len;
      }
      g.fillStyle = 'rgba(20,10,4,.8)'; g.fillRect(0, i * rh, w, 2);
    }
  });
  // kamin toshi: och krem-bej, yumaloq bloklar
  const stoneBase = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#9c8a72'; g.fillRect(0, 0, w, h);
    const rows = 7, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -50 : -10;
      while (x < w) {
        const bw = 90 + R() * 60, l = 70 + R() * 12;
        const gr = g.createLinearGradient(0, r * rh, 0, r * rh + rh); gr.addColorStop(0, `hsl(${34 + R() * 8},${26 + R() * 10}%,${l + 6}%)`); gr.addColorStop(1, `hsl(${30 + R() * 8},${22 + R() * 10}%,${l - 8}%)`);
        g.fillStyle = gr; g.beginPath(); g.roundRect(x + 4, r * rh + 4, bw - 8, rh - 8, 12); g.fill();
        for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '90,70,50'},.07)`; g.beginPath(); g.arc(x + 10 + R() * (bw - 20), r * rh + 8 + R() * (rh - 16), 2 + R() * 7, 0, 6.3); g.fill(); }
        x += bw;
      }
    }
  });
  const brickTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#2a120a'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 10; r++) for (let x = (r % 2) * -16; x < w; x += 34) { g.fillStyle = `hsl(${12 + R() * 10},${45 + R() * 15}%,${16 + R() * 10}%)`; g.fillRect(x + 2, r * 25.6 + 2, 30, 21); }
  });
  const fireGlow = tex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h * .85, 4, w / 2, h * .8, w * .75); gr.addColorStop(0, '#ffcf6b'); gr.addColorStop(.35, '#ff7a1c'); gr.addColorStop(.75, '#5a1404'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const embersTex = tex(256, 64, (g, w, h) => { g.fillStyle = '#3a0c02'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.fillStyle = `hsl(${10 + R() * 30},100%,${30 + R() * 35}%)`; g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 6, 0, 6.3); g.fill(); } });
  const wallpaper = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#232847'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.03)'; for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 12, h);
    g.fillStyle = 'rgba(214,176,92,.16)';
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const cx = 64 + x * 128 + (y % 2) * 0, cy = 64 + y * 128;
      g.beginPath(); g.moveTo(cx, cy - 26); g.quadraticCurveTo(cx + 18, cy - 4, cx, cy + 26); g.quadraticCurveTo(cx - 18, cy - 4, cx, cy - 26); g.fill();
      g.beginPath(); g.arc(cx, cy - 34, 4, 0, 6.3); g.fill(); g.beginPath(); g.arc(cx, cy + 34, 4, 0, 6.3); g.fill(); }
  }, [5, 2.6]);
  const velvetTex = tex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7e2a3c'); gr.addColorStop(1, '#5c1a2a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,200,210' : '20,0,5'},.05)`; g.fillRect(R() * w, R() * h, 2, 2); }
    g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 32; y < h; y += 64) for (let x = (y / 64 % 2) * 32 + 32; x < w; x += 64) { g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); }
  }, [2, 2]);
  const knitTex = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#b5121b'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 8); g.lineTo(x + 8, y); g.stroke(); }
    g.fillStyle = '#f4ece0'; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 8, 52); g.lineTo(x + 16, 60); g.lineTo(x + 8, 68); g.fill(); }
  });
  const night = tex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1636'); gr.addColorStop(.7, '#2a3f73'); gr.addColorStop(1, '#6a7fb0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9eef8'; g.beginPath(); g.moveTo(0, h * .78); g.quadraticCurveTo(w * .4, h * .7, w, h * .8); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (let i = 0; i < 5; i++) { const x = 20 + i * 50, hh = 22 + R() * 20; g.fillStyle = '#1a2240'; g.beginPath(); g.moveTo(x, h * .76); g.lineTo(x + 12, h * .76 - hh); g.lineTo(x + 24, h * .76); g.fill(); }
    g.fillStyle = '#ffd27a'; for (let i = 0; i < 6; i++) g.fillRect(30 + R() * 200, h * .72 + R() * 10, 4, 4);
    g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(R() * w, R() * h * .8, .6 + R() * 1.6, 0, 6.3); g.fill(); }
  });
  const words = (api.text && api.text.lavha) || ['Yangi yil', 'muborak!'];
  const board = tex(512, 320, (g, w, h) => {
    g.fillStyle = '#1d2321'; g.fillRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * .7); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4efe2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 700 74px "Segoe Script","Brush Script MT","Comic Sans MS",cursive'; g.fillText(words[0] || '', w / 2, h * .36);
    g.fillStyle = '#ffd166'; g.font = 'italic 700 64px "Segoe Script","Brush Script MT","Comic Sans MS",cursive'; g.fillText(words[1] || '', w / 2, h * .7);
  });
  const papers = [
    ['#b3263a', (g, w) => { g.fillStyle = '#f2e6cf'; for (let i = -w; i < w * 2; i += 28) { g.save(); g.translate(i, 0); g.rotate(.6); g.fillRect(0, -w, 8, w * 3); g.restore(); } }],
    ['#1f4d38', (g, w) => { g.fillStyle = '#e8c46a'; for (let y = 10; y < w; y += 24) for (let x = (y / 24 % 2) * 12 + 8; x < w; x += 24) { g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); } }],
    ['#22305e', (g, w) => { g.fillStyle = '#e8c46a'; for (let i = 0; i < 18; i++) { const x = R() * w, y = R() * w; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, r = k % 2 ? 3 : 8; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } }],
    ['#f1e7d6', (g, w) => { g.fillStyle = '#c81d25'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 10, w); g.fillStyle = '#2b6a45'; for (let x = 16; x < w; x += 32) g.fillRect(x, 0, 4, w); }],
    ['#7b2fa0', (g, w) => { g.strokeStyle = '#f0d58a'; g.lineWidth = 3; for (let y = 0; y < w; y += 20) { g.beginPath(); for (let x = 0; x <= w; x += 10) g.lineTo(x, y + (x / 10 % 2) * 8); g.stroke(); } }]
  ].map(([bg, f]) => tex(128, 128, (g, w) => { g.fillStyle = bg; g.fillRect(0, 0, w, w); f(g, w); }, [1.6, 1.6]));

  /* ---------- materiallar ---------- */
  const M = {
    floor: std('#ffffff', { map: woodFloor, roughness: .55 }),
    floorSide: std('#4a2f1d'),
    wallIn: std('#ffffff', { map: wallpaper, roughness: .95 }),
    wallOut: std('#d9c7ad', { roughness: .9 }),
    trim: std('#e6d3b6', { roughness: .6 }),
    wood: std('#6a4128', { roughness: .6 }),
    darkWood: std('#3e2616', { roughness: .65 }),
    mantel: std('#5b3420', { roughness: .45 }),
    velvet: std('#ffffff', { map: velvetTex, roughness: .9 }),
    board: std('#ffffff', { map: board, roughness: .9 }),
    china: std('#f6f3ee', { roughness: .2 }),
    gold: std('#e8b84a', { metalness: .9, roughness: .25 }),
    frameRed: std('#c8102e', { roughness: .4 }),
    sprig: keep(new T.MeshStandardMaterial({ map: sprigTex, alphaTest: .38, alphaToCoverage: !lite, side: T.DoubleSide, roughness: .75 })),
    core: std('#0c2414', { roughness: 1 }),
    glass: keep(new T.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: night, emissiveIntensity: .9, roughness: .1, metalness: .2 })),
    curtain: std('#8f1424', { roughness: .85, side: T.DoubleSide }),
    knit: std('#ffffff', { map: knitTex, roughness: .95 }),
    cream: std('#f4ece0', { roughness: .95 }),
    bulb: keep(new T.MeshBasicMaterial({ color: '#fff3c4' }))
  };

  /* ---------- archa shoxchalari (instanced kartochkalar) ---------- */
  const sprigGeo = (() => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([0, -.5, 0, 1, -.5, 0, 1, .5, 0, 0, .5, 0, 0, 0, -.5, 1, 0, -.5, 1, 0, .5, 0, 0, .5], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return keep(g);
  })();
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
  // list: {x,y,z, yaw, droop, roll, L}
  const sprigs = (parent, list, shadow = !lite) => {
    const im = new T.InstancedMesh(sprigGeo, M.sprig, list.length);
    list.forEach((b, i) => {
      _e.set(b.roll, b.yaw, b.droop, 'YZX'); _q.setFromEuler(_e); _p.set(b.x, b.y, b.z); _s.set(b.L, b.L * .62, b.L * .62);
      im.setMatrixAt(i, _m.compose(_p, _q, _s)); const v = R(); im.setColorAt(i, _c.setRGB(.72 + v * .3, .82 + v * .25, .72 + R() * .2));
    });
    im.castShadow = shadow; im.receiveShadow = true; parent.add(im); return im;
  };
  const glowPoints = (parent, pos, cols, size, opacity = 1) => {
    const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    const p = new T.Points(g, keep(new T.PointsMaterial({ size, map: glowTex, vertexColors: true, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false })));
    parent.add(p); return p;
  };
  /* tabiiy archa: o'q atrofida qavatma-qavat shoxlar (pastdagilari sal egilgan, tepadagilari yuqoriga) */
  const makeFir = (parent, H, baseR, dens) => {
    const y0 = H * .1, top = H, env = y => baseR * Math.max(0, 1 - (y - y0) / (top - y0)) ** .95;
    const list = [], L = Math.max(8, Math.round(H * dens.levels));
    for (let i = 0; i < L; i++) {
      const t = i / (L - 1), y = y0 + t * (top - y0 - H * .04), r = env(y), n = Math.max(3, Math.round(r * dens.per));
      for (let j = 0; j < n; j++) {
        const a = j / n * Math.PI * 2 + i * 2.1 + R() * .5, droop = lerp(-.42, .32, t) + (R() - .5) * .22;
        const Lb = Math.max(H * .05, r * 1.05 / Math.cos(droop)) * (.88 + R() * .24);
        list.push({ x: 0, y: y - Lb * Math.sin(droop) * .9, z: 0, yaw: -a, droop, roll: R() * Math.PI, L: Lb });
      }
    }
    const nf = Math.round(list.length * dens.fill);                               // ichki to'ldiruvchi shoxchalar
    for (let i = 0; i < nf; i++) { const y = y0 + R() * (top - y0) * .95, r = env(y), a = R() * 6.283, r0 = r * (.15 + R() * .35), droop = (R() - .55) * .9;
      list.push({ x: Math.cos(a) * r0, y, z: Math.sin(a) * r0, yaw: -a, droop, roll: R() * Math.PI, L: Math.max(H * .04, r * (.55 + R() * .35)) }); }
    for (let i = 0; i < 4; i++) list.push({ x: 0, y: top - H * .09, z: 0, yaw: i * 1.57, droop: Math.PI / 2 - .12, roll: i * .8, L: H * .1 });   // uchi
    sprigs(parent, list);
    const core = mesh(new T.ConeGeometry(baseR * .55, top - y0, 10, 1, true), M.core, 0, y0 + (top - y0) / 2, 0, parent, false); core.material.side = T.DoubleSide;
    mesh(new T.CylinderGeometry(H * .025, H * .04, y0 + H * .06, 8), M.darkWood, 0, (y0 + H * .06) / 2, 0, parent);
    return { env, top, y0 };
  };

  /* ---------- xona: pol va ikki devor ---------- */
  const n = items.length, rows = api.rowsFor ? api.rowsFor(n) : 4;
  const Ht = Math.min(12.5, 5.4 + Math.max(0, rows - 4) * .7);          // rasm ko'paysa archa o'sadi
  const S = 6, WH = Math.max(7, Math.ceil(Ht + 1.2));                   // archa o'ssa shift ham ko'tariladi
  box(S * 2 + .6, .6, S * 2 + .6, [M.floorSide, M.floorSide, M.floor, M.floorSide, M.floorSide, M.floorSide], 0, -.3, 0, scene, false);
  const backG = new T.Group(), leftG = new T.Group(); scene.add(backG, leftG);
  box(S * 2 + .6, WH, .5, [M.wallOut, M.wallOut, M.wallOut, M.wallOut, M.wallIn, M.wallOut], 0, WH / 2, -S - .05, backG, false);
  box(S * 2 + 1.1, .28, .8, M.trim, -.25, WH + .14, -S - .05, backG, false);
  box(.5, WH, S * 2 + .6, [M.wallIn, M.wallOut, M.wallOut, M.wallOut, M.wallOut, M.wallOut], -S - .05, WH / 2, 0, leftG, false);
  box(.8, .28, S * 2 + .6, M.trim, -S - .05, WH + .14, 0, leftG, false);
  box(S * 2, .34, .08, M.trim, 0, .17, -S + .24, backG, false);
  box(.08, .34, S * 2, M.trim, -S + .24, .17, 0, leftG, false);
  box(S * 2, .1, .1, M.trim, 0, WH - .3, -S + .24, backG, false);                 // shift karnizi
  box(.1, .1, S * 2, M.trim, -S + .24, WH - .3, 0, leftG, false);

  /* ---------- xonaning qolgan devorlari, eshik, rasm, shift va qandil (faqat xonada yurishda) ---------- */
  const innerG = new T.Group(); scene.add(innerG);
  box(S * 2 + .6, WH, .5, [M.wallOut, M.wallOut, M.wallOut, M.wallOut, M.wallOut, M.wallIn], 0, WH / 2, S + .05, innerG, false);
  box(.5, WH, S * 2 + .6, [M.wallOut, M.wallIn, M.wallOut, M.wallOut, M.wallOut, M.wallOut], S + .05, WH / 2, 0, innerG, false);
  box(S * 2, .34, .08, M.trim, 0, .17, S - .24, innerG, false);
  box(.08, .34, S * 2, M.trim, S - .24, .17, 0, innerG, false);
  box(S * 2 + .6, .3, S * 2 + .6, std('#efe3cf', { roughness: 1 }), 0, WH + .15, 0, innerG, false);
  for (let i = -2; i <= 2; i++) box(.3, .28, S * 2, M.darkWood, i * 2.4, WH - .14, 0, innerG, false);
  {
    const dx = -3.2, dz = S - .2;                                   // eshik
    rbox(1.5, 3.0, .12, .03, M.mantel, dx, 1.5, dz, innerG, false);
    for (const [py, ph] of [[.85, 1.15], [2.2, .95]]) for (const px of [-.34, .34]) rbox(.5, ph, .05, .02, M.darkWood, dx + px, py, dz - .08, innerG, false);
    mesh(new T.SphereGeometry(.06, 12, 8), M.gold, dx + .55, 1.4, dz - .13, innerG, false);
    box(.14, 3.15, .22, M.trim, dx - .82, 1.575, dz, innerG, false); box(.14, 3.15, .22, M.trim, dx + .82, 1.575, dz, innerG, false); box(1.78, .14, .22, M.trim, dx, 3.07, dz, innerG, false);
    const paint = tex(320, 210, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f2b880'); gr.addColorStop(.55, '#c46a5a'); gr.addColorStop(1, '#5a3a5a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f1ec'; g.beginPath(); g.moveTo(0, h * .7); g.quadraticCurveTo(w * .5, h * .55, w, h * .72); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      for (let i = 0; i < 9; i++) { const x = 20 + i * 34 + R() * 10, hh = 40 + R() * 40, y = h * .72 + R() * 10; g.fillStyle = '#1f4a34'; g.beginPath(); g.moveTo(x, y - hh); g.lineTo(x + 14, y); g.lineTo(x - 14, y); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(x, y - hh); g.lineTo(x + 5, y - hh * .6); g.lineTo(x - 5, y - hh * .6); g.fill(); }
      g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(w * .8, h * .22, 14, 0, 6.3); g.fill(); });
    rbox(2.3, 1.6, .08, .03, M.gold, 2.2, 3.7, S - .26, innerG, false);
    const pn = mesh(new T.PlaneGeometry(2.1, 1.4), std('#ffffff', { map: paint, roughness: .8 }), 2.2, 3.7, S - .31, innerG, false); pn.rotation.y = Math.PI;
    const pend = new T.Group(); pend.position.set(.3, WH, .6); innerG.add(pend);           // qandil
    mesh(new T.CylinderGeometry(.012, .012, 1.4, 6), M.darkWood, 0, -.7, 0, pend, false);
    mesh(new T.LatheGeometry([new T.Vector2(.04, 0), new T.Vector2(.12, -.08), new T.Vector2(.36, -.3), new T.Vector2(.4, -.34)], 28), std('#c9a44a', { metalness: .8, roughness: .3, side: T.DoubleSide }), 0, -1.4, 0, pend, false);
    mesh(new T.SphereGeometry(.1, 14, 10), M.bulb, 0, -1.62, 0, pend, false);
    const pl = new T.PointLight('#ffd49a', 16, 16, 1.5); pl.position.set(0, -1.75, 0); pend.add(pl);
    const pg = new T.Sprite(keep(new T.SpriteMaterial({ map: glowTex, color: '#ffd49a', blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .7 }))); pg.position.set(0, -1.62, 0); pg.scale.setScalar(1.1); pend.add(pg);
  }

  /* ---------- oyna: tungi qorli manzara, pardalar ---------- */
  const wx = 3.4, wy = 3.8, ww = 3.0, wh = 3.2, wz = -S + .21;
  box(ww, wh, .04, M.glass, wx, wy, wz, backG, false);
  const fr = .16;
  box(ww + fr * 2, fr, .22, M.trim, wx, wy + wh / 2 + fr / 2, wz + .06, backG);
  box(ww + fr * 2, fr, .22, M.trim, wx, wy - wh / 2 - fr / 2, wz + .06, backG);
  box(fr, wh, .22, M.trim, wx - ww / 2 - fr / 2, wy, wz + .06, backG);
  box(fr, wh, .22, M.trim, wx + ww / 2 + fr / 2, wy, wz + .06, backG);
  box(.08, wh, .12, M.trim, wx, wy, wz + .05, backG);
  box(ww, .08, .12, M.trim, wx, wy + .25, wz + .05, backG);
  rbox(ww + .7, .14, .6, .04, M.trim, wx, wy - wh / 2 - .24, wz + .26, backG);
  // pardalar (to'lqinli mato) va oltin karniz
  const curtainGeo = (w, h) => { const g = new T.PlaneGeometry(w, h, 28, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), yy = p.getY(i); p.setZ(i, Math.sin((x / w) * Math.PI * 7) * .09 * (1 + (h / 2 - yy) / h * .4)); } g.computeVertexNormals(); return g; };
  for (const s of [-1, 1]) { const c = mesh(curtainGeo(1.1, wh + 1.5), M.curtain, wx + s * (ww / 2 + .55), wy - .35 + .0, wz + .32, backG); c.castShadow = false; }
  const rod = mesh(new T.CylinderGeometry(.05, .05, ww + 2.8, 10), M.gold, wx, wy + wh / 2 + .5, wz + .36, backG, false); rod.rotation.z = Math.PI / 2;
  // gulchambar (devorda, oyna chap tomonida)
  {
    const cx0 = .2, cy0 = 4.6, z0 = -S + .38, list = [], Rw = .62;
    for (let i = 0; i < (lite ? 40 : 70); i++) { const a = i / (lite ? 40 : 70) * 6.283 + R() * .1; list.push({ x: cx0 + Math.cos(a) * Rw, y: cy0 + Math.sin(a) * Rw, z: z0 + R() * .1, yaw: Math.PI / 2 + (R() - .5) * .6, droop: a + Math.PI / 2 + (R() - .5) * .8, roll: R() * 3, L: .42 + R() * .15 }); }
    sprigs(backG, list, false);
    const bm = std('#c41e2a', { roughness: .4 });
    for (const s of [-1, 1]) { const b = mesh(new T.TorusGeometry(.13, .045, 8, 18), bm, cx0 + s * .12, cy0 - Rw + .02, z0 + .18, backG, false); b.scale.set(1, .7, 1); b.rotation.z = s * .5; }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .3; mesh(new T.SphereGeometry(.07, 12, 8), i % 2 ? M.gold : bm, cx0 + Math.cos(a) * Rw, cy0 + Math.sin(a) * Rw, z0 + .2, backG, false); }
  }

  /* ---------- kamin: ravoqli o'choq, jonli olov, paypoqlar, gulchambar ---------- */
  const fz = -1.1;
  const fpG = new T.Group(); fpG.position.set(-S + .2, 0, fz); fpG.rotation.y = Math.PI / 2; leftG.add(fpG);
  const fxG = new T.Group(); fxG.position.copy(fpG.position); fxG.rotation.copy(fpG.rotation); scene.add(fxG);   // olov effektlari (shaffoflashmaydi)
  const FW = 4.4, FD = 1.35, FH = 2.7, OW = 1.05, OS = 1.2;   // eni, chuqurligi, balandligi, ravoq radiusi, ravoq boshlanishi
  {
    const sh = new T.Shape();
    sh.moveTo(-FW / 2, 0); sh.lineTo(-OW, 0); sh.lineTo(-OW, OS); sh.absarc(0, OS, OW, Math.PI, 0, true); sh.lineTo(OW, 0); sh.lineTo(FW / 2, 0); sh.lineTo(FW / 2, FH); sh.lineTo(-FW / 2, FH); sh.lineTo(-FW / 2, 0);
    const fg = new T.ExtrudeGeometry(sh, { depth: FD, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2, curveSegments: 28 });
    mesh(fg, std('#ffffff', { map: rep(stoneBase, .42, .42), roughness: .9 }), 0, 0, 0, fpG);
    // ravoq atrofidagi tosh hoshiya
    const arch = new T.Shape(); arch.moveTo(-OW - .22, 0); arch.lineTo(-OW - .22, OS); arch.absarc(0, OS, OW + .22, Math.PI, 0, true); arch.lineTo(OW + .22, 0); arch.lineTo(OW, 0); arch.lineTo(OW, OS); arch.absarc(0, OS, OW, 0, Math.PI, false); arch.lineTo(-OW, 0); arch.lineTo(-OW - .22, 0);
    mesh(new T.ExtrudeGeometry(arch, { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 28 }), std('#ffffff', { map: rep(stoneBase, .8, .8), color: '#efe2cc', roughness: .85 }), 0, 0, FD, fpG);
    // o'choq ichi: g'isht va olov nuri
    const back = mesh(new T.PlaneGeometry(OW * 2, OS + OW), std('#ffffff', { map: brickTex, emissive: '#ffffff', emissiveMap: fireGlow, emissiveIntensity: 1.1, roughness: 1 }), 0, (OS + OW) / 2, .06, fpG, false);
    tickers.push(t => { back.material.emissiveIntensity = .95 + Math.sin(t * 9) * .12 + Math.sin(t * 5.3) * .08; });
    mesh(new T.BoxGeometry(OW * 2, .04, FD), std('#1a0d08', { roughness: 1 }), 0, .02, FD / 2, fpG, false);
    // o'choq oldi tosh supa
    rbox(FW + .5, .22, 1.0, .05, std('#ffffff', { map: rep(stoneBase, .5, .5), color: '#e9dcc6', roughness: .8 }), 0, .11, FD + .45, fpG);
    // tokcha (qalin yog'och)
    rbox(FW + .55, .3, FD + .45, .06, M.mantel, 0, FH + .15, (FD + .45) / 2, fpG);
    // yuqori mo'ri
    box(FW - .7, WH - FH - .3, 1.05, std('#ffffff', { map: rep(stoneBase, 1.2, 1.4), roughness: .9 }), 0, FH + .3 + (WH - FH - .3) / 2, .52, fpG);
    // lavha
    rbox(2.1, 1.35, .08, .03, M.darkWood, 0, 4.6, 1.08, fpG);
    mesh(new T.PlaneGeometry(1.9, 1.15), M.board, 0, 4.6, 1.13, fpG, false);
    // o'tinlar va cho'g'
    const bark = std('#4a2a17', { roughness: 1 });
    const logEnd = std('#2a1408', { emissive: '#ff5a10', emissiveIntensity: .6 });
    for (let i = 0; i < 3; i++) { const lg = mesh(new T.CylinderGeometry(.13, .14, 1.5, 10), [bark, logEnd, logEnd], (i - 1) * .12, .17 + (i === 1 ? .2 : 0), .55 + (i - 1) * .18, fpG); lg.rotation.z = Math.PI / 2 + (i - 1) * .12; lg.rotation.y = (i - 1) * .3; }
    const emb = mesh(new T.BoxGeometry(1.5, .07, .7), std('#000000', { emissive: '#ffffff', emissiveMap: embersTex, emissiveIntensity: 1.3 }), 0, .05, .6, fpG, false);
    tickers.push(t => { emb.material.emissiveIntensity = 1.1 + Math.sin(t * 3.1) * .25; });
  }
  // jonli olov: ko'tarilib so'nuvchi alanga zarralari
  const flameMats = [], flames = [];
  for (let i = 0; i < (lite ? 22 : 40); i++) {
    const m = keep(new T.SpriteMaterial({ map: flameTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: '#ffb347' })); flameMats.push(m);
    const s = new T.Sprite(m); fxG.add(s);
    flames.push({ s, life: .5 + R() * .7, age: R(), x: (R() - .5) * 1.1, z: .45 + R() * .35, w: .35 + R() * .3, h: .7 + R() * .6, sp: .9 + R() * .6 });
  }
  const fireCore = new T.Sprite(keep(new T.SpriteMaterial({ map: glowTex, color: '#ff8a2a', blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 })));
  fireCore.position.set(0, .55, .9); fireCore.scale.set(2.6, 1.6, 1); fxG.add(fireCore);
  const sparks = []; for (let i = 0; i < (lite ? 10 : 22); i++) { const s = new T.Sprite(keep(new T.SpriteMaterial({ map: glowTex, color: '#ffcf6b', blending: T.AdditiveBlending, depthWrite: false, transparent: true }))); s.scale.setScalar(.06); fxG.add(s); sparks.push({ s, age: R() * 2, life: 1 + R() * 1.2, x: 0, vx: 0 }); }
  tickers.push((t, dt) => {
    for (const f of flames) {
      f.age += dt * f.sp; if (f.age > f.life) { f.age = 0; f.x = (R() - .5) * 1.1; }
      const k = f.age / f.life, s = Math.sin(Math.PI * Math.min(1, k * 1.4));
      f.s.position.set(f.x * (1 - k * .5) + Math.sin(t * 7 + f.z * 20) * .05, .25 + k * 1.05, f.z);
      f.s.scale.set(f.w * (1 - k * .55), f.h * (1 - k * .25), 1); f.s.material.opacity = s * .85;
      f.s.material.color.setRGB(1, lerp(.85, .38, k), lerp(.45, .08, k));
    }
    for (const p of sparks) { p.age += dt; if (p.age > p.life) { p.age = 0; p.x = (R() - .5) * .8; p.vx = (R() - .5) * .3; }
      const k = p.age / p.life; p.s.position.set(p.x + p.vx * k, .4 + k * 2.0, .7 + Math.sin(k * 9) * .05); p.s.material.opacity = (1 - k) * (Math.sin(t * 30 + p.x * 50) > -.3 ? 1 : .2); }
    fireCore.material.opacity = .65 + Math.sin(t * 11) * .1;
  });
  const fireL = new T.PointLight('#ff8a35', 32, 16, 1.5); fireL.position.set(0, .9, FD + .9); fxG.add(fireL);
  if (!lite) { fireL.castShadow = true; fireL.shadow.mapSize.set(512, 512); fireL.shadow.bias = -.004; }
  tickers.push(t => { fireL.intensity = 28 + Math.sin(t * 13) * 5 + Math.sin(t * 7.3) * 4; });
  // tokchadagi gulchambar: tabiiy shoxchalar, sharlar va chiroqlar
  {
    const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30, x = -FW / 2 - .1 + t * (FW + .2); pts.push(new T.Vector3(x, FH + .05 - Math.sin(t * Math.PI * 2) ** 2 * .32 - .05, FD + .5)); }
    const cv = new T.CatmullRomCurve3(pts), list = [], nS = lite ? 70 : 130;
    for (let i = 0; i < nS; i++) { const p = cv.getPoint(i / nS); list.push({ x: p.x, y: p.y + (R() - .5) * .08, z: p.z + (R() - .5) * .1, yaw: Math.PI / 2 + (R() - .5) * 2.2, droop: (R() - .5) * 1.6, roll: R() * 3, L: .32 + R() * .14 }); }
    // tokcha ustida yotgan qismi
    for (let i = 0; i < (lite ? 30 : 60); i++) { const x = -FW / 2 + R() * FW; list.push({ x, y: FH + .33, z: FD + .25 + (R() - .5) * .2, yaw: (R() < .5 ? 0 : Math.PI) + (R() - .5) * .6, droop: (R() - .5) * .3, roll: R() * .4, L: .35 + R() * .2 }); }
    sprigs(fpG, list, false);
    const red = std('#c81d25', { metalness: .55, roughness: .2 });
    for (let i = 0; i < 12; i++) { const p = cv.getPoint((i + .5) / 12); mesh(new T.SphereGeometry(.075, 14, 10), i % 3 === 1 ? M.gold : red, p.x, p.y - .06, p.z + .1, fpG, false); }
    const lp = [], lc = []; for (let i = 0; i <= 34; i++) { const p = cv.getPoint(i / 34); lp.push(p.x, p.y + .03, p.z + .14); lc.push(1, .85, .5); }
    const gl = glowPoints(fxG, lp, lc, .32);
    tickers.push(t => { gl.material.opacity = .8 + Math.sin(t * 2.4) * .2; });
    // paypoqlar
    const sock = new T.Shape(); sock.moveTo(-.2, 0); sock.lineTo(.2, 0); sock.lineTo(.2, -.58); sock.quadraticCurveTo(.22, -.68, .38, -.7); sock.quadraticCurveTo(.54, -.74, .52, -.86);
    sock.quadraticCurveTo(.48, -.97, .28, -.96); sock.lineTo(-.02, -.96); sock.quadraticCurveTo(-.22, -.94, -.2, -.72); sock.lineTo(-.2, 0);
    const sg = new T.ExtrudeGeometry(sock, { depth: .12, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 3, curveSegments: 10 });
    const sockM = std('#ffffff', { map: rep(knitTex, 2.2, 2.2), roughness: .95 });
    for (const [sx, mir] of [[-1.55, 1], [1.55, -1]]) {
      const sk = mesh(sg, sockM, sx, FH - .12, FD + .55, fpG); sk.scale.x = mir;
      rbox(.52, .2, .24, .06, M.cream, sx + mir * .02, FH - .06, FD + .61, fpG);
    }
    // tokcha ustidagi mitti archalar va shamlar
    for (const sx of [-1.75, 1.75]) { const g = new T.Group(); g.position.set(sx, FH + .3, FD - .1); fpG.add(g); makeFir(g, .85, .3, { levels: 16, per: 9, fill: .3 });
      const pot = mesh(new T.CylinderGeometry(.16, .12, .18, 14), std('#b3263a', { roughness: .5 }), 0, .02, 0, g); pot.position.y = .02; }
    const candleM = std('#f3ead8', { roughness: .6 }), cps = [], ccs = [];
    for (const [cx, ch] of [[-.45, .42], [-.22, .3], [.3, .36]]) { mesh(new T.CylinderGeometry(.07, .07, ch, 14), candleM, cx, FH + .3 + ch / 2, FD - .05, fpG);
      const fl = new T.Sprite(keep(new T.SpriteMaterial({ map: flameTex, color: '#ffc46b', blending: T.AdditiveBlending, depthWrite: false, transparent: true }))); fl.position.set(cx, FH + .3 + ch + .08, FD - .05); fl.scale.set(.09, .18, 1); fxG.add(fl);
      tickers.push(t => { fl.scale.y = .17 + Math.sin(t * 14 + cx * 9) * .025; });
      cps.push(cx, FH + .3 + ch + .08, FD - .05); ccs.push(1, .7, .35); }
    glowPoints(fxG, cps, ccs, .6, .8);
  }

  /* ---------- kreslo, gilam, stolcha, savat ---------- */
  mesh(new T.CylinderGeometry(2.4, 2.4, .03, 56), std('#ffffff', {
    map: tex(512, 512, (g, w) => { const cols = ['#c9a77c', '#8f2230', '#e9d8b8', '#8f2230', '#c9a77c', '#e9d8b8', '#8f2230']; cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - i * 34, 0, 6.3); g.fill(); });
      for (let i = 0; i < 3000; i++) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(R() * w, R() * w, 2, 2); } }), roughness: 1
  }), -.6, .015, 1.7, scene, false);
  const chair = new T.Group(); chair.position.set(-1.1, 0, 2.1); chair.rotation.y = -Math.PI * .78; scene.add(chair);
  rbox(1.75, .42, 1.55, .1, M.velvet, 0, .36, 0, chair);
  rbox(1.45, .26, 1.3, .12, M.velvet, 0, .68, .08, chair);
  const backC = rbox(1.75, 1.7, .42, .14, M.velvet, 0, 1.3, -.6, chair); backC.rotation.x = -.12;
  rbox(.34, .6, 1.55, .14, M.velvet, -.84, .82, 0, chair);
  rbox(.34, .6, 1.55, .14, M.velvet, .84, .82, 0, chair);
  for (const [lx, lz] of [[-.72, -.62], [.72, -.62], [-.72, .62], [.72, .62]]) mesh(new T.CylinderGeometry(.055, .035, .2, 10), M.darkWood, lx, .1, lz, chair);
  // kreslo ustidagi to'qima yopinchiq
  const throwG = rboxGeo(.7, .06, 1.2, .03); const th = mesh(throwG, std('#ffffff', { map: rep(knitTex, 1.5, 1.5), color: '#f3d9c0' }), .45, .82, .15, chair); th.rotation.z = -.15;
  const table = new T.Group(); table.position.set(.9, 0, 3.0); scene.add(table);
  mesh(new T.CylinderGeometry(.55, .55, .07, 32), M.mantel, 0, 1.02, 0, table);
  mesh(new T.LatheGeometry([new T.Vector2(.05, 0), new T.Vector2(.07, .2), new T.Vector2(.04, .5), new T.Vector2(.07, .8), new T.Vector2(.05, 1)], 16), M.darkWood, 0, 0, 0, table);
  mesh(new T.CylinderGeometry(.3, .36, .05, 24), M.darkWood, 0, .03, 0, table);
  const cupGeo = new T.LatheGeometry([new T.Vector2(0, 0), new T.Vector2(.06, 0), new T.Vector2(.075, .02), new T.Vector2(.09, .12), new T.Vector2(.095, .14), new T.Vector2(.088, .14), new T.Vector2(.082, .03)], 20);
  const teaM = keep(new T.MeshStandardMaterial({ color: '#7a3a12', roughness: .1 }));
  for (const [px, pz] of [[-.2, -.1], [.18, .14]]) {
    mesh(new T.CylinderGeometry(.16, .14, .02, 24), M.china, px, 1.065, pz, table);
    mesh(cupGeo, M.china, px, 1.075, pz, table);
    mesh(new T.CircleGeometry(.08, 18), teaM, px, 1.19, pz, table, false).rotation.x = -Math.PI / 2;
  }
  const bask = mesh(new T.LatheGeometry([new T.Vector2(.5, 0), new T.Vector2(.6, .1), new T.Vector2(.66, .5), new T.Vector2(.62, .55)], 20), std('#b48a52', { side: T.DoubleSide, roughness: 1 }), -3.9, 0, 1.6);
  bask.castShadow = true;
  for (let i = 0; i < 5; i++) { const l = mesh(new T.CylinderGeometry(.1, .11, 1.1, 10), [std('#5a3519'), std('#c49a6c'), std('#c49a6c')], -3.9 + (i - 2) * .16, .5 + (i % 2) * .14, 1.6 + (R() - .5) * .2); l.rotation.z = Math.PI / 2 - .25; }

  /* ---------- archa ---------- */
  const tx = 2.2, tz = -2.0, baseR = Math.min(3.2, 1.7 + Ht * .15);
  const tree = new T.Group(); tree.position.set(tx, 0, tz); scene.add(tree);
  mesh(new T.CylinderGeometry(1.1, 1.3, .1, 32), std('#a01b2b', { roughness: .9 }), 0, .05, 0, tree);      // archa osti mato
  const dens = lite ? { levels: 6.5, per: 6.5, fill: .45 } : { levels: 9.5, per: 8.5, fill: .7 };
  const fir = makeFir(tree, Ht, baseR, dens), env = fir.env, topY = fir.top, y0 = fir.y0;
  // rang-barang yaltiroq sharlar
  const ballCols = ['#c81d25', '#e0a526', '#8e3bbf', '#2f6fd6', '#1fa3a3', '#e0559a', '#d23b1f', '#f0c040'];
  const nB = Math.round((lite ? 40 : 60) + Ht * (lite ? 10 : 18));
  const balls = new T.InstancedMesh(keep(new T.SphereGeometry(.15, 20, 14)), keep(new T.MeshPhysicalMaterial({ color: '#ffffff', metalness: .55, roughness: .16, clearcoat: lite ? 0 : 1, clearcoatRoughness: .1 })), nB);
  const ballPos = [];
  for (let i = 0; i < nB; i++) {
    const y = y0 + .3 + R() * (topY - y0 - .9), a = R() * 6.283, r = env(y) * (.86 + R() * .12), sc = .65 + R() * .7 * Math.min(1, env(y) / 1.2 + .3);
    _p.set(Math.cos(a) * r, y - .1, Math.sin(a) * r); ballPos.push(_p.clone());
    balls.setMatrixAt(i, _m.compose(_p, _q.identity(), _s.setScalar(sc))); balls.setColorAt(i, _c.set(ballCols[i % ballCols.length]));
  }
  balls.castShadow = !lite; tree.add(balls);
  // chiroqchalar: iliq nurli nuqtalar (archa bo'ylab)
  const nL = Math.round((lite ? 120 : 220) + Ht * (lite ? 20 : 40)), lp = [], lc = [], lp2 = [], lc2 = [];
  for (let i = 0; i < nL; i++) {
    const t = i / nL, y = y0 + .25 + t * (topY - y0 - .6), a = t * Math.PI * 2 * (6 + Ht * .9) + R() * .4, r = env(y) * (.92 + R() * .1);
    const warm = R() < .8, col = warm ? [1, .78, .42] : [[1, .35, .3], [.4, .7, 1], [.5, 1, .6], [1, .5, .9]][i % 4];
    (i % 2 ? lp : lp2).push(Math.cos(a) * r, y, Math.sin(a) * r); (i % 2 ? lc : lc2).push(...col);
  }
  const lightsA = glowPoints(tree, lp, lc, lite ? .5 : .46), lightsB = glowPoints(tree, lp2, lc2, lite ? .5 : .46);
  const cores = new T.InstancedMesh(keep(new T.SphereGeometry(.028, 6, 4)), M.bulb, (lp.length + lp2.length) / 3);
  [...lp, ...lp2].forEach((v, i, arr) => { if (i % 3 === 0) cores.setMatrixAt(i / 3, _m.compose(_p.set(arr[i], arr[i + 1], arr[i + 2]), _q.identity(), _s.setScalar(1))); });
  tree.add(cores);
  tickers.push(t => { lightsA.material.opacity = .65 + Math.sin(t * 2.2) * .35; lightsB.material.opacity = .65 + Math.sin(t * 2.2 + Math.PI) * .35; });
  // sakkiz qirrali yulduz va uning nuri
  const sh = new T.Shape();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + Math.PI / 2, r0 = i % 2 ? .14 : (i % 4 === 0 ? .5 : .32); i ? sh.lineTo(Math.cos(a) * r0, Math.sin(a) * r0) : sh.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); }
  const starM = keep(new T.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb627', emissiveIntensity: 1.6, metalness: .5, roughness: .25 }));
  const starG = new T.ExtrudeGeometry(sh, { depth: .08, bevelEnabled: true, bevelSize: .03, bevelThickness: .04, bevelSegments: 2 }); starG.center();
  const star = mesh(starG, starM, 0, topY + .28, 0, tree, false);
  const starGlow = new T.Sprite(keep(new T.SpriteMaterial({ map: glowTex, color: '#ffd27a', blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .9 })));
  starGlow.position.set(0, topY + .28, 0); starGlow.scale.setScalar(2.2); tree.add(starGlow);
  const starL = new T.PointLight('#ffd27a', 8, 7, 2); starL.position.set(0, topY + .2, .5); tree.add(starL);
  const treeL = new T.PointLight('#ffc86a', 10, Ht * 1.6, 1.6); treeL.position.set(0, Ht * .45, baseR + .6); tree.add(treeL);
  tickers.push(t => { star.rotation.y = Math.sin(t * .8) * .45; starM.emissiveIntensity = 1.4 + Math.sin(t * 3) * .35; starGlow.scale.setScalar(2.1 + Math.sin(t * 3) * .25); });

  /* ---------- rasm va video ramkalari ---------- */
  const loader = new T.TextureLoader();
  const frames = [], framePos = [], fs = Math.min(1.25, .82 + Ht * .03);
  const frameGeo = keep(rboxGeo(fs + .16, fs + .16, .06, .025)), photoGeo = keep(new T.PlaneGeometry(fs, fs));
  const playTex = tex(128, 128, (g) => { g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(64, 64, 60, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(48, 36); g.lineTo(96, 64); g.lineTo(48, 92); g.fill(); });
  const playM = keep(new T.MeshBasicMaterial({ map: playTex, transparent: true }));
  const cover = (t, w, h) => { const a = w / h; t.repeat.set(a > 1 ? 1 / a : 1, a > 1 ? 1 : a); t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2); };
  let playing = 0;
  /* ramkalar qavatma-qavat: ko'pi xona tomonga (kameraga) qaraydi, qolgani archa ortida */
  const slots = [];
  {
    const front = Math.atan2(Math.cos(Math.PI * .26), Math.sin(Math.PI * .26));
    const yTop = topY - 1.1, yBot = y0 + .55 + fs * .5, L = Math.max(2, Math.floor((yTop - yBot) / (fs * 1.15)) + 1);
    const lv = []; for (let j = 0; j < L; j++) { const y = L === 1 ? yTop : yTop - j * (yTop - yBot) / (L - 1); lv.push({ y, R: env(y) * .93 + .1 }); }
    const cap = lv.map(l => Math.max(1, Math.floor(2 * Math.PI * l.R / (fs * 1.2))));
    const capAll = cap.reduce((x, y) => x + y, 0) || 1;
    const want = cap.map(c => Math.min(c, Math.round(n * c / capAll)));
    let sum = want.reduce((x, y) => x + y, 0);
    for (let q = 0; sum < n && q < 9999; q++) { const j2 = (want.length - 1) - (q % want.length); if (want[j2] < cap[j2]) { want[j2]++; sum++; } }
    for (let q = 0; sum > n && q < 9999; q++) { const j2 = q % want.length; if (want[j2] > 0) { want[j2]--; sum--; } }
    lv.forEach((l, j2) => {
      const m = want[j2], step = (fs * 1.2) / l.R, full = m >= cap[j2];
      for (let q = 0; q < m; q++) { const a = front + (full ? q * 2 * Math.PI / m : (q - (m - 1) / 2) * step) + (j2 % 2 ? step / 2 : 0); slots.push({ y: l.y, a, R: l.R }); }
    });
    const off = p => Math.abs(Math.atan2(Math.sin(p.a - front), Math.cos(p.a - front)));
    slots.sort((p, q) => off(p) - off(q) || q.y - p.y);
  }
  const slope = baseR / (topY - y0);
  items.forEach((it, i) => {
    const sl = slots[i] || { y: y0 + .9 + R() * (topY - 2), a: R() * 6.28, R: 1 }, y = sl.y, a = sl.a, r = sl.R;
    const g = new T.Group(); g.position.set(tx + Math.cos(a) * r, y, tz + Math.sin(a) * r);
    g.lookAt(tx + Math.cos(a) * (r + 5), y + 5 * slope * .55, tz + Math.sin(a) * (r + 5));
    g.rotateZ((R() - .5) * .22);
    scene.add(g); framePos.push(g.position);
    mesh(frameGeo, i % 3 === 1 ? M.frameRed : M.gold, 0, 0, 0, g);
    const pm = keep(new T.MeshBasicMaterial({ color: '#f3ece2' }));
    const p = mesh(photoGeo, pm, 0, 0, .036, g, false); p.userData.item = it;
    frames.push(p);
    if (it.tur === 'video') {
      const v = document.createElement('video');
      v.src = it.url; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.crossOrigin = 'anonymous';
      const vt = keep(new T.VideoTexture(v)); vt.colorSpace = T.SRGBColorSpace;
      v.addEventListener('loadedmetadata', () => { cover(vt, v.videoWidth || 1, v.videoHeight || 1); pm.map = vt; pm.color.set('#ffffff'); pm.needsUpdate = true; });
      if (playing < (lite ? 3 : 6)) { playing++; v.play().catch(() => {}); } else v.currentTime = .1;
      videos.push(v);
      const pl = mesh(keep(new T.PlaneGeometry(fs * .32, fs * .32)), playM, fs * .28, -fs * .28, .046, g, false); pl.userData.item = it; frames.push(pl);
    } else {
      loader.load(it.url, tt => { keep(tt); tt.colorSpace = T.SRGBColorSpace; const im = tt.image; cover(tt, im.width || 1, im.height || 1); pm.map = tt; pm.color.set('#ffffff'); pm.needsUpdate = true; });
    }
    // qizil lenta bant
    const bow = mesh(new T.TorusGeometry(.07, .025, 6, 14), M.frameRed, -.08, fs / 2 + .1, .03, g, false); bow.rotation.z = .5;
    const bow2 = mesh(new T.TorusGeometry(.07, .025, 6, 14), M.frameRed, .08, fs / 2 + .1, .03, g, false); bow2.rotation.z = -.5;
  });

  /* ---------- idish-tovoq o'yinchoqlar (archada) ---------- */
  const paxta = tex(256, 128, (g, w, h) => {
    g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c99a2e'; g.fillRect(0, 0, w, 9);                      // tilla hoshiya (tepada)
    g.fillStyle = '#1f4fa8';
    for (let x = 16; x < w; x += 42) { const y = 64;                      // paxta guli naqshi
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 9, 5.5, a, 0, 6.3); g.fill(); }
      g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); g.beginPath(); g.arc(x + 21, 34, 3, 0, 6.3); g.fill(); g.beginPath(); g.arc(x + 21, 96, 3, 0, 6.3); g.fill(); }
    g.fillRect(0, 18, w, 3); g.fillRect(0, h - 14, w, 3);
  });
  const ceram = std('#ffffff', { map: paxta, roughness: .18, metalness: 0 });
  const castIron = std('#2c2a28', { roughness: .45, metalness: .6 });
  const steel = std('#d9dde3', { roughness: .18, metalness: 1 });
  const V2 = (x, y) => new T.Vector2(x, y);
  const G = {
    piyola: keep(new T.LatheGeometry([V2(0, 0), V2(.045, 0), V2(.05, .014), V2(.1, .055), V2(.135, .118), V2(.126, .121), V2(.094, .066), V2(.04, .03), V2(0, .03)], 24)),
    likopcha: keep(new T.LatheGeometry([V2(0, 0), V2(.11, 0), V2(.12, .012), V2(.2, .03), V2(.215, .038), V2(.205, .044), V2(.118, .02), V2(0, .018)], 28)),
    choynak: keep(new T.LatheGeometry([V2(0, 0), V2(.08, 0), V2(.12, .045), V2(.145, .11), V2(.13, .18), V2(.08, .215), V2(.07, .222), V2(0, .222)], 24)),
    qopqoq: keep(new T.LatheGeometry([V2(0, .05), V2(.02, .05), V2(.018, .034), V2(.07, .012), V2(.075, 0), V2(0, 0)], 18)),
    qozon: keep(new T.LatheGeometry([V2(0, 0), V2(.1, 0), V2(.15, .05), V2(.165, .13), V2(.18, .145), V2(.172, .15), V2(.152, .14), V2(.14, .055), V2(.09, .012), V2(0, .012)], 26)),
    jumrak: keep(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(.12, .07, 0), new T.Vector3(.2, .1, 0), new T.Vector3(.25, .19, 0), new T.Vector3(.28, .22, 0)]), 12, .02, 8)),
    dasta: keep(new T.TorusGeometry(.065, .014, 8, 16, Math.PI * 1.15)),
    quloq: keep(new T.TorusGeometry(.035, .012, 6, 12)),
    knob: keep(new T.SphereGeometry(.018, 10, 8)),
    qoshiqBosh: keep(new T.SphereGeometry(.05, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
    qoshiqDasta: keep(new T.CylinderGeometry(.012, .016, .26, 8)),
    ilgak: keep(new T.CylinderGeometry(.006, .006, .16, 4))
  };
  const ware = (kind, parent) => {                 // bitta idish (guruh)
    const g = new T.Group(); parent.add(g); const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !lite; g.add(m); return m; };
    if (kind === 'piyola') { add(G.piyola, ceram, 0, -.06); }
    else if (kind === 'likopcha') { const p = add(G.likopcha, ceram, 0, 0, -.02); p.rotation.x = Math.PI / 2; }
    else if (kind === 'choynak') { add(G.choynak, ceram, 0, -.12); add(G.qopqoq, ceram, 0, .1); add(G.knob, M.gold, 0, .155); add(G.jumrak, ceram, 0, -.12); const d = add(G.dasta, ceram, -.135, -.01); d.rotation.z = Math.PI * .43; }
    else if (kind === 'qozon') { add(G.qozon, castIron, 0, -.08); for (const s of [-1, 1]) add(G.quloq, castIron, s * .18, .05).rotation.y = Math.PI / 2; }
    else { const b = add(G.qoshiqBosh, steel, 0, -.12); b.scale.set(.8, .35, 1.25); add(G.qoshiqDasta, steel, 0, .02, -.02).rotation.x = .1; }
    return g;
  };
  const clickables = [];                             // bosiladigan narsalar
  const markClick = (root, entry) => { root.traverse(o => { if (o.isMesh) { o.userData.click = entry; clickables.push(o); } }); };
  const kinds = ['choynak', 'piyola', 'likopcha', 'qozon', 'qoshiq'];
  const nO = Math.round((lite ? 12 : 18) + Ht * (lite ? 1.5 : 2.6)), placed = [];
  for (let i = 0, tries = 0; i < nO && tries < nO * 25; tries++) {
    const y = y0 + .55 + R() * (topY - y0 - 1.3), a = R() * 6.283, r = env(y) * .9 + .06;
    const p = new T.Vector3(tx + Math.cos(a) * r, y, tz + Math.sin(a) * r);
    if (framePos.some(q => q.distanceTo(p) < fs * .78) || placed.some(q => q.distanceTo(p) < .42)) continue;
    placed.push(p);
    const hold = new T.Group(); hold.position.copy(p); hold.lookAt(tx + Math.cos(a) * (r + 3), y, tz + Math.sin(a) * (r + 3)); scene.add(hold);
    const kind = kinds[i % kinds.length], w = ware(kind, hold); w.scale.setScalar(.9 + R() * .45); w.rotation.z = (R() - .5) * .25;
    const hk = new T.Mesh(G.ilgak, M.gold); hk.position.y = .14; hold.add(hk);
    const entry = { kind: 'orn', root: hold, phase: R() * 6.28, kick: 0 }; markClick(hold, entry);
    tickers.push((t, dt) => { entry.kick = Math.max(0, entry.kick - dt * .9); hold.rotation.z = Math.sin(t * 1.3 + entry.phase) * .05 + entry.kick * Math.sin(t * 11) * .45; });
    i++;
  }

  /* ---------- archa ostidagi sovg'alar (bosilsa tabrik chiqadi) ---------- */
  const ribbonCols = ['#e8c46a', '#f4ece0', '#c81d25', '#e8c46a', '#d8dce6'];
  const boxNames = (api.qutilar && api.qutilar.length) ? api.qutilar : ['Choynak', 'Qozon', 'Piyola', 'Tova', 'Likopcha', 'Kosa'];
  const tagTex = boxNames.map(nm => tex(256, 96, (g, w, h) => { g.fillStyle = '#fff8ee'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 40); g.fill(); g.strokeStyle = '#c99a2e'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#7a0a11'; g.font = '800 46px Manrope, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm, w / 2, h / 2 + 2); }));
  const nG = Math.min(18, 7 + Math.floor(rows * .8));
  for (let i = 0; i < nG; i++) {
    const w = .5 + R() * .45, h = .34 + R() * .45, d = .48 + R() * .4;
    const a = -Math.PI * .15 + (i / nG) * Math.PI * 1.4 + (R() - .5) * .3, rr0 = baseR * .95 + .25 + R() * .8;
    const gg = new T.Group(); gg.position.set(tx + Math.cos(a) * rr0, 0, tz + Math.sin(a) * rr0); gg.rotation.y = R() * 3; scene.add(gg);
    const pi = i % papers.length, rm = std(ribbonCols[pi], { metalness: .45, roughness: .3 });
    rbox(w, h, d, .03, std('#ffffff', { map: papers[pi], roughness: .55 }), 0, h / 2, 0, gg);
    box(w + .012, h + .012, .07, rm, 0, h / 2, 0, gg, false);
    box(.07, h + .012, d + .012, rm, 0, h / 2, 0, gg, false);
    const bow = new T.TorusGeometry(.1, .032, 8, 16);
    const b1 = mesh(bow, rm, -.08, h + .06, 0, gg); b1.rotation.set(0, Math.PI / 2, .6); b1.scale.set(1, .8, 1);
    const b2 = mesh(bow, rm, .08, h + .06, 0, gg); b2.rotation.set(0, Math.PI / 2, -.6); b2.scale.set(1, .8, 1);
    const nm = boxNames[i % boxNames.length], tw = Math.min(w * .9, .5);
    for (const sd of [1, -1]) { const tg = mesh(new T.PlaneGeometry(tw, tw * .375), keep(new T.MeshStandardMaterial({ map: tagTex[i % boxNames.length], roughness: .7, transparent: true })), 0, h * .55, sd * (d / 2 + .045), gg, false); if (sd < 0) tg.rotation.y = Math.PI; }
    markClick(gg, { kind: 'gift', root: gg, name: nm, bump: 0 });
  }

  /* ---------- o'ng devordagi idish javoni (bosilsa tabrik) ---------- */
  {
    const shelf = new T.Group(); shelf.position.set(S - .55, 0, 0); shelf.rotation.y = -Math.PI / 2; innerG.add(shelf);
    box(2.7, 3.5, .06, M.darkWood, 0, 1.75, -.28, shelf, false);
    for (const sx of [-1.35, 1.35]) box(.08, 3.5, .62, M.mantel, sx, 1.75, 0, shelf, false);
    for (const sy of [.06, .95, 1.8, 2.65, 3.5]) box(2.78, .07, .64, M.mantel, 0, sy, 0, shelf, false);
    let q = 0;
    for (const sy of [.95, 1.8, 2.65]) for (let k = 0; k < 4; k++, q++) {
      const hold = new T.Group(); hold.position.set(-.96 + k * .64, sy + .3, .02); shelf.add(hold);
      const w = ware(kinds[q % kinds.length], hold); w.scale.setScalar(1.7); if (kinds[q % kinds.length] === 'likopcha') w.rotation.x = -.2;
      markClick(hold, { kind: 'orn', root: hold });
    }
  }

  let drawNotes = () => {};
  /* ---------- tilaklar doskasi (chap devorda): rangli qog'ozchalar, bosilsa kattalashadi ---------- */
  {
    const bw = 3.8, bh = 2.6, wbG = new T.Group(); wbG.position.set(-S + .22, 3.35, 3.35); wbG.rotation.y = Math.PI / 2; leftG.add(wbG);
    const cork = tex(256, 256, (g, w, h) => { g.fillStyle = '#b98a55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < .5 ? '90,55,25' : '235,200,150'},${.15 + R() * .2})`; g.fillRect(R() * w, R() * h, 1 + R() * 2.5, 1 + R() * 2.5); } }, [2, 1.4]);
    rbox(bw + .24, bh + .24, .08, .03, M.darkWood, 0, 0, .02, wbG, false);
    mesh(new T.PlaneGeometry(bw, bh), std('#ffffff', { map: cork, roughness: 1 }), 0, 0, .07, wbG, false);
    const title = (api.text && api.text.doska) || 'Tilaklar devori';
    const tt = tex(512, 96, (g, w, h) => { g.fillStyle = '#7a0a11'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 44); g.fill(); g.strokeStyle = '#e8c46a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#ffd166'; g.font = '800 46px Unbounded, Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, w / 2, h / 2 + 2); });
    mesh(new T.PlaneGeometry(1.9, .36), keep(new T.MeshStandardMaterial({ map: tt, transparent: true, roughness: .6 })), 0, bh / 2 + .02, .1, wbG, false);
    const cols = ['#ffe680', '#ffb3c7', '#b8f0c8', '#a8d8ff', '#ffc999', '#d9c2ff', '#fff3c4'];
    /* «+ Tilak yozish» taxtachasi: bosilsa yozish oynasi ochiladi */
    const addTx = tex(512, 112, (g, w, h) => { g.fillStyle = '#ffd166'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 50); g.fill(); g.strokeStyle = '#7a0a11'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#7a0a11'; g.font = '800 46px Unbounded, Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((api.text && api.text.yozish) || '+ Tilak yozish', w / 2, h / 2 + 2); });
    const addBtn = mesh(new T.PlaneGeometry(1.5, .33), keep(new T.MeshStandardMaterial({ map: addTx, transparent: true, roughness: .5, emissive: new T.Color('#ffb703'), emissiveIntensity: .25 })), 0, -bh / 2 - .3, .1, wbG, false);
    markClick(addBtn, { kind: 'wishAdd', root: addBtn });
    const notesG = new T.Group(); wbG.add(notesG);
    drawNotes = () => {
    for (let i = clickables.length - 1; i >= 0; i--) if (clickables[i].userData.click && clickables[i].userData.click.kind === 'wish') clickables.splice(i, 1);
    while (notesG.children.length) { const o = notesG.children.pop(); o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    const wishes = (api.wishes ? api.wishes() : []).filter(w => w && w.matn).slice(0, 400);          // ko'paysa qog'ozlar kichrayadi
    const TW = wishes.length <= 30 ? 256 : wishes.length <= 100 ? 160 : 112, k = TW / 256;   // kichik qog'ozga kichik tekstura
    const n2 = Math.max(1, wishes.length), aspect = bw / (bh - .25), cN = Math.max(2, Math.ceil(Math.sqrt(n2 * aspect))), rN = Math.max(1, Math.ceil(n2 / cN));
    const cw = bw / cN, ch = (bh - .3) / rN, ns = Math.min(cw, ch) * .86;
    const wrap = (g, text, maxW, maxL) => { const words = String(text).split(/\s+/); let lines = [], cur = ''; for (const wd of words) { const tst = cur ? cur + ' ' + wd : wd; if (g.measureText(tst).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tst; } if (cur) lines.push(cur); if (lines.length > maxL) { lines = lines.slice(0, maxL); lines[maxL - 1] = lines[maxL - 1].replace(/.{0,2}$/, '…'); } return lines; };
    wishes.forEach((w, i) => {
      const col = cols[i % cols.length];
      const nt = new T.CanvasTexture(canvasOf(TW, TW, (g, W, H) => {
        g.fillStyle = col; g.fillRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = '#3a1a10'; g.textAlign = 'center'; let fsz = Math.round(30 * k), lines;
        do { g.font = `600 ${fsz}px Manrope, "Segoe UI", sans-serif`; lines = wrap(g, w.matn, W - 34 * k, 6); fsz -= 1; } while (fsz > 9 && lines.length * fsz * 1.25 > H - 80 * k);
        const lh = (fsz + 1) * 1.22, y0b = (H - 50 * k - lines.length * lh) / 2 + lh * .8;
        lines.forEach((ln, k) => g.fillText(ln, W / 2, y0b + k * lh));
        g.fillStyle = '#9c1420'; g.font = `800 ${Math.max(9, Math.round(22 * k))}px Manrope, sans-serif`; g.fillText('— ' + String(w.ism || '').slice(0, 22), W / 2, H - 22 * k);
      })); nt.colorSpace = T.SRGBColorSpace; nt.anisotropy = 4;
      const c = i % cN, rI = Math.floor(i / cN), x = -bw / 2 + cw * (c + .5) + (R() - .5) * cw * .08, y = bh / 2 - .3 - ch * (rI + .5) + (R() - .5) * ch * .06;
      const note = mesh(new T.PlaneGeometry(ns, ns), std('#ffffff', { map: nt, roughness: .85 }), x, y, .09 + i * .0005, notesG, false); note.rotation.z = (R() - .5) * .14;
      mesh(new T.SphereGeometry(Math.min(.035, ns * .09), 10, 8), std(['#c81d25', '#2f6fd6', '#e0a526'][i % 3], { roughness: .3 }), x, y + ns * .4, .12, notesG, false);
      markClick(note, { kind: 'wish', w, root: note });
    });
    };
    drawNotes();
  }

  /* ---------- tokchali shkaf, grammofon, chiroq, plastinkalar (orqa devorda) ---------- */
  const sbX = -1.75, sbZ = -S + .66, sbW = 2.7, sbH = 1.05, sbD = .82;
  rbox(sbW, sbH, sbD, .04, M.mantel, sbX, sbH / 2 + .06, sbZ, scene);
  for (const lx of [-1, 1]) mesh(new T.CylinderGeometry(.04, .03, .12, 8), M.darkWood, sbX + lx * (sbW / 2 - .12), .06, sbZ + .28, scene);
  for (let k = 0; k < 3; k++) { const dx = sbX + (k - 1) * .88; rbox(.8, .78, .04, .02, M.darkWood, dx, .53, sbZ + sbD / 2 + .005, scene, false); mesh(new T.SphereGeometry(.035, 10, 8), M.gold, dx, .7, sbZ + sbD / 2 + .04, scene, false); }
  // grammofon
  const gram = new T.Group(); gram.position.set(sbX - .55, sbH + .06, sbZ + .02); gram.rotation.y = .35; scene.add(gram);
  rbox(.72, .32, .62, .03, M.darkWood, 0, .16, 0, gram);
  box(.12, .08, .01, M.gold, 0, .17, .315, gram, false);
  for (const [cx, cz] of [[-.34, -.29], [.34, -.29], [-.34, .29], [.34, .29]]) mesh(new T.SphereGeometry(.03, 8, 6), M.gold, cx, .02, cz, gram, false);
  mesh(new T.CylinderGeometry(.29, .29, .025, 36), std('#3a1414', { roughness: 1 }), 0, .335, 0, gram);
  const grooves = tex(256, 256, (g, w) => { g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, w, w); for (let r = 30; r < 126; r += 2.4) { g.strokeStyle = `rgba(255,255,255,${.03 + R() * .05})`; g.beginPath(); g.arc(128, 128, r, 0, 6.3); g.stroke(); }
    g.fillStyle = '#b3263a'; g.beginPath(); g.arc(128, 128, 36, 0, 6.3); g.fill(); g.fillStyle = '#e8c46a'; g.font = '700 14px sans-serif'; g.textAlign = 'center'; g.fillText('UYDA', 128, 124); g.fillText('2026', 128, 142);
    g.fillStyle = '#111'; g.beginPath(); g.arc(128, 128, 4, 0, 6.3); g.fill(); });
  const disc = mesh(new T.CylinderGeometry(.27, .27, .012, 48), [std('#111', { roughness: .3 }), std('#ffffff', { map: grooves, roughness: .25, metalness: .2 }), std('#111')], 0, .354, 0, gram);
  const arm = new T.Mesh(keep(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(.3, .42, -.22), new T.Vector3(.3, .43, -.05), new T.Vector3(.2, .4, .08), new T.Vector3(.1, .37, .1)]), 16, .012, 8)), M.gold); arm.castShadow = !lite; gram.add(arm);
  mesh(new T.CylinderGeometry(.035, .04, .08, 12), M.gold, .3, .38, -.22, gram, false);
  const neck = new T.Mesh(keep(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-.22, .33, -.2), new T.Vector3(-.26, .55, -.22), new T.Vector3(-.15, .78, -.2), new T.Vector3(.02, .9, -.1)]), 20, .035, 10)), M.gold); neck.castShadow = !lite; gram.add(neck);
  const hornPts = []; for (let k = 0; k <= 24; k++) { const t = k / 24; hornPts.push(V2(.035 + .5 * t ** 3.2, t * .85)); }
  const horn = mesh(new T.LatheGeometry(hornPts, 36), std('#e2b04a', { metalness: .95, roughness: .22, side: T.DoubleSide }), .02, .9, -.1, gram);
  horn.rotation.set(1.0, 0, .1);
  const crank = mesh(new T.CylinderGeometry(.015, .015, .2, 6), M.gold, .44, .18, .05, gram, false); crank.rotation.z = Math.PI / 2;
  mesh(new T.CylinderGeometry(.025, .025, .08, 8), M.darkWood, .55, .22, .05, gram, false);
  markClick(gram, { kind: 'gram', root: gram });
  tickers.push((t, dt) => { if (api.music && api.music.on()) disc.rotation.y -= dt * 3.4; });
  // stol chirog'i
  const lampG = new T.Group(); lampG.position.set(sbX + .85, sbH + .06, sbZ - .05); scene.add(lampG);
  mesh(new T.LatheGeometry([V2(0, 0), V2(.14, 0), V2(.12, .04), V2(.05, .08), V2(.03, .2), V2(.06, .3), V2(.025, .42), V2(.02, .55), V2(0, .55)], 20), M.gold, 0, 0, 0, lampG);
  mesh(new T.CylinderGeometry(.16, .3, .34, 24, 1, true), std('#f6e2b8', { emissive: '#ffcf80', emissiveIntensity: .9, side: T.DoubleSide, roughness: 1 }), 0, .66, 0, lampG, false);
  const lampL = new T.PointLight('#ffcf80', 5, 5, 1.8); lampL.position.set(0, .6, .2); lampG.add(lampL);
  // plastinkalar to'plami
  for (let k = 0; k < 5; k++) { const cv = mesh(new T.BoxGeometry(.5, .012, .5), std(['#c9a777', '#8f2230', '#d9c49c', '#2b4a6a', '#c9a777'][k], { roughness: .9 }), sbX + .2 + (R() - .5) * .04, sbH + .07 + k * .014, sbZ + .05, scene); cv.rotation.y = (R() - .5) * .3; }
  mesh(new T.CylinderGeometry(.22, .22, .006, 32), std('#0d0d0f', { roughness: .3 }), sbX + .32, sbH + .145, sbZ + .12, scene, false);

  /* ---------- yorug'lik ---------- */
  scene.add(new T.HemisphereLight('#ffe2c4', '#24101c', .45));
  const key = new T.DirectionalLight('#ffe9cf', 1.15); key.position.set(9, 14, 7); key.target.position.set(0, 1, -1);
  scene.add(key, key.target);
  if (!lite) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 14, bottom: -8, near: 1, far: 42 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; }
  const moon = new T.PointLight('#9fb7ff', 5, 9, 1.6); moon.position.set(wx, wy, wz + 1.2); backG.add(moon);

  /* ---------- sehrli uchqunlar ---------- */
  const nP = lite ? 60 : 140, pp = [], pc = [], pSp = [];
  for (let i = 0; i < nP; i++) { pp.push((R() - .5) * 11, R() * (Ht + 1), (R() - .5) * 11); pc.push(1, .85, .55); pSp.push(.12 + R() * .3); }
  const dust = glowPoints(scene, pp, pc, .12, .8);
  tickers.push((t, dt) => { const pa = dust.geometry.attributes.position;
    for (let i = 0; i < nP; i++) { let y = pa.getY(i) + pSp[i] * dt; if (y > Ht + 1) y = 0; pa.setY(i, y); pa.setX(i, pa.getX(i) + Math.sin(t + i) * .002); }
    pa.needsUpdate = true; });

  /* ---------- bosilganda: salyut uchqunlari va tabrik pufakchasi ---------- */
  const burst = []; for (let i = 0; i < 36; i++) { const s = new T.Sprite(keep(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }))); s.scale.setScalar(.12); scene.add(s); burst.push({ s, v: new T.Vector3(), life: 0 }); }
  const salute = p => { const hue = R(); for (const b of burst) { b.s.position.copy(p); b.v.set(R() - .5, R() * .9 + .1, R() - .5).normalize().multiplyScalar(1.4 + R() * 1.6); b.life = 1; b.s.material.color.setHSL((hue + R() * .15) % 1, 1, .65); } };
  tickers.push((t, dt) => { for (const b of burst) { if (b.life <= 0) continue; b.life -= dt * .9; b.v.y -= dt * 2.2; b.s.position.addScaledVector(b.v, dt); b.s.material.opacity = Math.max(0, b.life); } });
  const ui = host.parentElement || document.body;
  const say = document.createElement('div'); say.className = 'a3say'; ui.appendChild(say); cleanups.push(() => say.remove());
  /* tilak yozish oynasi (3D ichida) */
  const wf = document.createElement('form'); wf.className = 'a3wf'; wf.noValidate = true;
  const TX = api.text || {};
  wf.innerHTML = '<h3></h3><input name="n" maxlength="40" autocomplete="name"><textarea name="t" maxlength="300" rows="4"></textarea><div><button type="button" class="no"></button><button type="submit" class="yes"></button></div><p class="er"></p>';
  wf.querySelector('h3').textContent = TX.yozishSarlavha || 'Tilaklar devoriga yozing';
  wf.n.placeholder = TX.ism || 'Ismingiz'; wf.t.placeholder = TX.tilak || 'Tilagingiz';
  wf.querySelector('.no').textContent = TX.bekor || 'Bekor qilish'; wf.querySelector('.yes').textContent = TX.yubor || 'Doskaga ilish';
  ui.appendChild(wf); cleanups.push(() => wf.remove());
  ['pointerdown', 'wheel', 'touchstart', 'touchmove'].forEach(ev => wf.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
  const closeWF = () => { wf.classList.remove('show'); document.activeElement && document.activeElement.blur && document.activeElement.blur(); };
  const openWF = () => { wf.querySelector('.er').textContent = ''; if (!wf.n.value && api.myName) wf.n.value = api.myName(); wf.classList.add('show'); setTimeout(() => (wf.n.value ? wf.t : wf.n).focus(), 60); };
  wf.querySelector('.no').addEventListener('click', closeWF);
  wf.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeWF(); } });
  wf.addEventListener('submit', e => {
    e.preventDefault(); const n = wf.n.value.trim(), t = wf.t.value.trim();
    if (!n || !t) { wf.querySelector('.er').textContent = TX.toldiring || 'Ismingiz va tilagingizni yozing'; return; }
    const b = wf.querySelector('.yes'); b.disabled = true;
    Promise.resolve(api.addWish ? api.addWish(n, t) : null).then(() => { wf.t.value = ''; closeWF(); drawNotes(); salute(new T.Vector3(-S + .4, 3.4, 3.35)); showSay('<b>' + (TX.ilindi || 'Tilagingiz doskaga ilindi!') + '</b>', new T.Vector3(-S + .4, 4.4, 3.35)); })
      .catch(err => { wf.querySelector('.er').textContent = (err && err.xato) || 'Xatolik, qayta urinib ko\'ring'; })
      .finally(() => { b.disabled = false; });
  });
  let sayAt = null, sayT = 0;
  const greets = (api.tabriklar && api.tabriklar.length) ? api.tabriklar : ['Yangi yilingiz bilan!'];
  let lastG = -1;
  const pickGreet = () => { let i; do { i = Math.floor(Math.random() * greets.length); } while (greets.length > 1 && i === lastG); lastG = i; return greets[i]; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const showSay = (html, p) => { say.innerHTML = html; sayAt = p.clone(); sayT = 4.2; say.classList.remove('show'); void say.offsetWidth; say.classList.add('show'); };
  const _v = new T.Vector3();
  tickers.push((t, dt) => { if (!sayAt) return; sayT -= dt; if (sayT <= 0) { say.classList.remove('show'); sayAt = null; return; }
    _v.copy(sayAt).project(camera); const w = ui.clientWidth, h = ui.clientHeight;
    if (_v.z > 1) { say.style.opacity = '0'; return; } say.style.opacity = '';
    say.style.left = Math.min(w - 20, Math.max(20, (_v.x + 1) / 2 * w)) + 'px'; say.style.top = Math.max(70, (1 - _v.y) / 2 * h) + 'px'; });
  const tx3 = api.text || {};
  const onClick = (entry, point) => {
    if (entry.kind === 'orn') { showSay(esc(pickGreet()), point); salute(point); entry.kick = 1; }
    else if (entry.kind === 'gift') { showSay('<b>' + esc(entry.name) + '</b>' + esc(pickGreet()), point.clone().setY(point.y + .3)); salute(point); entry.bump = 1; }
    else if (entry.kind === 'wish' && api.openWish) { api.openWish(entry.w); }
    else if (entry.kind === 'wishAdd') { openWF(); }
    else if (entry.kind === 'gram' && api.music) { api.music.toggle(); setTimeout(() => showSay(esc(api.music.on() ? (tx3.musiqaYoq || '♪ Musiqa yangradi') : (tx3.musiqaOch || 'Musiqa to\'xtadi')), point.clone().setY(point.y + .4)), 60); }
  };
  tickers.push((t, dt) => { for (const c of clickables) { const e = c.userData.click; if (e.kind === 'gift' && e.bump > 0) { e.bump = Math.max(0, e.bump - dt * 2.5); const k = Math.sin(e.bump * Math.PI); e.root.scale.set(1 + k * .12, 1 + k * .25, 1 + k * .12); } } });

  /* ---------- devorlar kamera ortida qolsa shaffof bo'ladi (tepadan ko'rishda) ---------- */
  const fadeGroups = [[backG, () => camera.position.z < -S + .5], [leftG, () => camera.position.x < -S + .5]].map(([g, hid]) => {
    const mats = new Set(); g.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); });
    const map = new Map(); for (const m0 of mats) { const c = keep(m0.clone()); c.userData.op = m0.opacity; c.userData.tr = m0.transparent; map.set(m0, c); }
    g.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(m => map.get(m)) : map.get(o.material); });
    return { g, hid, mats: [...map.values()], a: 1 };
  });

  /* ---------- ko'rinish rejimlari: xonada yurish (boshlang'ich) yoki tepadan ---------- */
  let mode = 'walk';
  const EYE = 1.85, SPEED = 2.8;
  const wk = { x: 2.9, z: 5.3, yaw: 0, pitch: .12, goX: null, goZ: null, vyaw: 0 };
  { const dx = tx - wk.x, dz = tz - wk.z; wk.yaw = Math.atan2(dx, -dz); }
  const keys = new Set(), joy = { x: 0, y: 0 };
  const target = new T.Vector3(.9, Math.min(Ht, WH + 2) * .42, -.9);
  const fitD = Math.max(22, Ht * 2.45);
  const orb = { th: Math.PI * .26, ph: 1.08, d: fitD * 1.25, vth: 0, vph: 0, td: fitD };
  const minD = 6, maxD = fitD * 1.6;
  let idle = 0, autoSpin = true;
  // to'siqlar: archa, kreslo, stolcha, savat (doira) va kamin, shkaf, javon (to'rtburchak)
  const circles = [[tx, tz, baseR * .8 + .4], [-1.1, 2.1, 1.05], [.9, 3.0, .62], [-3.9, 1.6, .75]];
  const rects = [[-S, -S + .2 + FD + 1.05, fz - FW / 2 - .35, fz + FW / 2 + .35], [sbX - sbW / 2 - .25, sbX + sbW / 2 + .25, -S, sbZ + sbD / 2 + .3], [S - 1.0, S, -1.6, 1.6]];
  const collide = (x, z) => {
    x = Math.min(S - .5, Math.max(-S + .5, x)); z = Math.min(S - .5, Math.max(-S + .5, z));
    for (const [cx, cz, r] of circles) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d < r) { const k = r / (d || 1e-3); x = cx + dx * k; z = cz + dz * k; } }
    for (const [x0, x1, z0, z1] of rects) if (x > x0 && x < x1 && z > z0 && z < z1) { const m = [x - x0, x1 - x, z - z0, z1 - z], i = m.indexOf(Math.min(...m)); if (i === 0) x = x0; else if (i === 1) x = x1; else if (i === 2) z = z0; else z = z1; }
    return [x, z];
  };
  // boshqaruv tugmalari: rejim, joystik
  const modeBtn = document.createElement('button'); modeBtn.type = 'button'; modeBtn.className = 'a3mode'; ui.appendChild(modeBtn);
  const joyEl = document.createElement('div'); joyEl.className = 'a3joy'; joyEl.innerHTML = '<i></i>'; ui.appendChild(joyEl);
  const help = document.getElementById('a3help');
  cleanups.push(() => { modeBtn.remove(); joyEl.remove(); });
  const marker = new T.Mesh(keep(new T.RingGeometry(.18, .26, 32)), keep(new T.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0, depthWrite: false }))); marker.rotation.x = -Math.PI / 2; marker.position.y = .02; scene.add(marker);
  const setMode = m => { mode = m; innerG.visible = m === 'walk';
    modeBtn.textContent = m === 'walk' ? (tx3.tepadan || 'Tepadan ko\'rish') : (tx3.yurish || 'Xonada yurish');
    joyEl.style.display = m === 'walk' ? '' : 'none';
    if (help) help.textContent = m === 'walk' ? (tx3.yordamYurish || '') : (tx3.yordam || '');
    if (m === 'walk') for (const f of fadeGroups) f.a = .99;
    resize(); };
  modeBtn.addEventListener('click', () => setMode(mode === 'walk' ? 'orbit' : 'walk'));
  let jp = null;
  const jMove = e => { if (!jp) return; const r = joyEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy), mx = r.width * .36; if (d > mx) { dx *= mx / d; dy *= mx / d; }
    joy.x = dx / mx; joy.y = -dy / mx; joyEl.firstChild.style.transform = `translate(${dx}px,${dy}px)`; };
  const jEnd = () => { jp = null; joy.x = joy.y = 0; joyEl.firstChild.style.transform = ''; };
  joyEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); jp = e.pointerId; joyEl.setPointerCapture?.(e.pointerId); wk.goX = null; jMove(e); });
  joyEl.addEventListener('pointermove', jMove); joyEl.addEventListener('pointerup', jEnd); joyEl.addEventListener('pointercancel', jEnd);
  const kd = e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'ц', 'ф', 'ы', 'в'].includes(k)) { keys.add(k); wk.goX = null; e.preventDefault(); } };
  const ku = e => keys.delete(e.key.toLowerCase());
  const blur = () => keys.clear();
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  cleanups.push(() => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); });

  /* ---------- sichqoncha / barmoq ---------- */
  const el = renderer.domElement, ptrs = new Map();
  let downAt = 0, downX = 0, downY = 0, pinch0 = 0, d0 = 0, moved = 0;
  const onDown = e => { el.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); idle = 0; autoSpin = false;
    if (ptrs.size === 1) { downAt = performance.now(); downX = e.clientX; downY = e.clientY; moved = 0; }
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); d0 = orb.td; } };
  const onMove = e => { const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; idle = 0;
    moved = Math.max(moved, Math.hypot(e.clientX - downX, e.clientY - downY));
    if (mode === 'walk') { if (ptrs.size === 1) { wk.yaw -= dx * .0036; wk.pitch = Math.min(1.1, Math.max(-1.0, wk.pitch + dy * .003)); } return; }
    if (ptrs.size === 1) { orb.th -= dx * .0065; orb.ph = Math.min(1.42, Math.max(.32, orb.ph - dy * .005)); orb.vth = -dx * .0025; orb.vph = 0; }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const dd = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) orb.td = Math.min(maxD, Math.max(minD, d0 * pinch0 / dd)); } };
  const ray = new T.Raycaster(), ndc = new T.Vector2(), floorPl = new T.Plane(new T.Vector3(0, 1, 0), 0), _hit = new T.Vector3();
  const onUp = e => { const single = ptrs.size === 1; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0;
    if (!(single && moved < 8 && performance.now() - downAt < 450)) return;
    const rc = el.getBoundingClientRect(); ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(frames.concat(clickables), false)[0];
    if (hit && hit.object.userData.item) { api.open(hit.object.userData.item); return; }
    if (hit && hit.object.userData.click) { onClick(hit.object.userData.click, hit.point); return; }
    if (mode === 'walk' && ray.ray.intersectPlane(floorPl, _hit) && Math.abs(_hit.x) < S && Math.abs(_hit.z) < S) {
      [wk.goX, wk.goZ] = collide(_hit.x, _hit.z); marker.position.set(wk.goX, .02, wk.goZ); marker.material.opacity = .9; }
  };
  const onWheel = e => { e.preventDefault(); idle = 0;
    if (mode === 'walk') { const st = -Math.sign(e.deltaY) * .5; [wk.x, wk.z] = collide(wk.x + Math.sin(wk.yaw) * st, wk.z - Math.cos(wk.yaw) * st); return; }
    orb.td = Math.min(maxD, Math.max(minD, orb.td * (1 + Math.sign(e.deltaY) * .1))); };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false });
  cleanups.push(() => { el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp); el.removeEventListener('wheel', onWheel); });

  /* ---------- o'lcham ---------- */
  function resize() { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = mode === 'walk' ? (w / h < .8 ? 74 : 62) : (w / h < .8 ? 44 : 30); camera.updateProjectionMatrix(); }
  setMode('walk');
  const ro = new ResizeObserver(resize); ro.observe(host); cleanups.push(() => ro.disconnect());

  /* ---------- animatsiya ---------- */
  let alive = true, last = performance.now();
  const loop = now => {
    if (!alive) return;
    requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    if (mode === 'walk') {
      let f = joy.y, s = joy.x;
      if (keys.has('w') || keys.has('arrowup') || keys.has('ц')) f += 1; if (keys.has('s') || keys.has('arrowdown') || keys.has('ы')) f -= 1;
      if (keys.has('a') || keys.has('ф')) s -= 1; if (keys.has('d') || keys.has('в')) s += 1;
      if (keys.has('arrowleft')) wk.yaw -= dt * 1.8; if (keys.has('arrowright')) wk.yaw += dt * 1.8;
      const sy = Math.sin(wk.yaw), cy = Math.cos(wk.yaw);
      let nx = wk.x, nz = wk.z;
      if (f || s) { const l = Math.max(1, Math.hypot(f, s)); nx += (sy * f + cy * s) / l * SPEED * dt; nz += (-cy * f + sy * s) / l * SPEED * dt; }
      else if (wk.goX !== null) { const dx = wk.goX - wk.x, dz = wk.goZ - wk.z, d = Math.hypot(dx, dz);
        if (d < .08) wk.goX = null; else { const st = Math.min(d, SPEED * dt); nx += dx / d * st; nz += dz / d * st;
          const want = Math.atan2(dx, -dz); let dy = want - wk.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); wk.yaw += dy * Math.min(1, dt * 2.5); } }
      [wk.x, wk.z] = collide(nx, nz);
      marker.material.opacity = wk.goX === null ? Math.max(0, marker.material.opacity - dt * 2) : .6 + Math.sin(t * 8) * .3;
      const bob = (f || s || wk.goX !== null) ? Math.sin(t * 9) * .025 : 0;
      camera.position.set(wk.x, EYE + bob, wk.z);
      camera.lookAt(wk.x + sy * Math.cos(wk.pitch), EYE + Math.sin(wk.pitch), wk.z - cy * Math.cos(wk.pitch));
      for (const fg of fadeGroups) if (fg.a < 1) { fg.a = 1; for (const m of fg.mats) { if (m.transparent !== !!m.userData.tr) { m.transparent = !!m.userData.tr; m.needsUpdate = true; } m.opacity = m.userData.op; m.depthWrite = !m.userData.tr; } }
      fxG.visible = true;
    } else {
      idle += dt; if (idle > 5) autoSpin = true;
      if (autoSpin && !ptrs.size) orb.vth += (.0016 - orb.vth) * .05;
      if (!ptrs.size) { orb.th += orb.vth; orb.ph = Math.min(1.42, Math.max(.32, orb.ph + orb.vph)); orb.vth *= .9; orb.vph *= .85; }
      orb.d += (orb.td - orb.d) * .08;
      camera.position.set(target.x + orb.d * Math.sin(orb.ph) * Math.sin(orb.th), target.y + orb.d * Math.cos(orb.ph), target.z + orb.d * Math.sin(orb.ph) * Math.cos(orb.th));
      camera.lookAt(target);
      for (const fg of fadeGroups) {
        const goal = fg.hid() ? .08 : 1; fg.a += (goal - fg.a) * .12;
        const tr = fg.a < .99;
        for (const m of fg.mats) { const want = tr || m.userData.tr; if (m.transparent !== want) { m.transparent = want; m.needsUpdate = true; } m.opacity = fg.a * m.userData.op; m.depthWrite = !tr && !m.userData.tr; }
      }
      fxG.visible = !(camera.position.x < -S + .5);
    }
    for (const fn of tickers) fn(t, dt);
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
