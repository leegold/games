/* Ninth Salvo: the 3D world. Three.js draws the scene at a tiny resolution, then a shader adds
   the sky, outlines and dithering. The browser scales it up with hard pixels. */
(function () {
'use strict';
const NS = window.NS, { vox } = NS;
THREE.ColorManagement.enabled = false;
const PI = Math.PI, R = new THREE.Vector3(1, 0, -1).normalize(), U = new THREE.Vector3(-1, 0, -1).normalize();
const at = (r, u, y = 0) => new THREE.Vector3(R.x * r + U.x * u, y, R.z * r + U.z * u);
const W = NS.world = { t: 0, speed: 1, region: null, portrait: false, quiet: false };

const BIOMES = [
  { sky: ['#f7b98a', '#d9604f', '#5a2340'], planet: ['#ffe2b0', '#e98a55', '#a83c45'], pos: [.72, .74, .30], ring: 1, stars: .6, sun: '#ffe0b8', amb: '#8a6f9a', floor: ['#4e6a6d', '#456063', '#577477', '#3d5558'], edge: '#2a3b40', line: '#e9a820', mote: '#ffd9a0' },
  { sky: ['#bfe9d8', '#4aa39c', '#123c4c'], planet: ['#f4fff6', '#c3e6dc', '#7bb8b4'], pos: [.24, .78, .15], ring: 0, stars: .3, sun: '#ffe9d0', amb: '#4f8fa6', floor: ['#b9d6d2', '#a9cbc9', '#cfe3da', '#93bcbf'], edge: '#6ea7a8', line: '#8fd6cf', mote: '#ffffff' },
  { sky: ['#b8343f', '#5e1730', '#1c0c1c'], planet: ['#2a0f1e', '#1c0a16', '#12060f'], pos: [.5, .80, .24], ring: 2, stars: .25, sun: '#ffc9a0', amb: '#7a3f62', floor: ['#6a2b3a', '#5c2433', '#793543', '#4d1d2c'], edge: '#31121f', line: '#9fbf2a', mote: '#d4f552' },
];

let ren, scene, cam, rt, post, postScene, postCam, sun, amb, ground, stage, mapG, fx, parts, dome, ringT, px = 2, low = [1, 1], ppu = 50, shake = 0, flash, biome = -1;
let squad = {}, foes = {}, tweens = [];

W.init = canvas => {
  ren = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  ren.outputColorSpace = THREE.LinearSRGBColorSpace;
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.BasicShadowMap;
  scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 80);
  amb = new THREE.HemisphereLight('#fff', '#888', 1.5 * PI * .55); scene.add(amb);
  sun = new THREE.DirectionalLight('#fff', PI * .85); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .03;
  sun.position.set(9, 13, -3); scene.add(sun);
  flash = new THREE.PointLight('#ffd9a0', 0, 9, 1.2); scene.add(flash);
  stage = new THREE.Group(); mapG = new THREE.Group(); fx = new THREE.Group(); scene.add(stage, mapG, fx);
  // particles: one instanced mesh of tiny cubes
  parts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 420); parts.frustumCulled = false;
  parts.list = []; parts.count = 0; parts.setColorAt(0, new THREE.Color()); scene.add(parts);
  dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 }, t: { value: 0 }, hit: { value: 0 } },
    vertexShader: 'varying vec3 p;varying vec3 n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;varying vec3 n;uniform float a,t,hit;void main(){float r=pow(1.-abs(n.z),2.);float l=step(.86,fract(p.y*5.+t*.4));gl_FragColor=vec4(mix(vec3(.45,.95,.88),vec3(1.),hit),a*(r*.75+l*.35+hit*.5));}' }));
  dome.visible = false; fx.add(dome);
  const rv = new vox.Vox(); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) rv.box(x > 0 ? 6 : -9, 0, z * 9, 4, 1, 1, '!#fff3b0').box(x * 9, 0, z > 0 ? 6 : -9, 1, 1, 4, '!#fff3b0');
  ringT = rv.mesh(); ringT.visible = false; fx.add(ringT);

  rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rt.depthTexture = new THREE.DepthTexture(4, 4);
  post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { c: { value: rt.texture }, d: { value: rt.depthTexture }, r: { value: new THREE.Vector2() }, t: { value: 0 }, s0: { value: new THREE.Color() }, s1: { value: new THREE.Color() }, s2: { value: new THREE.Color() }, p0: { value: new THREE.Color() }, p1: { value: new THREE.Color() }, p2: { value: new THREE.Color() }, pp: { value: new THREE.Vector3() }, ring: { value: 0 }, stars: { value: 0 }, dim: { value: 0 }, hurt: { value: 0 } },
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
uniform sampler2D c,d;uniform vec2 r;uniform float t,ring,stars,dim,hurt;uniform vec3 s0,s1,s2,p0,p1,p2,pp;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float bayer(vec2 a){return b2(.25*a)*.0625+b2(.5*a)*.25+b2(a);}
vec3 sky(vec2 f){
  vec2 q=f/r;float dt=bayer(f)-.5;float m=max(r.x,r.y*.8);
  float g=q.y+n(vec2(f.x/m*3.+t*.01,q.y*9.))*.16-.05+dt*.07;
  g=floor(g*11.)/11.;
  vec3 col=g<.5?mix(s0,s1,clamp(g*2.,0.,1.)):mix(s1,s2,clamp(g*2.-1.,0.,1.));
  vec2 cell=floor(f/7.);float s=h(cell);vec2 o=floor(vec2(h(cell+3.),h(cell+7.))*6.);
  if(s<stars*.16*smoothstep(.35,.9,q.y)&&all(equal(floor(mod(f,7.)),o)))col=mix(col,vec3(1.,.96,.84),.55+.45*sin(t*1.5+s*90.));
  vec2 v=(f-vec2(pp.x*r.x,pp.y*r.y))/(pp.z*m);float l=length(v);
  if(ring>1.5){float gl=smoothstep(1.7,1.,l)+dt*.25;if(l>1.&&gl>.2)col=mix(col,vec3(.95,.55,.35),floor(gl*4.)/4.);}
  if(l<1.){float z=sqrt(1.-l*l);float li=dot(vec3(v,z),normalize(vec3(-.5,.55,.6)));
    float bd=n(vec2(v.x*1.5+t*.012,v.y*8.+n(v*3.)*1.6));float k=li*.85+bd*.4-.1+dt*.2;
    col=k>.72?p0:k>.38?p1:p2;if(li<.02+dt*.2)col=mix(p2,s2,.6);}
  if(ring>.5&&ring<1.5){vec2 e=mat2(.94,.34,-.34,.94)*v;e.y*=4.2;float w=length(e);
    if(w>1.35&&w<2.05&&!(l<1.&&e.y>0.)&&abs(w-1.66)>.05){float k=n(vec2(w*18.,1.))+dt*.5;col=k>.5?p0:mix(p1,p0,.4);}}
  return col;}
