// 特效層：WebGL 背景（Worker → 主執行緒 → CSS 三層退路）、粒子池、浮動數字、震動、閃光、色差、
// 首領登場時間軸、勝利印章、FLIP 購買、數字滾動、打字機、View Transitions，以及程序化 Web Audio 音效。
// 原則：所有呼叫都包在 try/catch；特效只讀 DOM、不改遊戲狀態；level 0 完全不動作。
window.HFX = (function(){
'use strict';
const W = window, doc = document;
const st = {level:0, snd:true, reduce:false, busy:0};
const ok = () => st.level > 0;
const full = () => st.level >= 2;
const guard = f => function(){ try { return f.apply(null, arguments); } catch(e) { return undefined; } };
const raf = W.requestAnimationFrame ? W.requestAnimationFrame.bind(W) : (f => setTimeout(() => f(Date.now()), 16));
const caf = W.cancelAnimationFrame ? W.cancelAnimationFrame.bind(W) : clearTimeout;
const canAnim = el => !!(el && typeof el.animate === 'function');
function anim(el, kf, opt){ if(!canAnim(el)) return null; st.busy++; const a = el.animate(kf, opt); const done = () => { st.busy = Math.max(0, st.busy-1); }; a.onfinish = done; a.oncancel = done; return a; }
try { st.reduce = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch(e) {}

// ── 圖層 ──
let layer = null, pcv = null, pctx = null, flashEl = null;
function ensure(){
  if(layer && layer.isConnected) return layer;
  layer = doc.createElement('div'); layer.id = 'fxl'; layer.setAttribute('aria-hidden', 'true');
  pcv = doc.createElement('canvas'); pcv.id = 'fxp'; layer.appendChild(pcv);
  flashEl = doc.createElement('div'); flashEl.id = 'fxflash'; layer.appendChild(flashEl);
  doc.body.appendChild(layer);
  try { pctx = pcv.getContext('2d'); } catch(e) { pctx = null; }
  sizeP();
  return layer;
}
function sizeP(){ if(!pcv) return; const d = Math.min(2, W.devicePixelRatio || 1); pcv.width = Math.round((W.innerWidth||800)*d); pcv.height = Math.round((W.innerHeight||600)*d); pcv._d = d; }
function center(el){ if(!el || !el.getBoundingClientRect) return null; const r = el.getBoundingClientRect(); if(!r.width && !r.height) return null; return {x:r.left + r.width/2, y:r.top + r.height/2, r:r}; }

// ── 粒子池（上限 360，只有在有粒子時才跑 rAF）──
const MAXP = 360, P = []; let alive = 0, loopId = 0, lastT = 0;
for(let i=0;i<MAXP;i++) P.push({on:false});
function spawn(x, y, vx, vy, life, size, color, g, kind){
  for(let i=0;i<MAXP;i++){ const p = P[i]; if(p.on) continue;
    p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.size = size; p.color = color; p.g = g; p.kind = kind || 0; alive++; return p; }
  return null;
}
function kick(){ if(!loopId){ lastT = 0; loopId = raf(step); } }
function step(t){
  loopId = 0; if(!pctx){ P.forEach(p => { p.on = false; }); alive = 0; return; }
  const dt = lastT ? Math.min(0.05, (t - lastT)/1000) : 0.016; lastT = t;
  const d = pcv._d || 1; pctx.setTransform(d,0,0,d,0,0); pctx.clearRect(0, 0, pcv.width, pcv.height);
  pctx.globalCompositeOperation = 'lighter';
  for(const p of P){ if(!p.on) continue;
    p.life -= dt; if(p.life <= 0){ p.on = false; alive--; continue; }
    p.vy += p.g*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.vx *= (1 - 1.6*dt);
    const k = p.life/p.max; pctx.globalAlpha = Math.min(1, k*1.4); pctx.fillStyle = p.color;
    const s = p.size*(p.kind === 1 ? 1 : (0.4 + 0.6*k));
    if(p.kind === 1){ pctx.fillRect(p.x - s/2, p.y - s*2, s, s*4); } else { pctx.fillRect(p.x - s/2, p.y - s/2, s, s); }
  }
  pctx.globalAlpha = 1; pctx.globalCompositeOperation = 'source-over';
  if(alive > 0) loopId = raf(step); else pctx.clearRect(0, 0, pcv.width, pcv.height);
}
function burst(x, y, color, n, spd){
  if(!full()) return; ensure(); if(!pctx) return;
  n = n || 24; spd = spd || 260;
  for(let i=0;i<n;i++){ const a = Math.random()*Math.PI*2, v = spd*(0.35 + Math.random()*0.65);
    spawn(x, y, Math.cos(a)*v, Math.sin(a)*v - 60, 0.5 + Math.random()*0.5, 3 + Math.random()*4, color, 520); }
  kick();
}
function pillar(x, y, color){
  if(!full()) return; ensure(); if(!pctx) return;
  for(let i=0;i<90;i++){ spawn(x + (Math.random()-0.5)*90, y + Math.random()*40, (Math.random()-0.5)*30, -260 - Math.random()*380, 0.9 + Math.random()*0.7, 2 + Math.random()*3, color, -40, 1); }
  kick();
}

// ── DOM 特效 ──
function num(el, text, kind){
  if(!ok()) return; const c = center(el); if(!c) return; ensure();
  const n = doc.createElement('div'); n.className = 'fxnum ' + (kind || ''); n.textContent = text;
  n.style.left = c.x + 'px'; n.style.top = c.y + 'px'; layer.appendChild(n);
  const big = kind === 'crit' ? 1.5 : 1;
  const a = anim(n, [{transform:'translate(-50%,-50%) scale(.4)', opacity:0},{transform:'translate(-50%,-90%) scale('+(1.25*big)+')', opacity:1, offset:.25},{transform:'translate(-50%,-210%) scale('+big+')', opacity:0}], {duration: kind === 'crit' ? 1100 : 850, easing:'cubic-bezier(.2,.7,.3,1)'});
  if(a) a.finished.then(() => n.remove(), () => n.remove()); else setTimeout(() => n.remove(), 900);
}
function shake(el, mag){
  if(!ok() || !el) return; const m = (mag || 6)*(full() ? 1 : 0.5);
  anim(el, [{transform:'translate(0,0)'},{transform:'translate('+(-m)+'px,'+(m*0.4)+'px)'},{transform:'translate('+m+'px,'+(-m*0.3)+'px)'},{transform:'translate('+(-m*0.6)+'px,0)'},{transform:'translate('+(m*0.3)+'px,0)'},{transform:'translate(0,0)'}], {duration:360, easing:'ease-out'});
}
function flash(color, alpha){
  if(!ok()) return; ensure(); flashEl.style.background = color || '#fff';
  anim(flashEl, [{opacity: (alpha || 0.35)*(full() ? 1 : 0.5)},{opacity:0}], {duration:420, easing:'ease-out'});
}
function chroma(el){
  if(!full() || !el || !el.classList) return; el.classList.remove('fx-chroma'); void el.offsetWidth; el.classList.add('fx-chroma');
  st.busy++; setTimeout(() => { el.classList.remove('fx-chroma'); st.busy = Math.max(0, st.busy-1); }, 420);
}
function ring(el, color){
  if(!full()) return; const c = center(el); if(!c) return; ensure();
  const r = doc.createElement('div'); r.className = 'fxring'; r.style.left = c.x + 'px'; r.style.top = c.y + 'px'; r.style.borderColor = color || '#e7b94a'; layer.appendChild(r);
  const a = anim(r, [{transform:'translate(-50%,-50%) scale(.2)', opacity:.9},{transform:'translate(-50%,-50%) scale(2.4)', opacity:0}], {duration:600, easing:'ease-out'});
  if(a) a.finished.then(() => r.remove(), () => r.remove()); else r.remove();
}
function bossIntro(name, sub, color){
  if(!ok()) return; ensure();
  const o = doc.createElement('div'); o.className = 'fxboss'; o.style.setProperty('--bc', color || '#e0464b');
  o.innerHTML = '<div class="bar1"><span>WARNING・首領接近</span></div><p class="bn"></p><p class="bs"></p><div class="bar2"></div>';
  o.querySelector('.bn').textContent = name; o.querySelector('.bs').textContent = sub || '';
  layer.appendChild(o);
  const T = full() ? 1 : 0.6;
  anim(o, [{opacity:0},{opacity:1, offset:.1},{opacity:1, offset:.85},{opacity:0}], {duration:2000*T, fill:'forwards'});
  anim(o.querySelector('.bar1'), [{transform:'scaleX(0)'},{transform:'scaleX(1)', offset:.25},{transform:'scaleX(1)'}], {duration:1100*T, easing:'cubic-bezier(.2,.8,.2,1)'});
  anim(o.querySelector('.bar2'), [{transform:'scaleX(0)'},{transform:'scaleX(1)', offset:.25},{transform:'scaleX(1)'}], {duration:1100*T, delay:120*T, easing:'cubic-bezier(.2,.8,.2,1)', fill:'backwards'});
  anim(o.querySelector('.bn'), [{transform:'translateY(18px) scale(1.4)', opacity:0, letterSpacing:'.6em'},{transform:'none', opacity:1, letterSpacing:'.12em'}], {duration:600*T, delay:350*T, easing:'cubic-bezier(.2,.8,.2,1)', fill:'backwards'});
  anim(o.querySelector('.bs'), [{opacity:0, transform:'translateY(8px)'},{opacity:1, transform:'none'}], {duration:500*T, delay:750*T, fill:'backwards'});
  st.busy++; setTimeout(() => { o.remove(); st.busy = Math.max(0, st.busy-1); }, 2100*T);
}
function stamp(el){
  if(!ok() || !el) return;
  anim(el, [{transform:'scale(2.6) rotate(-8deg)', opacity:0, filter:'blur(4px)'},{transform:'scale(.92) rotate(-3deg)', opacity:1, filter:'blur(0)', offset:.55},{transform:'scale(1) rotate(-3deg)', opacity:1}], {duration:520, easing:'cubic-bezier(.2,.9,.3,1.2)', fill:'both'});
}
function flipFly(fromRect, toEl, label){
  if(!full() || !fromRect || !toEl) return; const t = center(toEl); if(!t) return; ensure();
  const g = doc.createElement('div'); g.className = 'fxfly'; g.textContent = label;
  g.style.left = (fromRect.left + fromRect.width/2) + 'px'; g.style.top = (fromRect.top + fromRect.height/2) + 'px'; layer.appendChild(g);
  const dx = t.x - (fromRect.left + fromRect.width/2), dy = t.y - (fromRect.top + fromRect.height/2);
  const a = anim(g, [{transform:'translate(-50%,-50%) scale(1)', opacity:1},{transform:'translate(calc(-50% + '+dx*0.5+'px), calc(-50% + '+(dy*0.5-60)+'px)) scale(1.1)', opacity:1, offset:.5},{transform:'translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px)) scale(.4)', opacity:.2}], {duration:620, easing:'cubic-bezier(.4,0,.2,1)'});
  const end = () => { g.remove(); anim(toEl, [{transform:'scale(1)'},{transform:'scale(1.35)'},{transform:'scale(1)'}], {duration:260}); };
  if(a) a.finished.then(end, end); else end();
}
function countUp(el, from, to){
  if(!ok() || !el || from === to) return;
  const t0 = Date.now(), dur = Math.min(900, 300 + Math.abs(to - from)*4); st.busy++;
  const tick = () => { const k = Math.min(1, (Date.now() - t0)/dur), e = 1 - Math.pow(1 - k, 3);
    if(!el.isConnected){ st.busy = Math.max(0, st.busy-1); return; }
    el.textContent = String(Math.round(from + (to - from)*e)); if(k < 1) raf(tick); else st.busy = Math.max(0, st.busy-1); };
  tick();
}

// ── 打字機 ──
let tw = null;
function typewriter(el, cps){
  finishType(); if(!ok() || !el) return;
  const chars = Array.from(el.textContent); if(chars.length < 2) return;
  el.textContent = ''; el.classList.add('typing');
  tw = {el:el, chars:chars, i:0, id:0};
  const per = 1000/(cps || 45);
  tw.id = setInterval(() => { if(!tw) return; if(!tw.el.isConnected){ finishType(); return; }
    tw.i = Math.min(tw.chars.length, tw.i + 1); tw.el.textContent = tw.chars.slice(0, tw.i).join('');
    if(tw.i % 3 === 0) AU.play('type');
    if(tw.i >= tw.chars.length) finishType(); }, per);
}
function typing(){ return !!tw; }
function finishType(){ if(!tw) return; clearInterval(tw.id); try { tw.el.textContent = tw.chars.join(''); tw.el.classList.remove('typing'); } catch(e) {} tw = null; }

// ── View Transitions ──
function transition(fn){
  if(ok() && !st.reduce && doc.startViewTransition){ try { doc.startViewTransition(() => { fn(); }); return; } catch(e) {} }
  fn();
}

// ── WebGL 背景 ──
const FRAG = [
'precision mediump float;',
'uniform vec2 R; uniform float T; uniform vec3 C; uniform float P; uniform float M;',
'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}',
'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}',
'float hexd(vec2 p){p.x*=1.1547;p.y+=mod(floor(p.x),2.)*.5;p=abs(fract(p)-.5);return abs(max(p.x*1.5+p.y,p.y*2.)-1.);}',
'float pk(float q,float c,float w){float d=(q-c)/w;return exp(-d*d);}',
'void main(){',
' vec2 uv=gl_FragCoord.xy/R; vec2 p=(gl_FragCoord.xy-.5*R)/R.y;',
' vec3 col=vec3(.075,.04,.058);',
' float f=fbm(p*2.1+vec2(T*.025,-T*.018));',
' col+=C*f*.20;',
' float hx=smoothstep(.07,.0,hexd(p*8.+vec2(0.,T*.04)));',
' col+=C*hx*.045*(.55+.45*sin(T*.6+p.x*3.+p.y*2.));',
' float sc=abs(fract(uv.y*.45-T*.045)-.5); col+=vec3(.95,.85,.75)*smoothstep(.02,.0,sc)*.025;',
' if(M>1.5){ for(int i=0;i<8;i++){ float k=float(i); vec2 q=vec2(fract(h(vec2(k,1.))+T*(.012+.02*h(vec2(k,2.))))*1.2-.1, .08+.84*h(vec2(k,3.))+.04*sin(T*.5+k)); float d=length((uv-q)*vec2(R.x/R.y,1.)); col+=C*(.55*smoothstep(.010,.0,d)+.16*smoothstep(.10,.0,d)); } }',
' if(M>.5&&M<1.5){ float x=fract(uv.x*.55-T*.11); float q=x*10.;',
'  float w=.035*pk(q,1.5,.35)+.20*pk(q,3.05,.07)-.05*pk(q,2.85,.05)-.06*pk(q,3.25,.06)+.06*pk(q,5.,.45);',
'  float yy=.16+w; float d=abs(uv.y-yy); float head=smoothstep(.0,.9,x);',
'  col+=C*1.6*smoothstep(.0035,.0,d)*head; col+=C*.25*smoothstep(.03,.0,d)*head; }',
' col+=C*P*.35*smoothstep(1.,.0,length(p));',
' col*=1.-.6*dot(p,p);',
' gl_FragColor=vec4(col,1.);',
'}'].join('\n');
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
// 同一段程式同時給 Worker 與主執行緒使用（Worker 端以 toString() 注入）
function GLCORE(scope){
  let gl = null, prog = null, U = {}, cv = null, tint = [0.8, 0.3, 0.3], pulse = 0, mode = 0, paused = false, last = 0, t0 = 0, timer = 0;
  function init(canvas, frag, vert){
    cv = canvas; gl = cv.getContext('webgl', {antialias:false, alpha:false, depth:false, powerPreference:'low-power'}) || cv.getContext('experimental-webgl');
    if(!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['R','T','C','P','M'].forEach(k => { U[k] = gl.getUniformLocation(prog, k); });
    t0 = Date.now(); loop(); return true;
  }
  function frame(){
    if(!gl) return; const now = Date.now();
    pulse = Math.max(0, pulse - (now - (last || now))/600); last = now;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, (now - t0)/1000); gl.uniform3f(U.C, tint[0], tint[1], tint[2]); gl.uniform1f(U.P, pulse); gl.uniform1f(U.M, mode);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function loop(){ clearTimeout(timer); if(paused) return; frame(); timer = setTimeout(loop, 33); }
  function msg(d){
    if(d.type === 'init'){ const okk = init(d.canvas, d.frag, d.vert); if(scope.post) scope.post({type:'ready', ok:okk}); return okk; }
    if(d.type === 'size' && cv){ cv.width = d.w; cv.height = d.h; frame(); }
    if(d.type === 'u'){ if(d.tint) tint = d.tint; if(d.mode != null) mode = d.mode; if(d.pulse) pulse = Math.min(1, pulse + d.pulse); }
    if(d.type === 'pause'){ paused = !!d.v; if(!paused) loop(); }
    if(d.type === 'stop'){ paused = true; clearTimeout(timer); }
  }
  return {msg:msg};
}
function WORKER_MAIN(){ const core = GLCORE({post: m => self.postMessage(m)}); self.onmessage = e => { try { core.msg(e.data); } catch(err) { self.postMessage({type:'ready', ok:false}); } }; }

let bg = {cv:null, worker:null, core:null, on:false, tint:[0.8,0.3,0.3], mode:0};
function hexRGB(h){ const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if(!m) return [0.8,0.3,0.3]; const v = parseInt(m[1], 16); return [((v>>16)&255)/255, ((v>>8)&255)/255, (v&255)/255]; }
function bgSize(){ const w = Math.max(2, Math.round((W.innerWidth||800)*0.5)), h = Math.max(2, Math.round((W.innerHeight||600)*0.5)); return {w:w, h:h}; }
function bgSend(m){ if(bg.worker) bg.worker.postMessage(m); else if(bg.core) bg.core.msg(m); }
function newCanvas(){ if(bg.cv) bg.cv.remove(); const c = doc.createElement('canvas'); c.id = 'fxbg'; c.setAttribute('aria-hidden', 'true'); const s = bgSize(); c.width = s.w; c.height = s.h; doc.body.insertBefore(c, doc.body.firstChild); bg.cv = c; return c; }
function bgMain(){
  const c = newCanvas(); bg.worker = null;
  try { bg.core = GLCORE({}); if(!bg.core.msg({type:'init', canvas:c, frag:FRAG, vert:VERT})) throw 0; bg.on = true; doc.documentElement.classList.add('has-glbg'); bgSend({type:'u', tint:bg.tint, mode:bg.mode}); }
  catch(e) { bg.core = null; bg.on = false; c.remove(); bg.cv = null; doc.documentElement.classList.remove('has-glbg'); }
}
function bgStart(){
  if(bg.on || !full() || st.reduce) return;
  const c = newCanvas();
  if(c.transferControlToOffscreen && W.Worker && W.Blob && W.URL && URL.createObjectURL){
    try {
      const src = GLCORE.toString() + '\n(' + WORKER_MAIN.toString() + ')();';
      const url = URL.createObjectURL(new Blob([src], {type:'text/javascript'}));
      const w = new Worker(url); const off = c.transferControlToOffscreen(); bg.worker = w; bg.on = true;
      w.onmessage = e => { if(e.data && e.data.type === 'ready'){ if(e.data.ok) doc.documentElement.classList.add('has-glbg'); else { try{w.terminate();}catch(x){} bg.on = false; bgMain(); } } };
      w.onerror = () => { try{w.terminate();}catch(x){} bg.on = false; bgMain(); };
      w.postMessage({type:'init', canvas:off, frag:FRAG, vert:VERT}, [off]);
      bgSend({type:'u', tint:bg.tint, mode:bg.mode}); return;
    } catch(e) { bg.worker = null; bg.on = false; }
  }
  bgMain();
}
function bgStop(){ bgSend({type:'stop'}); if(bg.worker){ try{bg.worker.terminate();}catch(e){} } bg.worker = null; bg.core = null; bg.on = false; if(bg.cv) bg.cv.remove(); bg.cv = null; doc.documentElement.classList.remove('has-glbg'); }
function theme(color, mode){ bg.tint = hexRGB(color); bg.mode = +mode || 0; if(bg.on) bgSend({type:'u', tint:bg.tint, mode:bg.mode}); }
function pulse(v){ if(bg.on) bgSend({type:'u', pulse: v || 0.6}); }
if(doc.addEventListener){
  doc.addEventListener('visibilitychange', guard(() => { if(bg.on) bgSend({type:'pause', v: doc.hidden}); }));
  W.addEventListener('resize', guard(() => { sizeP(); if(bg.on){ const s = bgSize(); if(bg.worker) bgSend({type:'size', w:s.w, h:s.h}); else if(bg.cv){ bg.cv.width = s.w; bg.cv.height = s.h; bgSend({type:'size', w:s.w, h:s.h}); } } }));
}

// ── 程序化音效 ──
const AU = (function(){
  let ac = null, master = null, nbuf = null;
  function ctx(){
    if(!st.snd) return null;
    if(!ac){ const C = W.AudioContext || W.webkitAudioContext; if(!C) return null; ac = new C(); master = ac.createGain(); master.gain.value = 0.32; master.connect(ac.destination); }
    if(ac.state === 'suspended' && ac.resume) ac.resume();
    return ac;
  }
  function tone(f, d, type, vol, t0, slide){
    const a = ctx(); if(!a) return; const o = a.createOscillator(), g = a.createGain(); const t = a.currentTime + (t0 || 0);
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if(slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.03);
  }
  function noise(d, vol, t0, freq){
    const a = ctx(); if(!a) return;
    if(!nbuf){ nbuf = a.createBuffer(1, a.sampleRate*0.5, a.sampleRate); const ch = nbuf.getChannelData(0); for(let i=0;i<ch.length;i++) ch[i] = Math.random()*2 - 1; }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); const t = a.currentTime + (t0 || 0);
    s.buffer = nbuf; f.type = 'bandpass'; f.frequency.value = freq || 1200; g.gain.setValueAtTime(vol || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d + 0.02);
  }
  const SFX = {
    sys:() => tone(620, 0.045, 'square', 0.05),
    type:() => tone(1400 + Math.random()*200, 0.018, 'square', 0.018),
    ok:() => { tone(660, 0.07, 'square', 0.1); tone(990, 0.12, 'square', 0.1, 0.06); },
    crit:() => { [660, 880, 1320].forEach((f,i) => tone(f, 0.1, 'square', 0.11, i*0.05)); noise(0.18, 0.09, 0, 2600); },
    ng:() => { tone(190, 0.26, 'sawtooth', 0.12, 0, 80); noise(0.14, 0.1, 0, 500); },
    shield:() => { tone(880, 0.15, 'triangle', 0.1, 0, 440); },
    win:() => [523, 659, 784, 1047].forEach((f,i) => tone(f, 0.2, 'square', 0.1, i*0.1)),
    lose:() => [392, 330, 262, 196].forEach((f,i) => tone(f, 0.28, 'triangle', 0.12, i*0.15)),
    lvup:() => [523, 784, 1047, 1568].forEach((f,i) => tone(f, 0.12, 'square', 0.09, i*0.07)),
    boss:() => { tone(82, 1.1, 'sawtooth', 0.12, 0, 55); tone(123, 0.9, 'square', 0.05, 0.15, 90); noise(0.6, 0.05, 0.1, 300); },
    phase:() => { tone(220, 0.4, 'sawtooth', 0.1, 0, 440); },
    buy:() => { tone(1200, 0.06, 'square', 0.07); tone(1600, 0.1, 'square', 0.07, 0.05); },
    ach:() => [784, 988, 1175, 1568].forEach((f,i) => tone(f, 0.15, 'triangle', 0.1, i*0.07)),
    beat:() => { tone(70, 0.12, 'sine', 0.22); tone(58, 0.14, 'sine', 0.18, 0.17); },
    lub:() => { tone(52, 0.15, 'sine', 0.42, 0, 38); tone(78, 0.1, 'triangle', 0.14); noise(0.09, 0.07, 0, 160); },
    dub:() => { tone(74, 0.09, 'sine', 0.36, 0, 55); tone(110, 0.07, 'triangle', 0.12); noise(0.06, 0.06, 0, 260); },
  };
  return {play: guard(name => { if(SFX[name]) SFX[name](); })};
})();

function settled(){ return alive === 0 && !tw && st.busy === 0; }
function setLevel(v){ st.level = Math.max(0, Math.min(2, v|0)); if(st.reduce) st.level = Math.min(1, st.level); if(full()) bgStart(); else bgStop(); if(!ok()) finishType(); }

return {
  setLevel: guard(setLevel), get level(){ return st.level; }, get reduce(){ return st.reduce; },
  setSound: guard(v => { st.snd = !!v; }), get sound(){ return st.snd; },
  burst: guard(burst), pillar: guard(pillar), num: guard(num), shake: guard(shake), flash: guard(flash), chroma: guard(chroma), ring: guard(ring),
  bossIntro: guard(bossIntro), stamp: guard(stamp), flip: guard(flipFly), countUp: guard(countUp),
  typewriter: guard(typewriter), typing: () => !!tw, finishType: guard(finishType),
  transition: function(fn){ try { transition(fn); } catch(e) { fn(); } },
  theme: guard(theme), pulse: guard(pulse), center: guard(center), sfx: AU.play,
  settled: settled, get bgOn(){ return bg.on; }, get particles(){ return alive; },
};
})();
