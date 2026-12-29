/* Cinderwire: every 3D shape, built from maths. A shape is a list of parts; each part carries its colour, how much it
   glows, and whether it swings when the squad walks. No image files. */
(function () {
'use strict';
const CW = window.CW, T = THREE, M = CW.models = {}; const C = h => new T.Color(h);
/* ---------- joining parts into one geometry ---------- */
const join = M.join = parts => {
  const pos = [], nor = [], col = [], glo = [], lim = [], out = [];
  for (const p of parts) { let g = p.g.index ? p.g.toNonIndexed() : p.g; const m = new T.Matrix4().compose(new T.Vector3(...(p.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(p.r || [0, 0, 0]))), new T.Vector3(...(p.s || [1, 1, 1]))); g = g.clone().applyMatrix4(m); g.computeVertexNormals(); const c = C(p.c), P = g.attributes.position, N = g.attributes.normal; const n = P.count, sum = {}, key = i => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`; // outline direction: every face meeting at a corner, averaged, so outlines have no gaps
    for (let i = 0; i < n; i++) { const v = sum[key(i)] || (sum[key(i)] = {}); v[[N.getX(i), N.getY(i), N.getZ(i)].map(q => q.toFixed(1)).join()] = [N.getX(i), N.getY(i), N.getZ(i)]; }
    for (let i = 0; i < n; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); glo.push(p.e || 0); lim.push(p.l || 0, p.h || 0); const o = Object.values(sum[key(i)]).reduce((a, q) => [a[0] + q[0], a[1] + q[1], a[2] + q[2]], [0, 0, 0]), l = Math.hypot(...o) || 1; out.push(o[0] / l, o[1] / l, o[2] / l); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('aGlow', new T.Float32BufferAttribute(glo, 1)); g.setAttribute('aLimb', new T.Float32BufferAttribute(lim, 2)); g.setAttribute('aOut', new T.Float32BufferAttribute(out, 3)); return g; };
const bx = (w, h, d, x, y, z, c, o = {}) => ({ g: new T.BoxGeometry(w, h, d), p: [x, y, z], c, ...o });
const cy = (r0, r1, h, x, y, z, c, o = {}, n = 8) => ({ g: new T.CylinderGeometry(r0, r1, h, n), p: [x, y, z], c, ...o });
const ball = (r, x, y, z, c, o = {}, d = 1) => ({ g: new T.IcosahedronGeometry(r, d), p: [x, y, z], c, ...o });
M.bx = bx; M.cy = cy; M.ball = ball;
const Q = Math.PI / 2;

/* ---------- squads. Forward is +x, feet at y 0, about 1.7 tall for a person ---------- */
const coat = '#6d4a38', cloth = '#8b6248', skin = '#c98f6b', dark = '#2c2427', em = '#ff9a42', shell = '#c9d3dc', joint = '#4a5866', ice = '#7fe0ff', gun = '#3b3438';
const legs = (c, w = .2, h = .75) => [bx(w, h, w, 0, h / 2, .15, c, { l: 1, h }), bx(w, h, w, 0, h / 2, -.15, c, { l: -1, h })];
const S = { // [Resistance, Robots]
  line: [() => [...legs(dark), bx(.36, .66, .56, 0, 1.08, 0, coat), bx(.24, .46, .42, -.28, 1.12, 0, '#54603f'), ball(.19, .03, 1.6, 0, skin), bx(.34, .13, .38, 0, 1.72, 0, '#4c3a33'), bx(.42, .12, .44, .02, 1.42, 0, em, { e: .35 }), bx(.95, .1, .09, .4, 1.14, .2, gun), bx(.14, .16, .14, -.3, 1.42, .16, em, { e: 1 })],
    () => [...legs(joint, .15, .85), bx(.3, .3, .44, 0, .95, 0, joint), bx(.44, .52, .62, .04, 1.3, 0, shell, { r: [0, 0, -.22] }), bx(.32, .26, .3, .2, 1.68, 0, shell), bx(.05, .07, .27, .37, 1.69, 0, ice, { e: 1 }), bx(.16, .62, .15, .1, 1.05, .42, shell), bx(.8, .16, .17, .5, 1.05, -.4, joint), bx(.1, .1, .1, .92, 1.05, -.4, ice, { e: 1 })]],
  turret: [() => [...Array.from({ length: 9 }, (_, i) => { const a = -1.9 + i * .475; return bx(.62, .34, .4, Math.cos(a) * 1.05, .17 + (i % 2) * .05, Math.sin(a) * 1.05, i % 2 ? '#8b7355' : '#77624a', { r: [0, -a + Q, 0] }); }), ...Array.from({ length: 6 }, (_, i) => { const a = -1.4 + i * .56; return bx(.6, .3, .38, Math.cos(a) * 1.05, .52, Math.sin(a) * 1.05, '#94795a', { r: [0, -a + Q, 0] }); }), bx(.36, .7, .5, -.35, .8, 0, coat), ball(.2, -.3, 1.32, 0, skin), bx(1.5, .16, .16, .55, .98, 0, gun), bx(.3, .3, .3, .05, .9, 0, gun), bx(.14, .14, .14, -.5, 1.12, .25, em, { e: 1 })],
    () => [cy(.62, .85, .4, 0, .2, 0, joint, {}, 6), cy(.22, .34, 1.3, 0, 1, 0, shell, {}, 6), bx(.9, .5, .7, .05, 1.85, 0, shell), bx(.08, .16, .5, .52, 1.88, 0, ice, { e: 1.4 }), bx(.9, .12, .12, .7, 1.72, .26, joint), bx(.9, .12, .12, .7, 1.72, -.26, joint), cy(.4, .4, .06, 0, .43, 0, ice, { e: .8 }, 6)]],
};
const made = {}; M.squad = (team, job) => { const k = team + job; return made[k] || (made[k] = join(S[job][team === 1 ? 1 : 0]())); };

/* ---------- base upgrades, shown on the city map ---------- */
M.up = (id, team) => { const a = team ? shell : '#8a6a4c', b = team ? joint : '#4a3c38', e = team ? ice : em; return join({
  turret: () => S.turret[team ? 1 : 0](), factory: () => [bx(1.8, .9, 1.2, 0, .45, 0, a), bx(1.8, .3, .4, 0, 1.05, .3, b), bx(1.8, .3, .4, 0, 1.05, -.3, b), cy(.16, .22, 1.8, .6, 1.4, 0, b), ball(.2, .6, 2.35, 0, e, { e: 1.2 }), bx(.05, .4, .8, .92, .4, 0, e, { e: 1 })],
  reactor: () => [cy(.75, .9, .5, 0, .25, 0, b), cy(.5, .5, 1.3, 0, 1.1, 0, e, { e: 1 }), cy(.7, .7, .16, 0, .8, 0, a), cy(.7, .7, .16, 0, 1.3, 0, a), cy(.6, .7, .3, 0, 1.85, 0, a)], radar: () => [cy(.1, .22, 1.7, 0, .85, 0, b), { g: new T.SphereGeometry(.8, 10, 5, 0, 6.3, 0, 1.1), p: [.15, 1.75, 0], r: [0, 0, 2.2], c: a }, cy(.04, .04, .8, .2, 1.95, 0, e, { e: 1, r: [0, 0, -.9] })],
  clinic: () => [bx(1.5, .8, 1.2, 0, .4, 0, a), bx(.6, .1, .2, 0, .86, 0, '#ffffff', { e: .8 }), bx(.2, .1, .6, 0, .86, 0, '#ffffff', { e: .8 }), bx(.05, .3, .3, .77, .3, 0, e, { e: 1 })] }[id]()); };

/* ---------- lit surfaces ---------- */
const hash = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}'; M.hash = hash;
M.unitMat = () => { const m = new T.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; attribute vec2 aLimb; attribute vec4 iAnim; attribute vec4 iPaint; varying vec4 vPaint; varying float vGlow; varying vec2 vFx;').replace('#include <begin_vertex>', 'vec3 transformed=position; float sw=sin(iAnim.x)*iAnim.y; transformed.x+=aLimb.x*sw*max(0.,aLimb.y-position.y)*.62; transformed.y+=abs(cos(iAnim.x))*iAnim.y*.07; vGlow=aGlow; vFx=iAnim.zw; vPaint=iPaint;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec2 vFx; varying vec4 vPaint;').replace('#include <opaque_fragment>', 'float lum=dot(diffuseColor.rgb,vec3(.35,.45,.2)), lit=dot(outgoingLight,vec3(.35,.45,.2))/max(.02,lum); outgoingLight=mix(outgoingLight,vPaint.rgb*(.55+.95*sqrt(lum))*mix(.62,1.25,clamp(lit*.75,0.,1.)),vPaint.a); outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.5,min(1.,vGlow)); outgoingLight+=vec3(1.,.85,.7)*vFx.x*.6; outgoingLight*=1.-vFx.y;\n#include <opaque_fragment>'); }; return m; };
M.outlineMat = () => new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'attribute vec2 aLimb; attribute vec3 aOut; attribute vec4 iAnim; attribute vec4 iLine; varying vec3 vC; void main(){ vC=iLine.rgb; vec3 p=position; float sw=sin(iAnim.x)*iAnim.y; p.x+=aLimb.x*sw*max(0.,aLimb.y-position.y)*.62; p.y+=abs(cos(iAnim.x))*iAnim.y*.07; p+=aOut*iLine.a; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }', fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' });
M.cityMat = o => { // ruined blocks: windows are worked out from the position on the wall
  const u = { uLit: { value: new T.Color(o.lit || '#000') }, uAmt: { value: o.amt || 0 }, uWin: { value: o.win || 1 }, uTint: { value: new T.Color(o.tint || '#fff') }, uTime: M.time, uFade: { value: 0 } }; const m = new T.MeshLambertMaterial({ vertexColors: true }); m.userData.u = u;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying vec3 vP; varying vec3 vN2; varying float vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz; vN2=normalize(mat3(modelMatrix)*normal); vG=aGlow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN2; varying float vG; uniform vec3 uLit; uniform vec3 uTint; uniform float uAmt; uniform float uWin; uniform float uTime;' + hash).replace('#include <opaque_fragment>', `
      float grime=fbm(vP.xz*uWin*1.3+vP.y*uWin*2.); outgoingLight*=mix(.72,1.12,grime)*uTint;
      if(abs(vN2.y)<.4){ vec2 q=vec2(dot(vP.xz,vec2(-vN2.z,vN2.x)),vP.y)*uWin*vec2(7.,6.); vec2 c=floor(q),f=fract(q); float h=h21(c+floor(vN2.xz*3.)); float w=step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.75);
        outgoingLight*=1.-.5*w; float on=step(1.-uAmt,h); float fl=.75+.25*sin(uTime*(2.+h*7.)+h*40.); outgoingLight+=uLit*w*on*fl*1.25; }
      outgoingLight+=uLit*vG;
      #include <opaque_fragment>`); }; return m; };
M.time = { value: 0 };

/* ---------- ruined buildings ---------- */
M.ruin = (parts, x, z, w, d, h, r, k = 1) => { const cols = ['#5b4a50', '#6a5552', '#54464f', '#75605a', '#4d434d'], c = cols[r() * 5 | 0]; parts.push(bx(w, h, d, x, h / 2, z, c)); const n = 2 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const a = w * (.2 + r() * .4), b = d * (.2 + r() * .4), t = k * (.12 + r() * .5) * h * .55; parts.push(bx(a, t, b, x + (r() - .5) * (w - a), h + t / 2, z + (r() - .5) * (d - b), c)); } if (r() < .45) parts.push(cy(.018 * k, .018 * k, h * .5, x + (r() - .5) * w * .5, h * 1.35, z, '#3a3238', { r: [r() * .3 - .15, 0, r() * .3 - .15] }, 4)); };

/* ---------- glowing things ---------- */
M.addMat = (frag, uni = {}, o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.normal ? T.NormalBlending : T.AdditiveBlending, side: T.DoubleSide, ...o.mat, uniforms: { uTime: M.time, ...uni }, vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){vUv=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: 'varying vec2 vUv; varying vec3 vP; uniform float uTime;' + hash + frag });
M.sky = () => new T.Mesh(new T.SphereGeometry(180, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uTime: M.time, uSun: { value: new T.Vector3(-.9, .16, -.4).normalize() } }, vertexShader: 'varying vec3 vD; void main(){vD=normalize(position); gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999;}', fragmentShader: 'varying vec3 vD; uniform float uTime; uniform vec3 uSun;' + hash + `
  void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c=mix(vec3(.86,.43,.30),vec3(.50,.27,.36),smoothstep(-.05,.22,y)); c=mix(c,vec3(.17,.13,.24),smoothstep(.15,.75,y)); float s=max(0.,dot(d,uSun)); c+=vec3(1.,.55,.25)*(pow(s,6.)*.35+pow(s,60.)*.6); vec2 p=d.xz/(abs(y)+.18); float cl=smoothstep(.45,.85,fbm(p*1.1+uTime*.006)); c=mix(c,mix(vec3(.28,.17,.24),vec3(.95,.52,.34),pow(s,2.)),cl*.6*smoothstep(0.,.15,y)); if(y<0.) c=mix(c,vec3(.20,.13,.17),smoothstep(0.,-.35,y)); gl_FragColor=vec4(c,1.); }` }));
})();