float dep(vec2 f){return texture2D(d,(f)/r).x;}
void main(){
  vec2 f=gl_FragCoord.xy;float z=dep(f);vec3 col;
  float e=0.;vec2 k[4];k[0]=vec2(1,0);k[1]=vec2(-1,0);k[2]=vec2(0,1);k[3]=vec2(0,-1);
  float nx=0.;for(int i=0;i<4;i++){float q=dep(f+k[i]);nx=max(nx,q-z);e=max(e,z-q);}
  if(z>=.9999){col=sky(f);if(e>.004)col=mix(col,vec3(.10,.08,.13),.85);}
  else{col=texture2D(c,f/r).rgb;
    float dt=(bayer(f)-.5);col=floor(col*20.+dt*.9+.5)/20.;
    if(e>.0055)col*=.42;else if(nx>.0055)col=min(col*1.22+.03,vec3(1.));}
  vec2 q=f/r-.5;col*=1.-dot(q,q)*.35;
  col=mix(col,vec3(.85,.12,.08),hurt*clamp(dot(q,q)*2.4+(bayer(f)-.5)*.2,0.,1.));
  col*=1.-dim;
  gl_FragColor=vec4(col,1.);}` });
  postScene = new THREE.Scene(); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false; postScene.add(quad); postCam = new THREE.Camera();
  for (const s of NS.SUIT_KEYS) { const g = vox.operative(s); g.scale.setScalar(.88); squad[s] = { s, g, pos: new THREE.Vector3(), kick: 0, lift: 0, ph: NS.SUIT_KEYS.indexOf(s) * 1.7 }; stage.add(g); }
};

/* ---------- places ---------- */
W.setBiome = i => {
  if (biome === i) return; biome = i; const B = BIOMES[i], u = post.uniforms;
  B.sky.forEach((c, k) => u['s' + k].value.set(c)); B.planet.forEach((c, k) => u['p' + k].value.set(c)); u.pp.value.set(...B.pos); u.ring.value = B.ring; u.stars.value = B.stars;
  sun.color.set(B.sun); amb.color.set('#ffffff').lerp(new THREE.Color(B.amb), .45); amb.groundColor.set(B.amb);
  if (ground) { stage.remove(ground); drop(ground); }
  ground = new THREE.Group(); stage.add(ground);
  const N = 30, half = .5, list = [], h = (x, z) => Math.abs(Math.sin(x * 91.7 + z * 47.3 + i * 13) * 9973) % 1;
  for (let x = -N; x < N; x++) for (let z = -N; z < N; z++) {
    const wx = (x + .5) * half, wz = (z + .5) * half, r = (wx - wz) / Math.SQRT2, q = -(wx + wz) / Math.SQRT2;
    const d = Math.hypot(r / 6.6, q / 5.9) + (h(x >> 1, z >> 1) - .5) * .16; if (d > 1) continue;
    const mid = Math.hypot(r / 5.4, q / 4.8); let y = 0, c;
    if (i === 0) { const seam = ((x + 60) % 4 === 0 || (z + 60) % 4 === 0); c = B.floor[Math.floor(h(x >> 2, z >> 2) * 3)]; if (seam) c = B.floor[3]; if (Math.abs(Math.abs(q) - 4.1) < .28 && mid < 1.02) c = (x - z + 90) % 4 < 2 ? B.line : '#1b1a24'; }
    else { const n = Math.sin(x * .45 + i) * Math.cos(z * .38) + (h(x, z) - .5) * .8; c = B.floor[n > .5 ? 2 : n < -.5 ? 3 : h(x, z) > .5 ? 0 : 1]; if (i === 2 && Math.abs(Math.sin(x * .5 + Math.sin(z * .6) * 1.5)) < .1) c = B.line; }
    if (mid > .9) y = Math.floor(h(x + 5, z) * 2.4) * .17 * (i ? 1.6 : .6);
    const deep = 1 + h(x, z + 9) * 1.4 * (d > .8 ? 1 : 0) + (1 - d) * 2.2;
    list.push([wx, y, wz, deep, c]);
  }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(half, 1, half), new THREE.MeshLambertMaterial(), list.length), M = new THREE.Matrix4(), col = new THREE.Color();
  list.forEach(([x, y, z, dp, c], k) => { M.makeScale(1, dp, 1).setPosition(x, y - dp / 2, z); m.setMatrixAt(k, M); col.set(c).multiplyScalar(.95 + h(k, 3) * .08); m.setColorAt(k, col); });
  m.receiveShadow = true; ground.add(m);
  const put = (name, r, u, rot = 0, sc = 1, ...a) => { const p = vox.prop(name, ...a); p.position.copy(at(r, u)); p.rotation.y = rot; p.scale.setScalar(sc); ground.add(p); };
  if (i === 0) { put('crane', -4.6, 3.4, 2.2); put('crate', 5.3, 2.4, .3); put('crate', 5.7, 1.2, .9, .8, '#0f8f86'); put('crate', -5.6, .6, .2, .9, '#e8492f'); put('tank', 4.6, 3.6); put('tank', 5.4, -2); put('lamp', -5.4, -2.4); put('lamp', 5.6, .1); put('lamp', 1, 4.9); put('crate', -1.4, 4.9, .5); put('crate', -2.2, -5, .1, .7); put('lamp', 2.6, -4.9); }
  if (i === 1) { put('crystal', -5, 2.6, .4, 1.5); put('crystal', -5.6, 1.6, 1.4, .9); put('crystal', 5.4, 2.2, 2, 1.7); put('crystal', 4.7, 3.4, 1, 1); put('crystal', .9, 5, 3, 1.3); put('crystal', 5.7, -1.8, 1, .8); put('crystal', -4.6, -3.2, 5, .7); put('drift', -2, 4.9, .4, 1.3); put('drift', 5.2, .4, 1, 1.1); put('drift', -5.6, -1, 2, 1.2); put('drift', 2.6, -5, 1); put('lamp', -1.8, -5.1); }
  if (i === 2) { put('rib', -5.4, 2.4, .8, 1.3); put('rib', -4.9, 3.6, .8, 1.1); put('rib', 5.4, 2.4, -2.3, 1.3); put('rib', 4.9, 3.6, -2.3, 1.1); for (const [r, u, s] of [[0, 5, 1.4], [1.2, 4.9, .9], [-5.8, -.6, 1.1], [5.8, -1.2, 1.3], [-4.6, -3.4, .9], [2.6, -5, .8], [-2, -5.1, 1]]) put('polyp', r, u, r, s); }
};
function drop(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); }

const SPOTS = {
  land: { squad: [[-2.3, -1.9], [-3.6, -.6], [-2.4, .9], [-4, 2.1]], foes: [[[2.7, .1]], [[1.9, -1.2], [3.7, 1.2]], [[1.4, -1.5], [3.9, -.9], [2.7, 1.9]], [[1.3, -1.6], [3.9, -1.5], [1.5, 1.9], [4.1, 1.7]]], w: 11.6, h: 6.2, mid: .75 },
  port: { squad: [[-2.2, -2.5], [-.75, -3.3], [.75, -3.3], [2.2, -2.5]], foes: [[[0, 2]], [[-1.4, 2], [1.4, 2]], [[-1.95, 1.5], [0, 3.6], [1.95, 1.5]], [[-2.1, 1.4], [-.85, 4], [.85, 1.4], [2.1, 4]]], w: 6.1, h: 6.3, mid: 1.15 },
};
const spots = () => W.portrait ? SPOTS.port : SPOTS.land;
/* turn a model part of the way towards the camera, so you can see its face */
function turn(a, k) { let d = PI / 4 - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }
function place(instant) {
  const s = spots(), list = Object.values(foes).filter(f => !f.dead).sort((a, b) => a.slot - b.slot), F = s.foes[Math.max(0, Math.min(4, list.length) - 1)];
  Object.values(squad).forEach((o, i) => { o.pos.copy(at(...s.squad[i])); o.g.position.copy(o.pos); const c = at(W.portrait ? 0 : 3, W.portrait ? 2 : 0).sub(o.pos); o.g.rotation.y = turn(Math.atan2(c.x, c.z), W.portrait ? .22 : .3); });
  const wide = W.portrait ? 1 : Math.max(1, Math.min(1.3, W.region.w / ppu / 11.6)); // spread out on a wide, short screen
  list.forEach((o, i) => { const p = at(F[i][0] * wide, F[i][1]); o.pos.copy(p); if (instant) o.g.position.copy(p); const c = at(W.portrait ? 0 : -3, W.portrait ? -3 : 0).sub(p); o.g.rotation.y = turn(Math.atan2(c.x, c.z), W.portrait ? .1 : .52); });
}

/* region: the part of the screen (CSS pixels) the action should sit in */
W.layout = (vw, vh, region) => {
  W.region = region; W.vw = vw; W.vh = vh; const fit = q => Math.min(region.w / q.w, region.h / q.h); W.portrait = W.mode === 'map' ? region.w / region.h < 1.25 : fit(SPOTS.port) > fit(SPOTS.land) * 1.12;
  px = Math.max(2, Math.round(Math.min(region.w, region.h * 1.7) / 330)); if (vw < 600) px = 2;
  low = [Math.ceil(vw / px), Math.ceil(vh / px)];
  ren.setPixelRatio(1); ren.setSize(low[0], low[1], false); rt.setSize(low[0], low[1]); post.uniforms.r.value.set(low[0], low[1]);
  const s = W.mode === 'map' ? { w: W.portrait ? 6 : 11.4, h: W.portrait ? 7.4 : 5.6, mid: .5 } : spots();
  ppu = Math.min(region.w / s.w, region.h / s.h);
  mapU = Math.min(4, (region.h / ppu - (W.portrait ? 2.7 : 3)) / (W.portrait ? 3 : 2) * 2);
  const wpx = low[0] * px, hpx = low[1] * px, cx = region.x + region.w / 2, cy = region.y + region.h / 2;
  cam.left = -cx / ppu; cam.right = (wpx - cx) / ppu; cam.top = cy / ppu + s.mid; cam.bottom = -(hpx - cy) / ppu + s.mid;
  cam.updateProjectionMatrix(); place(true); if (W.mode === 'map' && W.mapData) placeMap();
  aim();
};
function aim() { const j = shake > .01 ? shake : 0; cam.position.set(20, 16.33, 20); cam.lookAt(0, 0, 0); if (j) { cam.position.addScaledVector(R, (Math.random() - .5) * j); cam.position.y += (Math.random() - .5) * j; } cam.updateMatrixWorld(); }
const V = new THREE.Vector3();
W.project = p => { V.copy(p).project(cam); return { x: (V.x + 1) / 2 * low[0] * px, y: (1 - V.y) / 2 * low[1] * px }; };
W.foeScreen = id => { const f = foes[id]; if (!f) return null; const a = W.project(f.pos), b = W.project(V.copy(f.pos).setY(f.g.userData.h * f.size + .1).clone()); return { x: a.x, foot: a.y, top: b.y }; };
W.squadScreen = s => { const o = squad[s], a = W.project(o.pos), b = W.project(o.pos.clone().setY(2.1)); return { x: a.x, foot: a.y, top: b.y }; };

/* ---------- modes ---------- */
W.setMode = m => { W.mode = m; stage.visible = m !== 'map'; mapG.visible = m === 'map'; if (m !== 'battle') { ringT.visible = dome.visible = false; W.clearFoes(); } };
W.clearFoes = () => { for (const f of Object.values(foes)) { stage.remove(f.g); drop(f.g); if (f.wall) { stage.remove(f.wall); drop(f.wall); } } foes = {}; };
let slotN = 0;
W.addFoe = (e, from) => {
  const g = vox.foe(e.key), D = NS.ENEMIES[e.key], size = D.boss ? 1.05 : D.elite ? 1.02 : .98; g.scale.setScalar(size);
  const f = foes[e.id] = { id: e.id, g, size, pos: new THREE.Vector3(), slot: slotN++, ph: slotN * 2.1, kick: 0, white: 0, burn: 0, lunge: 0 };
  stage.add(g); place(false); g.position.copy(from && foes[from] ? foes[from].pos : f.pos);
  if (!from) g.position.y = 6; f.rise = !from; return f;
};
W.setCover = (id, on) => { const f = foes[id]; if (!f) return; if (on && !f.wall) { f.wall = vox.prop('wall'); f.wall.scale.setScalar(1.1); stage.add(f.wall); f.wy = -1; } if (f.wall) f.up = on; };
W.setBurn = (id, n) => { if (foes[id]) foes[id].burn = n; };
W.setTarget = id => { W.target = id; };
W.setShield = n => { W.shield = n; };
W.removeFoe = id => { const f = foes[id]; if (!f) return; f.dead = true; stage.remove(f.g); drop(f.g); if (f.wall) { stage.remove(f.wall); drop(f.wall); } delete foes[id]; place(false); };

/* ---------- star map ---------- */
let mapU = 2; // spacing of rows (or lanes, on a wide screen), set from the space there is
/* The map is longer than the screen, so W.scroll says which row sits in the middle. */
W.scroll = 2; W.scrollTo = 2;
const mapRow = (row, lane, s) => W.portrait ? at((lane - 1) * 1.9, (row - s) * mapU) : at((row - s) * 2.2, (lane - 1) * -mapU);
const mapPos = (row, lane) => mapRow(row, lane, 0);
const mapShift = () => mapRow(0, 1, W.scroll);
W.rowPx = () => W.portrait ? mapU / 2 * ppu : 2.2 * ppu; // how far apart rows are on screen
W.clampScroll = s => { const n = W.mapData ? W.mapData.map.length - 1 : 4; return Math.max(Math.min(W.portrait ? 1.5 : 2, n / 2), Math.min(Math.max(n - (W.portrait ? 1.35 : 2.1), n / 2), s)); };
W.showMap = run => { W.mapData = run; placeMap(); };
function placeMap() {
  const run = W.mapData; while (mapG.children.length) { drop(mapG.children[0]); mapG.remove(mapG.children[0]); }
  const can = NS.reachable(run); W.pads = [];
  const icon = { shop: 'shop', camp: 'tent', event: 'beacon', workshop: 'bench', salvage: 'wreck', lab: 'tubes', market: 'tarp' };
  run.map.forEach((row, y) => row.forEach((n, x) => {
    if (!n) return; const p = mapPos(y, x), done = y < run.row || (y === run.row), here = y === run.row && x === run.lane, open = y === run.row + 1 && can.includes(x);
    const pad = new vox.Vox(), B = BIOMES[run.sector], big = n.type === 'boss' ? 13 : 9;
    pad.ball(0, 0, 0, big, 1.5, big, (a, b, c, d) => d > .78 && open ? '!#fff3b0' : (a + c) % 6 === 0 ? B.floor[3] : B.floor[0]);
    for (let k = 1; k < 9; k++) { const r = big * (1 - k / 9) * .95; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (a * a + c * c < r * r && (Math.abs(Math.sin(a * 3.1 + c * 5.7 + k)) < 1.1 - k / 12)) pad.set(a, -k, c, k > 5 ? B.edge : B.floor[3]); }
    const g = new THREE.Group(); g.add(pad.mesh()); g.position.copy(p);
    let ic = here ? vox.prop('ship') : n.foes ? vox.foe(n.foes[0]) : vox.prop(icon[n.type]);
    ic.scale.setScalar(here ? .65 : n.type === 'boss' ? .55 : n.type === 'elite' ? .5 : n.foes ? .56 : .55); ic.position.y = .15; ic.rotation.y = here ? (W.portrait ? 2.35 + PI / 2 : 2.35) : .75;
    if (done && !here) ic.visible = false;
    if (n.hazard && !done) { const w = vox.prop('sign'); w.position.set(.42, .1, .42); w.rotation.y = .78; w.scale.setScalar(.6); g.add(w); }
    g.add(ic); mapG.add(g); W.pads.push({ row: y, lane: x, node: n, g, ic, open, here, done, p });
    for (const l of n.next) { const q = mapPos(y + 1, l), lit = here || (run.path[y] === x && run.path[y + 1] === l), len = p.distanceTo(q), cnt = Math.floor(len / .24);
      for (let i = 4; i < cnt - 3; i++) { const d = new vox.Vox().box(0, 0, 0, 2, 1, 2, lit ? '!#fff3b0' : B.edge).mesh(); d.position.lerpVectors(p, q, i / cnt); mapG.add(d); } }
  }));
}
W.padScreen = (row, lane) => W.project(mapPos(row, lane).add(mapShift()));
W.ppu = () => ppu;

/* ---------- animation ---------- */
W.tween = (ms, f) => new Promise(done => tweens.push({ t: 0, ms, f, done }));
W.wait = ms => W.tween(ms, () => {});
const rand = (a, b) => a + Math.random() * (b - a);
function burst(p, n, cols, pow = 3, up = 2, size = .09, life = .7) { for (let i = 0; i < n; i++) { if (parts.list.length >= 420) parts.list.shift(); const a = rand(0, 6.28), v = rand(.3, 1) * pow; parts.list.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * v, rand(.2, 1.2) * up, Math.sin(a) * v), c: new THREE.Color(cols[i % cols.length]), s: rand(.6, 1.3) * size, l: life * rand(.6, 1.2), g: 7 }); } }
const chest = f => f.pos.clone().setY((f.g.userData.h || 2) * (f.size || 1) * .5);
function lit(p, c, k = 14) { flash.position.copy(p).y += .6; flash.color.set(c); flash.intensity = k; }
W.shake = n => { shake = Math.max(shake, W.quiet ? n * .15 : n); };
function tracer(a, b, col, w) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, w, 1), new THREE.MeshBasicMaterial({ color: col })), d = a.distanceTo(b); m.position.lerpVectors(a, b, .5); m.lookAt(b); m.scale.z = d; fx.add(m); return W.tween(170, k => { m.scale.x = m.scale.y = 1 - k; }).then(() => { fx.remove(m); drop(m); }); }

W.fire = async (s, id, big) => {
  const o = squad[s], f = foes[id]; if (!o || !f) return;
  const col = { breach: '#ffb45e', scope: '#fff3b0', forge: '#7ff0df', echo: '#e3c2ff' }[s];
  const dir = f.pos.clone().sub(o.pos).normalize(), a = o.pos.clone().addScaledVector(dir, o.g.userData.muzzle).setY(.95), b = chest(f);
  o.kick = 1; lit(a, col, 10); burst(a, 6, [col, '#ffffff'], 1.5, 1, .06, .3);
  const n = s === 'breach' ? 4 : s === 'forge' ? 2 : 1;
  for (let i = 0; i < n; i++) tracer(a, b.clone().add(new THREE.Vector3(rand(-.3, .3) * (n - 1) / 2, rand(-.3, .3), rand(-.3, .3) * (n - 1) / 2)), col, s === 'echo' ? .3 : s === 'scope' ? .13 : .08);
  await W.wait(60); f.white = 1; f.kick = big ? 1.4 : .8; burst(b, big ? 26 : 12, [col, '#d4f552', '#5b4660'], big ? 4 : 2.6, 2.4); W.shake(big ? .35 : .14);
};
W.hitFoe = (id, how) => { const f = foes[id]; if (!f) return; const b = chest(f); f.white = 1; f.kick = 1; lit(b, how === 'burn' ? '#ff8a3c' : '#ffd9a0', 16);
  burst(b, 22, how === 'burn' ? ['#f0602f', '#ffe08a', '#e8492f'] : how === 'mirror' ? ['#b6fff2', '#ffffff'] : ['#ffe08a', '#d4f552', '#5b4660'], 3.4, 3); W.shake(.2); };
W.blast = id => { const f = foes[id]; if (!f) return; const g = vox.prop('boom'); g.position.copy(f.pos); fx.add(g); lit(chest(f), '#ff9a4a', 26); W.shake(.4); W.tween(330, k => g.scale.setScalar(.2 + Math.sin(k * PI * .75) * 1.1 * (1 - k * k * k))).then(() => { fx.remove(g); drop(g); }); W.hitFoe(id); };
W.soak = id => { const f = foes[id]; if (f && f.wall) { burst(f.wall.position.clone().setY(.5), 14, ['#d9c7b4', '#5b4660'], 2.4, 2); f.wk = 1; } };
W.die = async id => { const f = foes[id]; if (!f) return; const b = chest(f), g = f.g; f.dying = true; burst(b, 60, ['#5b4660', '#d9c7b4', '#d4f552', '#3a2c42'], 4.4, 4.5, .13, 1.1); lit(b, '#d4f552', 22); W.shake(.45);
  await W.tween(260, k => { g.scale.set(f.size * (1 + k * .5), f.size * Math.max(.02, 1 - k), f.size * (1 + k * .5)); }); W.removeFoe(id); };
W.foeAttack = async (id, hurtN, how) => { const f = foes[id]; if (!f) return; if (how === 'burst') W.blast(id); await W.tween(150, k => f.lunge = Math.sin(k * PI / 2));
  const ks = Object.values(squad), o = ks[Math.floor(Math.random() * 4)], b = o.pos.clone().setY(1), a = chest(f).addScaledVector(o.pos.clone().sub(f.pos).normalize(), .8);
  tracer(a, b, '#d4f552', .2); if (hurtN) { ks.forEach(q => q.lift = 1); burst(b, 18, ['#ff7a4a', '#ffd9a0'], 3, 2.6); lit(b, '#ff5a3c', 18); W.shake(.4); post.uniforms.hurt.value = .9; } else { dome.material.uniforms.hit.value = 1; burst(b, 12, ['#b6fff2', '#ffffff'], 2.4, 2); W.shake(.1); }
  W.tween(200, k => f.lunge = 1 - k); };
W.foeAct = async id => { const f = foes[id]; if (!f) return; burst(chest(f), 18, ['#d4f552', '#9fbf2a'], 1.8, 3.4, .08, .9); lit(chest(f), '#d4f552', 14); await W.tween(300, k => f.lunge = -Math.sin(k * PI) * .4); f.lunge = 0; };
W.zap = (id, big) => { const f = foes[id]; if (!f) return; const a = chest(f), b = a.clone(); b.y += 5; b.x += rand(-1, 1); const m = b.clone().lerp(a, .5); m.x += .5; tracer(b, m, '#bdf4ff', big ? .22 : .12); tracer(m, a, '#ffffff', big ? .22 : .12); burst(a, big ? 26 : 12, ['#bdf4ff', '#ffffff', '#6fc7d8'], 2.4, 2.6); lit(a, '#bdf4ff', 20); f.white = 1; };
W.doomFx = id => { const f = foes[id]; if (f) { burst(f.pos.clone().setY(.2), 20, ['#cba8ff', '#5f3f9a'], .7, 5, .1, 1); lit(chest(f), '#a77be6', 14); } };
W.meteors = async () => { const rocks = []; for (let i = 0; i < 7; i++) { const g = vox.prop('rock'); g.scale.setScalar(rand(.5, 1.1)); g.position.copy(at(rand(-4.5, 4.5), rand(-3, 3.5), 9 + i)); fx.add(g); rocks.push([g, g.position.clone()]); } await W.tween(520, k => rocks.forEach(([g, p], i) => { g.position.y = Math.max(0, p.y * (1 - Math.min(1, k * (1.25 - i * .03)))); g.rotation.x = k * 5; })); for (const [g] of rocks) { burst(g.position, 14, ['#7a5a4a', '#ff9a4a', '#ffe08a'], 3.4, 3.4, .11); fx.remove(g); drop(g); } W.shake(.7); lit(new THREE.Vector3(0, 1, 0), '#ff9a4a', 30); };
W.mendFx = id => { const f = foes[id]; if (f) burst(chest(f), 16, ['#d4f552', '#ffffff'], 1, 4, .08, .9); };
W.healFx = () => { for (const o of Object.values(squad)) burst(o.pos.clone().setY(.4), 7, ['#e3c2ff', '#b6fff2'], .8, 4, .08, .9); };
W.cheer = () => { for (const o of Object.values(squad)) o.cheer = 1; };
W.dim = v => { W.dimTo = v; };

W.step = dt => {
  dt = Math.min(dt, .05); const st = dt * W.speed; W.t += dt; const t = W.t;
  for (const w of tweens.slice()) { w.t += st * 1000; const k = Math.min(1, w.t / w.ms); w.f(k); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.done(); } }
  const calm = W.quiet ? .2 : 1;
  for (const o of Object.values(squad)) {
    o.kick *= Math.exp(-dt * 9); o.lift *= Math.exp(-dt * 6); if (o.cheer) o.cheer = Math.max(0, o.cheer - dt * .5);
    const breathe = Math.floor(Math.sin(t * 2.4 + o.ph) * 1.4) / 48 * calm;
    o.g.scale.set(.88, .88 * (1 + breathe - o.lift * .12), .88); o.g.position.y = o.cheer ? Math.abs(Math.sin(t * 9 + o.ph)) * .35 * o.cheer : 0;
    o.g.userData.arm.position.z = -o.kick * .28; o.g.userData.arm.position.y = breathe * .6;
    if (o.g.userData.orb) o.g.userData.orb.position.y = (o.s === 'forge' ? 2.05 : 1.08) + Math.sin(t * 2 + o.ph) * .1;
  }
  for (const f of Object.values(foes)) {
    if (f.dying) continue; const g = f.g; f.kick *= Math.exp(-dt * 8); f.white *= Math.exp(-dt * 10);
    const d = V.set(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y)).clone(), goal = f.pos.clone().addScaledVector(d, -f.kick * .35 + f.lunge * .9), y = g.position.y;
    g.position.lerp(goal, 1 - Math.exp(-st * 14)); // drop in once, then stay down: from there floaters ease into their hover
    const falling = !f.landed && y > .05; if (!falling) f.landed = true; f.hover = falling || !g.userData.float ? 0 : Math.min(1, (f.hover || 0) + st * 2);
    g.position.y = falling ? Math.max(0, y - st * 16) : (.12 + Math.sin(t * 2 + f.ph) * .12 * calm) * f.hover;
    if (f.rise && falling && g.position.y === 0) { f.rise = false; burst(f.pos.clone().setY(.1), 14, BIOMES[biome].floor, 2.6, 1.6); W.shake(.18); }
    const sq = Math.sin(t * 2.8 + f.ph) * .035 * calm + f.kick * .12; g.scale.set(f.size * (1 + sq * .6), f.size * (1 - sq), f.size * (1 + sq * .6));
    g.children.forEach(m => { if (m.material.emissive) m.material.emissive.setScalar(f.white > .3 ? f.white * .9 : 0); });
    if (f.burn && Math.random() < dt * 26) burst(f.pos.clone().add(new THREE.Vector3(rand(-.5, .5), rand(.2, 1.4), rand(-.5, .5))), 1, [Math.random() < .5 ? '#f0602f' : '#ffe08a'], .3, 3, .12, .6);
    if (f.wall) { f.wy += ((f.up ? 0 : -1) - f.wy) * Math.min(1, dt * 10); f.wk = (f.wk || 0) * Math.exp(-dt * 9); f.wall.position.copy(f.pos).addScaledVector(d, .95 + f.size * .15 - f.wk * .2).setY(f.wy); f.wall.rotation.y = g.rotation.y; f.wall.visible = f.wy > -.92; }
  }
  const tg = W.mode === 'battle' && foes[W.target]; ringT.visible = !!tg; if (tg) { ringT.position.copy(tg.pos).setY(.03); ringT.rotation.y = tg.g.rotation.y; ringT.scale.setScalar((1.12 + Math.sin(t * 5) * .06) * Math.max(1, tg.g.userData.h / 2.4)); }
  const du = dome.material.uniforms; du.t.value = t; du.hit.value *= Math.exp(-dt * 7); const want = W.shield ? Math.min(.75, .35 + W.shield / 120) : 0; du.a.value += (want - du.a.value) * Math.min(1, dt * 7); dome.visible = W.mode === 'battle' && du.a.value > .02;
  if (dome.visible) { const s = spots().squad, c = W.portrait ? at(0, -2.8) : at(-3.1, .1); dome.position.copy(c).setY(.4); dome.scale.set(3, 2.5, 3); if (W.portrait) dome.scale.set(3.1, 2.2, 3.1); }
  // particles
  const M = new THREE.Matrix4(); let k = 0;
  for (const p of parts.list) { p.l -= dt; p.v.y -= p.g * dt; p.p.addScaledVector(p.v, dt); if (p.p.y < .04 && p.v.y < 0 && W.mode !== 'map') { p.p.y = .04; p.v.y *= -.35; p.v.x *= .6; p.v.z *= .6; } }
  parts.list = parts.list.filter(p => p.l > 0);
  if (Math.random() < dt * 9 * calm && W.mode !== 'map' && biome >= 0) parts.list.push({ p: at(rand(-6, 6), rand(-4, 5), biome === 1 ? 5 : .2), v: new THREE.Vector3(.3, biome === 1 ? -1 : .5, -.2), c: new THREE.Color(BIOMES[biome].mote), s: .05, l: 5, g: 0 });
  for (const p of parts.list) { if (k >= 420) break; const s = p.s * Math.min(1, p.l * 5); M.makeScale(s, s, s).setPosition(p.p); parts.setMatrixAt(k, M); parts.setColorAt(k++, p.c); }
  parts.count = k; parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true;
  if (W.mode === 'map' && W.mapData) { const d = W.scrollTo - W.scroll; if (Math.abs(d) > .001) { W.scroll += d * Math.min(1, dt * 9); if (W.onScroll) W.onScroll(); } mapG.position.copy(mapShift()); }
  if (W.mode === 'map' && W.pads) for (const p of W.pads) { p.g.visible = Math.abs(p.row - W.scroll) < 4.6; p.g.position.y = Math.sin(t * 1.1 + p.row * 2 + p.lane) * .06 * calm + (p.open ? .1 : 0); if (p.open && !W.quiet) p.ic.position.y = .15 + Math.abs(Math.sin(t * 3 + p.lane)) * .16; }
  flash.intensity *= Math.exp(-dt * 11); shake *= Math.exp(-dt * 9);
  const u = post.uniforms; u.t.value = W.quiet ? 0 : t; u.hurt.value *= Math.exp(-dt * 4); u.dim.value += ((W.dimTo || 0) - u.dim.value) * Math.min(1, dt * 8);
};
W.render = () => { aim(); ren.setRenderTarget(rt); ren.render(scene, cam); ren.setRenderTarget(null); ren.render(postScene, postCam); };

/* ---------- small pictures for cards and modules, rendered from the same models ---------- */
let artScene, artCam, artRT;
W.art = (group, w, h, o = {}) => {
  if (!artScene) { artScene = new THREE.Scene(); artCam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60); artScene.add(new THREE.HemisphereLight('#fff', '#8a6f9a', PI * .8)); const l = new THREE.DirectionalLight('#ffe9cc', PI * .8); l.position.set(4, 7, 6); artScene.add(l); }
  artRT = new THREE.WebGLRenderTarget(w, h);
  artScene.add(group); const a = o.angle ?? .7, z = o.zoom || 2.4, cy = o.y ?? 1.05, cx = o.x || 0;
  artCam.left = -z / 2 * w / h; artCam.right = z / 2 * w / h; artCam.top = z / 2; artCam.bottom = -z / 2; artCam.updateProjectionMatrix();
  artCam.position.set(cx + Math.sin(a) * 12, cy + 12 * (o.tilt ?? .35), Math.cos(a) * 12); artCam.lookAt(cx, cy, 0);
  const cc = ren.getClearColor(new THREE.Color()), ca = ren.getClearAlpha(); ren.setClearColor(0, 0); ren.setRenderTarget(artRT); ren.clear(); ren.render(artScene, artCam);
  const buf = new Uint8Array(w * h * 4); ren.readRenderTargetPixels(artRT, 0, 0, w, h, buf); ren.setRenderTarget(null); ren.setClearColor(cc, ca); artScene.remove(group); drop(group); artRT.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
  const A = (x, y) => x >= 0 && y >= 0 && x < w && y < h && buf[((h - 1 - y) * w + x) * 4 + 3] > 40;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((h - 1 - y) * w + x) * 4;
    if (A(x, y)) { for (let k = 0; k < 3; k++) im.data[i + k] = Math.round(buf[j + k] / 17) * 17; im.data[i + 3] = 255; }
    else if (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1)) { im.data[i] = 27; im.data[i + 1] = 26; im.data[i + 2] = 36; im.data[i + 3] = 255; } }
  g.putImageData(im, 0, 0); return c;
};
})();
