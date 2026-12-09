// A minted coin, ray-traced in one fragment shader. No libraries.
// The relief is drawn to a canvas as a height map, so the light on it is real:
// spin the coin and every edge catches it. Also draws the hero's turning sunburst.
{
  const CALM = matchMedia('(prefers-reduced-motion: reduce)');
  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  const COIN = `precision highp float;
uniform vec2 uRes;uniform mat3 uRot;uniform vec3 uTint;uniform float uScale;uniform sampler2D uF;uniform sampler2D uB;
const float H=.088;
float hit(vec3 o,vec3 d,out int part){
  float best=1e9;part=0;
  if(abs(d.z)>1e-4){
    float t=(H-o.z)/d.z;vec2 q=o.xy+d.xy*t;if(dot(q,q)<1.){best=t;part=1;}
    t=(-H-o.z)/d.z;q=o.xy+d.xy*t;if(t<best&&dot(q,q)<1.){best=t;part=2;}
  }
  float a=dot(d.xy,d.xy),b=dot(o.xy,d.xy),k=b*b-a*(dot(o.xy,o.xy)-1.);
  if(a>1e-6&&k>0.){float t=(-b-sqrt(k))/a;if(t<best&&abs(o.z+d.z*t)<H){best=t;part=3;}}
  return best;
}
float ht(vec2 q,bool f,float lod){vec2 u=q*.5+.5;return f?texture2D(uF,u,lod).r:texture2D(uB,u,lod).r;}
vec2 grad(vec2 q,bool f,float e,float lod){
  return vec2(ht(q+vec2(e,0.),f,lod)-ht(q-vec2(e,0.),f,lod),ht(q+vec2(0.,e),f,lod)-ht(q-vec2(0.,e),f,lod));
}
// a photographer's light tent: bright overhead, dark horizon for contrast, warm floor
vec3 env(vec3 d){
  vec3 c=mix(vec3(.30,.18,.06),vec3(.78,.58,.30),smoothstep(-1.,.1,d.y));
  c=mix(c,vec3(1.40,1.30,1.10),smoothstep(.1,.8,d.y));
  float f=smoothstep(.45,1.,d.z);
  c*=1.-.62*smoothstep(.26,.0,abs(d.y+.04))*(1.-f);
  // the big front panel: bright top left, falling away to bottom right
  c=mix(c,vec3(1.42,1.26,.96)*clamp(.80+.62*d.y-.46*d.x,.16,1.5),f*.86);
  c+=vec3(2.5,2.3,1.9)*smoothstep(.84,.985,dot(d,normalize(vec3(-.50,.55,.67))));
  c+=vec3(1.1,.92,.6)*smoothstep(.15,.0,abs(d.x-.60+.12*d.y))*smoothstep(-.3,.5,d.z);
  c+=vec3(.6,.42,.18)*smoothstep(.75,1.,dot(d,normalize(vec3(.35,-.75,.5))));
  return c;
}
void main(){
  vec3 o=vec3(0.,0.,5.)*uRot;float cover=0.;vec3 d=vec3(0.),q=vec3(0.),w=vec3(0.);int part=0;
  for(int i=0;i<4;i++){
    vec2 j=i==0?vec2(.125,.375):i==1?vec2(-.375,.125):i==2?vec2(.375,-.125):vec2(-.125,-.375);
    vec2 uv=((gl_FragCoord.xy+j)*2.-uRes)/min(uRes.x,uRes.y);
    vec3 wd=normalize(vec3(uv*.232/uScale,-1.)),ld=wd*uRot;int pt;float t=hit(o,ld,pt);
    if(pt>0){cover+=.25;if(part==0){part=pt;d=ld;w=wd;q=o+ld*t;}}
  }
  if(cover==0.){gl_FragColor=vec4(0.);return;}
  vec3 n;float ao=1.;
  if(part==3){
    float a=atan(q.y,q.x),z=q.z/H;
    n=normalize(vec3(q.xy+vec2(-q.y,q.x)*cos(a*140.)*.42,sign(z)*smoothstep(.55,1.,abs(z))*.9));
    ao=.74+.26*smoothstep(1.,.3,abs(z));
  }else{
    bool f=part==1;vec2 m=f?q.xy:vec2(-q.x,q.y);
    vec2 g=grad(m,f,.0028,0.)*1.5+grad(m,f,.008,1.4)*1.1;
    float h=ht(m,f,1.);ao=mix(.66,1.06,smoothstep(.12,.75,h));
    float r=length(q.xy),edge=smoothstep(.972,1.,r);
    vec2 s=-g*1.55+m/r*edge*1.5;
    n=normalize(vec3(f?s.x:-s.x,s.y,f?1.:-1.));
  }
  vec3 N=uRot*n,R=reflect(w,N);
  float fr=pow(1.-clamp(dot(-w,N),0.,1.),4.);
  vec3 c=env(R)*mix(uTint,vec3(1.,.95,.82),fr*.7)*ao;
  c+=uTint*.10;
  c=c*(1.+c*.30)/(1.+c*.58);
  c=pow(clamp(c*1.1,0.,1.),vec3(.82));
  gl_FragColor=vec4(c*cover,cover);
}`;

  const SKY = `precision highp float;
uniform vec2 uRes;uniform vec2 uC;uniform float uT;uniform float uDusk;
float st(float x,float w){float f=abs(fract(x)-.5)*2.;return smoothstep(.5-w,.5+w,f);}
float rnd(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
void main(){
  vec2 p=(gl_FragCoord.xy-uC)/uRes.y;float r=length(p),a=atan(p.y,p.x)/6.2831853;
  float w=.5/(uRes.y*max(r,.01));
  float s=st(a*34.+uT*.010,w*34.),s2=st(a*89.-uT*.014,w*89.);
  vec3 c=mix(vec3(.890,.741,.314),vec3(.945,.843,.518),s*.75+s2*.25);
  c=mix(c,vec3(1.,.965,.80),exp(-r*r*3.4)*.9);
  c*=1.-.10*smoothstep(.5,1.5,r);
  // gold dust, catching the light as it drifts
  vec2 g=gl_FragCoord.xy/34.+vec2(uT*.10,-uT*.16),id=floor(g);float k=rnd(id);
  if(k>.955){vec2 f=fract(g)-.5-.3*(vec2(rnd(id+3.),rnd(id+7.))-.5);float tw=pow(.5+.5*sin(uT*(1.+k*3.)+k*60.),6.);
    c+=vec3(1.,.96,.8)*tw*smoothstep(.07,.0,length(f))*.9;}
  c=mix(c,vec3(.48,.27,.06)*(.6+.6*exp(-r*r*3.)),uDusk*.82);
  gl_FragColor=vec4(c,1.);
}`;

  const build = (canvas, frag, opts) => {
    const gl = canvas.getContext('webgl', opts);
    if (!gl) return null;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    const cache = {};
    return { gl, u: n => cache[n] ??= gl.getUniformLocation(prog, n) };
  };

  // ---- relief: white is high, black is low ----
  const S = 1024, grey = v => { const n = Math.round(v * 255); return `rgb(${n},${n},${n})`; };
  const sheet = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d'); };
  const disc = (x, r, v) => { x.fillStyle = grey(v); x.beginPath(); x.arc(512, 512, r, 0, 7); x.fill(); };
  const rim = x => {
    [[512, .5], [506, .7], [500, .86], [496, .92]].forEach(([r, v]) => disc(x, r, v));
    [[466, .86], [462, .7], [458, .5], [454, .3]].forEach(([r, v]) => disc(x, r, v));
    for (let i = 0; i < 132; i++) {
      const a = i / 132 * Math.PI * 2;
      [[7, .42], [5, .56], [3, .66]].forEach(([r, v]) => { x.fillStyle = grey(v); x.beginPath(); x.arc(512 + Math.cos(a) * 441, 512 + Math.sin(a) * 441, r, 0, 7); x.fill(); });
    }
    disc(x, 428, .3);
  };
  // raise a shape: wide low strokes first, then narrower higher ones, then the top
  const raise = (x, path, from, to, bevel, fill = true) => {
    x.lineJoin = x.lineCap = 'round';
    for (let i = 0; i < 6; i++) { x.lineWidth = bevel * (1 - i / 6); x.strokeStyle = grey(from + (to - from) * (i / 6)); x.stroke(path); }
    if (fill) { x.fillStyle = grey(to); x.fill(path); }
  };
  const star = (cx, cy, r, rot = 0) => {
    const p = new Path2D();
    for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .42 : r; p[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k); }
    p.closePath(); return p;
  };
  const obverse = () => {
    const x = sheet(); rim(x);
    x.save(); x.beginPath(); x.arc(512, 512, 426, 0, 7); x.clip();
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2, w = (i % 3 ? .010 : .022);
      x.fillStyle = grey(i % 3 ? .36 : .40); x.beginPath(); x.moveTo(512, 480);
      x.lineTo(512 + Math.cos(a - w) * 620, 480 + Math.sin(a - w) * 620); x.lineTo(512 + Math.cos(a + w) * 620, 480 + Math.sin(a + w) * 620); x.fill();
    }
    x.translate(512, 512); x.scale(1.06, 1.06); x.translate(-512, -512);
    raise(x, new Path2D('M80 720 158 684 230 648 305 684 360 654 420 690 600 690 668 658 742 634 828 686 940 640V832H80Z'), .34, .5, 12);
    raise(x, new Path2D('M80 752 210 742 300 706 420 738 560 716 668 736 790 704 900 752V832H80Z'), .46, .58, 8);
    x.fillStyle = grey(.3); x.fillRect(60, 826, 900, 200);
    raise(x, new Path2D('M356 668 388 592H630L670 668Z'), .5, .84, 12);
    raise(x, new Path2D('M356 668H670L654 716H374Z'), .5, .7, 10);
    const line = new Path2D('M258 562 362 486 440 530 546 410 615 448 742 300');
    for (let i = 0; i < 7; i++) { x.lineWidth = 58 - i * 6.5; x.strokeStyle = grey(.34 + i * .09); x.stroke(line); }
    raise(x, star(752, 294, 54, .14), .5, 1, 14);
    x.restore();
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + i / 13 * Math.PI * 2;
      raise(x, star(512 + Math.cos(a) * 392, 512 + Math.sin(a) * 392, 21, a + Math.PI / 2), .36, .72, 8);
    }
    return x.canvas;
  };
  const reverse = (big, ring) => {
    const x = sheet(); rim(x);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    const cut = (s, size, px, py, top) => {
      x.font = `400 ${size}px Marcellus, Georgia, serif`;
      for (let i = 0; i < 5; i++) { x.lineWidth = (size > 100 ? 20 : 7) * (1 - i / 5); x.strokeStyle = grey(.34 + (top - .34) * i / 5); x.strokeText(s, px, py); }
      x.fillStyle = grey(top); x.fillText(s, px, py);
    };
    x.font = '400 54px Marcellus, Georgia, serif';
    const chars = [...ring], wide = chars.map(c => x.measureText(c).width + 9), all = wide.reduce((a, b) => a + b);
    let at = 0;
    chars.forEach((c, i) => {
      const a = (at + wide[i] / 2) / all * Math.PI * 2 - Math.PI * .86; at += wide[i];
      x.save(); x.translate(512, 512); x.rotate(a); cut(c, 54, 0, -358, .78); x.restore();
    });
    x.lineWidth = 5; x.strokeStyle = grey(.6); x.beginPath(); x.arc(512, 512, 318, 0, 7); x.stroke();
    const size = big.length > 4 ? 196 : big.length > 2 ? 250 : 340;
    cut(big, size, 512, 512 + size * .33, .92);
    return x.canvas;
  };

  const mul = (a, b) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; };
  const turn = (yaw, pitch, roll) => {
    const [a, b, c, d, e, f] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    return mul(mul([e, f, 0, -f, e, 0, 0, 0, 1], [1, 0, 0, 0, c, d, 0, -d, c]), [a, 0, -b, 0, 1, 0, b, 0, a]);
  };
  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // draw fewer pixels on devices that cannot keep up
  let quality = 1, pace = 16, slow = 0;
  const watch = ms => { if (ms > 250) return; pace += (ms - pace) * .08; slow = pace > 38 ? slow + 1 : 0; if (slow > 45 && quality > .5) { quality = Math.max(.5, quality * .75); slow = 0; pace = 16; } };

  // run a draw function only while its element can be seen
  const whileSeen = (el, draw) => {
    let on = false, id = 0, last = 0;
    const tick = t => { if (!on) return; watch(t - last); draw(t / 1000, Math.min(.05, (t - last) / 1000 || .016)); last = t; id = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => { cancelAnimationFrame(id); on = e.isIntersecting; if (on) { last = performance.now(); id = requestAnimationFrame(tick); } }, { rootMargin: '80px' }).observe(el);
  };

  class Coin {
    constructor(canvas, { big = 'Au', ring = 'GOLD PRICER • KNOW WHAT YOUR GOLD IS WORTH • ', stampFirst = false, intro = false } = {}) {
      const ctx = build(canvas, COIN, { alpha: true, premultipliedAlpha: true, antialias: false });
      this.ok = !!ctx; if (!ctx) return;
      Object.assign(this, ctx, { canvas, big, ring, stampFirst });
      this.tint = [1, .79, .33]; this.tintTo = [...this.tint]; this.size = this.sizeTo = 1;
      this.angle = 0; this.speed = 0; this.mx = this.my = 0; this.spinExtra = 0; this.spinV = 0; this.follow = null; this.drag = null;
      this.cw = canvas.clientWidth; new ResizeObserver(() => this.cw = canvas.clientWidth).observe(canvas);   // no layout read per frame
      if (intro && !CALM.matches) { this.angle = -Math.PI * 6; this.speed = 18.6; }
      this.mint();
      document.fonts?.load('400 54px Marcellus').then(() => this.mint()).catch(() => {});
      canvas.closest('.mint')?.classList.add('gl');
      canvas.addEventListener('webglcontextlost', () => canvas.closest('.mint')?.classList.remove('gl'));
      this.handle();
      whileSeen(canvas, (t, dt) => this.frame(t, dt));
    }
    face(unit, image) {
      const { gl } = this; gl.activeTexture(gl.TEXTURE0 + unit);
      this.tex ??= []; this.tex[unit] ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex[unit]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    mint() {
      const a = obverse(), b = reverse(this.big, this.ring), { gl } = this;
      this.face(0, this.stampFirst ? b : a); this.face(1, this.stampFirst ? a : b);
      gl.uniform1i(this.u('uF'), 0); gl.uniform1i(this.u('uB'), 1);
    }
    // strike a new coin mid-spin, when it is edge-on and nobody can see the swap
    strike(big, ring, tint) {
      this.tintTo = tint;
      if (big === this.big && ring === this.ring) return;
      this.big = big; this.ring = ring;
      if (CALM.matches) { this.mint(); return; }
      this.angle = Math.round(this.angle / Math.PI) * Math.PI; this.speed = 0; this.flip = 0; this.flipFrom = this.angle; this.swapped = false;
    }
    handle() {
      const c = this.canvas; c.style.touchAction = 'pan-y'; c.style.cursor = 'grab';
      c.addEventListener('pointerdown', e => {
        if (this.drag || e.button) return;
        this.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp, sum: 0 }; this.speed = 0; this.flip = undefined; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing';
      });
      c.addEventListener('pointermove', e => {
        const d = this.drag; if (!d || d.id !== e.pointerId) return;
        const dx = (e.clientX - d.x) * 3.2 / c.clientWidth, dt = Math.max(.004, (e.timeStamp - d.t) / 1000);
        this.angle += dx; this.speed = this.speed * .6 + dx / dt * .4; d.sum += Math.abs(dx); d.x = e.clientX; d.t = e.timeStamp;
      });
      const drop = e => {
        const d = this.drag; if (!d || d.id !== e.pointerId) return;
        this.drag = null; c.style.cursor = 'grab';
        if (d.sum < .04 && e.type === 'pointerup') this.speed = CALM.matches ? 0 : 13;
        if (e.timeStamp - d.t > 120) this.speed *= .2;
        this.speed = Math.max(-26, Math.min(26, this.speed)); this.canvas.dispatchEvent(new Event('flicked'));
      };
      c.addEventListener('pointerup', drop); c.addEventListener('pointercancel', drop);
    }
    frame(t, dt) {
      const { gl, canvas: c } = this, dpr = Math.min(devicePixelRatio || 1, 2), px = Math.round(Math.min(1100, this.cw * dpr) * quality);
      if (!px) return;
      if (c.width !== px) { c.width = c.height = px; gl.viewport(0, 0, px, px); }
      if (this.flip !== undefined) {
        this.flip = Math.min(1, this.flip + dt / .95);
        const k = 1 - (1 - this.flip) ** 3.2; this.angle = this.flipFrom + k * Math.PI * 2;
        if (!this.swapped && k > .25) { this.swapped = true; this.mint(); }
        if (this.flip === 1) { this.flip = undefined; this.angle = this.flipFrom; }
      } else if (!this.drag) {
        if (Math.abs(this.speed) > 1.7) { this.angle += this.speed * dt; this.speed *= Math.exp(-.9 * dt); }
        else { const rest = Math.round(this.angle / Math.PI) * Math.PI; this.speed += (-24 * (this.angle - rest) - 4.6 * this.speed) * dt; this.angle += this.speed * dt; }
      }
      // spin with the page: a critically damped spring chases the scroll position, read here in the
      // coin's own frame, so wheel steps and uneven scroll events become one smooth glide, never a jump
      if (this.follow) {
        const goal = this.follow(), w = 16;
        for (let left = dt; left > 1e-6; left -= 1 / 240) {
          const h = Math.min(left, 1 / 240);
          this.spinV += (w * w * (goal - this.spinExtra) - 2 * w * this.spinV) * h; this.spinExtra += this.spinV * h;
        }
      }
      const ease = 1 - Math.exp(-5 * dt), calm = CALM.matches;
      this.mx += (mouse.x - this.mx) * ease; this.my += (mouse.y - this.my) * ease;
      this.size += (this.sizeTo - this.size) * ease;
      for (let i = 0; i < 3; i++) this.tint[i] += (this.tintTo[i] - this.tint[i]) * ease;
      const sway = calm ? 0 : 1;
      gl.uniform2f(this.u('uRes'), px, px);
      gl.uniformMatrix3fv(this.u('uRot'), false, turn(this.angle + this.spinExtra - .34 + sway * (.13 * Math.sin(t * .7) + this.mx * .24), .13 + sway * (.05 * Math.sin(t * .9) + this.my * .16), -.07));
      gl.uniform3fv(this.u('uTint'), this.tint); gl.uniform1f(this.u('uScale'), this.size);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  const sky = (canvas, centre) => {
    const ctx = build(canvas, SKY, { alpha: false, antialias: false }); if (!ctx) return null;
    const { gl, u } = ctx, state = { dusk: 0 };
    whileSeen(canvas, t => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5) * quality, w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      const [x, y] = centre(), b = canvas.getBoundingClientRect();
      gl.uniform2f(u('uRes'), w, h); gl.uniform2f(u('uC'), (x - b.left) * dpr, h - (y - b.top) * dpr);
      gl.uniform1f(u('uT'), CALM.matches ? 12 : t); gl.uniform1f(u('uDusk'), state.dusk);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    return state;
  };

  window.GoldPricer = { Coin, sky, CALM };
}
