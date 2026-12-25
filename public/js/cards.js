/* Ninth Salvo: the cards. Each one is a real 3D card in its own Three.js layer on top of the page.
   A plain HTML button sits under every card (for touch, mouse, keyboard and screen readers),
   and the 3D card follows its button around. */
(function () {
'use strict';
const NS = window.NS, C = NS.cards = { quiet: false };
const FW = 240, FH = 336, P = 4; // face size, and size of one "pixel" on it
const INK = '#1b1a24', BONE = '#efe3c8', NIGHT = '#1d4a50';
let ren, scene, cam, vw = 1, vh = 1, views = new Map(), t = 0, clip = null, mouse = { x: -999, y: -999 };
const faces = new Map(), arts = new Map();

/* ---------- faces ---------- */
function art(c) {
  const key = c.k === 'junk' ? 'junk' : c.s + c.k + (c.t || ''); if (arts.has(key)) return arts.get(key);
  const g = new THREE.Group(), add = (o, x, y, z, s = 1, r = 0) => { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = r; g.add(o); return o; };
  let o = { zoom: 2.5, y: 1.05, angle: .75, tilt: .25 };
  if (c.k === 'junk') { add(NS.vox.foe('skitter'), 0, .2, 0, 1); o = { zoom: 1.9, y: .7 }; }
  else {
    const m = add(NS.vox.operative(c.s), 0, 0, 0, 1, c.k === 'atk' ? .1 : .5), T = c.t;
    if (c.k === 'def') { add(NS.vox.prop('shieldart'), .15, .05, .85, .86, .75); }
    if (T === 'blast' || T === 'burn') { add(NS.vox.prop('boom'), -.65, .1, -.7, T === 'blast' ? .95 : .7); if (T === 'burn') add(NS.vox.prop('boom'), .8, 0, .6, .35); }
    if (T === 'rend' || T === 'pierce') { add(NS.vox.prop('wall'), .3, 0, 1.6, .7, .3); o = { zoom: 2.9, y: 1.05, angle: 1 }; }
    if (T === 'repeat') add(NS.vox.operative(c.s), -.95, .1, -.9, 1, .1);
    if (T === 'jam' || T === 'uplink') add(NS.vox.prop('beacon'), -.85, 0, -.3, .85);
    if (T === 'watch') add(NS.vox.prop('lamp'), -.7, 0, -.4, .95);
    if (T === 'plated') { add(NS.vox.prop('crate', '#1aa79b'), .75, 0, .5, .8, .3); }
    if (T === 'repair') add(NS.vox.prop('tent'), -.6, 0, -.7, .8, .4);
    if (T === 'shock' || T === 'doom') add(NS.vox.prop('beacon'), .8, 0, -.5, .8);
    if (T === 'corrode' || T === 'finish') { add(NS.vox.foe(T === 'finish' ? 'skitter' : 'husk'), .5, 0, 1.5, .55, 3.6); o = { zoom: 2.9, y: 1.05, angle: 1 }; }
    if (T === 'siphon' || T === 'bank') add(NS.vox.prop('tank'), -.8, 0, -.2, .8);
    if (T === 'thorns') add(NS.vox.prop('rib'), -1.1, 0, -.4, .6, .5);
    if (T === 'bolster') add(NS.vox.prop('crate', '#e8492f'), -.75, 0, .2, .7, .3);
    if (T === 'rally') { for (const [k, x] of [[1, -.95], [2, .9], [3, 0]]) add(NS.vox.operative(NS.SUIT_KEYS[(NS.SUIT_KEYS.indexOf(c.s) + k) % 4]), x, 0, k === 3 ? -1.7 : -.8, .85, .2); o = { zoom: 3.1, y: 1.1 }; }
    if (T === 'lone') o = { zoom: 3.6, y: 1.3, tilt: .5 };
    if (T === 'focus') o = { zoom: 1.35, y: 1.5, angle: .55, tilt: .15 };
    if (T === 'liaison') { const i = NS.SUIT_KEYS.indexOf(c.s); add(NS.vox.operative(NS.SUIT_KEYS[(i + 1) % 4]), -1, 0, -.6, .9, .4); add(NS.vox.operative(NS.SUIT_KEYS[(i + 2) % 4]), .75, 0, -1, .9, 0); o = { zoom: 2.9, y: 1.1 }; }
  }
  const pic = NS.world.art(g, 44, 58, o); arts.set(key, pic); return pic;
}
const SKY = { breach: ['#f3a26b', '#d9604f'], scope: ['#ffe2a0', '#e0a040'], forge: ['#bfe9d8', '#4aa39c'], echo: ['#d9c2f2', '#8a6fc0'] };
C.face = c => {
  const key = JSON.stringify([c.s, c.r, c.k, c.t, c.m, c.up]); if (faces.has(key)) return faces.get(key);
  const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const box = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x * P, y * P, w * P, h * P); };
  const plate = (x, y, w, h, f) => { box(x + 2, y, w - 4, h, f); box(x + 1, y + 1, w - 2, h - 2, f); box(x, y + 2, w, h - 4, f); };
  const junk = c.k === 'junk', atk = c.k === 'atk', S = junk ? { col: '#77707e' } : NS.SUITS[c.s], ground = junk ? '#4a4652' : atk ? BONE : NIGHT, ink = atk ? INK : BONE;
  plate(0, 0, 60, 84, INK); plate(1, 1, 58, 82, ground);
  // picture panel, with a dithered sky worked out from the row number
  const sky = junk ? ['#6a6472', '#3a3642'] : SKY[c.s];
  for (let y = 0; y < 58; y++) for (let x = 0; x < 42; x++) { const k = y / 58 + ((x * 2 + y * 3 + (x & y)) % 4) / 14 - .1; g.fillStyle = k > .55 ? sky[0] : sky[1]; if (k > .4 && k <= .55) g.fillStyle = (x + y) % 2 ? sky[0] : sky[1]; g.fillRect((16 + x) * P, (3 + y) * P, P, P); }
  g.drawImage(art(c), 0, 0, 44, 58, 15 * P, 3 * P, 44 * P, 58 * P); box(59, 2, 1, 80, INK); box(58, 2, 1, 80, ground);
  // number, operative and kind down the left edge, where a fanned hand still shows them
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = junk ? '#c9c2cf' : atk ? S.col : { breach: '#ff8a6e', scope: '#ffc94d', forge: '#6fe0d2', echo: '#cba8ff' }[c.s];
  const suitCol = g.fillStyle;
  g.font = `${c.r > 9 ? 74 : 96}px "Jersey 15", monospace`; if (c.up) { box(2, 21, 13, 1, '#f0b43c'); g.fillStyle = atk ? '#b07800' : '#ffd66b'; } g.fillText(junk ? '×' : c.r, 8.6 * P, 20 * P);
  if (!junk) { NS.drawGlyph(g, c.s, 4 * P, 24 * P, P, suitCol); NS.drawGlyph(g, c.k, 4 * P, 40 * P, P, ink); }
  else NS.drawGlyph(g, 'static', 4 * P, 26 * P, P, '#c9c2cf');
  if (c.m) { const M = NS.MODS[c.m]; // modifier: a coloured frame, a chip down the left edge and its name over the picture
    for (const [x, y, w, h] of [[1, 2, 1, 80], [58, 2, 1, 80], [2, 1, 56, 1], [2, 82, 56, 1], [2, 2, 1, 1], [57, 2, 1, 1]]) box(x, y, w, h, M.col);
    box(3, 52, 11, 9, INK); box(4, 53, 9, 7, M.col); box(16, 51, 42, 11, INK); g.fillStyle = M.col; g.font = '42px "Jersey 15", monospace'; let f = 42; while (g.measureText(M.name).width > 39 * P && f > 24) g.font = `${f -= 2}px "Jersey 15", monospace`; g.fillText(M.name, 37 * P, 60 * P); }
  // name strip
  const strip = junk ? '#33303a' : c.t ? S.col : atk ? '#d8c9a6' : '#133a40'; box(1, 64, 58, 16, strip); box(1, 63, 58, 1, INK); box(1, 80, 58, 1, INK);
  g.fillStyle = c.t || !atk ? '#fff8e6' : INK; g.font = '52px "Jersey 15", monospace'; const label = junk ? 'Static' : c.t ? NS.TRAITS[c.t].name : atk ? 'Attack' : 'Shield';
  let fs = 52; while (g.measureText(label).width > 214 && fs > 24) g.font = `${fs -= 2}px "Jersey 15", monospace`; g.fillText(label, 30 * P, 76 * P);
  // step the corners
  for (const [x, y] of [[0, 0], [59, 0], [0, 83], [59, 83]]) { const dx = x ? -1 : 1, dy = y ? -1 : 1; for (const [i, j] of [[0, 0], [1, 0], [0, 1]]) g.clearRect((x + i * dx) * P, (y + j * dy) * P, P, P); }
  faces.set(key, cv); return cv;
};
C.repaint = () => { faces.clear(); for (const v of views.values()) { v.tex.dispose(); v.tex = texture(v.card); v.mat.uniforms.map.value = v.tex; } };
function texture(c) { const x = new THREE.CanvasTexture(C.face(c)); x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = 4; return x; }

