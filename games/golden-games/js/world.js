/* Golden Games: the view. Three.js draws the islands small, then one shader adds the dusk sky, the sea with the
   sun's golden path, the mist and the pixel-art outlines. The browser scales it up with hard pixels. */
(function () {
'use strict';
const GG = window.GG, canvas = document.getElementById('world'), box = document.getElementById('sky');
THREE.ColorManagement.enabled = false;
let ren; try { ren = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' }); } catch (e) { canvas.hidden = true; return; }
ren.outputColorSpace = THREE.LinearSRGBColorSpace; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.BasicShadowMap;
const NEAR = 5, FAR = 90, PI = Math.PI, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, NEAR, FAR);

/* low sun: gold from the left and behind, lavender sky everywhere else */
scene.add(new THREE.HemisphereLight('#a894d6', '#c07a72', PI * .56));
const sun = new THREE.DirectionalLight('#ffb452', PI * 1.75), fill = new THREE.DirectionalLight('#e6a3b0', PI * .2); fill.position.set(6, 5, 14); scene.add(fill, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .04;

const glintMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { t: { value: 0 } },
  vertexShader: 'attribute float seed;uniform float t;varying float k;void main(){k=pow(max(0.,sin(t*(.5+seed*.6)+seed*70.)),14.);vec4 p=modelViewMatrix*vec4(position,1.);p.z+=.35;gl_Position=projectionMatrix*p;gl_PointSize=k<.08?0.:k>.6?7.:k>.3?5.:3.;}',
  fragmentShader: 'varying float k;void main(){if(k<.08)discard;vec2 q=abs(gl_PointCoord-.5);float s=k>.6?7.:k>.3?5.:3.;if(min(q.x,q.y)*s>.55)discard;gl_FragColor=vec4(max(q.x,q.y)*s<1.1?vec3(1.,.97,.8):vec3(1.,.82,.38),1.);}' });

/* ---------- the ring of islands ---------- */
const N = GG.GAMES.length + GG.MIST, RING = 9.4, list = [];
for (let i = 0; i < N; i++) {
  const game = GG.GAMES[i], isl = game ? GG.ISLANDS[game.id]() : GG.mistIsland(i - GG.GAMES.length), hold = new THREE.Group(); hold.add(isl.group); scene.add(hold);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(isl.glints.flat(), 3)); geo.setAttribute('seed', new THREE.Float32BufferAttribute(isl.glints.map((_, k) => ((k * 7 + i * 3) % 23) / 23), 1));
  const pts = new THREE.Points(geo, glintMat); pts.frustumCulled = false; isl.group.add(pts);
  // Islands write how clear they are into the picture's alpha, and the shader fades them into the sky.
  const mats = []; isl.group.traverse(o => { if (o.isMesh) { if (!game) o.castShadow = o.receiveShadow = false; o.material.transparent = true; o.material.blending = THREE.NoBlending; mats.push(o.material); } });
  list.push(Object.assign(isl, { hold, game, mats, spin: 0, v: 0 }));
}
let ring = 0, want = 0, still = false;
GG.turnTo = i => { let d = i - want % N; d -= Math.round(d / N) * N; want += d; list[i].spin %= 2 * PI; wake(); };

