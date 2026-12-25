// 背景音樂：依畫面自動換曲、交叉淡化、無縫循環。預設關閉，由玩家開啟。
(function(){
const W=window, D=document, KEY='homeostasia_music_v1';
const TR={ '01':['恆定','主選單、地圖・鋼琴獨奏',145.455], '02':['深夜的記憶迴廊','錯題複習・鋼琴與大提琴',160], '03':['試煉塔','刷題・規律的鋼琴',144],
  '04':['雨天研究室','研究室、重點、簡答卡・雨聲',139.636], '05':['信使之冠','劇情・鋼琴與大提琴',137.143], '06':['心跳對決','一般戰鬥',128], '07':['無聲之王','首領戰',128] };
let st={on:0,vol:.6,pick:'auto'}; try{ const o=JSON.parse(localStorage.getItem(KEY)||'null'); if(o&&typeof o==='object') st=Object.assign(st,o); }catch(e){}
if(st.pick!=='auto'&&!TR[st.pick]) st.pick='auto'; st.vol=Math.max(0,Math.min(1,+st.vol||0));
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(st)); }catch(e){} };
let want='01', duck=1, timer=0, status='', cur=null, unlocked=false; const urls={}, pos={}, FADE=1500;
const target=()=>st.pick==='auto'?want:st.pick;
// 用 <audio> 播放：iPhone 靜音模式也有聲音、鎖定畫面後較不會中斷，而且邊下載邊播。兩個播放器輪流用，才能交叉淡化與無縫循環。
const mk=()=>{ const a=D.createElement('audio'); a.preload='auto'; a.setAttribute('playsinline',''); a.dataset.id=''; return a; };
const el=[mk(),mk()];
const canVol=(()=>{ try{ const a=mk(); a.volume=.5; return Math.abs(a.volume-.5)<.01; }catch(e){ return false; } })();   // iPhone 不允許網頁調音量
const SILENT='data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
const level=()=>Math.max(0,Math.min(1,st.vol*duck));
function setVol(a,k){ a._k=k; if(canVol) a.volume=Math.max(0,Math.min(1,k*level())); }
function fade(a,to,ms,done){ clearInterval(a._f); if(!canVol||ms<=0){ setVol(a,to); if(done) done(); return; } const from=a._k==null?0:a._k, t0=Date.now(); a._f=setInterval(()=>{ const p=Math.min(1,(Date.now()-t0)/ms); setVol(a,from+(to-from)*p); if(p>=1){ clearInterval(a._f); if(done) done(); } },50); }
function embedded(id){ const e=D.getElementById('mus-'+id); if(!e) return null; const s=atob(e.textContent.trim()), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return URL.createObjectURL(new Blob([u],{type:'audio/mpeg'})); }
function url(id){ if(!urls[id]) urls[id]=embedded(id)||'music/'+id+'.mp3'; return urls[id]; }
function load(a,id,at){
  clearInterval(a._f); a._at=at||0;
  if(a.dataset.id!==id){ a.dataset.id=id; a.src=url(id); }
  else if(a.readyState>0){ a.currentTime=a._at; a._at=0; }
}
function say(t){ status=t; paint(); }
function start(a,id,at,fadeMs,keep){   // keep：循環接點，讓舊的自然收尾
  const old=cur&&cur!==a?cur:null; if(old&&!keep&&old.dataset.id) pos[old.dataset.id]=old.currentTime%TR[old.dataset.id][2];
  load(a,id,at); setVol(a,fadeMs?0:1); a._next=false; cur=a; if(!keep) say('載入中…');
  let p; try{ p=a.play(); }catch(e){ p=Promise.reject(e); }
  Promise.resolve(p).then(()=>{ if(cur!==a) return; fade(a,1,fadeMs); if(old&&!keep) fade(old,0,FADE,()=>{ if(cur!==old) old.pause(); }); if(a.paused===false) say(''); })
    .catch(e=>{ if(cur!==a||(e&&e.name==='AbortError')) return; if(keep&&old){ cur=old; old._next=true; return; } if(old) old.pause(); if(e&&e.name==='NotAllowedError'){ cur=null; say('瀏覽器擋下了播放，請再點一次'); } });
}
const other=a=>a===el[0]?el[1]:el[0];
el.forEach(a=>{
  a.addEventListener('loadedmetadata',()=>{ if(a._at){ a.currentTime=a._at; a._at=0; } });
  a.addEventListener('playing',()=>{ if(cur===a) say(''); });
  a.addEventListener('waiting',()=>{ if(cur===a) say('載入中…'); });
  a.addEventListener('timeupdate',()=>{ const id=a.dataset.id; if(cur!==a||!TR[id]||a._next) return; const left=TR[id][2]-a.currentTime; if(left<1.5&&left>-1){ a._next=true; load(other(a),id,0); setTimeout(()=>{ if(cur===a&&st.on&&!a.paused&&a.dataset.id===id) start(other(a),id,0,0,true); },Math.max(0,left*1000)); } });
  a.addEventListener('ended',()=>{ if(cur===a&&st.on&&a.dataset.id){ a._next=false; a.currentTime=0; const p=a.play(); if(p&&p.catch) p.catch(()=>{}); } });
  a.addEventListener('error',()=>{   // 直接播放失敗時，改成整首下載後再播
    const id=a.dataset.id; if(!id||cur!==a) return; if(/^blob:/.test(urls[id]||'')||!W.fetch){ delete urls[id]; a.dataset.id=''; cur=null; say('音樂載入失敗，請檢查網路後再試'); return; }
    fetch('music/'+id+'.mp3').then(r=>{ if(!r.ok) throw new Error(r.status); return r.blob(); }).then(b=>{ urls[id]=URL.createObjectURL(new Blob([b],{type:'audio/mpeg'})); if(cur!==a||a.dataset.id!==id||!st.on) return; a.dataset.id=''; start(a,id,0,300); })
      .catch(()=>{ if(cur===a){ a.dataset.id=''; cur=null; say('音樂載入失敗，請檢查網路後再試'); } });
  });
});
function unlock(a){ if(unlocked) return; unlocked=true; const b=other(a); try{ b.dataset.id=''; b.src=SILENT; const p=b.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
function sync(){
  const id=target();
  if(!st.on){ const a=cur; cur=null; status=''; if(a){ if(a.dataset.id) pos[a.dataset.id]=a.currentTime%TR[a.dataset.id][2]; fade(a,0,400,()=>{ if(cur!==a) a.pause(); }); } el.forEach(x=>{ if(x!==a) x.pause(); }); paint(); return; }
  if(cur&&cur.dataset.id===id){ if(cur.paused){ const p=cur.play(); if(p&&p.catch) p.catch(()=>{}); } paint(); return; }
  const a=cur?other(cur):el[0]; unlock(a); start(a,id,pos[id]||0,FADE);
}
function gain(){ el.forEach(a=>{ if(a._k!=null) setVol(a,a._k); }); }
// 介面：放在 body 上，不影響遊戲進度
let btn=null, box=null;
function paint(){
  if(!btn) return; btn.classList.toggle('on',!!st.on); btn.setAttribute('aria-label','背景音樂：'+(st.on?'開':'關')); btn.querySelector('span').textContent=st.on?'':'音樂';
  if(box.hidden) return; const id=target();
  box.querySelector('[data-m="now"]').textContent=status||(!st.on?'目前關閉':cur?'播放中：'+TR[id][0]:'尚未開始，請按「播放音樂」');
  const t=box.querySelector('[data-m="onoff"]'); const act=st.on&&cur; t.textContent=act?'關閉音樂':'播放音樂'; t.classList.toggle('primary',!act);
  box.querySelectorAll('[data-pick]').forEach(b=>{ const on=b.dataset.pick===st.pick; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
}
function toggleBox(v){ box.hidden=!v; btn.setAttribute('aria-expanded',v); paint(); }
function build(){
  if(D.getElementById('musbtn')) return;
  btn=D.createElement('button'); btn.id='musbtn'; btn.type='button'; btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-controls','musbox');
  btn.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="18" r="2.8" fill="currentColor"/><circle cx="17.5" cy="16" r="2.8" fill="currentColor"/><path class="off" d="M3 3l18 18" stroke="currentColor" stroke-width="2"/></svg><span></span>';
  box=D.createElement('section'); box.id='musbox'; box.className='win'; box.hidden=true; box.setAttribute('aria-label','背景音樂');
  box.innerHTML='<div class="mus-h"><h3>背景音樂</h3><button class="btn small ghost" type="button" data-m="close">關閉視窗</button></div><p class="note" data-m="now" role="status"></p><button class="btn small" type="button" data-m="onoff"></button>'+
    (canVol?'':'<p class="note">iPhone／iPad 請用機身的音量鍵調整。</p>')+'<label class="field" for="musvol"'+(canVol?'':' hidden')+'>音量</label><input id="musvol"'+(canVol?'':' hidden')+' type="range" min="0" max="100" step="5" value="'+Math.round(st.vol*100)+'">'+
    '<div class="mus-l"><button class="tog" type="button" data-pick="auto">自動換曲<small>依目前畫面切換</small></button>'+Object.keys(TR).map(k=>'<button class="tog" type="button" data-pick="'+k+'">'+TR[k][0]+'<small>'+TR[k][1]+'</small></button>').join('')+'</div>'+
    '<p class="note">按「播放音樂」後沒有聲音時，請先確認手機的媒體音量。每首約下載 1.5 MB。鋼琴取樣：Salamander Grand Piano V3（Alexander Holm），大提琴取樣：tonejs-instruments，皆為 CC BY 3.0，經剪接與混音。</p>';
  D.body.appendChild(box); D.body.appendChild(btn);
  btn.addEventListener('click',()=>toggleBox(box.hidden));
  box.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.m==='close'){ toggleBox(false); btn.focus(); } else if(b.dataset.m==='onoff'){ st.on=st.on&&cur?0:1; status=''; save(); sync(); }
    else if(b.dataset.pick){ st.pick=b.dataset.pick; st.on=1; status=''; save(); sync(); } });
  box.querySelector('#musvol').addEventListener('input',e=>{ st.vol=e.target.value/100; save(); gain(); });
  D.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!box.hidden){ toggleBox(false); btn.focus(); } });
  // 上次有開音樂：等第一次點擊才播放（瀏覽器規定）；被系統中斷（來電、鎖定）後，下次點擊也會接續
  D.addEventListener('click',e=>{ if(st.on&&!box.contains(e.target)&&(!cur||cur.paused)) sync(); },true);
  paint();
}
W.HFM={ TR:TR, build:build, el:el, get state(){ return Object.assign({cur:cur&&cur.dataset.id||null,playing:!!(cur&&!cur.paused),want:want,status:status,duck:duck,canVol:canVol},st); },
  scene(id,d){ d=d||1; if(d!==duck){ duck=d; gain(); } if(id===want) return; want=id; clearTimeout(timer); timer=setTimeout(()=>{ if(st.on&&cur) sync(); else paint(); },350); } };
})();
