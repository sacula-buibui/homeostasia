// 背景音樂：依畫面自動換曲、交叉淡化、無縫循環。預設關閉，由玩家開啟。
(function(){
const W=window, D=document, KEY='homeostasia_music_v1';
const TR={ '01':['恆定','主選單、地圖・鋼琴獨奏',145.455], '02':['深夜的記憶迴廊','錯題複習・鋼琴與大提琴',160], '03':['試煉塔','刷題・規律的鋼琴',144],
  '04':['雨天研究室','研究室、重點、簡答卡・雨聲',139.636], '05':['信使之冠','劇情・鋼琴與大提琴',137.143], '06':['心跳對決','一般戰鬥',128], '07':['無聲之王','首領戰',128] };
let st={on:0,vol:.6,pick:'auto'}; try{ const o=JSON.parse(localStorage.getItem(KEY)||'null'); if(o&&typeof o==='object') st=Object.assign(st,o); }catch(e){}
if(st.pick!=='auto'&&!TR[st.pick]) st.pick='auto'; st.vol=Math.max(0,Math.min(1,+st.vol||0));
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(st)); }catch(e){} };
let ac=null, master=null, cur=null, want='01', duck=1, timer=0, status='', seq=0; const enc={}, dec=[], pos={};
const target=()=>st.pick==='auto'?want:st.pick;
function ctx(){ if(!ac){ const C=W.AudioContext||W.webkitAudioContext; if(!C) return null; ac=new C(); master=ac.createGain(); master.gain.value=st.vol*duck; master.connect(ac.destination); } if(ac.state!=='running'&&ac.resume){ const p=ac.resume(); if(p&&p.catch) p.catch(()=>{}); } return ac; }
function bytes(id){
  if(enc[id]) return enc[id];
  const el=D.getElementById('mus-'+id);
  const p=el?Promise.resolve().then(()=>{ const s=atob(el.textContent.trim()), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u.buffer; })
    :fetch('music/'+id+'.mp3').then(r=>{ if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
  enc[id]=p; p.catch(()=>{ delete enc[id]; }); return p;
}
function decode(buf){ const O=W.OfflineAudioContext||W.webkitOfflineAudioContext; let c=ac; try{ if(O) c=new O(2,1,32000); }catch(e){} return new Promise((res,rej)=>{ const p=c.decodeAudioData(buf.slice(0),res,rej); if(p&&p.then) p.then(res,rej); }); }
function buffer(id){ const h=dec.find(x=>x[0]===id); if(h) return Promise.resolve(h[1]); return bytes(id).then(decode).then(b=>{ dec.push([id,b]); while(dec.length>2) dec.shift(); return b; }); }
function voice(v,at,off){ const s=ac.createBufferSource(); s.buffer=v.buf; s.connect(v.g); s.start(at,off||0); v.src.push(s); v.t0=at-(off||0); s.onended=()=>{ v.src=v.src.filter(x=>x!==s); if(!v.dead) voice(v,v.t0+TR[v.id][2]); }; }
function stop(v,sec){ if(!v||v.dead) return; v.dead=true; let p=(ac.currentTime-v.t0); if(p<0) p+=TR[v.id][2]; pos[v.id]=p%TR[v.id][2]; const t=ac.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value,t); v.g.gain.linearRampToValueAtTime(0,t+sec); v.src.forEach(s=>{ try{ s.stop(t+sec+.05); }catch(e){} }); }
function sync(){
  const id=target(); paint();
  if(!st.on){ if(cur){ stop(cur,.5); cur=null; } return; }
  if(!ctx()){ status='這個瀏覽器不支援'; paint(); return; }
  if(cur&&cur.id===id) return;
  const n=++seq; status='載入中…'; paint();
  buffer(id).then(b=>{
    if(n!==seq||!st.on||target()!==id) return;
    if(cur) stop(cur,1.6);
    const v={id:id,buf:b,g:ac.createGain(),src:[],dead:false}, t=ac.currentTime+.05; v.g.connect(master); v.g.gain.setValueAtTime(0,t); v.g.gain.linearRampToValueAtTime(1,t+1.4);
    voice(v,t,pos[id]||0); voice(v,v.t0+TR[id][2]); cur=v; status=''; paint();
  }).catch(()=>{ if(n===seq){ status='音樂載入失敗，請檢查網路後再試'; paint(); } });
}
function gain(){ if(master) master.gain.setTargetAtTime(st.vol*duck,ac.currentTime,.12); }
// 介面：放在 body 上，不影響遊戲進度
let btn=null, box=null;
function paint(){
  if(!btn) return; btn.classList.toggle('on',!!st.on); btn.setAttribute('aria-label','背景音樂：'+(st.on?'開':'關'));
  if(box.hidden) return; const id=target();
  box.querySelector('[data-m="now"]').textContent=status||(st.on?'播放中：'+TR[id][0]:'目前關閉');
  const t=box.querySelector('[data-m="onoff"]'); t.textContent=st.on?'關閉音樂':'播放音樂'; t.classList.toggle('primary',!st.on);
  box.querySelectorAll('[data-pick]').forEach(b=>{ const on=b.dataset.pick===st.pick; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
}
function toggleBox(v){ box.hidden=!v; btn.setAttribute('aria-expanded',v); paint(); }
function build(){
  if(D.getElementById('musbtn')) return;
  btn=D.createElement('button'); btn.id='musbtn'; btn.type='button'; btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-controls','musbox');
  btn.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="18" r="2.8" fill="currentColor"/><circle cx="17.5" cy="16" r="2.8" fill="currentColor"/><path class="off" d="M3 3l18 18" stroke="currentColor" stroke-width="2"/></svg>';
  box=D.createElement('section'); box.id='musbox'; box.className='win'; box.hidden=true; box.setAttribute('aria-label','背景音樂');
  box.innerHTML='<div class="mus-h"><h3>背景音樂</h3><button class="btn small ghost" type="button" data-m="close">關閉視窗</button></div><p class="note" data-m="now" role="status"></p><button class="btn small" type="button" data-m="onoff"></button>'+
    '<label class="field" for="musvol">音量</label><input id="musvol" type="range" min="0" max="100" step="5" value="'+Math.round(st.vol*100)+'">'+
    '<div class="mus-l"><button class="tog" type="button" data-pick="auto">自動換曲<small>依目前畫面切換</small></button>'+Object.keys(TR).map(k=>'<button class="tog" type="button" data-pick="'+k+'">'+TR[k][0]+'<small>'+TR[k][1]+'</small></button>').join('')+'</div>'+
    '<p class="note">第一次播放每首約下載 1.5 MB。鋼琴取樣：Salamander Grand Piano V3（Alexander Holm），大提琴取樣：tonejs-instruments，皆為 CC BY 3.0，經剪接與混音。</p>';
  D.body.appendChild(box); D.body.appendChild(btn);
  btn.addEventListener('click',()=>toggleBox(box.hidden));
  box.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.m==='close'){ toggleBox(false); btn.focus(); } else if(b.dataset.m==='onoff'){ st.on=st.on?0:1; status=''; save(); sync(); }
    else if(b.dataset.pick){ st.pick=b.dataset.pick; st.on=1; status=''; save(); sync(); } });
  box.querySelector('#musvol').addEventListener('input',e=>{ st.vol=e.target.value/100; save(); gain(); });
  D.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!box.hidden){ toggleBox(false); btn.focus(); } });
  // 上次有開音樂：等第一次點擊才播放（瀏覽器規定）
  D.addEventListener('click',()=>{ if(st.on){ if(!cur) sync(); else ctx(); } },true);
  D.addEventListener('visibilitychange',()=>{ if(!D.hidden&&st.on&&ac) ctx(); });
  paint();
}
W.HFM={ TR:TR, build:build, get state(){ return Object.assign({cur:cur&&cur.id,want:want,status:status,duck:duck},st); }, get ac(){return ac;}, get master(){return master;},
  scene(id,d){ d=d||1; if(d!==duck){ duck=d; gain(); } if(id===want) return; want=id; clearTimeout(timer); timer=setTimeout(()=>{ if(st.on&&ac) sync(); else paint(); },350); } };
})();