/* ---------- layer ---------- */
const GEO = new THREE.PlaneGeometry(1, 1);
C.init = canvas => {
  ren = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: false }); ren.outputColorSpace = THREE.LinearSRGBColorSpace; ren.setClearColor(0, 0); ren.sortObjects = true;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 10, 9000);
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.touch = e.pointerType === 'touch'; }, { passive: true });
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') mouse.x = mouse.y = -999; }, { passive: true });
};
C.layout = (w, h) => { vw = w; vh = h; ren.setPixelRatio(Math.min(2.5, devicePixelRatio || 1)); ren.setSize(w, h, false); cam.aspect = w / h; cam.position.z = h / 2 / Math.tan(12 * Math.PI / 180); cam.updateProjectionMatrix(); };
function make(key, card) {
  const tex = texture(card), mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: tex }, t: { value: 0 }, foil: { value: card.m ? 2.2 : card.t ? 1 : 0 }, ice: { value: 0 }, dim: { value: 0 }, hot: { value: 0 }, a: { value: 1 }, tilt: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform float t,foil,dim,hot,a,ice;uniform vec2 tilt;varying vec2 u;
void main(){vec4 c=texture2D(map,u);vec2 q=floor(u*vec2(60.,84.))/vec2(60.,84.);
float s=q.x*.8+q.y*.6+tilt.x*1.4-tilt.y*1.1;
float b=smoothstep(.86,1.,sin(s*7.+t*.7));c.rgb+=b*foil*.17*vec3(1.,.95,.8);
c.rgb+=(tilt.x*(u.x-.5)-tilt.y*(u.y-.5))*.55;
c.rgb+=hot*vec3(.32,.27,.16);c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.3,.5,.2)))*.5,dim);
float cr=step(.93,fract((q.x*1.3+q.y)*3.+sin(q.y*9.)*.2));c.rgb=mix(c.rgb,vec3(.62,.88,1.)*(.55+dot(c.rgb,vec3(.33))*.6)+cr*.3,ice);
gl_FragColor=vec4(c.rgb,c.a*a);}` });
  const mesh = new THREE.Mesh(GEO, mat), sh = new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ map: tex, color: 0, transparent: true, opacity: .32, depthTest: false, depthWrite: false }));
  scene.add(sh, mesh); return { key, card, tex, mat, mesh, sh, x: null, y: 0, w: 80, r: 0, tx: 0, ty: 0, hot: 0, dim: 0, a: 0, vx: 0 };
}
/* list: [{ key, card, el, from }]. Cards missing from the list drop away. */
C.sync = list => {
  const keep = new Set();
  list.forEach((it, i) => { keep.add(it.key); let v = views.get(it.key);
    if (v && JSON.stringify([v.card.r, v.card.t, v.card.k, v.card.m]) !== JSON.stringify([it.card.r, it.card.t, it.card.k, it.card.m])) { kill(v); v = null; }
    if (!v) { v = make(it.key, { ...it.card }); views.set(it.key, v); if (it.from) { v.x = it.from.x; v.y = it.from.y; v.w = it.from.w || 40; v.r = .6; } }
    v.el = it.el; v.order = i; v.fluid = it.fluid; v.free = null; v.fan = it.fan || 0; v.delay = it.delay || 0; v.muted = it.muted; v.frozen = it.frozen; });
  for (const [k, v] of views) if (!keep.has(k) && !v.free) { kill(v); views.delete(k); }
};
function kill(v) { scene.remove(v.mesh, v.sh); v.tex.dispose(); v.mat.dispose(); v.sh.material.dispose(); }
C.get = k => views.get(k);
C.free = (k, to) => { const v = views.get(k); if (v) { v.free = { ...v.free, ...to }; v.el = null; } };
C.drop = k => { const v = views.get(k); if (v) { kill(v); views.delete(k); } };
C.clip = el => { clip = el; };
C.pop = k => { const v = views.get(k); if (v) { v.hot = 1; v.bump = 1; } };

C.step = dt => {
  dt = Math.min(dt, .05); t += dt;
  for (const v of views.values()) {
    let gx, gy, gw, over = false, lift = 0;
    if (v.free) { gx = v.free.x; gy = v.free.y; gw = v.free.w; }
    else if (v.el && v.el.isConnected) { const b = v.el.getBoundingClientRect(); if (!b.width) { v.mesh.visible = v.sh.visible = false; continue; } gx = b.left + b.width / 2; gy = b.top + b.height / 2; gw = b.width;
      const host = v.el.closest('button') || v.el; over = !mouse.touch && mouse.x > -900 && host.matches(':hover'); if (host.matches(':focus-visible')) lift = 1; }
    else continue;
    if (v.delay > 0) { v.delay -= dt; if (v.a === 0) continue; }
    v.mesh.visible = v.sh.visible = true;
    const k = v.fluid || v.free ? 1 - Math.exp(-dt * (C.quiet ? 40 : 13)) : 1;
    if (v.x === null) { v.x = gx; v.y = gy; v.w = gw; }
    const ox = v.x; v.x += (gx - v.x) * k; v.y += (gy - v.y) * k; v.w += (gw - v.w) * k; v.vx += ((v.x - ox) / Math.max(dt, .001) - v.vx) * Math.min(1, dt * 12);
    v.a += (1 - v.a) * Math.min(1, dt * 12); if (v.free && v.free.fade) v.mat.uniforms.a.value = v.fade = Math.max(0, (v.fade ?? 1) - dt * 5); else v.mat.uniforms.a.value = v.a;
    let ax = 0, ay = 0; const h = v.w * FH / FW;
    if (over && !C.quiet) { const q = n => Math.max(-.5, Math.min(.5, n)); ax = q((mouse.x - v.x) / v.w); ay = q((mouse.y - v.y) / h); } else if (!C.quiet) { ax = Math.sin(t * .9 + v.order) * .13; ay = Math.cos(t * .7 + v.order * 1.3) * .1; }
    v.tx += (ax - v.tx) * Math.min(1, dt * 10); v.ty += (ay - v.ty) * Math.min(1, dt * 10);
    v.bump = (v.bump || 0) * Math.exp(-dt * 7); v.hot *= Math.exp(-dt * 6); v.up = (v.up || 0) + ((over || lift ? 1 : 0) - (v.up || 0)) * Math.min(1, dt * 14);
    const s = 1 + v.bump * .22 + v.up * .05, rot = (v.free ? 0 : -v.fan) - Math.max(-.35, Math.min(.35, v.vx * .00035)); v.r += (rot - v.r) * Math.min(1, dt * 12);
    v.mesh.position.set(v.x - vw / 2, vh / 2 - v.y + v.up * 5 + v.bump * 10, 0); v.mesh.scale.set(v.w * s, h * s, 1); v.mesh.rotation.set(v.ty * .55, v.tx * .6, v.r);
    v.sh.position.set(v.mesh.position.x + 3 + v.up * 3, v.mesh.position.y - 5 - v.up * 7, 0); v.sh.scale.copy(v.mesh.scale); v.sh.rotation.copy(v.mesh.rotation); v.sh.material.opacity = .3 * v.mat.uniforms.a.value;
    const o = (v.free ? 1000 : 0) + v.order * 4 + (lift || over ? 2.5 : 0); v.sh.renderOrder = o; v.mesh.renderOrder = o + 1;
    const u = v.mat.uniforms; u.t.value = C.quiet ? 0 : t + v.order; u.tilt.value.set(v.tx, v.ty); u.hot.value = v.hot; v.dim += ((v.muted ? .75 : 0) - v.dim) * Math.min(1, dt * 10); u.dim.value = v.dim; u.ice.value += ((v.frozen ? .8 : 0) - u.ice.value) * Math.min(1, dt * 8);
  }
};
C.render = () => { ren.setScissorTest(false); ren.clear(); if (clip && clip.isConnected) { const b = clip.getBoundingClientRect(); ren.setScissor(b.left, vh - b.bottom, b.width, b.height); ren.setScissorTest(true); } ren.render(scene, cam); };
})();