const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rt.depthTexture = new THREE.DepthTexture(4, 4);
const U = { c: { value: rt.texture }, d: { value: rt.depthTexture }, r: { value: new THREE.Vector2() }, t: { value: 0 }, pan: { value: 0 }, sunp: { value: new THREE.Vector2() }, hz: { value: .6 }, calm: { value: .5 }, bg: { value: new THREE.Color('#2b2442') } };
const post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
precision highp float;uniform sampler2D c,d;uniform vec2 r,sunp;uniform float t,pan,hz,calm;uniform vec3 bg;
float h(vec2 p){p=mod(p,vec2(289.));return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float bayer(vec2 a){return b2(.25*a)*.0625+b2(.5*a)*.25+b2(a);}
vec3 ramp(float g){ // horizon to the top of the sky
  vec3 a=vec3(1.,.86,.57),b=vec3(.97,.66,.45),e=vec3(.72,.43,.55),f=vec3(.45,.36,.57),k=vec3(.27,.26,.46);
  return g<.12?mix(a,b,g/.12):g<.38?mix(b,e,(g-.12)/.26):g<.7?mix(e,f,(g-.38)/.32):mix(f,k,(g-.7)/.3);}
vec3 sky(vec2 f){
  vec2 q=f/r;float dt=bayer(f)-.5,m=min(r.y,r.x*1.5);vec2 v=(f-sunp)/m;
  float up=(q.y-hz)/(1.-hz);
  if(up>=0.){
    float glow=exp(-length(v*vec2(.8,1.5))*4.2);
    float g=up+.05-glow*.22+(n(vec2(q.x*2.+t*.004,up*7.))-.5)*.07;
    vec3 col=ramp(clamp(floor((g+dt*.045)*22.)/22.,0.,1.));
    // long thin clouds, dark above and gilded underneath
    vec2 w=vec2((f.x+pan*r.y*.12)/m*2.2+t*.006,up*13.);float cl=n(w)*.62+n(w*vec2(2.3,1.7)+9.)*.38,lo=n(w-vec2(0.,.42))*.62+n((w-vec2(0.,.42))*vec2(2.3,1.7)+9.)*.38;
    float cv=smoothstep(.02,.12,up)*smoothstep(.75,.35,up);
    if(cl*cv>.56+dt*.05)col=lo*cv<.56?mix(vec3(1.,.8,.5),col,clamp(up*1.3,0.,.75)):mix(col,vec3(.55,.36,.53),.45);
    float l=length(v);if(l<.045)col=vec3(1.,.96,.78);else if(l<.062+dt*.012)col=mix(col,vec3(1.,.88,.58),.75);
    vec2 ce=floor(f/9.);float s=h(ce);vec2 o=floor(vec2(h(ce+3.),h(ce+7.))*8.);
    if(s<.09*smoothstep(.55,1.,up)&&all(equal(floor(mod(f,9.)),o)))col=mix(col,vec3(1.,.93,.82),.45+.35*sin(t*1.2+s*900.));
    return col;}
  // the sea: the sky's colour at the horizon, deep plum close by, and the sun's path
  float dn=-up*(1.-hz)/hz,z=1./(dn+.035);
  float wv=n(vec2((f.x+pan*r.y*.3)/m*z*1.3,z*2.2+t*.35))-.5;
  float g=dn*1.55+wv*.16*smoothstep(0.,.2,dn)+dt*.05;g=floor(g*20.)/20.;
  vec3 col=g<.14?mix(vec3(.95,.66,.5),vec3(.66,.42,.55),max(g,0.)/.14):g<.5?mix(vec3(.66,.42,.55),vec3(.33,.26,.42),(g-.14)/.36):mix(vec3(.33,.26,.42),bg,min(1.,(g-.5)/.4));
  float wide=.022+dn*.16,path=exp(-pow(v.x/wide,2.))*(1.-smoothstep(calm*.35,calm,dn));
  float len=2.+floor(dn*7.);vec2 ce=vec2(floor((f.x+h(vec2(f.y,3.))*len)/len),f.y);float s=h(ce),tw=sin(t*(1.+s*2.)+s*60.);
  if(path>.07&&path*(.8-dn*.7)>s*1.02&&tw>.25-path*.5&&mod(f.y,2.)<1.)col=tw>.8?vec3(1.,.95,.74):vec3(1.,.77,.4);
  else if(s>.9985&&sin(t*1.3+h(ce+17.)*60.)>.95&&dn>.05&&dn<calm*.3)col=vec3(1.,.82,.5);
  return col;}
float dep(vec2 f){float z=texture2D(d,f/r).x;return z>=1.?999.:${(NEAR * FAR).toFixed(1)}/(${FAR.toFixed(1)}-z*${(FAR - NEAR).toFixed(1)});}
void main(){
  vec2 f=gl_FragCoord.xy,q=f/r;float z=dep(f),dt=bayer(f)-.5,e=0.,nx=0.;vec3 col;
  vec2 k[4];k[0]=vec2(1,0);k[1]=vec2(-1,0);k[2]=vec2(0,1);k[3]=vec2(0,-1);float ca=1.;
  for(int i=0;i<4;i++){float w=dep(f+k[i]);if(z-w>e){e=z-w;ca=texture2D(c,(f+k[i])/r).a;}nx=max(nx,w-z);}
  vec3 s=sky(f);
  if(z>900.){col=s;if(e>1.&&ca>.95)col=mix(col,vec3(.2,.13,.25),.8);}
  else{vec4 p=texture2D(c,f/r);col=floor(p.rgb*22.+dt*.9+.5)/22.;
    if(e>.4)col*=.5;else if(nx>.4)col=min(col*1.2+vec3(.06,.035,0.),vec3(1.));
    if(p.a<.95){float m=p.a*(.75+.5*n(vec2(q.x*5.+t*.05,q.y*9.-t*.02)))+dt*.06;vec3 haze=mix(s,vec3(.86,.6,.6),.35);col=mix(haze,col,clamp(floor(m*14.)/14.,0.,1.));}}
  col=mix(bg,col,clamp(floor((smoothstep(0.,.13,q.y)+dt*.1)*10.)/10.,0.,1.));
  gl_FragColor=vec4(col,1.);}` });
const flat = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post), flatCam = new THREE.Camera(); quad.frustumCulled = false; flat.add(quad);

/* ---------- framing ---------- */
let wide = true, spread = 1;
function size() {
  const w = box.clientWidth, h = box.clientHeight, px = w * h > 1.7e6 ? 3 : 2, lw = Math.ceil(w / px), lh = Math.ceil(h / px);
  wide = w > 760 || w > h; ren.setPixelRatio(1); ren.setSize(lw, lh, false); canvas.style.width = lw * px + 'px'; canvas.style.height = lh * px + 'px'; rt.setSize(lw, lh); U.r.value.set(lw, lh);
  // How much of the view the island may fill, and where its middle sits.
  // Large screens use their full width: the front island sits mid-way between the text and the right edge, and the ones beside it spread out to that edge.
  const fitW = wide ? .56 * w : .96 * w, fitH = wide ? .66 * h : .44 * h, cx = wide ? .69 - .03 * Math.max(0, Math.min(1, (w - 1360) / 400)) : .5, cy = wide ? .5 : .375, half = Math.tan(cam.fov * PI / 360);
  const perPx = Math.max(10.4 / fitW, 8.2 / fitH), dist = perPx * h / 2 / half, el = .36;
  spread = wide ? Math.max(1, Math.min(1.75, (((1 - cx) * w - 20) * perPx * (dist + RING * 1.88) / dist - 5.2) / RING)) : 1;
  cam.aspect = w / h; cam.near = NEAR; cam.position.set(0, Math.sin(el) * dist + .3, Math.cos(el) * dist); cam.lookAt(0, .3, 0);
  cam.setViewOffset(w, h, (.5 - cx) * w, (.5 - cy) * h, w, h); cam.updateProjectionMatrix();
  U.hz.value = wide ? .56 : .6; U.calm.value = !wide ? .36 : h < 480 ? .34 : .62; U.sunp.value.set(lw * (wide ? h < 480 ? .485 : .43 : .13), lh * (U.hz.value + (wide ? .055 : .035)));
  wake();
}

/* ---------- each frame ---------- */
let T = 0, last = 0, raf = 0, seen = true, drag = null;
function draw(dt) {
  T += dt; ring += (want - ring) * (GG.still.matches ? 1 : 1 - Math.exp(-dt * 4.2));
  list.forEach((o, i) => {
    let a = (i - ring) / N * 2 * PI; const front = (1 + Math.cos(a)) / 2;
    o.hold.position.set(Math.sin(a) * RING * spread, (front - 1) * 3.4 + Math.sin(T * .5 + i * 2.1) * .13, (Math.cos(a) - 1) * RING * 2);
    if (drag !== o) { o.spin += o.v * dt; o.v *= Math.exp(-dt * 2.2); }
    o.group.rotation.y = o.spin + Math.sin(T * .16 + i) * .16 - Math.sin(a) * .25;
    for (const m of o.mats) m.opacity = o.game ? Math.min(1, .5 + front * .7) : .24 + front * front * .26;
    if (o.game && front > .5 || T < .1) o.tick(T); // islands at the back rest
  });
  const p = list[(Math.round(ring) % N + N) % N].hold.position; sun.target.position.copy(p); sun.position.set(p.x - 12, p.y + 8.5, p.z - 1.5);
  U.t.value = glintMat.uniforms.t.value = T; U.pan.value = ring;
  ren.setRenderTarget(rt); ren.render(scene, cam); ren.setRenderTarget(null); ren.render(flat, flatCam);
}
function loop(now) { raf = 0; if (still) return; const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); /* a frame's time can be just before wake()'s */ last = now; draw(dt); const moving = drag || Math.abs(want - ring) > .002 || Math.abs(list[GG.at].v) > .01; if (seen && !document.hidden && (!GG.still.matches || moving)) raf = requestAnimationFrame(loop); }
function wake() { if (!raf && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } }
new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) wake(); }).observe(box);
document.addEventListener('visibilitychange', wake); GG.still.addEventListener('change', wake);

/* ---------- hands ---------- */
let from = null;
canvas.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; drag = list[GG.at]; drag.v = 0; canvas.setPointerCapture(e.pointerId); wake(); });
canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - from.x, now = performance.now(), k = 5 / Math.min(box.clientWidth, 700); drag.spin += dx * k; drag.v = Math.max(-6, Math.min(6, dx * k / Math.max(.008, (now - from.t) / 1000))); from.far += Math.abs(dx) + Math.abs(e.clientY - from.y); from.x = e.clientX; from.y = e.clientY; from.t = now; });
const drop = e => { if (!drag) return; if (performance.now() - from.t > 90) drag.v = 0; drag = null; if (e.type === 'pointerup' && from.far < 8) tap(e); wake(); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
const ray = new THREE.Raycaster();
function tap(e) { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); let best = -1, bd = 1e9; list.forEach((o, i) => { const s = new THREE.Sphere(o.hold.position.clone().setY(o.hold.position.y + .3), 3.6), q = ray.ray.intersectSphere(s, new THREE.Vector3()); if (q && q.distanceTo(cam.position) < bd) { bd = q.distanceTo(cam.position); best = i; } }); if (best >= 0 && best !== GG.at) GG.show(best); }

new ResizeObserver(size).observe(box); size(); ring = want = GG.at;
// For the tests: stop the clock and draw one chosen moment.
GG.hold = (t, step = 0) => { still = true; T = t; ring = step ? ring : want; draw(step); };
GG.release = () => { still = false; wake(); };
GG.stats = () => ({ calls: ren.info.render.calls, list, cam });
GG.ready = true;
})();
