/* Ringov Inc core: 3D picture (WebGL), sound, menus and controls shared by the quest, star and
   tower games. Original code: no libraries, no network calls, works offline. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const angd = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const rng = (s) => { s = s >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

  /* ---------- matrices (column major) ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
  const ortho = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function look(e, t, up) {
    const f = norm([t[0] - e[0], t[1] - e[1], t[2] - e[2]]), r = norm(cross(f, up)), u = cross(r, f);
    const m = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]);
    m.r = r; m.u = u; m.f = f; return m;
  }
  /* place, turn (yaw: +z towards +x, pitch: nose up, roll) and size */
  function xf(x, y, z, yaw, pitch, roll, sx, sy, sz) {
    if (sx == null) sx = 1; if (sy == null) sy = sx; if (sz == null) sz = sx;
    const cy = Math.cos(yaw || 0), s = Math.sin(yaw || 0), cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
    const u0 = -sp * s, u1 = cp, u2 = -sp * cy;
    return new Float32Array([(cy * cr + u0 * sr) * sx, u1 * sr * sx, (-s * cr + u2 * sr) * sx, 0, (u0 * cr - cy * sr) * sy, u1 * cr * sy, (u2 * cr + s * sr) * sy, 0, s * cp * sz, sp * sz, cy * cp * sz, 0, x, y, z, 1]);
  }

  /* ---------- models made of simple solids; colours carry their own soft shading ---------- */
  class Mesh {
    constructor() { this.v = []; this.m = null; this.buf = null; this.n = 0; this.ao = 1; }
    at(...a) { this.m = a.length ? xf(...a) : null; return this; }
    put(p, n, c, e, k) {
      const m = this.m; if (m) { p = [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; n = norm([m[0] * n[0] + m[4] * n[1] + m[8] * n[2], m[1] * n[0] + m[5] * n[1] + m[9] * n[2], m[2] * n[0] + m[6] * n[1] + m[10] * n[2]]); }
      this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0] * k, c[1] * k, c[2] * k, 1 - (e || 0));
    }
    face(pts, mid, c, e, y0, y1) {
      let n = norm(cross([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]]));
      if ((pts[0][0] - mid[0]) * n[0] + (pts[0][1] - mid[1]) * n[1] + (pts[0][2] - mid[2]) * n[2] < 0) n = [-n[0], -n[1], -n[2]];
      const k = (p) => this.ao && !e && y1 > y0 ? .74 + .34 * (p[1] - y0) / (y1 - y0) : 1;
      for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) this.put(p, n, c, e, k(p));
    }
    /* y is the bottom; t makes the top smaller or bigger */
    box(x, y, z, w, h, d, c, e, t) {
      c = typeof c === 'string' ? hex(c) : c; t = t == null ? 1 : t; const a = w / 2, b = d / 2, g = [], mid = [x, y + h / 2, z];
      for (const [q, s] of [[y, 1], [y + h, t]]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.push([x + i * a * s, q, z + j * b * s]);
      for (const f of [[4, 5, 6, 7], [0, 1, 2, 3], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) this.face(f.map((i) => g[i]), mid, c, e, y, y + h);
      return this;
    }
    cyl(x, y, z, r0, r1, h, n, c, e, turn) {
      c = typeof c === 'string' ? hex(c) : c; const mid = [x, y + h / 2, z], a = [], b = [];
      for (let i = 0; i < n; i++) { const t = i / n * TAU + (turn || 0); a.push([x + Math.cos(t) * r0, y, z + Math.sin(t) * r0]); b.push([x + Math.cos(t) * r1, y + h, z + Math.sin(t) * r1]); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (r1 > .001) this.face(r0 > .001 ? [a[i], a[j], b[j], b[i]] : [a[i], b[j], b[i]], mid, c, e, y, y + h); else this.face([a[i], a[j], b[i]], mid, c, e, y, y + h); }
      if (r1 > .001) this.face(b, mid, c, e, y, y + h); if (r0 > .001) this.face(a, mid, c, e, y, y + h);
      return this;
    }
    /* lying along z, for ship hulls and barrels */
    tube(x, y, z, r0, r1, len, n, c, e, flat) {
      c = typeof c === 'string' ? hex(c) : c; const mid = [x, y, z + len / 2], a = [], b = []; flat = flat || 1;
      for (let i = 0; i < n; i++) { const t = (i + .5) / n * TAU, u = Math.cos(t), v = Math.sin(t) * flat; a.push([x + u * r0, y + v * r0, z]); b.push([x + u * r1, y + v * r1, z + len]); }
      const R = Math.max(r0, r1) * flat;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face(r1 > .001 ? (r0 > .001 ? [a[i], a[j], b[j], b[i]] : [a[i], b[j], b[i]]) : [a[i], a[j], b[i]], mid, c, e, y - R, y + R); }
      if (r1 > .001) this.face(b, mid, c, e, y - R, y + R); if (r0 > .001) this.face(a, mid, c, e, y - R, y + R);
      return this;
    }
    ball(x, y, z, r, c, e, sx, sy, sz, n) {
      c = typeof c === 'string' ? hex(c) : c; sx = sx || 1; sy = sy || 1; sz = sz || 1; n = n || 8; const m = Math.max(4, n >> 1), P = (i, j) => { const a = i / n * TAU, b = j / m * Math.PI, q = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; return [[x + q[0] * r * sx, y + q[1] * r * sy, z + q[2] * r * sz], norm([q[0] / sx, q[1] / sy, q[2] / sz]), e ? 1 : .8 + .2 * q[1]]; };
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P(i, j), b = P(i + 1, j), d = P(i, j + 1), f = P(i + 1, j + 1); for (const t of [[a, b, f], [a, f, d]]) for (const q of t) this.put(q[0], q[1], c, e, q[2]); }
      return this;
    }
    /* rough rock */
    rock(x, y, z, r, c, seed, sy) {
      c = typeof c === 'string' ? hex(c) : c; const R = rng(seed), n = 7, m = 5, g = [];
      for (let j = 0; j <= m; j++) { g.push([]); const one = .7 + R() * .5; for (let i = 0; i < n; i++) { const b = j / m * Math.PI, a = i / n * TAU, q = r * (j === 0 || j === m ? one : .7 + R() * .5); g[j].push([x + Math.sin(b) * Math.cos(a) * q, y + Math.cos(b) * q * (sy || .85), z + Math.sin(b) * Math.sin(a) * q]); } }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; if (j) this.face([g[j][i], g[j][k], g[j + 1][k]], [x, y, z], c, 0, y - r, y + r); if (j < m - 1) this.face([g[j][i], g[j + 1][k], g[j + 1][i]], [x, y, z], c, 0, y - r, y + r); }
      return this;
    }
  }

  /* ---------- renderer ---------- */
  function Renderer(cv) {
    const gl = cv.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } ['aP', 'aN', 'aC', 'aQ'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; return { p, u: (n) => n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n)) }; };
    const HP = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
    const NOISE = 'float h3(vec3 p){p=fract(p*vec3(.3183,.2718,.3671)+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
    const solid = prog('attribute vec3 aP,aN;attribute vec4 aC;uniform mat4 uM,uV,uS;varying vec3 vN,vW,vO;varying vec4 vC,vS;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vO=aP;vN=mat3(uM)*aN;vC=aC;vS=uS*w;gl_Position=uV*w;}',
      HP + NOISE + 'uniform vec3 uSun,uSunC,uSky,uGnd,uEye,uFog;uniform vec2 uFr;uniform vec4 uT,uL[6];uniform vec3 uK[6];uniform sampler2D uD;uniform float uSh,uDet;varying vec3 vN,vW,vO;varying vec4 vC,vS;float up(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}float shade(){vec3 s=vS.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;float k=0.;for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-.5:.5,i<2?-.5:.5)/1024.*1.6;k+=step(s.z-.0022,up(texture2D(uD,s.xy+o)));}return k*.25;}' +
      'void main(){vec3 n=normalize(vN),v=normalize(uEye-vW),c=vC.rgb;float e=1.-vC.a;vec3 q=uDet>0.?vW*uDet:vO*-uDet;c*=.84+.22*ns(q*1.3)+.12*ns(q*5.);float sh=uSh>.5?shade():1.,d=max(dot(n,uSun),0.);vec3 l=c*(mix(uGnd,uSky,n.y*.5+.5)+uSunC*d*sh);for(int i=0;i<6;i++){vec3 t=uL[i].xyz-vW;float a=max(0.,1.-dot(t,t)/(uL[i].w*uL[i].w+.001));l+=c*uK[i]*a*a*(max(dot(n,normalize(t)),0.)*.75+.25);}float r=1.-max(dot(n,v),0.);l+=(uSky+uSunC*.3)*r*r*r*.32;l+=uSunC*pow(max(dot(n,normalize(v+uSun)),0.),28.)*.22*sh;l=mix(l,vC.rgb*1.5,e);l=mix(l,uT.rgb,uT.a);gl_FragColor=vec4(mix(l,uFog,smoothstep(uFr.x,uFr.y,distance(uEye,vW))),1.);}');
    const depth = prog('attribute vec3 aP;uniform mat4 uM,uS;varying float z;void main(){gl_Position=uS*uM*vec4(aP,1.);z=gl_Position.z*.5+.5;}', HP + 'varying float z;void main(){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*min(z,.99999));gl_FragColor=e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}');
    const spr = prog('attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;attribute float aQ;uniform mat4 uV;uniform vec3 uR,uU;varying vec2 q;varying vec4 c;varying float k;void main(){q=aN.xy;c=aC;k=aQ;gl_Position=uV*vec4(aP+(uR*aN.x+uU*aN.y)*aN.z,1.);}', HP + 'varying vec2 q;varying vec4 c;varying float k;void main(){float r=length(q);if(r>1.)discard;float a=k<.5?pow(1.-r,2.2):k<1.5?smoothstep(.68,.86,r)*(1.-smoothstep(.88,1.,r)):(1.-r)*.8;vec3 o=c.rgb+(k<.5?vec3(1.)*pow(max(0.,1.-r*2.2),2.)*.8:vec3(0.));gl_FragColor=vec4(o*a*c.a,k>1.5?a*c.a:0.);}');
    const QV = 'attribute vec3 aP;varying vec2 q;void main(){q=aP.xy*.5+.5;gl_Position=vec4(aP.xy,.99999,1.);}';
    const neb = prog(QV, HP + NOISE + 'varying vec2 q;uniform vec3 a,b,c;uniform float s;float f(vec3 p){float r=0.,k=.5;for(int i=0;i<5;i++){r+=k*ns(p);p=p*2.03+7.1;k*=.5;}return r;}void main(){float t=q.x*6.2831853,u=(q.y-.5)*3.1415926;vec3 d=vec3(cos(u)*sin(t),sin(u),cos(u)*cos(t));float n=f(d*2.6+s),m=f(d*4.1+s*1.7+n*1.6),g=smoothstep(.42,.8,n*.6+m*.5);vec3 o=mix(a,b,g)+c*pow(smoothstep(.5,.86,m),2.2)*.9;vec3 e=d*150.,i=floor(e);float h=h3(i+s);if(h>.988){vec3 w=fract(e)-.5;o+=vec3(.75+.25*h3(i+2.),.85,1.)*smoothstep(.42,.0,length(w))*(h-.988)*110.;}gl_FragColor=vec4(o,1.);}');
    const sky = prog(QV, HP + 'varying vec2 q;uniform sampler2D t;uniform vec3 r,u,f;uniform vec2 k;void main(){vec2 p=(q*2.-1.)*k;vec3 d=normalize(f+r*p.x+u*p.y);gl_FragColor=texture2D(t,vec2(atan(d.x,d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.1415926+.5));}');
    const blur = prog(QV, HP + 'varying vec2 q;uniform sampler2D t;uniform vec2 d;uniform float b;vec3 g(vec2 p){vec3 c=texture2D(t,p).rgb;return b>0.?max(c-b,0.)*1.5:c;}void main(){vec3 o=g(q)*.24;o+=(g(q+d*1.4)+g(q-d*1.4))*.23;o+=(g(q+d*3.3)+g(q-d*3.3))*.11;o+=(g(q+d*5.4)+g(q-d*5.4))*.04;gl_FragColor=vec4(o,1.);}');
    const post = prog(QV, HP + 'varying vec2 q;uniform sampler2D t,b;uniform float k;void main(){vec3 c=texture2D(t,q).rgb+texture2D(b,q).rgb*k;c=c*(1.+c*.12)/(1.+c*.28)*1.16;float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,1.02);vec2 v=q-.5;gl_FragColor=vec4(c*(1.-dot(v,v)*.62),1.);}');
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    const target = (w, h, z, lin) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, lin ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let r = null; if (z) { r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, lin ? gl.DEPTH_STENCIL : gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, lin ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); } const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, r, w, h, ok }; };
    const drop = (o) => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); if (o.r) gl.deleteRenderbuffer(o.r); } };
    const sm = target(1024, 1024, true, false), nt = target(2048, 1024, false, true); let A = null, B = null, C = null, sized = '';
    const sb = gl.createBuffer(), SM = 1600, sd = new Float32Array(SM * 6 * 11); let sn = 0, list = [], lights = [];
    const R = { gl, q: 1, bloom: true, shadow: true, sky: null, sun: [.4, .8, .45], sunC: [1, .95, .85], amb: [.42, .46, .56], gnd: [.2, .18, .2], fog: [.1, .1, .14], fogR: [40, 90], det: 1, glow: .9, W: 2, H: 2 };
    const attr = (s) => { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, s, 0); };
    const full = () => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); for (const i of [1, 2, 3]) gl.disableVertexAttribArray(i); attr(12); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const bind = (u, t, n, p) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u(u), n); };
    R.up = (m) => { if (!m.buf) { m.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); m.n = m.v.length / 10; m.v = []; } return m; };
    R.free = (m) => { if (m && m.buf) { gl.deleteBuffer(m.buf); m.buf = null; } };
    R.nebula = (a, b, c, s) => { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, nt.f); gl.viewport(0, 0, nt.w, nt.h); gl.useProgram(neb.p); gl.uniform3fv(neb.u('a'), hex(a)); gl.uniform3fv(neb.u('b'), hex(b)); gl.uniform3fv(neb.u('c'), hex(c)); gl.uniform1f(neb.u('s'), s); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); R.sky = nt; };
    R.draw = (m, mat, tint, noSh) => { list.push([m, mat, tint, noSh]); };
    R.light = (x, y, z, r, c, k) => { lights.push([x, y, z, r, c[0] * k, c[1] * k, c[2] * k]); };
    R.spr = (x, y, z, s, c, a, k) => { if (sn >= SM) return; let o = sn++ * 66; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { sd[o] = x; sd[o + 1] = y; sd[o + 2] = z; sd[o + 3] = i; sd[o + 4] = j; sd[o + 5] = s; sd[o + 6] = c[0]; sd[o + 7] = c[1]; sd[o + 8] = c[2]; sd[o + 9] = a; sd[o + 10] = k || 0; o += 11; } };
    R.size = () => { const s = Math.min(1, 1500 / Math.max(1, cv.clientWidth * (window.devicePixelRatio || 1))) * R.q * (window.devicePixelRatio || 1), w = Math.max(2, Math.round(cv.clientWidth * s)), h = Math.max(2, Math.round(cv.clientHeight * s)); R.force(w, h); };
    R.force = (w, h) => { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } R.W = w; R.H = h; const k = w + 'x' + h + R.bloom; if (k === sized) return; sized = k; drop(A); drop(B); drop(C); A = B = C = null; if (R.bloom) { A = target(w, h, true, true); B = target(Math.max(2, w >> 2), Math.max(2, h >> 2), false, true); C = target(B.w, B.h, false, true); if (!A.ok || !B.ok) R.bloom = false; } };
    /* cam: {e eye, t target, up, fov, near, far, focus, span} */
    R.cam = (c) => { R.c = c; const v = look(c.e, c.t, c.up || [0, 1, 0]); R.v = v; R.asp = R.W / R.H; R.VP = mul(persp(c.fov, R.asp, c.near || .3, c.far || 220), v); };
    R.project = (x, y, z) => { const m = R.VP; if (!m) return null; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= .01) return null; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5, w]; };
    R.ray = (px, py) => { const v = R.v, k = Math.tan(R.c.fov / 2), a = (px * 2 - 1) * k * R.asp, b = (1 - py * 2) * k; return norm([v.f[0] + v.r[0] * a + v.u[0] * b, v.f[1] + v.r[1] * a + v.u[1] * b, v.f[2] + v.r[2] * a + v.u[2] * b]); };
    R.end = () => {
      const c = R.c, foc = c.focus || c.t, S = norm(R.sun), span = c.span || 26, sh = R.shadow && sm.ok && c.span;
      const f = [Math.round(foc[0] * 8) / 8, foc[1], Math.round(foc[2] * 8) / 8], lv = look([f[0] + S[0] * 60, f[1] + S[1] * 60, f[2] + S[2] * 60], f, [0, 0, 1]), LM = mul(ortho(span, 10, 120), lv);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.CULL_FACE);
      const geo = (p, d) => { for (const [m, mat, tint, no] of list) { if (d && no) continue; R.up(m); if (!m.n) continue; gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); attr(40); if (!d) { gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24); gl.uniform4f(p.u('uT'), tint ? tint[0] : 0, tint ? tint[1] : 0, tint ? tint[2] : 0, tint ? tint[3] : 0); } gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.drawArrays(gl.TRIANGLES, 0, m.n); } };
      if (sh) { gl.bindFramebuffer(gl.FRAMEBUFFER, sm.f); gl.viewport(0, 0, 1024, 1024); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(depth.p); for (const i of [1, 2, 3]) gl.disableVertexAttribArray(i); gl.uniformMatrix4fv(depth.u('uS'), false, LM); geo(depth, true); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, A ? A.f : null); gl.viewport(0, 0, R.W, R.H); gl.clearColor(R.fog[0], R.fog[1], R.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(solid.p); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.disableVertexAttribArray(3); const u = solid.u;
      gl.uniformMatrix4fv(u('uV'), false, R.VP); gl.uniformMatrix4fv(u('uS'), false, LM); gl.uniform3fv(u('uSun'), S); gl.uniform3fv(u('uSunC'), R.sunC); gl.uniform3fv(u('uSky'), R.amb); gl.uniform3fv(u('uGnd'), R.gnd); gl.uniform3fv(u('uEye'), c.e); gl.uniform3fv(u('uFog'), R.fog); gl.uniform2fv(u('uFr'), R.fogR); gl.uniform1f(u('uSh'), sh ? 1 : 0); gl.uniform1f(u('uDet'), R.det); bind('uD', sm.t, 0, solid);
      lights.sort((a, b) => (Math.hypot(a[0] - foc[0], a[2] - foc[2]) - a[3]) - (Math.hypot(b[0] - foc[0], b[2] - foc[2]) - b[3])); const la = new Float32Array(24), lb = new Float32Array(18); lights.slice(0, 6).forEach((l, i) => { la.set(l.slice(0, 4), i * 4); lb.set(l.slice(4), i * 3); }); gl.uniform4fv(u('uL[0]'), la); gl.uniform3fv(u('uK[0]'), lb);
      geo(solid, false);
      if (R.sky) { gl.depthFunc(gl.LEQUAL); gl.useProgram(sky.p); const k = Math.tan(c.fov / 2); gl.uniform3fv(sky.u('r'), R.v.r); gl.uniform3fv(sky.u('u'), R.v.u); gl.uniform3fv(sky.u('f'), R.v.f); gl.uniform2f(sky.u('k'), k * R.asp, k); bind('t', R.sky.t, 0, sky); full(); gl.depthFunc(gl.LESS); }
      if (sn) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(spr.p); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, sd.subarray(0, sn * 66), gl.DYNAMIC_DRAW); attr(44); [[1, 3, 12], [2, 4, 24], [3, 1, 40]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, o); }); gl.uniformMatrix4fv(spr.u('uV'), false, R.VP); gl.uniform3fv(spr.u('uR'), R.v.r); gl.uniform3fv(spr.u('uU'), R.v.u); gl.drawArrays(gl.TRIANGLES, 0, sn * 6); gl.disable(gl.BLEND); gl.depthMask(true); }
      if (A) { gl.disable(gl.DEPTH_TEST); gl.useProgram(blur.p); const pass = (src, dst, x, y, b) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); bind('t', src.t, 0, blur); gl.uniform2f(blur.u('d'), x, y); gl.uniform1f(blur.u('b'), b); full(); }; pass(A, B, 1 / B.w, 0, .62); pass(B, C, 0, 1 / B.h, 0); pass(C, B, 2 / B.w, 0, 0); pass(B, C, 0, 2 / B.h, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.W, R.H); gl.useProgram(post.p); bind('t', A.t, 0, post); bind('b', C.t, 1, post); gl.uniform1f(post.u('k'), R.glow); full(); }
      list = []; lights = []; sn = 0;
    };
    R.skip = () => { list = []; lights = []; sn = 0; };
    return R;
  }

  /* ---------- sound: small synth and a generated tune ---------- */
  const audio = {
    ctx: null, out: null, muted: false, tune: null, next: 0, step: 0,
    init() { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .5; const k = c.createDynamicsCompressor(); this.out.connect(k); k.connect(c.destination); const n = c.sampleRate; this.nb = c.createBuffer(1, n, n); const d = this.nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; },
    mute(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : .5; },
    last: {},
    play(p, vol, at) {
      const c = this.ctx; if (!c || !p) return; if (!at && p.id) { const t = c.currentTime; if (t - (this.last[p.id] || -1) < .045) return; this.last[p.id] = t; }
      const t = at || c.currentTime, d = p.d || .15, g = c.createGain(), v = (p.v || .25) * (vol == null ? 1 : vol); if (v < .003) return; g.gain.setValueAtTime(p.a ? .0008 : v, t); if (p.a) g.gain.linearRampToValueAtTime(v, t + p.a); g.gain.exponentialRampToValueAtTime(.0008, t + d);
      let s; if (p.n) { s = c.createBufferSource(); s.buffer = this.nb; s.playbackRate.value = p.r || 1; } else { s = c.createOscillator(); s.type = p.w || 'square'; s.frequency.setValueAtTime(p.f, t); if (p.to) s.frequency.exponentialRampToValueAtTime(p.to, t + d); }
      let q = s; if (p.lp) { q = c.createBiquadFilter(); q.type = p.hp ? 'highpass' : 'lowpass'; q.frequency.setValueAtTime(p.lp, t); if (p.lt) q.frequency.exponentialRampToValueAtTime(p.lt, t + d); s.connect(q); } q.connect(g); g.connect(this.out); s.start(t, p.n ? Math.random() * .4 : undefined); s.stop(t + d + .03);
    },
    music(on) {
      const c = this.ctx, T = this.tune; if (!c || !on || !T || this.muted) { this.next = 0; return; } if (!this.next) this.next = c.currentTime + .06; const st = 15 / T.bpm;
      while (this.next < c.currentTime + .22) {
        const i = this.step++, b = i % 16, bar = (i >> 4) % 8, ch = T.chords[bar % T.chords.length], n = (x) => T.root * Math.pow(2, (x + ch) / 12), t = this.next;
        if (T.kick.includes(b)) this.play({ w: 'sine', f: 120, to: 38, d: .2, v: .3 }, 1, t); if (T.snare.includes(b)) this.play({ n: 1, lp: 1800, hp: 1, d: .1, v: .07 }, 1, t); if (b % 2 === 0) this.play({ n: 1, lp: 7000, hp: 1, d: .03, v: .025 }, 1, t);
        if (T.bass[b] != null) this.play({ w: 'sawtooth', f: n(T.bass[b]), d: st * 1.8, v: .09, lp: 420 }, 1, t); if (bar >= 2 && T.lead[(i + bar * 3) % T.lead.length] != null) this.play({ w: T.wave || 'triangle', f: n(T.lead[(i + bar * 3) % T.lead.length] + 24), d: st * 2.4, v: .045 }, 1, t);
        if (b === 0) for (const x of T.pad) this.play({ w: 'triangle', f: n(x + 12), d: st * 16, v: .028, a: st * 5 }, 1, t);
        this.next += st;
      }
    }
  };
  const TUNES = {
    epic: { bpm: 96, root: 55, chords: [0, 0, -4, -2], kick: [0, 6, 8], snare: [4, 12], bass: [0, , , 0, , , 0, , 0, , , 0, , , 7], lead: [0, , 3, , 7, , 8, 7, , 3, , 2], pad: [0, 3, 7] },
    dark: { bpm: 78, root: 49, chords: [0, 1, 0, -4], kick: [0, 10], snare: [8], bass: [0, , , , 0, , , , 0, , 1], lead: [0, , , 1, , , 7, , , 6, , 3, ,], pad: [0, 3, 8] },
    space: { bpm: 122, root: 55, chords: [0, 5, -2, 3], kick: [0, 4, 8, 12], snare: [4, 12], bass: [0, , 0, , 12, , 0, , 0, , 0, , 12, , 10], lead: [0, 7, 12, 7, 15, 12, 7, , 3, 7, 10, 7], pad: [0, 7, 14], wave: 'square' },
    hero: { bpm: 112, root: 65, chords: [0, 5, 7, 5], kick: [0, 3, 8, 11], snare: [4, 12], bass: [0, , , 0, , , 7, , 0, , , 0, , 7], lead: [0, , 4, 7, , 9, 7, , 4, , 2, ,], pad: [0, 4, 7] },
    machine: { bpm: 108, root: 46, chords: [0, 0, 3, -2], kick: [0, 7, 8], snare: [4, 12, 15], bass: [0, 0, , 0, , 0, 12, , 0, 0, , 0, , 3], lead: [12, , 10, , 7, , , 3, , 7], pad: [0, 7, 10], wave: 'sawtooth' }
  };

  /* ---------- game shell ---------- */
  function start(cfg, make) {
    const root = document.getElementById('game'), levels = window.GAME_LEVELS || [], demo = !!window.GAME_DEMO, isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    root.innerHTML = '<canvas class="gl"></canvas><canvas class="ov"></canvas><div class="flash"></div><div class="hud"><div class="vit"><b class="nm"></b><div class="barr hp"><i></i><em></em></div><div class="barr en"><i></i></div><div class="lvl"></div></div><div class="obj"><b></b><span></span></div><div class="res"></div><div class="boss"><b></b><div class="barr"><i></i></div></div></div><div class="msg"></div><div class="acts"></div><div class="tools"></div><div class="stick"><i></i></div><button class="pz" aria-label="Pause">II</button><div class="screen"></div>';
    const $ = (s) => root.querySelector(s), ui = { cv: $('.gl'), ov: $('.ov'), flash: $('.flash'), hud: $('.hud'), msg: $('.msg'), acts: $('.acts'), tools: $('.tools'), stick: $('.stick'), nub: $('.stick i'), pz: $('.pz'), screen: $('.screen'), nm: $('.nm'), hp: $('.hp i'), hpt: $('.hp em'), en: $('.en i'), lvl: $('.lvl'), obt: $('.obj b'), obs: $('.obj span'), res: $('.res'), boss: $('.boss'), bnm: $('.boss b'), bhp: $('.boss i') };
    const R = Renderer(ui.cv); if (!R) { root.innerHTML = '<div class="screen" style="display:grid"><div class="panel"><h2>' + cfg.title + '</h2><p>This game needs WebGL (3D graphics), and this browser has it switched off.</p></div></div>'; return; }
    const o2 = ui.ov.getContext('2d'); let state = 'menu', li = 0, last = 0, acc = 0, msgT = 0, flashT = 0, slow = 0, frames = 0, fsum = 0, quiet = false;
    const keys = new Set(), inp = { x: 0, y: 0, a: false, b: false, c: false, d: false, px: .5, py: .5, down: false, mouse: false, hit: {} }, parts = [], nums = [];
    const SAVE = 'ringov.' + cfg.id, best = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || { level: 0, best: {} }; } catch (e) { return { level: 0, best: {} }; } };
    const api = { cfg, levels, R, inp, keys, audio, ui, root, isTouch, auto: false, time: 0, shake: 0, parts, nums, state: () => state };
    window.CORE_GAME = api;
    api.msg = (t, s) => { if (quiet) return; ui.msg.textContent = t; ui.msg.style.opacity = 1; msgT = s || 1.6; };
    api.hurt = (k) => { flashT = .35; api.shake = Math.min(1, api.shake + (k || .3)); };
    api.snd = (p, v) => { if (!quiet) audio.play(p, v); };
    api.part = (x, y, z, vx, vy, vz, life, size, col, k, grav, grow) => { if (!quiet && parts.length < 700) parts.push({ x, y, z, vx, vy, vz, life, t: life, size, col, k: k || 0, g: grav || 0, w: grow || 0 }); };
    api.burst = (x, y, z, col, n, sp, size, life) => { if (quiet) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, b = Math.random() * 2 - .6, s = sp * (.3 + Math.random() * .8); api.part(x, y, z, Math.cos(a) * s, b * s, Math.sin(a) * s, (life || .5) * (.5 + Math.random()), size * (.5 + Math.random()), col, 0, 6); } };
    api.ring = (x, y, z, col, size, life) => api.part(x, y, z, 0, 0, 0, life || .4, .3, col, 1, 0, size);
    api.num = (x, y, z, t, col, big) => { if (!quiet && nums.length < 40) nums.push({ x, y, z, t: String(t), col, life: .8, big: big || 1 }); };
    const actions = (cfg.actions || []);
    ui.acts.innerHTML = actions.map((a) => '<button data-k="' + a.k + '" class="k' + a.k + '"><span>' + a.icon + '</span><small>' + (isTouch ? a.label : a.key) + '</small><u></u></button>').join('');
    const ab = {}; for (const b of ui.acts.querySelectorAll('button')) { const k = b.dataset.k; ab[k] = { b, u: b.querySelector('u'), v: -1 }; const on = (e) => { e.preventDefault(); inp[k] = true; inp.hit[k] = true; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }, off = (e) => { e.preventDefault(); inp[k] = false; b.classList.remove('down'); }; b.addEventListener('pointerdown', on); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
    api.cool = (k, v) => { const a = ab[k]; if (!a) return; v = Math.round(clamp(v, 0, 1) * 50) / 50; if (v !== a.v) { a.v = v; a.u.style.height = v * 100 + '%'; a.b.classList.toggle('wait', v > 0); } };
    const set = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; if (k === 'w') el.style.width = v; else if (k === 'html') el.innerHTML = v; else el.textContent = v; } };
    api.hud = (h) => { set(ui.hp, 'w', clamp(h.hp / h.max * 100, 0, 100).toFixed(1) + '%'); set(ui.hpt, 't', Math.max(0, Math.ceil(h.hp)) + (h.hpUnit || '')); if (h.en != null) set(ui.en, 'w', clamp(h.en * 100, 0, 100).toFixed(1) + '%'); set(ui.nm, 't', h.name || ''); set(ui.lvl, 't', h.lvl || ''); set(ui.obt, 't', h.obj || ''); set(ui.obs, 't', h.sub || ''); set(ui.res, 'html', h.res || ''); const b = h.boss; if (!!b !== ui.boss._on) { ui.boss._on = !!b; ui.boss.style.display = b ? 'block' : 'none'; } if (b) { set(ui.bnm, 't', b.name); set(ui.bhp, 'w', clamp(b.v * 100, 0, 100).toFixed(1) + '%'); } };

    const G = make(api); api.G = G; api.g = () => G.g;
    /* ----- screens ----- */
    function screen(html, btns, cls) {
      ui.screen.innerHTML = '<div class="panel ' + (cls || '') + '">' + html + '<div class="btns"></div></div>'; const bx = ui.screen.querySelector('.btns');
      for (const b of btns) { const el = document.createElement(b.href ? 'a' : 'button'); el.className = 'b' + (b.primary ? ' primary' : '') + (b.card ? ' cardb' : ''); if (b.card) el.innerHTML = '<b>' + b.label + '</b><span>' + b.card + '</span>'; else el.textContent = b.label; if (b.href) el.href = b.href; else el.addEventListener('click', b.fn); bx.appendChild(el); }
      ui.screen.style.display = 'grid'; root.classList.remove('live'); const f = bx.querySelector('.primary'); if (f) f.focus();
    }
    const hide = () => { ui.screen.style.display = 'none'; ui.screen.innerHTML = ''; root.classList.add('live'); clearIn(); last = performance.now(); };
    const clearIn = () => { keys.clear(); for (const k of 'abcd') inp[k] = false; inp.hit = {}; inp.x = inp.y = 0; inp.down = false; stick = null; ui.stick.classList.remove('on'); };
    const unit = cfg.unit || 'Level', shop = '../#' + cfg.id, offer = () => demo ? [{ label: 'About the full game · $10', href: shop }] : [], snd = (again) => ({ label: audio.muted ? 'Sound: off' : 'Sound: on', fn: () => { audio.mute(!audio.muted); again(); } });
    function menu() {
      state = 'menu'; const b = best(), btns = [{ label: 'Play', primary: true, fn: () => begin(0) }]; for (let i = 1; i < levels.length && i <= b.level; i++) btns.push({ label: unit + ' ' + (i + 1), fn: () => begin(i) }); btns.push(snd(menu));
      const bs = levels.map((L, i) => b.best && b.best[i] != null ? L.name + ' ' + b.best[i] : '').filter(Boolean).join(' · ');
      screen('<p class="kicker">Ringov Inc · ' + (demo ? 'Free preview' : 'Full game') + '</p><h1>' + cfg.title + '</h1><p class="tag">' + cfg.tagline + '</p><p class="story">' + cfg.story + '</p><p class="controls">' + (isTouch ? cfg.help.touch : cfg.help.keys) + '</p>' + (demo ? '<p class="demo">This preview has ' + unit.toLowerCase() + ' 1 of ' + cfg.fullLevels + '. The full iPhone game will cost $10 USD and is not on sale yet: see <a href="' + shop + '">ringovinc.com</a>.</p>' : '') + (bs ? '<p class="best">Best score: ' + bs + '</p>' : ''), btns);
    }
    function begin(i) { audio.init(); audio.tune = TUNES[cfg.tune] || TUNES.epic; audio.step = 0; audio.next = 0; li = i; parts.length = nums.length = 0; api.shake = 0; api.time = 0; G.load(i); hide(); state = 'play'; acc = 0; api.msg(levels[i].name, 2.2); }
    function pause() { if (state !== 'play') return; state = 'pause'; screen('<h2>Paused</h2><p class="tag">' + levels[li].name + '</p>', [{ label: 'Resume', primary: true, fn: () => { hide(); state = 'play'; } }, { label: 'Restart', fn: () => begin(li) }, snd(() => { state = 'play'; pause(); }), { label: 'Main menu', fn: menu }]); }
    /* pick one of the cards; the autopilot takes one at once */
    api.choose = (title, opts) => { if (api.auto || quiet) { opts[Math.floor(Math.random() * opts.length)].fn(); return; } state = 'choose'; audio.play(SND.level); screen('<p class="kicker">Level up</p><h2>' + title + '</h2>', opts.map((o, i) => ({ label: o.name, card: o.desc, primary: !i, fn: () => { o.fn(); hide(); state = 'play'; } })), 'pick'); };
    api.end = (win, title, why, stats, score) => { if (state !== 'play') return; state = 'over'; api.res = { win, title }; if (quiet) return; audio.play(win ? SND.win : SND.fail); if (win) for (let k = 1; k < 4; k++) audio.play({ w: 'triangle', f: 440 * Math.pow(2, [0, 4, 7, 12][k] / 12), d: .5, v: .16 }, 1, audio.ctx ? audio.ctx.currentTime + k * .13 : 0); api.msg(win ? 'Victory' : title, 1.4); setTimeout(() => { if (state === 'over') done(win, title, why, stats, score); }, 1300); };
    function done(win, title, why, stats, score) {
      state = 'done'; const L = levels[li], nx = li + 1; if (!win) return screen('<p class="kicker">' + L.name + '</p><h2>' + title + '</h2><p class="story">' + why + '</p>' + (stats ? '<p class="stats">' + stats + '</p>' : ''), [{ label: 'Try again', primary: true, fn: () => begin(li) }, ...offer(), { label: 'Main menu', fn: menu }]);
      const b = best(); b.level = Math.max(b.level || 0, Math.min(nx, levels.length - 1)); b.best = b.best || {}; const rec = b.best[li] == null || score > b.best[li]; if (rec) b.best[li] = score; try { localStorage.setItem(SAVE, JSON.stringify(b)); } catch (e) { /* storage off */ }
      const s = '<p class="stats">' + stats + ' · score ' + score + (rec ? '<br><b>New best</b>' : '') + '</p>';
      if (nx < levels.length) screen('<p class="kicker">' + unit + ' ' + nx + ' complete</p><h2>' + L.name + '</h2>' + s + (L.outro ? '<p class="story">' + L.outro + '</p>' : ''), [{ label: 'Next: ' + levels[nx].name, primary: true, fn: () => begin(nx) }, { label: 'Again', fn: () => begin(li) }, { label: 'Main menu', fn: menu }]);
      else if (demo) screen('<p class="kicker">Preview complete</p><h2>' + cfg.title + '</h2>' + s + '<p class="story">' + cfg.demoEnd + ' The full game has ' + cfg.fullLevels + ' ' + unit.toLowerCase() + 's, will be an iPhone and iPad app for $10 USD. It is not on sale yet.</p>', [Object.assign(offer()[0], { primary: true }), { label: 'Play again', fn: () => begin(0) }]);
      else screen('<p class="kicker">You win</p><h2>' + cfg.title + '</h2>' + s + '<p class="story">' + cfg.ending + '</p>', [{ label: 'Play again', primary: true, fn: () => begin(0) }, { label: 'Main menu', fn: menu }]);
    }

    /* ----- input ----- */
    if (isTouch) root.classList.add('is-touch'); if (cfg.noStick) root.classList.add('no-stick');
    const KEYS = { Space: 'a', KeyJ: 'a', KeyK: 'b', KeyL: 'c', KeyE: 'b', KeyQ: 'c', ShiftLeft: 'd', ShiftRight: 'd', Semicolon: 'd' }; let stick = null;
    addEventListener('keydown', (e) => { if (state === 'play' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyM') { audio.mute(!audio.muted); return; } if (e.code === 'Escape' || e.code === 'KeyP') { pause(); return; } if (state !== 'play') return; if (!e.repeat) { keys.add(e.code); const k = KEYS[e.code]; if (k) { inp[k] = true; inp.hit[k] = true; } if (G.key) G.key(e.code); } });
    addEventListener('keyup', (e) => { keys.delete(e.code); const k = KEYS[e.code]; if (k) inp[k] = false; });
    addEventListener('blur', () => { clearIn(); pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); document.addEventListener('app-pause', pause);
    ui.pz.addEventListener('click', pause);
    const at = (e) => { const r = ui.ov.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r]; };
    ui.ov.addEventListener('pointerdown', (e) => { if (state !== 'play') return; e.preventDefault(); const [x, y, r] = at(e); if (e.pointerType !== 'mouse' && !cfg.noStick && x < .5) { if (!stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, r: r.height * .13 }; ui.stick.style.left = (e.clientX - r.left) + 'px'; ui.stick.style.top = (e.clientY - r.top) + 'px'; ui.stick.classList.add('on'); try { ui.ov.setPointerCapture(e.pointerId); } catch (q) { /* ignore */ } } return; } inp.px = x; inp.py = y; inp.mouse = e.pointerType === 'mouse'; if (inp.mouse) inp.down = true; if (G.tap) G.tap(x, y); });
    ui.ov.addEventListener('pointermove', (e) => { if (stick && e.pointerId === stick.id) { let dx = (e.clientX - stick.x) / stick.r, dy = (e.clientY - stick.y) / stick.r; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } inp.x = dx; inp.y = dy; ui.nub.style.transform = 'translate(' + dx * 60 + '%,' + dy * 60 + '%)'; return; } const [x, y] = at(e); inp.px = x; inp.py = y; if (e.pointerType === 'mouse') inp.mouse = true; });
    const lift = (e) => { if (stick && e.pointerId === stick.id) { stick = null; inp.x = inp.y = 0; ui.nub.style.transform = ''; ui.stick.classList.remove('on'); } if (e.pointerType === 'mouse') inp.down = false; };
    ui.ov.addEventListener('pointerup', lift); ui.ov.addEventListener('pointercancel', lift); addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') inp.down = false; }); ui.ov.addEventListener('contextmenu', (e) => e.preventDefault());
    /* left/right and up/down from keys or stick; up is negative */
    api.axis = () => { if (stick) return [inp.x, inp.y]; const k = (...c) => c.some((q) => keys.has(q)) ? 1 : 0; let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); if (x && y) { x *= .7071; y *= .7071; } return [x, y]; };

    /* ----- loop ----- */
    const DT = 1 / 60;
    function tick() { api.time += DT; G.update(DT); inp.hit = {}; }
    function fxs(dt) { for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= p.g * dt; p.size += p.w * dt / p.life; } for (let i = nums.length - 1; i >= 0; i--) { const n = nums[i]; n.life -= dt; n.y += dt * 1.8; if (n.life <= 0) nums.splice(i, 1); } }
    function draw(dt, w, h) {
      if (w) R.force(w, h); else R.size(); const k = api.shake; G.render(dt, k * k * .5); for (const p of parts) R.spr(p.x, p.y, p.z, p.size, p.col, Math.min(1, p.t / p.life * 1.6), p.k); R.end();
      const ow = w || Math.max(2, Math.round(ui.ov.clientWidth * Math.min(2, window.devicePixelRatio || 1))), oh = h || Math.max(2, Math.round(ui.ov.clientHeight * Math.min(2, window.devicePixelRatio || 1))); if (ui.ov.width !== ow || ui.ov.height !== oh) { ui.ov.width = ow; ui.ov.height = oh; } o2.clearRect(0, 0, ow, oh); if (state === 'menu') return; const u = oh / 100; if (G.over) G.over(o2, ow, oh, u);
      o2.textAlign = 'center'; for (const n of nums) { const p = R.project(n.x, n.y, n.z); if (!p) continue; const s = u * 3.4 * n.big; o2.font = '800 ' + s.toFixed(1) + 'px "Space Grotesk",Inter,sans-serif'; o2.globalAlpha = Math.min(1, n.life * 2.5); o2.lineWidth = s * .22; o2.strokeStyle = 'rgba(0,0,0,.75)'; o2.strokeText(n.t, p[0] * ow, p[1] * oh); o2.fillStyle = n.col; o2.fillText(n.t, p[0] * ow, p[1] * oh); } o2.globalAlpha = 1;
    }
    function frame(now) {
      requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = clamp(raw, 0, .1); last = now;
      if (state === 'play') { acc += dt; let n = 0; while (acc >= DT && n++ < 6) { acc -= DT; tick(); if (state !== 'play') break; } if (n >= 6) acc = 0; frames++; fsum += raw; if (frames >= 90) { const f = fsum / frames; frames = fsum = 0; if (f > .024 && !document.hidden) { if (R.q > .6) R.q -= .15; else if (R.bloom) R.bloom = false; else if (R.shadow) R.shadow = false; else if (R.q > .4) R.q -= .1; } } }
      else if (state === 'menu' && G.idle) G.idle(dt); else if (state === 'over' && G.after) G.after(dt);
      if (state === 'play' || state === 'over' || state === 'menu') { fxs(dt); if (api.shake > 0) api.shake = Math.max(0, api.shake - dt * 1.8); draw(dt); }
      audio.music(state === 'play'); if (msgT > 0) { msgT -= dt; if (msgT <= 0) ui.msg.style.opacity = 0; } if (flashT > 0) { flashT -= dt; ui.flash.style.opacity = Math.max(0, flashT / .35) * .7; }
    }
    G.load(0); menu(); requestAnimationFrame((t) => { last = t; frame(t); });
    window.GAME_BACK = api.back = () => { if (state === 'play') { pause(); return true; } if (state === 'pause' || state === 'done') { menu(); return true; } return state === 'choose' || state === 'over'; };
    api.begin = begin; api.pause = pause; api.menu = menu;
    /* tests: play without drawing; and a picture of the present moment */
    api.sim = (s) => { quiet = true; for (let i = 0; i < s * 60 && state === 'play'; i++) tick(); quiet = false; return state; };
    api.run = (s) => { for (let i = 0; i < s * 60 && state === 'play'; i++) { tick(); fxs(DT); } return state; };
    api.shot = () => { draw(1, 1280, 720); const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'); x.drawImage(ui.cv, 0, 0); x.drawImage(ui.ov, 0, 0); return c.toDataURL('image/png'); };
  }
  const SND = { win: { w: 'triangle', f: 440, d: .5, v: .2 }, fail: { w: 'sawtooth', f: 220, to: 60, d: .9, v: .2, lp: 900 }, level: { w: 'triangle', f: 520, to: 1040, d: .35, v: .2 } };
  window.CORE = { start, Mesh, xf, mul, hex, mixc, clamp, lerp, angd, rng, norm, cross, dot, TAU, SND, kinds: {} };
})();
