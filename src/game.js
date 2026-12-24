(function(){
'use strict';
const D = window.__DATA__;
const {SPEAKERS, ENEMIES, CHAPTERS, SCENES, SPRITES, SIDES} = D;
const NOFX = {setLevel(){}, setSound(){}, level:0, reduce:false, burst(){}, pillar(){}, num(){}, shake(){}, flash(){}, chroma(){}, ring(){}, bossIntro(){}, stamp(){}, flip(){}, countUp(){},
  typewriter(){}, typing(){return false;}, finishType(){}, transition(f){f();}, theme(){}, pulse(){}, center(){return null;}, sfx(){}, settled(){return true;}};
const FX = window.HFX || NOFX;
const TOPICS = D.TOPICS || {beh:'行為生理學', ans:'自律神經', resp:'呼吸生理', gi:'消化道調控', dig:'消化吸收與肝臟'};
const TOPIC_DATE = D.TOPIC_DATE || {beh:'9/23', ans:'9/23・9/28', resp:'9/30・10/7', gi:'10/14', dig:'10/21'};
const PARTS = D.PARTS || {1:{n:'第一部',sub:'',topics:Object.keys(TOPICS)}};
const PART_OF_T = {}; Object.keys(PARTS).forEach(p => PARTS[p].topics.forEach(t => { PART_OF_T[t] = +p; }));
const FOCUS = D.FOCUS || [], CARDS = D.CARDS || [], PLAN = D.PLAN || '';
const POOL_NAME = {all:'綜合出題', p1:'第一部綜合', p2:'第二部綜合', p3:'第三部綜合', exam:'國考原題', exam2:'國考原題（循環與腎臟）', exam3:'國考原題（內分泌與生殖）', hot:'老師說會考', hot3:'老師點名重點'};
const LAST_PART = 3;
const PART_START = {1:'c0', 2:'c7', 3:'c16'};
const asPart = v => (+v===2||+v===3) ? +v : 1;
const hotTag = q => q.k===2 ? '重點' : '必考';
const poolName = p => POOL_NAME[p] || TOPICS[p] || p;
const ITEMS = {
  jelly:{n:'葡萄糖果凍', d:'回復 40 HP', price:30},
  adren:{n:'腎上腺素', d:'下一次答對造成雙倍傷害', price:40},
  shield:{n:'表面張力素', d:'抵擋下一次答錯', price:40},
  scissors:{n:'酵素剪刀', d:'剪掉本題兩個錯誤選項', price:25},
};
const CLASSES = {
  circuit:{n:'迴路術士', d:'每場戰鬥開始時自帶一層護盾'},
  meta:{n:'代謝術士', d:'戰鬥獲得的 ATP 多 30%'},
  memory:{n:'記憶術士', d:'經驗值多 30%；記憶迴廊每答對一題 +5 ATP'},
};
const RULES = {
  nomiss:{n:'一擊必殺', d:'答錯一次就挑戰失敗'},
  speed:{n:'限時作答', d:'每題 20 秒，超時算答錯'},
  hard:{n:'高難度', d:'只出 ★★ 以上的題目'},
};
const TIME_LIMIT = 20;
const REST_COST = 20;
const SAVE_KEY = 'homeostasia_save_v1';
const OPT_KEY = 'homeostasia_opt_v1';
const STORY_Q3 = ['adh','abg','beta','duct','surge','second','heart3','axis','pthd','zona'];
const STORY_Q = ['hcn','av','ein','vec','pv','serum','starling','bbb','baro','nfp'];
let rnd = Math.random;

// ── 顯示設定（與存檔分開保存，重新開始不會清掉）──
let OPT = {fx: FX.reduce ? 1 : 2, snd: 1, tw: 1};
function loadOpt(){ try{ const o=JSON.parse(localStorage.getItem(OPT_KEY)||'null'); if(o&&typeof o==='object') OPT=Object.assign(OPT,o); }catch(e){} applyOpt(); }
function saveOpt(){ try{ localStorage.setItem(OPT_KEY, JSON.stringify(OPT)); }catch(e){} applyOpt(); }
function applyOpt(){ try{ FX.setLevel(OPT.fx); FX.setSound(!!OPT.snd); }catch(e){} }

// ── 題庫 ──
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h.toString(36);}
const Q = D.Q.map(q=>Object.assign({}, q, {id:q.t+'_'+hash(q.q), p:PART_OF_T[q.t]||1}));
const QBY = {}; Q.forEach(q=>{QBY[q.id]=q;});
const isExam = q => q.s.indexOf('國考')===0;
const isHot = q => !!q.k;
const SQ = {}; SIDES.forEach(s=>{SQ[s.id]=s;});
const ENEMY_PART = {};
CHAPTERS.forEach(c=>c.nodes.forEach(n=>{ if(n.k==='battle') ENEMY_PART[n.id]=c.part||1; }));
SIDES.forEach(s=>{ const c=CHAPTERS.find(x=>x.id===s.ch); s.steps.forEach(st=>{ if(st.k==='battle') ENEMY_PART[st.id]=(c&&c.part)||1; }); });

// ── 存檔 ──
function freshStats(){return {wins:0,correct:0,answered:0,combo:0,bestCombo:0,deaths:0,buys:0,reviewOut:0,flawlessBoss:0,lowhp:0,adrenKO:0,comeback:0,survBest:0,timedPerfect:0,night:0,practice:0,used:{},
  crits:0,lab:{},beat:{},cardsSeen:0,focusRun:0};}
function fresh(){return {v:1,started:false,name:'見習生',cls:null,lv:1,xp:0,hp:100,atp:0,
  items:{jelly:0,adren:0,shield:0,scissors:0},done:{},fx:{},flags:{},qs:{},wrong:[],ch:'c0',ch2:'c7',ch3:'c16',part:1,cleared:false,cleared2:false,cleared3:false,ach:{},st:freshStats(),
  due:{},recent:[],cards:{}};}
let S = fresh();
let ui = {scr:'title'};
function merge(o){
  const f=fresh(); const r=Object.assign(f,o);
  r.items=Object.assign(fresh().items,o.items||{});
  const os=o.st||{};
  r.st=Object.assign(freshStats(),os); r.st.used=Object.assign({},os.used||{}); r.st.lab=Object.assign({},os.lab||{}); r.st.beat=Object.assign({},os.beat||{});
  r.flags=Object.assign({},o.flags||{}); r.ach=Object.assign({},o.ach||{});
  r.done=Object.assign({},o.done||{}); r.fx=Object.assign({},o.fx||{}); r.qs=Object.assign({},o.qs||{});
  r.wrong=Array.isArray(o.wrong)?o.wrong.filter(id=>QBY[id]):[];
  r.due=Object.assign({},o.due||{}); r.recent=Array.isArray(o.recent)?o.recent.filter(id=>QBY[id]).slice(-30):[]; r.cards=Object.assign({},o.cards||{});
  if(chapterIdx(r.ch)<0) r.ch='c0'; if(chapterIdx(r.ch2)<0) r.ch2='c7'; if(chapterIdx(r.ch3)<0) r.ch3='c16'; r.part=asPart(r.part);
  return r;
}
function save(){checkAch(); try{localStorage.setItem(SAVE_KEY, JSON.stringify(S));}catch(e){}}
function load(){try{const t=localStorage.getItem(SAVE_KEY); if(t){const o=JSON.parse(t); if(o&&o.v===1) S=merge(o);}}catch(e){}}

const maxHP = () => 100 + (S.lv-1)*10;
const xpNeed = () => S.lv*100;
const nodeKey = (cid,i) => cid+':'+i;
const sqKey = (id,i) => 'SQ:'+id+':'+i;
const shuffle = a => {a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const pick = a => a[Math.floor(rnd()*a.length)];
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fill = s => esc(s).replace(/\{name\}/g, esc(S.name)).replace(/\{sides\}/g, String(sidesDone(1))).replace(/\{sides2\}/g, String(sidesDone(2))).replace(/\{sides3\}/g, String(sidesDone(3)));

// ── 進度 ──
function chapterIdx(cid){return CHAPTERS.findIndex(c=>c.id===cid);}
const partOf = ci => (CHAPTERS[ci]&&CHAPTERS[ci].part)||1;
const partOfCh = cid => partOf(chapterIdx(cid));
function chapterDone(ci){const c=CHAPTERS[ci]; return c.nodes.every((n,i)=>S.done[nodeKey(c.id,i)]);}
function firstOfPart(ci){return ci===0 || partOf(ci-1)!==partOf(ci);}
function chapterUnlocked(ci){return firstOfPart(ci) || chapterDone(ci-1);}
function nodeUnlocked(ci,i){if(!chapterUnlocked(ci))return false; if(i===0)return true; return !!S.done[nodeKey(CHAPTERS[ci].id,i-1)];}
function partChapters(p){const r=[]; CHAPTERS.forEach((c,i)=>{ if(partOf(i)===p) r.push(i); }); return r;}
function currentChapterOf(p){const idx=partChapters(p); for(const i of idx){ if(!chapterDone(i)) return i; } return idx[idx.length-1];}
function currentChapter(){return currentChapterOf(S.part||1);}
const curCh = p => p===3 ? S.ch3 : p===2 ? S.ch2 : S.ch;
function setCurCh(p,id){ if(p===3) S.ch3=id; else if(p===2) S.ch2=id; else S.ch=id; }
function sqProgress(s){let n=0; while(n<s.steps.length && S.done[sqKey(s.id,n)]) n++; return n;}
function sqDone(s){return sqProgress(s)>=s.steps.length;}
function sqUnlocked(s){const ci=chapterIdx(s.ch); return chapterUnlocked(ci) && !!S.done[nodeKey(s.ch,s.after)];}
const sidesOf = p => p ? SIDES.filter(s=>partOfCh(s.ch)===p) : SIDES;
function sidesDone(p){return sidesOf(p).filter(sqDone).length;}
function cond(c){
  if(!c) return true;
  if(c[0]==='!') return !cond(c.slice(1));
  if(c==='cls') return !!S.cls;
  if(c==='cleared') return !!S.cleared;
  if(c==='cleared2') return !!S.cleared2;
  if(c==='cleared3') return !!S.cleared3;
  let m=c.match(/^sides>=(\d+)$/); if(m) return sidesDone(1)>=+m[1];
  m=c.match(/^p([23])sides>=(\d+)$/); if(m) return sidesDone(+m[1])>=+m[2];
  m=c.match(/^atp>=(\d+)$/); if(m) return S.atp>=+m[1];
  m=c.match(/^done_(\w+)$/); if(m) return !!(SQ[m[1]]&&sqDone(SQ[m[1]]));
  return !!S.flags[c];
}

// ── 獎勵 ──
function describeFx(fx){
  const got=[]; if(!fx) return '';
  if(fx.items){for(const k in fx.items) got.push(ITEMS[k].n+' ×'+fx.items[k]);}
  if(fx.atp) got.push((fx.atp>0?'':'−')+Math.abs(fx.atp)+' ATP');
  if(fx.hp) got.push('HP '+(fx.hp>0?'+':'−')+Math.abs(fx.hp));
  return got.join('、');
}
function applyFlags(fx){
  if(!fx) return;
  if(fx.flags) fx.flags.forEach(f=>{S.flags[f]=1;});
  if(fx.cls) S.cls=fx.cls;
}
function applyFx(fx, key){
  applyFlags(fx);
  if(!fx || S.fx[key]) return '';
  if(!fx.items && !fx.atp && !fx.hp) return '';
  S.fx[key]=1;
  if(fx.items){for(const k in fx.items){S.items[k]=(S.items[k]||0)+fx.items[k];}}
  if(fx.atp) S.atp=Math.max(0,S.atp+fx.atp);
  if(fx.hp) S.hp=Math.max(1,Math.min(maxHP(),S.hp+fx.hp));
  const d=describeFx(fx);
  return d ? (fx.atp<0||fx.hp<0 ? d : '獲得 '+d) : '';
}
function gainXP(x){
  S.xp+=x; let up=0;
  while(S.xp>=xpNeed()){S.xp-=xpNeed(); S.lv++; up++;}
  if(up) S.hp=maxHP();
  return up;
}

// ── 成就 ──
function topicMastery(t){const qs=Q.filter(q=>q.t===t); return [qs.filter(q=>S.qs[q.id]&&S.qs[q.id].c>0).length, qs.length];}
const chDoneById = cid => { const i=chapterIdx(cid); return i>=0 && chapterDone(i); };
const LAB_TABS = [['abg','酸鹼判讀器',3],['ccm','逆流倍增',3],['mens','月經週期',3],['axis','內分泌軸診斷',3],['capi','鈣磷調控',3],['cycle','心臟跳動全覽'],['vec','ECG 向量投影器'],['pv','PV loop 模擬器'],['sa','竇房結動作電位'],['starling','微血管四壓'],['nfp','腎小球過濾計算機']];
const ACH = [
  {id:'first_win',n:'第一滴血',d:'贏得第一場戰鬥',ok:()=>S.st.wins>=1},
  {id:'prologue',n:'醒來的術士',d:'完成序章',ok:()=>chDoneById('c0')},
  {id:'seal1',n:'多巴胺之印',d:'完成第一章：制約之森',ok:()=>chDoneById('c1')},
  {id:'seal2',n:'自律之印',d:'完成第二章：自律雙子城',ok:()=>chDoneById('c2')},
  {id:'seal3',n:'呼吸之印',d:'完成第三章：風之肺泡王國',ok:()=>chDoneById('c3')},
  {id:'seal4',n:'腸腦之印',d:'完成第四章：腸神經迷宮',ok:()=>chDoneById('c4')},
  {id:'seal5',n:'吸收之印',d:'完成第五章：吸收熔爐與肝臟要塞',ok:()=>chDoneById('c5')},
  {id:'final',n:'恆定守護者',d:'擊敗熵帝',ok:()=>!!S.done['c6:2']},
  {id:'end_a',n:'調和結局',d:'讓熵回去當一條規則',h:1,ok:()=>!!S.flags.end_a},
  {id:'end_b',n:'冰封結局',d:'試著把熵永遠封印',h:1,ok:()=>!!S.flags.end_b},
  {id:'true_end',n:'真結局',d:'完成第一部十個以上支線後迎來結局',h:1,ok:()=>!!S.flags.true_end},
  {id:'exam',n:'考場準備完畢',d:'擊敗國考試煉之靈',ok:()=>!!S.flags.exam},
  {id:'p2_start',n:'循環之環',d:'踏上第二部的旅程',ok:()=>!!S.done['c7:0']},
  {id:'bell1',n:'節律之鈴',d:'完成第二部第一章：竇房結鐘樓',ok:()=>chDoneById('c7')},
  {id:'bell2',n:'星軌之鈴',d:'完成第二部第二章：心電圖觀星台',ok:()=>chDoneById('c8')},
  {id:'bell3',n:'鍛爐之鈴',d:'完成第二部第三章：幫浦鍛造廠',ok:()=>chDoneById('c9')},
  {id:'bell4',n:'止血之鈴',d:'完成第二部第四章：血之河與凝血堡壘',ok:()=>chDoneById('c10')},
  {id:'bell5',n:'沼澤之鈴',d:'完成第二部第五章：微循環沼澤',ok:()=>chDoneById('c11')},
  {id:'bell6',n:'聖域之鈴',d:'完成第二部第六章：特殊循環三聖域',ok:()=>chDoneById('c12')},
  {id:'bell7',n:'要塞之鈴',d:'完成第二部第七章：壓力感受器要塞',ok:()=>chDoneById('c13')},
  {id:'bell8',n:'濾境之鈴',d:'完成第二部第八章：腎元濾境',ok:()=>chDoneById('c14')},
  {id:'final2',n:'循環守護者',d:'擊敗淤滯女王・斯塔西婭',ok:()=>!!S.done['c15:2']},
  {id:'end2_a',n:'油門與煞車',d:'讓斯塔西婭回去當止血之神',h:1,ok:()=>!!S.flags.end2_a},
  {id:'end2_b',n:'血流不止',d:'試著消滅所有凝血因子',h:1,ok:()=>!!S.flags.end2_b},
  {id:'true_end2',n:'真結局・貳',d:'完成第二部八個以上支線後迎來結局',h:1,ok:()=>!!S.flags.true_end2},
  {id:'exam2',n:'國考試煉・貳',d:'擊敗國考試煉之靈・貳',ok:()=>!!S.flags.exam2},
  {id:'oracle',n:'預言應驗',d:'擊敗老師的預言書之靈',ok:()=>!!(SQ.sq_oracle&&sqDone(SQ.sq_oracle))},
  {id:'p3_start',n:'信使之冠',d:'踏上第三部的旅程',ok:()=>!!S.done['c16:0']},
  {id:'beacon1',n:'抗利尿之燈',d:'完成第三部第一章：髓質高塔',ok:()=>chDoneById('c16')},
  {id:'beacon2',n:'平衡之砝碼',d:'完成第三部第二章：酸鹼天平',ok:()=>chDoneById('c17')},
  {id:'beacon3',n:'島嶼鑰匙',d:'完成第三部第三章：蘭格漢斯群島',ok:()=>chDoneById('c18')},
  {id:'beacon4',n:'岔路之燈',d:'完成第三部第四章：曲細塔',ok:()=>chDoneById('c19')},
  {id:'beacon5',n:'月光種子',d:'完成第三部第五章：月之花園',ok:()=>chDoneById('c20')},
  {id:'beacon6',n:'會聽的信箱',d:'完成第三部第六章：信使學院',ok:()=>chDoneById('c21')},
  {id:'beacon7',n:'蝶翼',d:'完成第三部第七章：蝶形工坊',ok:()=>chDoneById('c22')},
  {id:'beacon8',n:'雙葉印',d:'完成第三部第八章：雙葉宮',ok:()=>chDoneById('c23')},
  {id:'beacon9',n:'骨燈',d:'完成第三部第九章：骨之迴廊',ok:()=>chDoneById('c24')},
  {id:'beacon10',n:'清晨之鐘',d:'完成第三部第十章：三層塔',ok:()=>chDoneById('c25')},
  {id:'final3',n:'願意聽的人',d:'擊敗無聲之王・賽倫斯',ok:()=>!!S.done['c26:2']},
  {id:'end3_a',n:'夠了，剛剛好',d:'請賽倫斯回來當負回饋',h:1,ok:()=>!!S.flags.end3_a},
  {id:'end3_b',n:'向下調節',d:'把所有訊號開到最大',h:1,ok:()=>!!S.flags.end3_b},
  {id:'true_end3',n:'真結局・參',d:'完成第三部八個以上支線後迎來結局',h:1,ok:()=>!!S.flags.true_end3},
  {id:'exam3',n:'國考試煉・參',d:'擊敗國考試煉之靈・參',ok:()=>!!S.flags.exam3},
  {id:'oracle3',n:'全勤獎',d:'擊敗老師的點名簿之靈',ok:()=>!!(SQ.sq_oracle3&&sqDone(SQ.sq_oracle3))},
  {id:'quiz10b',n:'十二月全勤',d:'第三部劇情裡的 10 道隨堂問答，第一次就答對',p:()=>[STORY_Q3.filter(k=>S.flags[k+'_right']&&!S.flags[k+'_wrong']).length,10]},
  {id:'kind4',n:'溫柔的聽眾',d:'在第三部關心四位沒人問候的角色',h:1,ok:()=>['tower_kind','kocher_ask','klotho_kind','tower_rest'].every(f=>S.flags[f])},
  {id:'p3side_all',n:'全大陸都回信了',d:'完成第三部全部支線任務',p:()=>[sidesDone(3),sidesOf(3).length]},
  {id:'m_tub',n:'水門大師',d:TOPICS.tub+'每題都答對過',p:()=>topicMastery('tub')},
  {id:'m_acid',n:'天平大師',d:TOPICS.acid+'每題都答對過',p:()=>topicMastery('acid')},
  {id:'m_panc',n:'群島大師',d:TOPICS.panc+'每題都答對過',p:()=>topicMastery('panc')},
  {id:'m_rpm',n:'曲細塔大師',d:TOPICS.rpm+'每題都答對過',p:()=>topicMastery('rpm')},
  {id:'m_rpf',n:'花園大師',d:TOPICS.rpf+'每題都答對過',p:()=>topicMastery('rpf')},
  {id:'m_endo',n:'信使大師',d:TOPICS.endo+'每題都答對過',p:()=>topicMastery('endo')},
  {id:'m_thy',n:'蝶形大師',d:TOPICS.thy+'每題都答對過',p:()=>topicMastery('thy')},
  {id:'m_hyp',n:'雙葉大師',d:TOPICS.hyp+'每題都答對過',p:()=>topicMastery('hyp')},
  {id:'m_cap',n:'骨之迴廊大師',d:TOPICS.cap+'每題都答對過',p:()=>topicMastery('cap')},
  {id:'m_adr',n:'三層塔大師',d:TOPICS.adr+'每題都答對過',p:()=>topicMastery('adr')},
  {id:'quiz10',n:'課堂之星',d:'第二部劇情裡的 10 道隨堂問答，第一次就答對',p:()=>[STORY_Q.filter(k=>S.flags[k+'_right']&&!S.flags[k+'_wrong']).length,10]},
  {id:'combo10',n:'連鎖反應',d:'連續答對 10 題',p:()=>[S.st.bestCombo,10]},
  {id:'combo25',n:'完全制約',d:'連續答對 25 題',p:()=>[S.st.bestCombo,25]},
  {id:'c100',n:'百題斬',d:'累計答對 100 題',p:()=>[S.st.correct,100]},
  {id:'c500',n:'五百壯士',d:'累計答對 500 題',p:()=>[S.st.correct,500]},
  {id:'crit30',n:'會心連發',d:'累計打出 30 次會心一擊',p:()=>[S.st.crits,30]},
  {id:'seen_all',n:'題庫探險家',d:'每一題都至少作答過一次',p:()=>[Q.filter(q=>S.qs[q.id]).length,Q.length]},
  {id:'m_beh',n:'行為大師',d:'行為生理學每題都答對過',p:()=>topicMastery('beh')},
  {id:'m_ans',n:'自律大師',d:'自律神經每題都答對過',p:()=>topicMastery('ans')},
  {id:'m_resp',n:'呼吸大師',d:'呼吸生理每題都答對過',p:()=>topicMastery('resp')},
  {id:'m_gi',n:'腸腦大師',d:'消化道調控每題都答對過',p:()=>topicMastery('gi')},
  {id:'m_dig',n:'肝膽大師',d:'消化吸收與肝臟每題都答對過',p:()=>topicMastery('dig')},
  {id:'m_cep',n:'節律大師',d:'心臟電生理每題都答對過',p:()=>topicMastery('cep')},
  {id:'m_ecg',n:'星圖大師',d:'心電圖每題都答對過',p:()=>topicMastery('ecg')},
  {id:'m_pump',n:'幫浦大師',d:'心臟幫浦每題都答對過',p:()=>topicMastery('pump')},
  {id:'m_blood',n:'止血大師',d:'血液與止血每題都答對過',p:()=>topicMastery('blood')},
  {id:'m_vas',n:'微循環大師',d:'血管與微循環每題都答對過',p:()=>topicMastery('vas')},
  {id:'m_spec',n:'聖域大師',d:'特殊循環每題都答對過',p:()=>topicMastery('spec')},
  {id:'m_reg',n:'要塞大師',d:'心血管調節每題都答對過',p:()=>topicMastery('reg')},
  {id:'m_renal',n:'濾境大師',d:'腎臟生理每題都答對過',p:()=>topicMastery('renal')},
  {id:'exam_all',n:'國考戰士',d:'每一題國考原題都答對過',p:()=>{const e=Q.filter(isExam);return [e.filter(q=>S.qs[q.id]&&S.qs[q.id].c>0).length,e.length];}},
  {id:'hot_all',n:'必考全制霸',d:'每一道「老師點名」的題目都答對過',p:()=>{const e=Q.filter(isHot);return [e.filter(q=>S.qs[q.id]&&S.qs[q.id].c>0).length,e.length];}},
  {id:'focus',n:'考前衝刺',d:'從考試重點完成一輪必考特訓',ok:()=>S.st.focusRun>=1},
  {id:'cards_all',n:'簡答特訓完成',d:'每張簡答卡都標記過「會了」',p:()=>[CARDS.filter((c,i)=>S.cards[i]==='ok').length,CARDS.length]},
  {id:'lab_all',n:'研究員',d:'研究室的每個工具都動手操作過',p:()=>[LAB_TABS.filter(t=>S.st.lab[t[0]]).length,LAB_TABS.length]},
  {id:'flawless',n:'毫髮無傷',d:'首領戰中沒有受到任何傷害',ok:()=>S.st.flawlessBoss>=1},
  {id:'lowhp',n:'背水一戰',d:'HP 剩 20 以下時贏得戰鬥',ok:()=>S.st.lowhp>=1},
  {id:'adrenko',n:'腎上腺素爆發',d:'用腎上腺素加倍的一擊打倒首領',ok:()=>S.st.adrenKO>=1},
  {id:'death',n:'血氧歸零',d:'第一次倒下',ok:()=>S.st.deaths>=1},
  {id:'comeback',n:'屢敗屢戰',d:'倒下或挑戰失敗後，再戰並獲勝',ok:()=>S.st.comeback>=1},
  {id:'timed',n:'快問快答',d:'限時戰鬥中沒有超時並獲勝',ok:()=>S.st.timedPerfect>=1},
  {id:'shop10',n:'ATP 大戶',d:'在商店消費 10 次',p:()=>[S.st.buys,10]},
  {id:'rich',n:'富可敵國',d:'同時持有 1000 ATP',ok:()=>S.atp>=1000},
  {id:'items4',n:'道具達人',d:'四種道具都用過',p:()=>[Object.keys(S.st.used).length,4]},
  {id:'review30',n:'錯題清道夫',d:'在記憶迴廊移出 30 題',p:()=>[S.st.reviewOut,30]},
  {id:'practice5',n:'試煉塔常客',d:'完成 5 輪試煉塔或生存模式',p:()=>[S.st.practice,5]},
  {id:'survival30',n:'生存者',d:'生存模式中答對 30 題',p:()=>[S.st.survBest,30]},
  {id:'beast20',n:'怪物學者',d:'打倒 20 種不同的敵人',p:()=>[Object.keys(S.st.beat).length,20]},
  {id:'side7',n:'熱心助人',d:'完成 7 個支線任務',p:()=>[sidesDone(),7]},
  {id:'side_all',n:'好管閒事',d:'完成第一部全部支線任務',p:()=>[sidesDone(1),sidesOf(1).length]},
  {id:'p2side6',n:'循環好鄰居',d:'完成第二部 6 個支線任務',p:()=>[sidesDone(2),6]},
  {id:'p2side_all',n:'循環之環的大家',d:'完成第二部全部支線任務',p:()=>[sidesDone(2),sidesOf(2).length]},
  {id:'dog',n:'狗狗的朋友',d:'讓鈴鐺成為旅伴',h:1,ok:()=>!!S.flags.dog},
  {id:'mitofan',n:'粒線體之友',d:'在最終決戰前替小粒出氣',h:1,ok:()=>!!S.flags.mitofan},
  {id:'virchow',n:'老隊長的微笑',d:'關心塔頂的魏修',h:1,ok:()=>!!S.flags.virchow_kind},
  {id:'oval',n:'被記得的密道',d:'向卵圓道謝',h:1,ok:()=>!!S.flags.oval_thanks},
  {id:'lv10',n:'資深術士',d:'達到 LV 10',p:()=>[S.lv,10]},
  {id:'night',n:'夜行性動物',d:'在凌晨 0～5 點玩遊戲',h:1,ok:()=>S.st.night>=1},
];
function achMet(a){ if(a.ok) return a.ok(); const p=a.p(); return p[0]>=p[1]; }
function checkAch(){
  for(const a of ACH){
    if(S.ach[a.id]) continue;
    let met=false; try{met=achMet(a);}catch(e){}
    if(met){ S.ach[a.id]=Date.now(); S.atp+=10; toast('成就解鎖：'+a.n+'（+10 ATP）','ach'); fxq.push({k:'ach'}); }
  }
}

// ── 出題（新題優先、錯題隔幾題再回來、最近 30 題避開）──
function poolFor(p){
  if(p==='all'||p==='p1') return Q.filter(q=>q.p===1);
  if(p==='p2') return Q.filter(q=>q.p===2);
  if(p==='exam') return Q.filter(q=>isExam(q)&&q.p===1);
  if(p==='exam2') return Q.filter(q=>isExam(q)&&q.p===2);
  if(p==='p3') return Q.filter(q=>q.p===3);
  if(p==='exam3') return Q.filter(q=>isExam(q)&&q.p===3);
  if(p==='hot') return Q.filter(q=>isHot(q)&&q.p===2);
  if(p==='hot3') return Q.filter(q=>isHot(q)&&q.p===3);
  return Q.filter(q=>q.t===p);
}
function priority(q){
  if(S.wrong.indexOf(q.id)>=0){ const due=S.due[q.id]; return (due==null || S.st.answered>=due) ? -1 : 2; }
  if(!S.qs[q.id]) return 0;
  return S.recent.indexOf(q.id)>=0 ? 3 : 1;
}
function nextQuestion(b){
  const e=ENEMIES[b.enemy];
  const base=()=>{let c=poolFor(e.pool); if(e.maxD) c=c.filter(q=>q.d<=e.maxD); return c;};
  let cand=base().filter(q=>b.used.indexOf(q.id)<0);
  if(!cand.length){ b.used=[]; cand=base(); }
  if(e.boss || e.rule==='hard'){const hard=cand.filter(q=>q.d>=2); if(hard.length>=3) cand=hard;}
  cand=shuffle(cand).sort((x,y)=>priority(x)-priority(y));
  return cand[0];
}
function present(q){return {qid:q.id, order:shuffle([0,1,2,3]), removed:[]};}

// ── 特效佇列：狀態先改完，畫面重繪後才播放 ──
let fxq=[];
const fxPush = e => { fxq.push(e); };
function flushFx(){
  const list=fxq; fxq=[];
  for(const e of list){ try{ playFx(e); }catch(x){} }
}
const $ = s => document.querySelector(s);
function playFx(e){
  if(e.k==='ok'){
    const tgt=$('.foe-art')||$('.opt.right'); const c=FX.center(tgt);
    FX.num(tgt, e.txt, e.crit?'crit':'ok');
    if(c) FX.burst(c.x, c.y, e.crit?'#e7b94a':'#6cc28a', e.crit?52:22, e.crit?400:240);
    if(e.crit) FX.ring(tgt, '#e7b94a');
    FX.pulse(e.crit?1:0.55); FX.sfx(e.crit?'crit':'ok');
  } else if(e.k==='ng'){
    if(e.shield){ FX.ring($('.hud'), '#5b86dc'); FX.sfx('shield'); return; }
    FX.flash('#e0464b', 0.3); FX.shake($('#app > .screen'), 7); FX.chroma($('.qwin'));
    if(e.dmg) FX.num($('.hud .bar.hp'), '−'+e.dmg, 'ng');
    FX.sfx('ng');
  } else if(e.k==='boss'){ FX.bossIntro(e.name, e.sub, e.color); FX.sfx('boss'); }
  else if(e.k==='phase'){ FX.flash('#e7b94a', 0.25); FX.shake($('.foe'), 5); FX.sfx('phase'); }
  else if(e.k==='win'){
    const h=$('.result h2'); FX.stamp(h); const c=FX.center(h);
    if(c) FX.burst(c.x, c.y, '#e7b94a', e.boss?90:40, e.boss?480:320);
    FX.sfx('win');
    if(e.up){ const u=FX.center($('.loot .up'))||c; if(u) FX.pillar(u.x, u.y, '#e7b94a'); FX.sfx('lvup'); }
  }
  else if(e.k==='lose'){ FX.flash('#000', 0.5); FX.sfx('lose'); }
  else if(e.k==='buy'){ FX.flip(e.rect, $('.bag .chip[data-k="'+e.key+'"]'), ITEMS[e.key]?ITEMS[e.key].n:''); FX.sfx('buy'); }
  else if(e.k==='ach'){ FX.sfx('ach'); }
  else if(e.k==='scene'){ if(OPT.tw) FX.typewriter($('.dlg .say'), 48); }
  else if(e.k==='sys'){ FX.sfx('sys'); }
}

// ── 提示訊息 ──
const toastQ=[]; let toastCur=null, toastTimer=null;
function toast(msg,kind){ if(!msg) return; toastQ.push({m:msg,k:kind||''}); if(!toastCur) nextToast(); }
function nextToast(){ toastCur=toastQ.shift()||null; paintToast(); clearTimeout(toastTimer); if(toastCur) toastTimer=setTimeout(nextToast, 2600); }
function paintToast(){ const el=document.getElementById('toast'); if(!el) return; if(toastCur){el.hidden=false; el.textContent=toastCur.m; el.className='toast '+toastCur.k;} else el.hidden=true; }

// ── 畫面切換 ──
// 依畫面選背景音樂
function trackFor(u){
  const b=u.b;
  if(u.scr==='battle'||(u.scr==='confirm'&&b)){ if(!b) return '06'; if(b.mode==='review') return '02'; if(b.mode==='practice'||b.mode==='survival') return '03'; return ENEMIES[b.enemy]&&ENEMIES[b.enemy].boss?'07':'06'; }
  return ({scene:'05',review:'02',practice:'03',lab:'04',focus:'04',cards:'04'})[u.scr]||'01';
}
function music(){ try{ if(window.HFM) HFM.scene(trackFor(ui), ui.scr==='lab'&&ui.lt==='cycle'?.45:1); }catch(e){} }
function go(scr, extra){
  const prev=ui.scr; ui=Object.assign({scr:scr}, extra||{});
  if(prev!==scr) FX.transition(render); else render();
  try{window.scrollTo(0,0);}catch(e){}
}

function launch(step, nk){
  if(step.k==='story') startScene(step.id, nk);
  else if(step.k==='battle') startBattle(step.id, nk);
  else if(step.k==='shop') go('shop',{node:nk});
}
function startScene(id, node){
  const sc=SCENES[id];
  const msg=applyFx(sc.fx,'S:'+id);
  const lines=sc.lines.filter(l=>cond(l[2]));
  save();
  fxPush({k:'scene'});
  go('scene',{scene:id, lines:lines, li:0, node:node});
  if(msg) toast(msg);
}
function visibleChoices(sc){return (sc.choices||[]).map((c,i)=>({c:c,i:i})).filter(x=>cond(x.c.need));}
function proceed(){
  const sc=SCENES[ui.scene];
  if(sc.branch){ for(const br of sc.branch){ if(cond(br.if)){ startScene(br.go, ui.node); return; } } }
  if(sc.next) startScene(sc.next, ui.node); else endScene();
}
function endScene(){
  const nk=ui.node;
  markDone(nk);
  afterNode(nk);
}
function afterNode(nk){
  // 支線：自動接續下一步；主線：回到該部的地圖
  if(nk && nk.indexOf('SQ:')===0){
    const id=nk.split(':')[1], s=SQ[id], i=sqProgress(s);
    if(i<s.steps.length){ launch(s.steps[i], sqKey(id,i)); return; }
    go('map',{sel:s.ch}); return;
  }
  const p = nk ? partOfCh(nk.split(':')[0]) : (S.part||1);
  go('map',{sel:curCh(p)});
}
function markDone(nk){
  if(!nk){save(); return;}
  S.done[nk]=1;
  if(nk.indexOf('SQ:')===0){
    const id=nk.split(':')[1], s=SQ[id];
    if(sqDone(s) && !S.fx['SQDONE:'+id]){
      S.fx['SQDONE:'+id]=1;
      const m=applyFx(s.reward,'SQR:'+id);
      toast('支線完成：'+s.title+(m?'・'+m:''),'quest');
    }
  } else checkChapterClear(nk);
  save();
}
function checkChapterClear(nk){
  const cid=nk.split(':')[0]; const ci=chapterIdx(cid);
  if(ci<0) return;
  if(chapterDone(ci) && !S.fx['CH:'+cid]){
    S.fx['CH:'+cid]=1;
    const p=partOf(ci);
    if(ci+1<CHAPTERS.length && partOf(ci+1)===p){ setCurCh(p, CHAPTERS[ci+1].id); toast('新區域開放：'+CHAPTERS[ci+1].name,'quest'); }
    else if(p===3){ S.cleared3=true; toast('第三部全破！大陸重新聽見彼此','quest'); }
    else if(p===2){ S.cleared2=true; toast('第二部全破！循環之環重新流動','quest'); }
    else { S.cleared=true; toast('全破！恆定之印已修復','quest'); }
  }
}

// ── 戰鬥 ──
let timer=null;
function stopTimer(){ if(timer){clearInterval(timer); timer=null;} }
function syncTimer(){
  const b=ui.b;
  if(!(ui.scr==='battle' && b && b.mode==='battle' && b.rule==='speed' && b.st==='q')){ stopTimer(); return; }
  if(!b.t0) b.t0=Date.now();
  if(!timer) timer=setInterval(tick, 200);
  tick();
}
function tick(){
  const b=ui.b;
  if(!b || ui.scr!=='battle' || b.st!=='q'){ stopTimer(); return; }
  const left=Math.max(0, TIME_LIMIT-(Date.now()-b.t0)/1000);
  const bar=document.getElementById('tbar'), num=document.getElementById('tnum');
  if(bar) bar.style.width=(left/TIME_LIMIT*100)+'%';
  if(num) num.textContent=Math.ceil(left);
  if(left<=0){ stopTimer(); answer(-1); }
}
function nodeColor(nk){
  if(!nk) return CHAPTERS[chapterIdx(curCh(S.part))].color;
  const cid = nk.indexOf('SQ:')===0 ? SQ[nk.split(':')[1]].ch : nk.split(':')[0];
  const c=CHAPTERS[chapterIdx(cid)]; return c?c.color:'#e0464b';
}
function startBattle(enemy,node,opt){
  const e=ENEMIES[enemy];
  const b={mode:'battle',enemy:enemy,ehp:e.hp,emax:e.hp,phase:false,used:[],combo:0,adren:false,shield:S.cls==='circuit',st:'q',
    rule:e.rule||null,log:e.intro,node:node,replay:!!(node&&S.done[node]),answered:0,correct:0,dmgTaken:0,timeouts:0,retried:!!(opt&&opt.retried),t0:null,
    crits:0,maxCombo:0,tStart:Date.now()};
  const q=nextQuestion(b); b.used.push(q.id); b.cur=present(q);
  if(e.boss) fxPush({k:'boss', name:e.n, sub:poolName(e.pool)+'・需答對 '+e.hp+' 題', color:nodeColor(node)});
  go('battle',{b:b});
}
function startQuiz(mode, ids, title, extra){
  if(!ids.length){toast('沒有可出的題目'); return;}
  const b=Object.assign({mode:mode,title:title,list:ids,idx:0,st:'q',answered:0,correct:0,missed:[],combo:0,adren:false,shield:false},extra||{});
  b.cur=present(QBY[ids[0]]);
  go('battle',{b:b});
}
function recordAnswer(q, ok){
  const st=S.qs[q.id]||(S.qs[q.id]={c:0,w:0});
  S.st.answered++;
  const ri=S.recent.indexOf(q.id); if(ri>=0) S.recent.splice(ri,1); S.recent.push(q.id); if(S.recent.length>30) S.recent.shift();
  if(ok){st.c++; S.st.correct++; S.st.combo++; if(S.st.combo>S.st.bestCombo) S.st.bestCombo=S.st.combo;}
  else {st.w++; S.st.combo=0; if(S.wrong.indexOf(q.id)<0) S.wrong.push(q.id); S.due[q.id]=S.st.answered+5+Math.floor(rnd()*4);}
}
function answer(i){
  const b=ui.b; if(!b || b.st!=='q') return;
  stopTimer();
  const q=QBY[b.cur.qid];
  const timeout = i===-1;
  const orig = timeout ? -1 : b.cur.order[i];
  if(!timeout && b.cur.removed.indexOf(orig)>=0) return;
  const ok = orig===q.a;
  b.pick=orig; b.ok=ok; b.timeout=timeout; b.answered++;
  const wasWrong = S.wrong.indexOf(q.id)>=0;
  recordAnswer(q,ok);
  if(ok){b.correct++; b.combo++; if(b.combo>(b.maxCombo||0)) b.maxCombo=b.combo;} else {b.combo=0;}
  if(b.mode==='review' && ok && wasWrong){
    const wi=S.wrong.indexOf(q.id); if(wi>=0) S.wrong.splice(wi,1); delete S.due[q.id];
    S.st.reviewOut++; if(S.cls==='memory') S.atp+=5;
  }
  if(b.mode!=='battle' && !ok) b.missed.push(q.id);
  if(b.mode!=='battle'){ (b.hist=b.hist||[]).push({id:q.id, pick:orig, ok:ok}); }
  if(b.mode==='survival' && !ok) b.lives--;
  if(b.mode==='battle'){
    const e=ENEMIES[b.enemy];
    if(timeout) b.timeouts++;
    b.lastAdren=false;
    if(ok){
      let dmg=1; const notes=[];
      if(b.combo>0 && b.combo%3===0){dmg=2; b.crits++; S.st.crits++; notes.push('三連答對，會心一擊！');}
      if(b.adren){dmg*=2; b.adren=false; b.lastAdren=true; notes.push('腎上腺素發動，傷害加倍！');}
      b.ehp=Math.max(0,b.ehp-dmg);
      b.log=notes.concat([pick(e.hurt)]).join(' ');
      fxPush({k:'ok', crit:dmg>=2, txt:(dmg>=2?'會心 ':'')+'−'+dmg});
    } else {
      const pre = timeout ? '時間到！' : '';
      if(b.shield){b.shield=false; b.log=pre+'表面張力素撐住了，這一擊沒有造成傷害。'; fxPush({k:'ng', shield:true});}
      else if(b.rule==='nomiss'){b.fatal=true; b.log=pre+'一擊必殺挑戰失敗……'; fxPush({k:'ng'});}
      else {S.hp=Math.max(0,S.hp-e.atk); b.dmgTaken+=e.atk; b.log=pre+pick(e.hit)+'（−'+e.atk+' HP）'; fxPush({k:'ng', dmg:e.atk});}
    }
  } else {
    fxPush(ok ? {k:'ok', crit:false, txt:'正確'} : {k:'ng'});
  }
  b.st='fb'; b.scrollTo='fb'; save(); render();
}
function cont(){
  const b=ui.b;
  if(b.mode==='battle'){
    const e=ENEMIES[b.enemy];
    if(b.ehp<=0) return winBattle();
    if(b.fatal) return failBattle();
    if(S.hp<=0) return loseBattle();
    if(e.boss && !b.phase && b.ehp<=b.emax/2){b.phase=true; b.log=e.phase; fxPush({k:'phase'});}
    else b.log='';
    const q=nextQuestion(b); b.used.push(q.id); b.cur=present(q); b.st='q'; b.t0=null; b.scrollTo='q';
    render(); return;
  }
  if(b.mode==='survival'){
    if(b.lives<=0){ return finishQuiz(); }
    b.idx++;
    if(b.idx>=b.list.length){ b.list=b.list.concat(shuffle(b.list)); }
    b.cur=present(QBY[b.list[b.idx]]); b.st='q'; b.scrollTo='q'; render(); return;
  }
  b.idx++;
  if(b.idx>=b.list.length){ return finishQuiz(); }
  b.cur=present(QBY[b.list[b.idx]]); b.st='q'; b.scrollTo='q'; render();
}
function finishQuiz(){
  const b=ui.b; b.st='done';
  if(b.mode==='practice'||b.mode==='survival') S.st.practice++;
  if(b.mode==='survival'){ b.best=b.correct>S.st.survBest; S.st.survBest=Math.max(S.st.survBest,b.correct); }
  if(b.focus && b.answered>0) S.st.focusRun++;
  save(); render();
}
function winBattle(){
  const b=ui.b, e=ENEMIES[b.enemy];
  const mult=b.replay?0.5:1;
  const xp=Math.round(e.xp*mult*(S.cls==='memory'?1.3:1));
  const atp=Math.round(e.atp*mult*(S.cls==='meta'?1.3:1));
  S.atp+=atp; const up=gainXP(xp);
  S.st.wins++; S.st.beat[b.enemy]=(S.st.beat[b.enemy]||0)+1;
  if(S.hp<=20) S.st.lowhp++;
  if(e.boss && b.dmgTaken===0) S.st.flawlessBoss++;
  if(e.boss && b.lastAdren) S.st.adrenKO++;
  if(b.retried) S.st.comeback++;
  if(b.rule==='speed' && b.timeouts===0) S.st.timedPerfect++;
  if(e.boss) S.hp=maxHP();
  b.st='win'; b.reward={xp:xp,atp:atp,up:up}; b.secs=Math.max(1,Math.round((Date.now()-(b.tStart||Date.now()))/1000));
  fxPush({k:'win', boss:!!e.boss, up:up});
  markDone(b.node);
  render();
}
function loseBattle(){ const b=ui.b; b.st='lose'; S.st.deaths++; S.hp=maxHP(); fxPush({k:'lose'}); save(); render(); }
function failBattle(){ const b=ui.b; b.st='fail'; fxPush({k:'lose'}); save(); render(); }
function useItem(k){
  const b=ui.b; if(!itemUsable(k)) return;
  if(k==='jelly'){ S.hp=Math.min(maxHP(),S.hp+40); toast('回復了 40 HP'); }
  else if(k==='adren'){ b.adren=true; toast('下一次答對傷害加倍'); }
  else if(k==='shield'){ b.shield=true; toast('擋下下一次答錯'); }
  else if(k==='scissors'){
    const q=QBY[b.cur.qid];
    b.cur.removed=shuffle([0,1,2,3].filter(x=>x!==q.a)).slice(0,2);
  }
  S.items[k]--; S.st.used[k]=1; fxPush({k:'sys'}); save(); render();
}
function itemUsable(k){
  const b=ui.b; if(!b||b.mode!=='battle'||b.st!=='q'||!(S.items[k]>0)) return false;
  if(k==='jelly') return S.hp<maxHP();
  if(k==='adren') return !b.adren;
  if(k==='shield') return !b.shield;
  if(k==='scissors') return !b.cur.removed.length;
  return false;
}

// ── 存檔匯出入 ──
function exportCode(){ try{ return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }catch(e){ return ''; } }
function importCode(code){
  try{ const o=JSON.parse(decodeURIComponent(escape(atob(code.trim())))); if(!o||o.v!==1||typeof o.done!=='object') return false; S=merge(o); save(); return true; }catch(e){ return false; }
}

// ── 研究室 ──
const LEADS=[['I',0],['II',60],['III',120],['aVR',-150],['aVL',-30],['aVF',90]];
const LAB_DEF={co2:40,hco3:24,stp:0,adh:100,day:14,ax:'hpt',les:'n',cst:'n',chr:75,ang:60,mag:1,lead:'I',edv:120,esv:50,ao:80,hr:70,sa:'symp',pc:30,pi:0,pic:25,pii:5,pg:60,pb:18,pig:32,pib:0,kf:12.5};
const LAB_PRESETS={
  ab_n:{co2:40,hco3:24}, ab_vom:{co2:46,hco3:38}, ab_dia:{co2:34,hco3:14}, ab_dka:{co2:25,hco3:12}, ab_op:{co2:70,hco3:26}, ab_copd:{co2:65,hco3:32}, ab_hyp:{co2:24,hco3:22},
  cc_0:{stp:0,adh:100}, cc_1:{stp:1,adh:100}, cc_f:{stp:16,adh:100}, cc_di:{stp:16,adh:0}, mn_3:{day:3}, mn_9:{day:9}, mn_14:{day:14}, mn_21:{day:21}, mn_27:{day:27},
  pv_base:{edv:120,esv:50,ao:80,hr:70}, pv_pre:{edv:150,esv:50,ao:80}, pv_after:{edv:120,esv:70,ao:110}, pv_contr:{edv:120,esv:30,ao:80},
  st_art:{pc:30,pi:0,pic:25,pii:5}, st_ven:{pc:15,pi:0,pic:25,pii:5}, st_hyd:{pc:40,pi:0,pic:25,pii:5}, st_prot:{pc:30,pi:0,pic:15,pii:5},
  nfp_base:{pg:60,pb:18,pig:32,pib:0,kf:12.5}, nfp_stone:{pg:60,pb:26,pig:32,pib:0,kf:12.5}, nfp_prot:{pg:60,pb:18,pig:24,pib:0,kf:12.5},
  nfp_aff:{pg:55,pb:18,pig:32,pib:0,kf:12.5}, nfp_effm:{pg:64,pb:18,pig:33,pib:0,kf:12.5}, nfp_effs:{pg:70,pb:18,pig:46,pib:0,kf:12.5}, nfp_dm:{pg:60,pb:18,pig:32,pib:0,kf:8},
};
const fx2 = v => (v>=0?'+':'−')+Math.abs(v).toFixed(2);
const sgn = n => n>0?'+'+n:n<0?'−'+Math.abs(n):'0';
const sgnp = n => n<0?'('+sgn(n)+')':String(n);
const r1 = v => Math.round(v*10)/10;
function labMark(){ if(!S.st.lab[ui.lt]){ S.st.lab[ui.lt]=1; save(); } }
function angDiff(a,b){ let d=Math.abs(a-b)%360; if(d>180) d=360-d; return d; }

// ── SVG 圖 ──
function svg(w,h,inner,label){ return '<svg class="fig" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(label)+'" xmlns="http://www.w3.org/2000/svg">'+inner+'</svg>'; }
function apSeries(kind,tmax){
  if(kind==='vent') return [[0,-90],[120,-90],[123,25],[135,8],[160,3],[330,-8],[400,-55],[440,-88],[470,-90],[tmax,-90]];
  const prm={sa:[-60,-40,600],symp:[-60,-40,330],vagal:[-70,-40,1000]}[kind]||[-60,-40,600];
  const mdp=prm[0], thr=prm[1], p4=prm[2]; const pts=[[0,mdp]]; let t=0;
  while(t<tmax){ pts.push([t+p4*0.55,mdp+(thr-mdp)*0.42]); t+=p4; pts.push([t,thr]); t+=55; pts.push([t,12]); t+=45; pts.push([t,4]); t+=80; pts.push([t,-35]); t+=70; pts.push([t,mdp]); }
  const out=[]; for(let i=0;i<pts.length;i++){ const p=pts[i]; if(p[0]<=tmax){ out.push(p); continue; } const q=pts[i-1]; const k=(tmax-q[0])/(p[0]-q[0]); out.push([tmax,q[1]+(p[1]-q[1])*k]); break; }
  return out;
}
function apSVG(curves,label,tmax){
  tmax=tmax||2000; const W=320,H=170,x0=34,y0=12,w=276,h=136;
  const X=t=>x0+t/tmax*w, Y=v=>y0+(30-v)/130*h;
  let g='<rect x="'+x0+'" y="'+y0+'" width="'+w+'" height="'+h+'" class="fg-bg"/>';
  [0,-40,-60,-90].forEach(v=>{ g+='<line x1="'+x0+'" x2="'+(x0+w)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" class="fg-grid"/><text x="'+(x0-4)+'" y="'+(Y(v)+4)+'" class="fg-t" text-anchor="end">'+v+'</text>'; });
  g+='<text x="'+(x0+w)+'" y="'+(y0+h+14)+'" class="fg-t" text-anchor="end">時間 →</text><text x="4" y="'+(y0+8)+'" class="fg-t">mV</text>';
  curves.forEach(c=>{ const pts=apSeries(c.kind,tmax).map(p=>X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join(' ');
    g+='<polyline points="'+pts+'" class="fg-line '+(c.cls||'')+'"'+(c.dash?' stroke-dasharray="6 4"':'')+'/>'; });
  if(curves.length>1) g+='<text x="'+(x0+6)+'" y="'+(y0+h-6)+'" class="fg-t">實線：正常　虛線：刺激後</text>';
  return svg(W,H,g,label);
}
function vecSVG(ang,mag,opt){
  opt=opt||{}; const W=260,H=240,cx=130,cy=118,R=92;
  const leads=opt.all?LEADS:LEADS.slice(0,3);
  let g='<circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" class="fg-ring"/>';
  leads.forEach(l=>{ const a=l[1]*Math.PI/180, dx=Math.cos(a)*R, dy=Math.sin(a)*R; const on=opt.proj===l[0];
    g+='<line x1="'+(cx-dx).toFixed(1)+'" y1="'+(cy-dy).toFixed(1)+'" x2="'+(cx+dx).toFixed(1)+'" y2="'+(cy+dy).toFixed(1)+'" class="fg-axis'+(on?' on':'')+'"/>';
    g+='<text x="'+(cx+Math.cos(a)*(R+14)).toFixed(1)+'" y="'+(cy+Math.sin(a)*(R+14)+4).toFixed(1)+'" class="fg-t'+(on?' on':'')+'" text-anchor="middle">'+l[0]+'+</text>'; });
  const L=R*0.82*Math.min(2,mag)/ (opt.all?2:1), a=ang*Math.PI/180, tx=cx+Math.cos(a)*L, ty=cy+Math.sin(a)*L;
  if(opt.proj){ const lead=LEADS.find(l=>l[0]===opt.proj); const la=lead[1]*Math.PI/180; const pr=Math.cos(a-la)*L; const px=cx+Math.cos(la)*pr, py=cy+Math.sin(la)*pr;
    g+='<line x1="'+tx.toFixed(1)+'" y1="'+ty.toFixed(1)+'" x2="'+px.toFixed(1)+'" y2="'+py.toFixed(1)+'" class="fg-perp"/>';
    g+='<line x1="'+cx+'" y1="'+cy+'" x2="'+px.toFixed(1)+'" y2="'+py.toFixed(1)+'" class="fg-projl '+(pr>=0?'pos':'neg')+'"/>'; }
  const hl=10, ha=0.45;
  g+='<line x1="'+cx+'" y1="'+cy+'" x2="'+tx.toFixed(1)+'" y2="'+ty.toFixed(1)+'" class="fg-vec"/>';
  g+='<polygon points="'+tx.toFixed(1)+','+ty.toFixed(1)+' '+(tx-hl*Math.cos(a-ha)).toFixed(1)+','+(ty-hl*Math.sin(a-ha)).toFixed(1)+' '+(tx-hl*Math.cos(a+ha)).toFixed(1)+','+(ty-hl*Math.sin(a+ha)).toFixed(1)+'" class="fg-head"/>';
  g+='<text x="'+(cx+Math.cos(a)*(L+16)).toFixed(1)+'" y="'+(cy+Math.sin(a)*(L+16)+4).toFixed(1)+'" class="fg-t vec" text-anchor="middle">'+(ang>0?'+':ang<0?'−':'')+Math.abs(ang)+'°</text>';
  return svg(W,H,g,'心電向量 '+ang+' 度');
}
const PV_SHAPES={base:{edv:120,esv:50,ao:80},pre:{edv:150,esv:50,ao:80},after:{edv:120,esv:70,ao:110},contr:{edv:120,esv:30,ao:80}};
function pvPath(o,X,Y){
  const peak=o.ao+45, esp=o.ao+(peak-o.ao)*0.5+6, edp=6+Math.max(0,o.edv-80)*0.12;
  return 'M'+X(o.esv)+','+Y(5)+' Q'+X((o.esv+o.edv)/2)+','+Y(3)+' '+X(o.edv)+','+Y(edp)+' L'+X(o.edv)+','+Y(o.ao)+
    ' C'+X(o.edv-(o.edv-o.esv)*0.12)+','+Y(peak+10)+' '+X(o.esv+(o.edv-o.esv)*0.3)+','+Y(peak+6)+' '+X(o.esv)+','+Y(esp)+' Z';
}
function pvSVG(loops,label){
  const W=320,H=200,x0=40,y0=10,w=266,h=160; const X=v=>(x0+v/200*w).toFixed(1), Y=p=>(y0+h-p/170*h).toFixed(1);
  let g='<rect x="'+x0+'" y="'+y0+'" width="'+w+'" height="'+h+'" class="fg-bg"/>';
  [0,50,100,150].forEach(p=>{ g+='<line x1="'+x0+'" x2="'+(x0+w)+'" y1="'+Y(p)+'" y2="'+Y(p)+'" class="fg-grid"/><text x="'+(x0-4)+'" y="'+(+Y(p)+4)+'" class="fg-t" text-anchor="end">'+p+'</text>'; });
  [0,50,100,150,200].forEach(v=>{ g+='<text x="'+X(v)+'" y="'+(y0+h+13)+'" class="fg-t" text-anchor="middle">'+v+'</text>'; });
  g+='<text x="'+(x0+w)+'" y="'+(y0+h+26)+'" class="fg-t" text-anchor="end">左心室容積（mL）</text><text x="4" y="'+(y0+8)+'" class="fg-t">mmHg</text>';
  loops.forEach(l=>{ g+='<path d="'+pvPath(l.o,X,Y)+'" class="fg-loop '+(l.cls||'')+'"/>'; });
  return svg(W,H+18,g,label);
}
function figSVG(f){
  if(!f) return '';
  if(f.type==='ap'){
    if(f.v==='vent') return apSVG([{kind:'vent'}],'心肌細胞動作電位',500);
    if(f.v==='sa') return apSVG([{kind:'sa'}],'心肌細胞動作電位');
    return apSVG([{kind:'sa',cls:'base'},{kind:f.v,dash:true,cls:'alt'}],'竇房結動作電位比較');
  }
  if(f.type==='abg') return abgSVG(f.co2,f.hco3);
  if(f.type==='mens') return mensSVG(14,f.hl);
  if(f.type==='vec') return vecSVG(f.ang,f.mag||1,{});
  if(f.type==='pv') return pvSVG([{o:PV_SHAPES.base,cls:'base'},{o:PV_SHAPES[f.v]||PV_SHAPES.base,cls:'alt'}],'壓力容積環比較');
  return '';
}
function starlingSVG(v){
  const W=320,H=150; const sc=x=>Math.max(4,Math.min(70,Math.abs(x)*2));
  let g='<rect x="20" y="58" width="280" height="34" rx="17" class="fg-cap"/><text x="160" y="80" class="fg-t" text-anchor="middle">微血管</text>';
  const arr=(x,y,len,up,cls,txt)=>{ const y2=up?y-len:y+len; return '<line x1="'+x+'" y1="'+y+'" x2="'+x+'" y2="'+y2+'" class="fg-arr '+cls+'"/><polygon points="'+(x-5)+','+(up?y2+8:y2-8)+' '+(x+5)+','+(up?y2+8:y2-8)+' '+x+','+y2+'" class="fg-ah '+cls+'"/><text x="'+(x+8)+'" y="'+(up?y-len/2:y+len/2+4)+'" class="fg-t">'+txt+'</text>'; };
  g+=arr(60,56,sc(v.pc),true,'out','Pc '+v.pc);
  g+=arr(130,56-sc(v.pi)-2,sc(v.pi),false,'in','Pi '+v.pi);
  g+=arr(200,94+sc(v.pic)+2,sc(v.pic),true,'in','πc '+v.pic);
  g+=arr(260,94,sc(v.pii),false,'out','πi '+v.pii);
  return svg(W,H,g,'微血管四股力量');
}
function nfpSVG(v){
  const W=300,H=200,cx=150,cy=100;
  let g='<circle cx="'+cx+'" cy="'+cy+'" r="86" class="fg-bow"/><circle cx="'+cx+'" cy="'+cy+'" r="44" class="fg-glo"/><text x="'+cx+'" y="'+(cy+4)+'" class="fg-t" text-anchor="middle">腎絲球</text><text x="'+cx+'" y="'+(cy-70)+'" class="fg-t" text-anchor="middle">鮑氏囊</text>';
  const L=x=>Math.max(6,Math.min(36,x*0.5));
  const ray=(deg,from,len,cls,txt)=>{ const a=deg*Math.PI/180; const x1=cx+Math.cos(a)*from, y1=cy+Math.sin(a)*from, x2=cx+Math.cos(a)*(from+len), y2=cy+Math.sin(a)*(from+len);
    return '<line x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'" class="fg-arr '+cls+'"/><circle cx="'+x2.toFixed(1)+'" cy="'+y2.toFixed(1)+'" r="3.5" class="fg-ah '+cls+'"/><text x="'+(cx+Math.cos(a)*(from+len+16)).toFixed(1)+'" y="'+(cy+Math.sin(a)*(from+len+16)+4).toFixed(1)+'" class="fg-t" text-anchor="middle">'+txt+'</text>'; };
  g+=ray(-30,46,L(v.pg),'out','PG '+v.pg);
  g+=ray(30,46,L(v.pib*3),'out','πB '+v.pib);
  g+=ray(150,46+L(v.pb),-L(v.pb),'in','PB '+v.pb);
  g+=ray(210,46+L(v.pig),-L(v.pig),'in','πG '+v.pig);
  return svg(W,H,g,'腎小球過濾的四股力量');
}

// ── 動作分派 ──
const pTabs = ['1','2','3'];
const ACT = {
  newGame(){ if(S.started){go('confirm',{what:'new'});} else go('name',{part:1}); },
  newGame2(){ if(S.started){ ACT.part({dataset:{p:'2'}}); } else go('name',{part:2}); },
  newGame3(){ if(S.started){ ACT.part({dataset:{p:'3'}}); } else go('name',{part:3}); },
  confirmNew(){ const keep=S.name; S=fresh(); S.name=keep; save(); go('name',{part:1}); },
  cont(){ go('map',{sel:curCh(S.part||1)}); },
  part(el){ const p=asPart(el.dataset.p); S.part=p; const ci=currentChapterOf(p); setCurCh(p, CHAPTERS[ci].id); save(); go('map',{sel:CHAPTERS[ci].id}); },
  setName(){ const el=document.getElementById('nameInput'); const v=(el&&el.value||'').trim().slice(0,10); S.name=v||'見習生';
    if(!S.started){ S.started=true; S.hp=maxHP(); const p=asPart(ui.part); S.part=p; save(); const c0=PART_START[p]; startScene(c0+'_intro', nodeKey(c0,0)); }
    else {save(); toast('名字已更新'); render();} },
  title(){ go('title'); },
  map(){ go('map',{sel:curCh(S.part||1)}); },
  selCh(el){ const ci=+el.dataset.i; if(!chapterUnlocked(ci)) return; go('map',{sel:CHAPTERS[ci].id}); },
  node(el){
    const ci=chapterIdx(ui.sel||curCh(S.part)), i=+el.dataset.i; if(!nodeUnlocked(ci,i)) return;
    S.part=partOf(ci);
    launch(CHAPTERS[ci].nodes[i], nodeKey(CHAPTERS[ci].id,i));
  },
  sq(el){ const s=SQ[el.dataset.id]; if(!s||!sqUnlocked(s)||sqDone(s)) return; S.part=partOfCh(s.ch); const i=sqProgress(s); launch(s.steps[i], sqKey(s.id,i)); },
  pickCls(el){ const k=el.dataset.k; if(!CLASSES[k]) return; S.cls=k; save(); toast('你成為了'+CLASSES[k].n); render(); },
  adv(){
    if(FX.typing()){ FX.finishType(); return; }
    if(ui.li<ui.lines.length-1){ui.li++; fxPush({k:'scene'}); render(); return;}
    if(visibleChoices(SCENES[ui.scene]).length) return;
    proceed();
  },
  skip(){ FX.finishType(); ui.li=ui.lines.length-1; render(); },
  choose(el){
    const sc=SCENES[ui.scene]; const i=+el.dataset.i; const c=sc.choices&&sc.choices[i];
    if(!c || !cond(c.need)) return;
    const msg=applyFx(c.fx,'C:'+ui.scene);
    save();
    if(c.go==='END') endScene(); else startScene(c.go, ui.node);
    if(msg) toast(msg);
  },
  ans(el){ answer(+el.dataset.i); },
  next(){ cont(); },
  item(el){ useItem(el.dataset.k); },
  retry(){ const b=ui.b; startBattle(b.enemy,b.node,{retried:true}); },
  leaveBattle(){ const b=ui.b; const nk=b&&b.node; if(b&&b.st==='win') afterNode(nk); else go('map',{sel:curCh(S.part||1)}); },
  flee(){ stopTimer(); go('confirm',{what:'flee', b:ui.b}); },
  confirmFlee(){ go('map',{sel:curCh(S.part||1)}); },
  buy(el){ const k=el.dataset.k; const it=ITEMS[k]; if(S.atp<it.price) return; let rect=null; try{rect=el.getBoundingClientRect();}catch(e){}
    S.atp-=it.price; S.items[k]++; S.st.buys++; fxPush({k:'buy', key:k, rect:rect}); save(); toast('買了 '+it.n); render(); },
  rest(){ if(S.atp<REST_COST||S.hp>=maxHP()) return; S.atp-=REST_COST; S.hp=maxHP(); S.st.buys++; fxPush({k:'sys'}); save(); toast('休息完畢，HP 全滿'); render(); },
  leaveShop(){ const nk=ui.node; if(nk) markDone(nk); go('map',{sel:curCh(S.part||1)}); },
  shopFromMap(){ go('shop',{node:null}); },
  practice(){ const p=S.started?(S.part||1):LAST_PART; go('practice',{topics:PARTS[p].topics.slice(), count:10, src:'all', pmode:'normal'}); },
  togTopic(el){ const t=el.dataset.t; const a=ui.topics.slice(); const i=a.indexOf(t); if(i>=0){ if(a.length>1) a.splice(i,1);} else a.push(t); ui.topics=a; render(); },
  grp(el){ const g=el.dataset.g; ui.topics = g==='all' ? Object.keys(TOPICS) : PARTS[g].topics.slice(); render(); },
  setCount(el){ ui.count=el.dataset.n==='all'?'all':+el.dataset.n; render(); },
  setSrc(el){ ui.src=el.dataset.s; render(); },
  setPMode(el){ ui.pmode=el.dataset.m; render(); },
  startPractice(){
    const pool=practicePool();
    const setup={topics:ui.topics,count:ui.count,src:ui.src,pmode:ui.pmode};
    if(ui.pmode==='survival'){ startQuiz('survival', shuffle(pool).map(q=>q.id), '生存模式', {lives:3, setup:setup}); return; }
    let ids=shuffle(pool).sort((x,y)=>priority(x)-priority(y)).map(q=>q.id);
    ids=shuffle(ui.count==='all'?ids:ids.slice(0,ui.count));
    startQuiz('practice', ids, '試煉塔', {setup:setup});
  },
  againPractice(){ const s=(ui.b&&ui.b.setup)||{}; go('practice',{topics:s.topics||PARTS[LAST_PART].topics.slice(),count:s.count||10,src:s.src||'all',pmode:s.pmode||'normal'}); },
  endQuiz(){ finishQuiz(); },
  redoWrong(){ const b=ui.b; const ids=[]; (b.hist||[]).forEach(h=>{ if(!h.ok && ids.indexOf(h.id)<0) ids.push(h.id); }); startQuiz('practice', shuffle(ids), '錯題重做', {setup:b.setup, focus:false}); },
  review(){ go('review'); },
  startReview(){ const ids=shuffle(S.wrong).slice(0,20); startQuiz('review', ids, '記憶迴廊'); },
  clearWrong(){ go('confirm',{what:'clearWrong'}); },
  confirmClearWrong(){ S.wrong=[]; S.due={}; save(); go('review'); },
  stats(){ go('stats'); },
  quests(){ go('quests',{qtab:'main'}); },
  qtab(el){ ui.qtab=el.dataset.t; render(); },
  gotoCh(el){ go('map',{sel:el.dataset.c}); },
  ach(){ go('ach'); },
  settings(){ go('settings'); },
  setFx(el){ OPT.fx=+el.dataset.v; saveOpt(); render(); },
  setSnd(){ OPT.snd=OPT.snd?0:1; saveOpt(); if(OPT.snd) FX.sfx('sys'); render(); },
  setTw(){ OPT.tw=OPT.tw?0:1; saveOpt(); render(); },
  exportSave(){ ui.exp=exportCode(); render(); },
  copyExport(){ const box=document.getElementById('exportBox'); if(!box) return;
    const done=()=>toast('存檔代碼已複製');
    const fallback=()=>{ try{box.focus(); box.select(); toast('已選取代碼，請按複製');}catch(e){} };
    try{ navigator.clipboard.writeText(box.value).then(done, fallback); }catch(e){ fallback(); } },
  importSave(){ const box=document.getElementById('importBox'); const v=box&&box.value||''; if(!v.trim()){toast('請先貼上存檔代碼'); return;}
    if(importCode(v)){ toast('存檔已載入'); go('title'); } else { toast('代碼無法辨識，請確認是否完整貼上'); } },
  resetAll(){ go('confirm',{what:'reset'}); },
  confirmReset(){ S=fresh(); save(); go('title'); },
  cancel(){ const w=ui.what; if(w==='flee') go('battle',{b:ui.b}); else if(w==='clearWrong') go('review'); else if(w==='reset') go('settings'); else go('title'); },
  lab(){ go('lab',{lt:S.started&&S.part!==3?'cycle':'abg', lv:Object.assign({},LAB_DEF)}); },
  cyc(el){ cycAct(el); },
  labTab(el){ ui.lt=el.dataset.t; render(); },
  labSet(el){ const k=el.dataset.k, v=el.dataset.v; if(k==='preset'){ Object.assign(ui.lv, LAB_PRESETS[v]||{}); } else ui.lv[k]=isNaN(+v)?v:+v; labMark(); render(); },
  focus(){ go('focus',{fp:S.started&&S.part===2?2:3}); },
  fpart(el){ ui.fp=+el.dataset.p; render(); },
  focusQuiz(el){
    const t=el.dataset.t;
    const fp=ui.fp===2?2:3;
    let pool = t==='all' ? Q.filter(q=>isHot(q)&&q.p===fp) : Q.filter(q=>q.t===t && isHot(q));
    if(t!=='all' && pool.length<10){ const more=shuffle(Q.filter(q=>q.t===t && !isHot(q))).sort((x,y)=>priority(x)-priority(y)); pool=pool.concat(more.slice(0,10-pool.length)); }
    const ids=shuffle(pool).map(q=>q.id);
    startQuiz('practice', ids, t==='all'?'重點特訓・全部':'重點特訓・'+TOPICS[t], {focus:true, fp:fp, setup:{topics:t==='all'?PARTS[fp].topics.slice():[t], count:'all', src:'hot', pmode:'normal'}});
  },
  cards(){ const cp=ui.fp||ui.cp||(S.started&&S.part===2?2:3); go('cards',{cp:cp, cord:cardOrder(cp), ci:0, flip:false}); },
  cpart(el){ const cp=+el.dataset.p; go('cards',{cp:cp, cord:cardOrder(cp), ci:0, flip:false}); },
  cardFlip(){ ui.flip=true; fxPush({k:'sys'}); render(); },
  cardMark(el){ const i=ui.cord[ui.ci]; S.cards[i]=el.dataset.v==='ok'?'ok':'again'; S.st.cardsSeen++; save(); ui.ci++; ui.flip=false; render(); },
  bestiary(){ go('bestiary',{bp:S.started?(S.part||1):LAST_PART}); },
  bpart(el){ ui.bp=+el.dataset.p; render(); },
};
function practicePool(){
  let pool=Q.filter(q=>ui.topics.indexOf(q.t)>=0);
  if(ui.src==='exam') pool=pool.filter(isExam);
  if(ui.src==='hot') pool=pool.filter(isHot);
  return pool;
}
function cardOrder(cp){
  const rank=i=> S.cards[i]==='again'?0 : S.cards[i]==null?1 : 2;
  return CARDS.map((c,i)=>i).filter(i=>PART_OF_T[CARDS[i].t]===cp).sort((a,b)=>rank(a)-rank(b) || a-b);
}

// ── 像素圖 ──
function drawSprites(root){
  root.querySelectorAll('canvas[data-sp]').forEach(cv=>{
    const s=SPRITES[cv.dataset.sp]; if(!s) return;
    const px=s.base||s.px; const w=Math.max.apply(null,px.map(r=>r.length)), h=px.length;
    const scale=+cv.dataset.scale||4;
    cv.width=w*scale; cv.height=h*scale;
    let ctx=null; try{ctx=cv.getContext('2d');}catch(e){} if(!ctx) return;
    ctx.clearRect(0,0,cv.width,cv.height);
    for(let y=0;y<h;y++){for(let x=0;x<px[y].length;x++){const c=px[y][x]; if(c==='.') continue; const col=s.pal[c]; if(!col) continue; ctx.fillStyle=col; ctx.fillRect(x*scale,y*scale,scale,scale);}}
  });
}
const spr = (id,scale,cls) => SPRITES[id] ? '<canvas class="spr '+(cls||'')+'" data-sp="'+id+'" data-scale="'+(scale||4)+'" aria-hidden="true"></canvas>' : '';

// ── 版面元件 ──
function hud(noBag){
  const hp=S.hp, mh=maxHP(), pct=Math.round(hp/mh*100);
  const xpp=Math.round(S.xp/xpNeed()*100);
  return '<header class="hud"><div class="hud-row"><span class="hud-name">'+esc(S.name)+'</span><span class="lv">LV '+S.lv+'</span>'+
    '<span class="atp"><b class="atpn">'+S.atp+'</b> <small>ATP</small></span></div>'+
    (S.cls?'<p class="cls" title="'+CLASSES[S.cls].d+'">'+CLASSES[S.cls].n+'<small>'+CLASSES[S.cls].d+'</small></p>':'')+
    '<div class="bar hp '+(pct<=30?'low':'')+'" role="meter" aria-label="HP" aria-valuenow="'+hp+'" aria-valuemin="0" aria-valuemax="'+mh+'"><i style="width:'+pct+'%"></i><b>HP '+hp+'／'+mh+'</b></div>'+
    '<div class="bar xp" aria-label="經驗值 '+S.xp+'／'+xpNeed()+'"><i style="width:'+xpp+'%"></i></div>'+
    (noBag?'':'<div class="bag">'+Object.keys(ITEMS).map(k=>'<span class="chip" data-k="'+k+'">'+ITEMS[k].n+' <b>'+S.items[k]+'</b></span>').join('')+'</div>')+'</header>';
}
function navBar(){
  const nAch=Object.keys(S.ach).length;
  return '<nav class="navbar" aria-label="選單">'+
    '<button class="btn small" data-act="quests">任務日誌</button>'+
    '<button class="btn small" data-act="ach">成就 '+nAch+'／'+ACH.length+'</button>'+
    '<button class="btn small" data-act="shopFromMap">ATP 商店</button>'+
    '<button class="btn small" data-act="review">記憶迴廊 '+S.wrong.length+'</button>'+
    '<button class="btn small" data-act="practice">試煉塔</button>'+
    '<button class="btn small" data-act="focus">考試重點</button>'+
    '<button class="btn small" data-act="lab">研究室</button>'+
    '<button class="btn small" data-act="bestiary">怪物圖鑑</button>'+
    '<button class="btn small ghost" data-act="title">標題畫面</button></nav>';
}
function partSeg(cur){
  return '<div class="seg partseg" role="tablist" aria-label="切換篇章">'+pTabs.map(p=>'<button class="tog'+(+p===cur?' on':'')+'" role="tab" aria-selected="'+(+p===cur)+'" data-act="part" data-p="'+p+'">'+esc(PARTS[p].n)+'<small>'+esc(PARTS[p].sub||'')+'</small></button>').join('')+'</div>';
}
function chapterTabs(selIdx){
  const p=partOf(selIdx);
  return '<nav class="tabs" aria-label="章節">'+partChapters(p).map(i=>{
    const c=CHAPTERS[i];
    const un=chapterUnlocked(i), dn=chapterDone(i);
    const nside=SIDES.filter(s=>s.ch===c.id), sdone=nside.filter(sqDone).length;
    return '<button class="tab'+(i===selIdx?' on':'')+(un?'':' locked')+'" data-act="selCh" data-i="'+i+'" '+(un?'':'disabled')+' style="--cc:'+c.color+'">'+
      '<span class="t1">'+c.title+(dn?'<em>完成</em>':'')+'</span><span class="t2">'+(un?c.name:'未開放')+'</span>'+
      (un&&nside.length?'<span class="t3">支線 '+sdone+'／'+nside.length+'</span>':'')+'</button>';
  }).join('')+'</nav>';
}
function rewardLine(s){ return describeFx(s.reward)+(s.bonus?'（'+s.bonus+'）':''); }
function sideCard(s){
  const un=sqUnlocked(s), dn=sqDone(s), pr=sqProgress(s);
  const ci=chapterIdx(s.ch);
  const need=CHAPTERS[ci].nodes[s.after].label;
  let st, btn;
  if(dn){st='<span class="pill ok">完成</span>'; btn='';}
  else if(!un){st='<span class="pill">未開放</span>'; btn='';}
  else if(pr>0){st='<span class="pill go">進行中 '+pr+'／'+s.steps.length+'</span>'; btn='<button class="btn small primary" data-act="sq" data-id="'+s.id+'">繼續</button>';}
  else {st='<span class="pill new">可接取</span>'; btn='<button class="btn small primary" data-act="sq" data-id="'+s.id+'">接下任務</button>';}
  const battle=s.steps.find(x=>x.k==='battle'); const e=battle&&ENEMIES[battle.id];
  const rule=e&&e.rule?'<span class="rule">'+RULES[e.rule].n+'</span>':'';
  return '<li class="sq'+(dn?' done':'')+(un?'':' lock')+'"><div class="sq-art">'+(un?spr(s.sp,3):'<span class="q">?</span>')+'</div>'+
    '<div class="sq-body"><p class="sq-t">'+esc(s.title)+st+rule+'</p>'+
    '<p class="sq-d">'+(un?esc(s.desc):'完成主線「'+esc(need)+'」後開放')+'</p>'+
    '<p class="sq-r"><small>委託人：'+esc(s.giver)+'・報酬：'+esc(rewardLine(s))+'</small></p></div>'+
    (btn?'<div class="sq-btn">'+btn+'</div>':'')+'</li>';
}
const backBtn = () => '<button class="btn ghost" data-act="'+(S.started?'map':'title')+'">'+(S.started?'回地圖':'返回')+'</button>';

// ── 各畫面 ──
const V = {};
V.title = () => {
  const has=S.started;
  const ci=chapterIdx(curCh(S.part||1)); const c=CHAPTERS[ci>=0?ci:0];
  const np=k=>Q.filter(q=>q.p===k).length;
  return '<main class="screen title-scr"><div class="title-hero">'+
    '<div class="crest">'+spr('mito',6)+'</div>'+
    '<h1 class="logo"><span class="l1">恆定大陸</span><span class="l2">HOMEOSTASIA</span></h1>'+
    '<p class="sub">生理學複習 RPG・題庫 '+Q.length+' 題（第一部 '+np(1)+'・第二部 '+np(2)+'・第三部 '+np(3)+'，含國考原題 '+Q.filter(isExam).length+' 題）・支線 '+SIDES.length+' 條・成就 '+ACH.length+' 個</p>'+
    '<p class="newbadge"><b>NEW</b>第三部《信使之冠》上線：十二月課程，腎小管、酸鹼、內分泌與生殖。</p></div>'+
    '<div class="menu">'+
    (has?'<button class="btn primary wide" data-act="cont">繼續冒險<small>LV '+S.lv+'・'+esc(PARTS[c.part||1].n)+'・'+c.title+' '+c.name+'</small></button>':'')+
    '<button class="btn part p1" data-act="'+(has?'part':'newGame')+'" data-p="1">'+esc(PARTS[1].n)+'<small>'+esc(PARTS[1].sub)+'</small></button>'+
    '<button class="btn part p2" data-act="'+(has?'part':'newGame2')+'" data-p="2">'+esc(PARTS[2].n)+'<small>'+esc(PARTS[2].sub)+'</small></button>'+
    '<button class="btn part p3 primary" data-act="'+(has?'part':'newGame3')+'" data-p="3">'+esc(PARTS[3].n)+'<small>'+esc(PARTS[3].sub)+'</small></button>'+
    '<div class="menu2">'+
    '<button class="btn" data-act="focus">考試重點<small>老師說會考</small></button>'+
    '<button class="btn" data-act="lab">研究室<small>互動圖解</small></button>'+
    '<button class="btn" data-act="cards">簡答特訓<small>'+CARDS.length+' 張卡</small></button>'+
    '<button class="btn" data-act="practice">試煉塔<small>刷題・生存</small></button>'+
    '<button class="btn" data-act="review">記憶迴廊<small>錯題 '+S.wrong.length+' 題</small></button>'+
    '<button class="btn" data-act="quests">任務日誌<small>主線・支線</small></button>'+
    '<button class="btn" data-act="ach">成就<small>'+Object.keys(S.ach).length+'／'+ACH.length+'</small></button>'+
    '<button class="btn" data-act="stats">題庫圖鑑<small>作答進度</small></button>'+
    '<button class="btn" data-act="bestiary">怪物圖鑑<small>'+Object.keys(S.st.beat).length+'／'+Object.keys(ENEMIES).length+'</small></button>'+
    '<button class="btn ghost" data-act="settings">設定<small>特效・存檔</small></button>'+
    (has?'<button class="btn ghost" data-act="newGame">重新開始<small>清除進度</small></button>':'')+
    '</div></div>'+
    '<p class="foot">題目依 9/23–12/23 生理學講義與課堂內容編寫；國考原題標註年度與類科。</p></main>';
};
V.name = () => '<main class="screen narrow"><div class="win"><p class="eyebrow">'+esc((PARTS[asPart(ui.part)]||{}).n||'')+'</p><h2>你的名字</h2><p>大陸上的人會怎麼稱呼你？</p>'+
  '<label class="field" for="nameInput">名字（最多 10 字）</label><input id="nameInput" maxlength="10" value="'+esc(S.name)+'" autocomplete="off">'+
  '<div class="row"><button class="btn primary" data-act="setName">出發</button><button class="btn ghost" data-act="title">返回</button></div></div></main>';
V.confirm = () => {
  const m={new:['重新開始冒險？','冒險進度、道具、作答統計與錯題本都會清除。成就也會一起清除。','confirmNew','重新開始'],
    flee:['要撤退嗎？','這場戰鬥不會記為勝利，已作答的題目仍會計入統計。','confirmFlee','撤退'],
    clearWrong:['清空記憶迴廊？','所有錯題紀錄會被移除。','confirmClearWrong','清空'],
    reset:['清除所有資料？','冒險進度、道具、作答統計、錯題本與成就都會清除，無法復原。','confirmReset','全部清除']}[ui.what];
  return '<main class="screen narrow"><div class="win warn"><h2>'+m[0]+'</h2><p>'+m[1]+'</p><div class="row">'+
    '<button class="btn danger" data-act="'+m[2]+'">'+m[3]+'</button><button class="btn ghost" data-act="cancel">取消</button></div></div></main>';
};
V.map = () => {
  let ci=chapterIdx(ui.sel||curCh(S.part||1)); if(ci<0||!chapterUnlocked(ci)) ci=currentChapterOf(ci<0?(S.part||1):partOf(ci));
  ui.sel=CHAPTERS[ci].id;
  const c=CHAPTERS[ci], p=partOf(ci);
  const nodes=c.nodes.map((n,i)=>{
    const nk=nodeKey(c.id,i), dn=!!S.done[nk], un=nodeUnlocked(ci,i);
    const e=n.k==='battle'?ENEMIES[n.id]:null;
    const kind={story:'劇情',battle:(e&&e.boss?'首領':(e&&e.elite?'菁英':'戰鬥')),shop:'商店'}[n.k];
    const st=dn?'done':(un?'now':'lock');
    const sub= e ? poolName(e.pool)+'・需答對 '+e.hp+' 題'+(e.rule?'・'+RULES[e.rule].n:'') : '';
    return '<li class="node '+st+' k-'+n.k+'"><button data-act="node" data-i="'+i+'" '+(un?'':'disabled')+'>'+
      '<span class="pin" aria-hidden="true"></span><span class="nk">'+kind+'</span><span class="nl">'+esc(n.label)+(sub?'<small>'+sub+'</small>':'')+'</span>'+
      '<span class="ns">'+(dn?(n.k==='shop'?'可再訪':'重玩'):un?'前往':'未解鎖')+'</span></button></li>';
  }).join('');
  const sides=SIDES.filter(s=>s.ch===c.id);
  const clsPick = (S.started && !S.cls) ? '<section class="win clspick"><h3>選擇你的術式</h3><div class="togs">'+Object.keys(CLASSES).map(k=>'<button class="tog" data-act="pickCls" data-k="'+k+'">'+CLASSES[k].n+'<small>'+CLASSES[k].d+'</small></button>').join('')+'</div></section>' : '';
  const dateTxt = TOPIC_DATE[c.topic] ? '・講義 '+TOPIC_DATE[c.topic] : '';
  const clear = p===3 ? (S.cleared3?'<p class="cleared">大陸重新聽見彼此了。第三部支線完成 '+sidesDone(3)+'／'+sidesOf(3).length+'。</p>':'') : p===2 ? (S.cleared2?'<p class="cleared">循環之環重新流動了。第二部支線完成 '+sidesDone(2)+'／'+sidesOf(2).length+'。</p>':'')
                      : (S.cleared?'<p class="cleared">你已修復恆定之印。第一部支線完成 '+sidesDone(1)+'／'+sidesOf(1).length+'。</p>':'');
  return '<main class="screen two map-scr"><aside class="side">'+hud()+partSeg(p)+chapterTabs(ci)+navBar()+'</aside>'+
    '<div class="main">'+clsPick+
    '<section class="chap" style="--cc:'+c.color+'"><p class="eyebrow">'+esc(PARTS[p].n)+'・'+c.title+'・主線'+dateTxt+'</p><h2>'+c.name+'</h2><p class="blurb">'+c.blurb+'</p>'+
    '<ol class="path">'+nodes+'</ol></section>'+
    (sides.length?'<section class="sides"><p class="eyebrow">支線任務・'+sides.filter(sqDone).length+'／'+sides.length+'</p><ul class="sqlist">'+sides.map(sideCard).join('')+'</ul></section>':'')+
    clear+'</div></main>';
};
V.scene = () => {
  const ln=ui.lines[ui.li]; const sp=SPEAKERS[ln[0]]||SPEAKERS.narr;
  const last=ui.li===ui.lines.length-1;
  const nk=ui.node||'';
  const col=nodeColor(nk||null);
  const name=sp.n?fill(sp.n):'';
  const portrait = ln[0]==='me' ? '<div class="mono">'+esc(S.name.slice(0,1))+'</div>' : sp.sp ? spr(sp.sp,6) : '';
  const vis=visibleChoices(SCENES[ui.scene]);
  let ctrl='';
  if(last && vis.length){
    ctrl='<div class="choices">'+vis.map(x=>'<button class="btn choice" data-act="choose" data-i="'+x.i+'">'+fill(x.c.tx)+'</button>').join('')+'</div>';
  } else {
    ctrl='<div class="row"><button class="btn primary" data-act="adv">'+(last?'繼續':'下一句')+'</button>'+(last?'':'<button class="btn ghost small" data-act="skip">略過對話</button>')+'</div>';
  }
  const sideTag = nk.indexOf('SQ:')===0 ? '<p class="scene-tag">支線・'+esc(SQ[nk.split(':')[1]].title)+'</p>' : '';
  return '<main class="screen scene-scr" style="--cc:'+col+'">'+sideTag+
    '<div class="stage">'+(portrait?'<div class="portrait" data-k="'+esc(ln[0])+'">'+portrait+'</div>':'')+'</div>'+
    '<div class="dlg'+(sp.n?'':' narr')+'">'+(name?'<p class="who">'+name+'</p>':'')+'<p class="say">'+fill(ln[1])+'</p>'+
    '<p class="prog" aria-hidden="true">'+(ui.li+1)+'／'+ui.lines.length+'</p></div>'+ctrl+'</main>';
};
function questionBlock(b){
  const q=QBY[b.cur.qid];
  const opts=b.cur.order.map((o,i)=>{
    const removed=b.cur.removed.indexOf(o)>=0;
    let cls='opt';
    if(b.st==='fb'){ if(o===q.a) cls+=' right'; else if(o===b.pick) cls+=' wrong'; else cls+=' dim'; }
    if(removed) cls+=' cut';
    return '<button class="'+cls+'" data-act="ans" data-i="'+i+'" '+((b.st!=='q'||removed)?'disabled':'')+'><span class="ol">'+'ABCD'[i]+'</span><span class="ot">'+esc(q.o[o])+'</span></button>';
  }).join('');
  let fb='';
  if(b.st==='fb'){
    const L='ABCD', ci=b.cur.order.indexOf(q.a);
    const verdict = b.ok ? '答對了' : (b.timeout?'時間到・':'答錯了・')+'正解是 '+L[ci];
    const mine = (!b.ok && !b.timeout) ? '<p class="pick ng"><b>你選 '+L[b.cur.order.indexOf(b.pick)]+'</b><span>'+esc(q.o[b.pick])+'</span></p>' : '';
    fb='<div class="fb '+(b.ok?'ok':'ng')+'"><p class="verdict">'+verdict+'</p>'+mine+
      '<p class="pick ok"><b>正解 '+L[ci]+'</b><span>'+esc(q.o[q.a])+'</span></p>'+
      '<div class="expbox"><p class="exp-h">解析</p><p class="exp">'+esc(q.e)+'</p>'+
      '<p class="exp-src">'+esc(q.s)+'・'+TOPICS[q.t]+'（講義 '+TOPIC_DATE[q.t]+'）'+(q.k===1?'・老師說會考':q.k?'・老師點名重點':'')+'</p></div>'+
      '<button class="btn primary" data-act="next">繼續</button></div>';
  }
  const timerBar = (b.mode==='battle'&&b.rule==='speed'&&b.st==='q') ? '<div class="timer" aria-label="剩餘秒數"><div class="bar tm"><i id="tbar" style="width:100%"></i></div><b id="tnum">'+TIME_LIMIT+'</b></div>' : '';
  return '<section class="qwin">'+timerBar+'<p class="qmeta"><span class="tag">'+TOPICS[q.t]+'</span>'+(q.k?'<span class="hot'+(q.k===2?' k2':'')+'">'+hotTag(q)+'</span>':'')+'<span class="src">'+esc(q.s)+'</span><span class="diff" aria-label="難度 '+q.d+'">'+'★★★'.slice(0,q.d)+'<i>'+'★★★'.slice(q.d)+'</i></span></p>'+
    '<p class="qt">'+esc(q.q)+'</p>'+(q.fig?'<div class="figbox">'+figSVG(q.fig)+'</div>':'')+'<div class="opts">'+opts+'</div>'+fb+'</section>';
}
function itemBar(b){
  return '<div class="items" aria-label="道具">'+Object.keys(ITEMS).map(k=>{
    const on=itemUsable(k); const act=(k==='adren'&&b.adren)||(k==='shield'&&b.shield);
    return '<button class="it'+(act?' active':'')+'" data-act="item" data-k="'+k+'" '+(on?'':'disabled')+' title="'+ITEMS[k].d+'"><span>'+ITEMS[k].n+'</span><b>'+S.items[k]+'</b></button>';
  }).join('')+'</div>';
}
const mmss = s => Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
V.battle = () => {
  const b=ui.b;
  if(b.mode!=='battle') return quizView(b);
  const e=ENEMIES[b.enemy];
  const isSide = b.node && b.node.indexOf('SQ:')===0;
  if(b.st==='win'){
    const r=b.reward;
    const more = isSide && !sqDone(SQ[b.node.split(':')[1]]);
    const acc=b.answered?Math.round(b.correct/b.answered*100):0;
    return '<main class="screen narrow result win-scr">'+spr(e.sp,6,'fade')+'<h2>勝利</h2><p class="lore">'+esc(e.defeat)+'</p>'+
      '<ul class="loot"><li>經驗值 +'+r.xp+'</li><li>ATP +'+r.atp+'</li>'+(r.up?'<li class="up">升級！現在是 LV '+S.lv+'，HP 上限 '+maxHP()+'</li>':'')+(b.replay?'<li class="note">重玩戰鬥的獎勵減半</li>':'')+'</ul>'+
      '<dl class="bstats"><div><dt>答對率</dt><dd>'+acc+'%</dd></div><div><dt>最高連答</dt><dd>'+(b.maxCombo||0)+'</dd></div><div><dt>會心一擊</dt><dd>'+(b.crits||0)+'</dd></div><div><dt>受到傷害</dt><dd>'+b.dmgTaken+'</dd></div><div><dt>用時</dt><dd>'+mmss(b.secs||0)+'</dd></div></dl>'+
      '<p class="acc">本場作答 '+b.answered+' 題，答對 '+b.correct+' 題</p>'+
      '<button class="btn primary" data-act="leaveBattle">'+(more?'繼續任務':'返回地圖')+'</button></main>';
  }
  if(b.st==='lose'){
    return '<main class="screen narrow result lose-scr"><h2>血氧歸零</h2><p class="lore">你眼前一黑。小粒咬緊牙關，把你一路拖回下視丘神殿。</p>'+
      '<p>HP 已回滿。答錯的題目已記進記憶迴廊，隔幾題就會再出現。</p><div class="row"><button class="btn primary" data-act="retry">再戰一次</button><button class="btn ghost" data-act="leaveBattle">返回地圖</button></div></main>';
  }
  if(b.st==='fail'){
    return '<main class="screen narrow result lose-scr"><h2>挑戰失敗</h2><p class="lore">'+esc(e.n)+'的規則是「'+RULES[b.rule].n+'」：'+RULES[b.rule].d+'。</p>'+
      '<p>不扣 HP，可以馬上再挑戰。答錯的題目已記進記憶迴廊。</p><div class="row"><button class="btn primary" data-act="retry">再挑戰一次</button><button class="btn ghost" data-act="leaveBattle">返回地圖</button></div></main>';
  }
  const ep=Math.round(b.ehp/b.emax*100);
  const rule = b.rule ? '<p class="rulebox"><b>'+RULES[b.rule].n+'</b>'+RULES[b.rule].d+'</p>' : '';
  const nextCrit = 3 - (b.combo%3);
  return '<main class="screen two battle-scr" style="--cc:'+nodeColor(b.node)+'"><aside class="side">'+hud(true)+
    '<section class="foe'+(e.boss?' boss':'')+'"><div class="foe-art'+(b.st==='fb'&&b.ok?' hit':'')+'">'+spr(e.sp,6)+'</div>'+
    '<div class="foe-info"><p class="foe-name">'+(e.boss?'<span class="crown">首領</span>':e.elite?'<span class="crown">菁英</span>':'')+esc(e.n)+'</p>'+
    '<div class="bar ehp"><i style="width:'+ep+'%"></i><b>'+b.ehp+'／'+b.emax+'</b></div>'+
    '<p class="status">'+(b.adren?'<span class="st a">腎上腺素</span>':'')+(b.shield?'<span class="st s">護盾</span>':'')+(b.combo>=2?'<span class="st c">連答 '+b.combo+'</span>':'')+'</p>'+
    '<p class="finfo"><span>出題：'+esc(poolName(e.pool))+'</span><span>每次答錯 −'+e.atk+' HP</span><span>再答對 '+nextCrit+' 題觸發會心</span></p></div></section>'+rule+
    (b.log?'<p class="log'+(b.st==='fb'&&!b.ok?' ouch':'')+'">'+esc(b.log)+'</p>':'')+
    (b.st==='q'?itemBar(b):'')+
    '<div class="row hide-narrow"><button class="btn ghost small" data-act="flee">撤退</button></div></aside>'+
    '<div class="main">'+questionBlock(b)+'<div class="row show-narrow"><button class="btn ghost small" data-act="flee">撤退</button></div></div></main>';
};
function quizView(b){
  if(b.st==='done'){
    const pct=b.answered?Math.round(b.correct/b.answered*100):0;
    const hist=b.hist||[], wH=hist.filter(h=>!h.ok), rH=hist.filter(h=>h.ok);
    const item=(h,open)=>{ const q=QBY[h.id]; return '<li class="rv '+(h.ok?'ok':'ng')+'"><details'+(open?' open':'')+'><summary>'+esc(q.q)+'<small>'+TOPICS[q.t]+(q.k?'・'+hotTag(q):'')+'</small></summary>'+
      (q.fig?'<div class="figbox">'+figSVG(q.fig)+'</div>':'')+
      (h.ok?'':'<p class="pick ng"><b>你選</b><span>'+esc(q.o[h.pick])+'</span></p>')+'<p class="pick ok"><b>正解</b><span>'+esc(q.o[q.a])+'</span></p>'+
      '<p class="exp-h">解析</p><p class="exp">'+esc(q.e)+'</p><p class="exp-src">'+esc(q.s)+'</p></details></li>'; };
    const miss=wH.map(h=>item(h,true)).join('');
    const rights=rH.length?'<details class="rightall"><summary>答對的題目・'+rH.length+' 題（點開看解析）</summary><ul class="rightlist">'+rH.map(h=>item(h,false)).join('')+'</ul></details>':'';
    return '<main class="screen narrow result"><h2>'+esc(b.title)+'・結算</h2><p class="score"><b>'+b.correct+'</b>／'+b.answered+'<small>答對率 '+pct+'%</small></p>'+
      (b.mode==='survival'?'<p>'+(b.best?'新紀錄！':'')+'最佳紀錄：答對 '+S.st.survBest+' 題</p>':'')+
      (b.mode==='review'?'<p>答對的題目已移出記憶迴廊，剩下 '+S.wrong.length+' 題。</p>':'')+
      (miss?'<h3>答錯的題目・'+wH.length+' 題</h3><ul class="misslist">'+miss+'</ul>':'<p>全部答對。</p>')+rights+
      (wH.length&&b.mode!=='review'?'<div class="row"><button class="btn" data-act="redoWrong">把這 '+wH.length+' 題錯題再做一次</button></div>':'')+
      '<div class="row">'+(b.mode==='review'?'<button class="btn primary" data-act="review">回記憶迴廊</button>':b.focus?'<button class="btn primary" data-act="focus">回考試重點</button>':'<button class="btn primary" data-act="againPractice">再來一輪</button>')+
      '<button class="btn ghost" data-act="title">標題畫面</button></div></main>';
  }
  const prog = b.mode==='survival'
    ? '<p class="qprog"><span class="lives" aria-label="剩餘 '+b.lives+' 條命">'+'♥'.repeat(Math.max(0,b.lives))+'<i>'+'♥'.repeat(Math.max(0,3-b.lives))+'</i></span><span>答對 '+b.correct+'</span><span>最佳 '+S.st.survBest+'</span></p>'
    : '<p class="qprog"><b>'+(b.idx+1)+'</b>／'+b.list.length+'<span>答對 '+b.correct+'</span>'+(b.combo>=2?'<span class="cmb">連答 '+b.combo+'</span>':'')+'</p><div class="bar xp"><i style="width:'+Math.round(b.idx/b.list.length*100)+'%"></i></div>';
  const quit = b.mode==='review' ? '<button class="btn ghost small" data-act="review">結束</button>' : '<button class="btn ghost small" data-act="endQuiz">結束並結算</button>';
  return '<main class="screen narrow battle-scr quiz">'+
    '<header class="qhead"><p class="eyebrow">'+esc(b.title)+'</p>'+prog+'</header>'+
    questionBlock(b)+(b.st==='q'?'<div class="row">'+quit+'</div>':'')+'</main>';
}
V.shop = () => {
  const rows=Object.keys(ITEMS).map(k=>{const it=ITEMS[k];
    return '<li><div><p class="in">'+it.n+'<small>持有 '+S.items[k]+'</small></p><p class="id">'+it.d+'</p></div><button class="btn small" data-act="buy" data-k="'+k+'" '+(S.atp>=it.price?'':'disabled')+'>'+it.price+' ATP</button></li>';}).join('');
  return '<main class="screen two shop-scr"><aside class="side">'+hud()+'</aside><div class="main"><section class="win"><div class="shopkeep">'+spr('mito',5)+'<p>「歡迎光臨！一分錢一分貨，一個 ATP 一份力。」</p></div>'+
    '<ul class="shoplist">'+rows+'<li><div><p class="in">在小粒旁邊休息</p><p class="id">HP 回滿</p></div><button class="btn small" data-act="rest" '+(S.atp>=REST_COST&&S.hp<maxHP()?'':'disabled')+'>'+REST_COST+' ATP</button></li></ul>'+
    '<button class="btn primary" data-act="leaveShop">離開商店</button></section></div></main>';
};
V.practice = () => {
  const groups=pTabs.map(p=>{
    const tps=PARTS[p].topics.map(t=>{const on=ui.topics.indexOf(t)>=0; const n=Q.filter(q=>q.t===t).length; const h=Q.filter(q=>q.t===t&&q.k).length;
      return '<button class="tog'+(on?' on':'')+'" data-act="togTopic" data-t="'+t+'" aria-pressed="'+on+'">'+TOPICS[t]+'<small>'+n+' 題'+(h?'・重點 '+h:'')+'・'+TOPIC_DATE[t]+'</small></button>';}).join('');
    return '<div class="grp"><p class="grp-h">'+esc(PARTS[p].n)+'<button class="btn small ghost" data-act="grp" data-g="'+p+'">只選這部</button></p><div class="togs">'+tps+'</div></div>';
  }).join('');
  const modes=[['normal','一般練習','不扣血、不計時'],['survival','生存模式','3 條命，答錯扣一條，看你能撐多久']].map(m=>'<button class="tog'+(ui.pmode===m[0]?' on':'')+'" data-act="setPMode" data-m="'+m[0]+'" aria-pressed="'+(ui.pmode===m[0])+'">'+m[1]+'<small>'+m[2]+'</small></button>').join('');
  const cnt=[10,20,50,'all'].map(n=>'<button class="tog'+(ui.count===n?' on':'')+'" data-act="setCount" data-n="'+n+'" aria-pressed="'+(ui.count===n)+'">'+(n==='all'?'全部':n+' 題')+'</button>').join('');
  const pool=practicePool();
  const srcs=[['all','全部題目'],['exam','只出國考原題'],['hot','只出老師點名重點']].map(s=>'<button class="tog'+(ui.src===s[0]?' on':'')+'" data-act="setSrc" data-s="'+s[0]+'" aria-pressed="'+(ui.src===s[0])+'">'+s[1]+'</button>').join('');
  return '<main class="screen narrow"><section class="win"><p class="eyebrow">自由練習</p><h2>試煉塔</h2><p>優先出你還沒做過的題目；答錯的題目會在隔 5～8 題後再出現，最近 30 題盡量不重複。生存模式最佳紀錄：答對 '+S.st.survBest+' 題。</p>'+
    '<h3>模式</h3><div class="togs">'+modes+'</div>'+
    '<h3>主題</h3><div class="row"><button class="btn small ghost" data-act="grp" data-g="all">全部主題</button></div>'+groups+
    (ui.pmode==='survival'?'':'<h3>題數</h3><div class="togs">'+cnt+'</div>')+
    '<h3>題目來源</h3><div class="togs">'+srcs+'</div>'+
    '<p class="note">符合條件：'+pool.length+' 題</p>'+
    '<div class="row"><button class="btn primary" data-act="startPractice" '+(pool.length?'':'disabled')+'>開始</button><button class="btn ghost" data-act="title">返回</button></div></section></main>';
};
V.review = () => {
  const by={}; S.wrong.forEach(id=>{const q=QBY[id]; if(!q) return; (by[q.t]=by[q.t]||[]).push(q);});
  const list=Object.keys(TOPICS).filter(t=>by[t]).map(t=>'<h3>'+TOPICS[t]+'・'+by[t].length+' 題</h3><ul class="rlist">'+by[t].map(q=>{const st=S.qs[q.id]||{c:0,w:0};
    return '<li><details><summary>'+esc(q.q)+'<small>錯 '+st.w+' 次・對 '+st.c+' 次</small></summary><p class="ans">正解：'+esc(q.o[q.a])+'</p><p class="exp">'+esc(q.e)+'</p><p class="src">'+esc(q.s)+'</p></details></li>';}).join('')+'</ul>').join('');
  return '<main class="screen narrow"><section class="win"><p class="eyebrow">錯題本</p><h2>記憶迴廊</h2>'+
    '<p>答錯的題目會留在這裡。複習時答對一次，就會移出迴廊。</p>'+
    (S.wrong.length?'<div class="row"><button class="btn primary" data-act="startReview">開始複習（最多 20 題）</button><button class="btn ghost small" data-act="clearWrong">清空</button></div>'+list
      :'<p class="empty">目前沒有錯題。去冒險或到試煉塔刷題吧，答錯的題目會自動收進來。</p>')+
    '<div class="row">'+backBtn()+'</div></section></main>';
};
V.stats = () => {
  let tot=0,seen=0,cor=0,ans=0;
  const body=pTabs.map(p=>{
    const rows=PARTS[p].topics.map(t=>{const qs=Q.filter(q=>q.t===t); let s=0,c=0,a=0;
      qs.forEach(q=>{const st=S.qs[q.id]; if(st){s++; c+=st.c; a+=st.c+st.w;}});
      tot+=qs.length; seen+=s; cor+=c; ans+=a;
      const pc=Math.round(s/qs.length*100);
      return '<li><p class="sn">'+TOPICS[t]+'<small>講義 '+TOPIC_DATE[t]+'</small></p><div class="bar cov"><i style="width:'+pc+'%"></i><b>'+s+'／'+qs.length+'</b></div><p class="sr">答對率 '+(a?Math.round(c/a*100)+'%':'—')+'</p></li>';}).join('');
    return '<h3>'+esc(PARTS[p].n)+'</h3><ul class="stats">'+rows+'</ul>';
  }).join('');
  return '<main class="screen narrow"><section class="win"><p class="eyebrow">題庫圖鑑</p><h2>作答進度</h2>'+
    '<p class="big"><b>'+seen+'</b>／'+tot+' 題已作答・總答對率 '+(ans?Math.round(cor/ans*100)+'%':'—')+'</p>'+body+
    '<p class="note">國考原題 '+Q.filter(isExam).length+' 題、老師點名重點 '+Q.filter(isHot).length+' 題，可在試煉塔篩選。最長連續答對：'+S.st.bestCombo+' 題。</p>'+
    '<div class="row"><button class="btn ghost" data-act="title">返回</button></div></section></main>';
};
V.quests = () => {
  const tab=ui.qtab||'main';
  let body='';
  if(tab==='main'){
    body=pTabs.map(p=>'<h3>'+esc(PARTS[p].n)+'</h3><ol class="qlog">'+partChapters(+p).map(ci=>{
      const c=CHAPTERS[ci];
      const un=chapterUnlocked(ci), dn=chapterDone(ci);
      const nxt=c.nodes.findIndex((n,i)=>!S.done[nodeKey(c.id,i)]);
      const total=c.nodes.length, got=c.nodes.filter((n,i)=>S.done[nodeKey(c.id,i)]).length;
      const obj= dn?'已完成':!un?'完成前一章後開放':'目前目標：'+esc(c.nodes[nxt].label);
      return '<li class="ql'+(dn?' done':'')+(un?'':' lock')+'" style="--cc:'+c.color+'"><div><p class="ql-t">'+c.title+'・'+(un?c.name:'？？？')+'</p>'+
        '<p class="ql-o">'+obj+'</p><div class="bar cov"><i style="width:'+Math.round(got/total*100)+'%"></i><b>'+got+'／'+total+'</b></div></div>'+
        (un?'<button class="btn small" data-act="gotoCh" data-c="'+c.id+'">'+(dn?'查看':'前往')+'</button>':'')+'</li>';
    }).join('')+'</ol>').join('');
  } else {
    body='<p class="note">第一部：完成 10 個以上支線，終章會迎來真結局（目前 '+sidesDone(1)+'／'+sidesOf(1).length+'）。第二部：完成 8 個以上支線（目前 '+sidesDone(2)+'／'+sidesOf(2).length+'）。第三部：完成 8 個以上支線（目前 '+sidesDone(3)+'／'+sidesOf(3).length+'）。</p>'+
      CHAPTERS.map(c=>{const ss=SIDES.filter(s=>s.ch===c.id); if(!ss.length) return '';
        return '<h3>'+esc(PARTS[c.part||1].n)+'・'+c.title+'・'+(chapterUnlocked(chapterIdx(c.id))?c.name:'？？？')+'</h3><ul class="sqlist">'+ss.map(sideCard).join('')+'</ul>';}).join('');
  }
  return '<main class="screen mid"><section class="win"><p class="eyebrow">任務日誌</p><h2>任務</h2>'+
    '<div class="seg" role="tablist"><button class="tog'+(tab==='main'?' on':'')+'" role="tab" aria-selected="'+(tab==='main')+'" data-act="qtab" data-t="main">主線</button>'+
    '<button class="tog'+(tab==='side'?' on':'')+'" role="tab" aria-selected="'+(tab==='side')+'" data-act="qtab" data-t="side">支線 '+sidesDone()+'／'+SIDES.length+'</button></div>'+
    body+'<div class="row">'+backBtn()+'</div></section></main>';
};
V.ach = () => {
  const n=Object.keys(S.ach).length;
  const cards=ACH.map(a=>{
    const got=!!S.ach[a.id]; const hidden=a.h&&!got;
    let prog='';
    if(a.p && !got){ const p=a.p(); prog='<div class="bar cov sm"><i style="width:'+Math.min(100,Math.round(p[0]/p[1]*100))+'%"></i><b>'+Math.min(p[0],p[1])+'／'+p[1]+'</b></div>'; }
    return '<li class="ac'+(got?' got':'')+'"><span class="medal" aria-hidden="true">'+(got?'★':hidden?'?':'☆')+'</span><div><p class="ac-n">'+(hidden?'隱藏成就':esc(a.n))+'</p><p class="ac-d">'+(hidden?'達成條件尚未揭曉':esc(a.d))+'</p>'+prog+'</div></li>';
  }).join('');
  return '<main class="screen wide-scr"><section class="win"><p class="eyebrow">成就</p><h2>成就 '+n+'／'+ACH.length+'</h2><p>每解鎖一個成就獲得 10 ATP。</p>'+
    '<div class="bar cov"><i style="width:'+Math.round(n/ACH.length*100)+'%"></i><b>'+n+'／'+ACH.length+'</b></div>'+
    '<ul class="achs">'+cards+'</ul><div class="row">'+backBtn()+'</div></section></main>';
};
const FXINFO = [
  ['答對','傷害數字從敵人身上浮起、綠色粒子、背景脈衝、清脆的兩音'],
  ['會心一擊（每連答 3 題）','金色放大數字、更多粒子與光環'],
  ['答錯','紅色閃光、畫面震動、題目色差抖動，HP 條旁浮出扣血數字'],
  ['首領登場','警告橫條 → 首領名稱 → 出題範圍的登場時間軸，配低頻音效'],
  ['首領進入第二階段','金色閃光與敵方面板震動'],
  ['勝利','「勝利」印章蓋下、粒子爆發；升級時金色光柱'],
  ['購買道具','道具名稱從按鈕飛進背包（FLIP 動畫），ATP 數字滾動'],
  ['劇情對話','打字機逐字顯示，點一下直接顯示整句'],
  ['背景','完整特效下以 WebGL 繪製六角格、霧與掃描光；第二部加上心電圖軌跡，第三部有漂流的荷爾蒙光點。半解析度約 30 fps，切到別的分頁會暫停；不支援時自動改用 CSS 背景'],
];
V.settings = () => '<main class="screen narrow"><section class="win"><p class="eyebrow">設定</p><h2>設定與存檔</h2>'+
  '<label class="field" for="nameInput">角色名字</label><input id="nameInput" maxlength="10" value="'+esc(S.name)+'" autocomplete="off">'+
  '<div class="row"><button class="btn" data-act="setName">'+(S.started?'儲存名字':'以這個名字開始冒險')+'</button></div>'+
  '<h3>特效與音效</h3><p class="note">特效只影響畫面，不影響出題與數值。'+(FX.reduce?'系統已開啟「減少動態效果」，最高為精簡。':'')+'</p>'+
  '<div class="togs">'+[[0,'關閉','最省電'],[1,'精簡','數字、震動、打字機'],[2,'完整','粒子、光效、WebGL 背景']].map(o=>'<button class="tog'+(OPT.fx===o[0]?' on':'')+'" data-act="setFx" data-v="'+o[0]+'" aria-pressed="'+(OPT.fx===o[0])+'"'+(FX.reduce&&o[0]===2?' disabled':'')+'>'+o[1]+'<small>'+o[2]+'</small></button>').join('')+'</div>'+
  '<div class="togs"><button class="tog'+(OPT.snd?' on':'')+'" data-act="setSnd" aria-pressed="'+!!OPT.snd+'">音效'+(OPT.snd?'：開':'：關')+'<small>程序化合成，不需下載</small></button>'+
  '<button class="tog'+(OPT.tw?' on':'')+'" data-act="setTw" aria-pressed="'+!!OPT.tw+'">打字機'+(OPT.tw?'：開':'：關')+'<small>劇情逐字顯示</small></button></div>'+
  '<p class="note">背景音樂用右下角的音符按鈕開關、調音量與選曲。</p>'+
  '<details class="fxinfo"><summary>每個事件會出現哪些特效</summary><dl>'+FXINFO.map(r=>'<dt>'+r[0]+'</dt><dd>'+r[1]+'</dd>').join('')+'</dl></details>'+
  '<h3>存檔</h3><p class="note">進度會自動存在這個瀏覽器裡。要換電腦或手機，先在這裡匯出存檔代碼，到另一台裝置貼上即可。</p>'+
  '<div class="row"><button class="btn" data-act="exportSave">匯出存檔代碼</button></div>'+
  (ui.exp?'<label class="field" for="exportBox">存檔代碼</label><textarea id="exportBox" rows="4" readonly>'+esc(ui.exp)+'</textarea><div class="row"><button class="btn small" data-act="copyExport">複製代碼</button></div>':'')+
  '<label class="field" for="importBox">匯入存檔代碼</label><textarea id="importBox" rows="3" placeholder="把存檔代碼貼在這裡"></textarea>'+
  '<div class="row"><button class="btn" data-act="importSave">載入存檔</button></div>'+
  '<h3>清除</h3><div class="row"><button class="btn danger" data-act="resetAll">清除所有資料</button><button class="btn ghost" data-act="title">返回</button></div></section></main>';

// 研究室
function slider(k,label,min,max,step,unit){
  const v=ui.lv[k];
  return '<label class="sl"><span class="sl-n">'+label+'</span><input type="range" data-lab="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" aria-label="'+esc(label)+'"><b data-labv="'+k+'">'+v+'</b><small>'+unit+'</small></label>';
}
function presetBtns(list){ return '<div class="togs">'+list.map(p=>'<button class="tog small" data-act="labSet" data-k="preset" data-v="'+p[0]+'">'+p[1]+'</button>').join('')+'</div>'; }
// ── 研究室（第三部）：酸鹼判讀器、逆流倍增、月經週期、內分泌軸診斷、鈣磷調控 ──
const phOf=(c,h)=>6.1+Math.log10(h/(0.03*c));
function abgRead(c,h){
  const p=phOf(c,h), lowH=h<22, hiH=h>26, lowC=c<35, hiC=c>45;
  if(p<7.35){ if(lowH&&hiC) return ['混合性酸中毒','CO₂ 高、HCO₃⁻ 低，兩邊都往酸走']; if(lowH) return ['代謝性酸中毒',lowC?'PaCO₂ 下降：呼吸代償中':'PaCO₂ 尚未下降：未代償']; return ['呼吸性酸中毒',hiH?'HCO₃⁻ 上升：腎臟代償中':'HCO₃⁻ 尚未上升：急性、未代償']; }
  if(p>7.45){ if(hiH&&lowC) return ['混合性鹼中毒','CO₂ 低、HCO₃⁻ 高，兩邊都往鹼走']; if(hiH) return ['代謝性鹼中毒',hiC?'PaCO₂ 上升：呼吸代償中':'PaCO₂ 尚未上升：未代償']; return ['呼吸性鹼中毒',lowH?'HCO₃⁻ 下降：腎臟代償中':'HCO₃⁻ 尚未下降：急性、未代償']; }
  if((lowH&&lowC)||(hiH&&hiC)) return ['pH 正常但兩項都異常','可能是代償完全，也可能是兩種異常互相抵銷，要看病史'];
  return ['正常範圍','pH 7.35–7.45、PaCO₂ 35–45、HCO₃⁻ 22–26'];
}
function abgSVG(c,h){
  const W=320,H=220,x0=36,y0=10,w=272,hh=172, X=p=>x0+(Math.max(6.9,Math.min(7.8,p))-6.9)/0.9*w, Y=b=>y0+hh-Math.min(50,b)/50*hh;
  let g='<rect x="'+x0+'" y="'+y0+'" width="'+w+'" height="'+hh+'" class="fg-bg"/>';
  [0,10,20,30,40,50].forEach(b=>{g+='<line x1="'+x0+'" x2="'+(x0+w)+'" y1="'+Y(b)+'" y2="'+Y(b)+'" class="fg-grid"/><text x="'+(x0-4)+'" y="'+(Y(b)+4)+'" class="fg-t" text-anchor="end">'+b+'</text>';});
  [7.0,7.2,7.4,7.6,7.8].forEach(p=>{g+='<text x="'+X(p)+'" y="'+(y0+hh+13)+'" class="fg-t" text-anchor="middle">'+p.toFixed(1)+'</text>';});
  g+='<rect x="'+X(7.35)+'" y="'+Y(26)+'" width="'+(X(7.45)-X(7.35))+'" height="'+(Y(22)-Y(26))+'" class="ab-ok"/>';
  [20,40,60,80].forEach(k=>{const pts=[];let last=null;for(let p=6.9;p<=7.801;p+=0.02){const b=0.03*k*Math.pow(10,p-6.1);if(b<=50){last=[X(p),Y(b)];pts.push(last);}}
    g+='<polyline points="'+pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')+'" class="ab-iso'+(k===40?' n':'')+'"/><text x="'+Math.min(last[0]-2,x0+w-3).toFixed(1)+'" y="'+(last[1]+11).toFixed(1)+'" class="fg-t" text-anchor="end">'+k+'</text>';});
  g+='<circle cx="'+X(phOf(c,h)).toFixed(1)+'" cy="'+Y(h).toFixed(1)+'" r="6" class="ab-dot"/>';
  g+='<text x="'+(x0+w)+'" y="'+(y0+hh+27)+'" class="fg-t" text-anchor="end">pH（曲線：PaCO₂ 20／40／60／80 mmHg）</text><text x="'+(x0+4)+'" y="'+(y0+11)+'" class="fg-t">HCO₃⁻ mEq/L</text>';
  return svg(W,H,g,'酸鹼圖');
}
function ccmState(n){
  let D=Array(6).fill(300),I=D.slice(),A=D.slice();
  for(let k=1;k<=n;k++){
    if(k%2){ for(let i=0;i<6;i++){const m=(A[i]+I[i])/2; I[i]=Math.min(1200,Math.round(m+100)); A[i]=Math.round(m-100); D[i]=I[i];} }
    else { const bot=D[5]; A=A.slice(1).concat([bot]); D=[300].concat(D.slice(0,5)); }
  }
  return {D:D,I:I,A:A};
}
const osmCol=o=>{const k=Math.max(0,Math.min(1,(o-50)/1150)); return 'rgb('+Math.round(40+190*k)+','+Math.round(90-20*k)+','+Math.round(150-90*k)+')';};
const urineOsm=(st,adh)=>Math.round(60+(st.I[5]-60)*adh/100);
function ccmSVG(n,adh){
  const st=ccmState(n), W=320,H=236; let g='';
  const col=(x,arr,name,w)=>{g+='<text x="'+(x+w/2)+'" y="12" class="fg-t" text-anchor="middle">'+name+'</text>'; arr.forEach((v,i)=>{g+='<rect x="'+x+'" y="'+(18+i*32)+'" width="'+w+'" height="30" fill="'+osmCol(v)+'"/><text x="'+(x+w/2)+'" y="'+(37+i*32)+'" class="cc-n" text-anchor="middle">'+v+'</text>';});};
  col(8,st.D,'下行支 ↓',56); col(72,st.I,'髓質間質',64); col(144,st.A,'上行支 ↑',56);
  const u=urineOsm(st,adh), cd=st.I.map((v,i)=>Math.round(100+(v-100)*adh/100)); if(!n) for(let i=0;i<6;i++) cd[i]=Math.round(100+200*adh/100);
  cd[5]=u; col(232,cd,'集尿管 ↓',70);
  g+='<path d="M36,212 Q36,224 104,224 Q172,224 172,212" class="cc-loop"/><text x="267" y="224" class="fg-t" text-anchor="middle">尿液約 '+u+'</text>';
  return svg(W,H,g,'逆流倍增示意');
}
const gs=(d,c,w)=>Math.exp(-Math.pow((d-c)/w,2));
const MENS={
  lh:d=>0.13+0.84*gs(d,14,0.95), fsh:d=>0.2+0.1*gs(d,3,3)+0.28*gs(d,14,1.1), e2:d=>0.07+0.74*gs(d,12.6,2.3)+0.4*gs(d,21.5,3.3), p4:d=>0.04+0.86*gs(d,21.5,3.5)};
const MN={lh:'LH',fsh:'FSH',e2:'動情素 E₂',p4:'黃體素'};
function mensSVG(day,hl){
  const W=320,H=hl?170:214,x0=8,w=304,y0=10,h=130,X=d=>x0+(d-1)/27*w,Y=v=>y0+h-v*h;
  let g='<rect x="'+x0+'" y="'+y0+'" width="'+w+'" height="'+h+'" class="fg-bg"/><line x1="'+X(14)+'" x2="'+X(14)+'" y1="'+y0+'" y2="'+(y0+h)+'" class="cy-ev"/><text x="'+(X(14)+4)+'" y="'+(y0+h-5)+'" class="fg-t">排卵</text>';
  Object.keys(MENS).forEach(k=>{const pts=[];for(let d=1;d<=28.01;d+=0.25)pts.push(X(d).toFixed(1)+','+Y(MENS[k](d)).toFixed(1)); g+='<polyline points="'+pts.join(' ')+'" class="mn '+(hl?(hl===k?'hl':'dim'):k)+'"/>';});
  if(hl){let bd=1,bv=0;for(let d=1;d<=28;d+=0.25){const v=MENS[hl](d);if(v>bv){bv=v;bd=d;}} g+='<text x="'+(X(bd)+9)+'" y="'+(Y(bv)+12)+'" class="fg-t vec">甲</text>';}
  [1,7,14,21,28].forEach(d=>{g+='<text x="'+X(d)+'" y="'+(y0+h+13)+'" class="fg-t" text-anchor="'+(d===1?'start':d===28?'end':'middle')+'">'+d+'</text>';});
  if(!hl){ const th=d=>d<5?1-0.8*(d-1)/4:d<14?0.2+0.55*(d-5)/9:d<25?0.75+0.25*(d-14)/11:1-0.12*(d-25)/3; const yb=208;
    let p='M'+X(1)+','+yb; for(let d=1;d<=28.01;d+=0.5)p+=' L'+X(d).toFixed(1)+','+(yb-th(d)*36).toFixed(1); g+='<path d="'+p+' L'+X(28)+','+yb+' Z" class="mn-endo"/><text x="'+(x0+4)+'" y="'+(yb-40)+'" class="fg-t">子宮內膜厚度</text>';
    g+='<line x1="'+X(day)+'" x2="'+X(day)+'" y1="'+y0+'" y2="'+yb+'" class="cy-cur"/>'; }
  return svg(W,H,g,'月經週期激素變化');
}
function mensPhase(d){
  if(d<=5) return ['月經期・濾泡期早期','前一個黃體退化，E₂ 與黃體素低，內膜剝落。負回饋減弱，FSH 略升，一批濾泡開始發育。'];
  if(d<=11) return ['濾泡期・內膜增生期','優勢濾泡長大，E₂ 逐漸上升，內膜增厚。這時 E₂ 對上游主要是負回饋。'];
  if(d<=13) return ['排卵前','E₂ 夠高並維持一段時間，回饋由負轉正，LH 準備衝高。'];
  if(d<=15) return ['LH surge 與排卵','LH 高峰觸發排卵，FSH 也有較小的上升。次級卵母細胞停在第二次減數分裂中期。'];
  if(d<=25) return ['黃體期・內膜分泌期','黃體分泌黃體素與 E₂，腺體開始分泌，內膜準備著床。若受精，hCG 會維持黃體。'];
  return ['黃體退化','沒有 hCG，黃體退化，黃體素與 E₂ 下降，下一次月經將來。'];
}
const AXES={hpt:['甲狀腺軸',['TRH','下視丘'],['TSH','前葉'],['T₃／T₄','甲狀腺']],hpa:['腎上腺軸',['CRH','下視丘'],['ACTH','前葉'],['皮質醇','腎上腺皮質']],hpg:['性腺軸',['GnRH','下視丘'],['LH／FSH','前葉'],['性激素','性腺']]};
const LES={
  n:['正常',[0,0,0],'三層互相制衡。',{hpt:'—',hpa:'—',hpg:'—'}],
  p1:['腺體本身壞了（原發性低下）',[1,1,-1],'下游做不出來，負回饋減少，上游拚命喊。',{hpt:'缺碘、甲狀腺破壞',hpa:'Addison’s disease（ACTH 高，皮膚變黑）',hpg:'睪丸或卵巢衰竭、停經'}],
  p2:['腦下垂體壞了（次發性低下）',[1,-1,-1],'中間斷了：垂體激素低，下游跟著低；上游的負回饋減少。',{hpt:'垂體功能低下',hpa:'垂體功能低下（皮膚不會變黑）',hpg:'低促性腺性腺功能低下'}],
  p3:['下視丘壞了（三發性低下）',[-1,-1,-1],'源頭水龍頭關掉，三層都低。',{hpt:'下視丘病變',hpa:'下視丘病變',hpg:'GnRH 缺乏'}],
  h1:['腺體自主亢進',[-1,-1,1],'腺體自己做太多，負回饋把上游壓低。',{hpt:'毒性腺瘤',hpa:'腎上腺皮質腺瘤（Cushing 症候群）',hpg:'Leydig 細胞瘤（周邊性性早熟）'}],
  h2:['垂體腺瘤分泌過多',[-1,1,1],'中層和下層都高，只有最上層被壓低。',{hpt:'TSH 腺瘤（少見）',hpa:'Cushing’s disease（ACTH 腺瘤）',hpg:'促性腺激素腺瘤（少見）'}],
  ex:['長期服用外來激素',[-1,-1,1],'血中激素作用高，但自己的腺體被抑制而萎縮，突然停藥會不足。',{hpt:'甲狀腺素過量',hpa:'長期使用糖皮質激素',hpg:'使用合成代謝類固醇'}],
  ab:['抗體刺激受體',[-1,-1,1],'抗體 TSI 取代 TSH 一直刺激，TSH 反而低。',{hpt:'Graves’ disease'}]};
const arw=v=>v>0?'↑':v<0?'↓':'—', acl=v=>v>0?'up':v<0?'dn':'eq';
function axisSVG(ax,les){
  const A=AXES[ax], L=LES[les][1]; let g='';
  [0,1,2].forEach(i=>{const y=10+i*66, n=A[i+1]; g+='<rect x="90" y="'+y+'" width="140" height="42" rx="6" class="ax '+acl(L[i])+'"/><text x="160" y="'+(y+17)+'" class="fg-t" text-anchor="middle">'+n[1]+'</text><text x="160" y="'+(y+34)+'" class="ax-n" text-anchor="middle">'+n[0]+' '+arw(L[i])+'</text>';
    if(i<2) g+='<line x1="160" x2="160" y1="'+(y+43)+'" y2="'+(y+60)+'" class="fg-arr out"/><polygon points="155,'+(y+58)+' 165,'+(y+58)+' 160,'+(y+65)+'" class="fg-ah out"/>';});
  g+='<path d="M232,163 H282 V31 H236 M282,97 H236" class="ax-fb'+(L[2]>0?' strong':L[2]<0?' weak':'')+'"/><text x="286" y="100" class="fg-t">負</text><text x="286" y="113" class="fg-t">回</text><text x="286" y="126" class="fg-t">饋</text>';
  return svg(320,192,g,'內分泌軸');
}
const CAPS={
  n:['正常',[0,0,0,0,0,0],'三個器官進出平衡。','少量淨吸收','拆與蓋平衡','大部分再吸收'],
  lo:['血鈣偏低（急性反應）',[-1,0,1,1,0,-1],'PTH 上升把血鈣拉回來，同時排磷避免結晶。','維生素 D 活化後吸收↑','破骨細胞活性↑，釋放鈣磷','鈣再吸收↑、排磷↑'],
  hi:['血鈣偏高（急性反應）',[1,0,-1,-1,0,1],'PTH 停下，降鈣素上升（人體中作用較小）。','吸收↓','骨吸收↓','排鈣↑'],
  ckd:['慢性腎臟病',[-1,1,1,-1,1,0],'磷排不掉、1α-羥化不足，造成續發性副甲狀腺亢進。','活性維生素 D 少，鈣吸收↓','被 PTH 拆，骨病變','排磷↓、活化維生素 D↓'],
  vd:['維生素 D 缺乏',[-1,-1,1,-1,-1,0],'鈣磷都吸收不足；PTH 代償又再排磷，骨頭礦化不良。','鈣、磷吸收都↓','礦化不良、變軟','留鈣、排磷↑'],
  hp:['原發性副甲狀腺亢進',[1,-1,1,1,0,1],'PTH 不受控：高血鈣、低血磷。','吸收↑','骨吸收↑，骨質流失','排磷↑；濾過鈣太多，尿鈣也上升'],
  dx:['維生素 D 過量',[1,1,-1,1,1,1],'鈣磷都高，PTH 被壓低，要小心鈣磷沉積。','鈣、磷吸收都↑','釋放鈣磷↑','排鈣↑']};
const CAPN=['血鈣','血磷','PTH','活性維生素 D','FGF23','降鈣素'];
const segBtns=(k,list,cur)=>'<div class="togs">'+list.map(o=>'<button class="tog small'+(cur===o[0]?' on':'')+'" data-act="labSet" data-k="'+k+'" data-v="'+o[0]+'">'+o[1]+'</button>').join('')+'</div>';
const LAB3={
  abg:{ctl:v=>slider('co2','PaCO₂（肺）',15,90,1,'mmHg')+slider('hco3','HCO₃⁻（腎）',5,48,1,'mEq/L')+presetBtns([['ab_n','正常'],['ab_vom','劇烈嘔吐'],['ab_dia','嚴重腹瀉'],['ab_dka','酮酸中毒＋代償'],['ab_op','嗎啡過量（急性）'],['ab_copd','慢性阻塞性肺病'],['ab_hyp','換氣過度']]),
    out:v=>{const p=phOf(v.co2,v.hco3),r=abgRead(v.co2,v.hco3); return '<div class="labfig">'+abgSVG(v.co2,v.hco3)+'</div><div class="labtxt"><p class="formula">pH = 6.1 + log（'+v.hco3+' ÷（0.03 × '+v.co2+'））<br>= 6.1 + log '+(v.hco3/(0.03*v.co2)).toFixed(1)+' = <b>'+p.toFixed(2)+'</b></p><p class="verdict2 out">'+r[0]+'</p><p>'+r[1]+'</p><p class="note">判讀順序：先看 pH 偏哪邊 → 找能解釋它的那一項（原發）→ 另一項同方向變化就是代償。綠框是正常範圍。</p></div>';}},
  ccm:{ctl:v=>slider('stp','步驟',0,16,1,'步')+slider('adh','ADH 作用',0,100,10,'%')+presetBtns([['cc_0','從頭開始'],['cc_1','第一步'],['cc_f','梯度建立完成'],['cc_di','尿崩症（沒有 ADH）']]),
    out:v=>{const st=ccmState(v.stp),u=urineOsm(st,v.adh); const t=v.stp===0?'管液與間質一開始都是 300。':v.stp%2?'泵的步驟：上行支把鹽送到間質、水不跟，兩邊差 200；下行支的水跟著往外走，變得和間質一樣濃。':'流的步驟：新的 300 從上面補進來，濃的液體往下推、繞過彎進入上行支。';
      return '<div class="labfig">'+ccmSVG(v.stp,v.adh)+'<p class="note">單位 mOsm/kg H₂O，簡化模型</p></div><div class="labtxt"><p class="formula">第 '+v.stp+' 步　內髓最深處 <b>'+st.I[5]+'</b>　尿液約 <b>'+u+'</b></p><p>'+t+'</p><p>'+(v.adh>=70?'ADH 充足，水門打開，尿液接近髓質的濃度。':v.adh<=20?'ADH 很少，水門關著，髓質再濃也收不回水，排出稀尿。':'ADH 中等，收回一部分水。')+'</p><p class="note">兩個條件缺一不可：把 ADH 拉到 100% 但步驟設 0，尿液也濃不起來。</p></div>';}},
  mens:{ctl:v=>slider('day','週期第幾天',1,28,1,'天')+presetBtns([['mn_3','月經期'],['mn_9','濾泡期'],['mn_14','排卵'],['mn_21','黃體期'],['mn_27','黃體退化']]),
    out:v=>{const p=mensPhase(v.day); return '<div class="labfig">'+mensSVG(v.day)+'<p class="cyleg">'+Object.keys(MN).map(k=>'<span><i class="mn-'+k+'"></i>'+MN[k]+'</span>').join('')+'</p></div><div class="labtxt"><p class="verdict2 out">第 '+v.day+' 天：'+p[0]+'</p><p>'+p[1]+'</p><dl class="kv">'+['lh','e2','p4'].map(k=>'<div><dt>'+MN[k]+'</dt><dd>'+Math.round(MENS[k](v.day)*100)+'%</dd></div>').join('')+'</dl><p class="note">以 28 天為例；數值是相對高度，每條線各自縮放，不能互相比較濃度。</p></div>';}},
  axis:{ctl:v=>'<p class="note">選一條軸：</p>'+segBtns('ax',Object.keys(AXES).map(k=>[k,AXES[k][0]]),v.ax)+'<p class="note">哪裡出問題：</p>'+segBtns('les',Object.keys(LES).filter(k=>LES[k][3][v.ax]).map(k=>[k,LES[k][0]]),v.les),
    out:v=>{const les=LES[v.les][3][v.ax]?v.les:'n',L=LES[les]; return '<div class="labfig">'+axisSVG(v.ax,les)+'</div><div class="labtxt"><p class="verdict2 out">'+L[0]+'</p><p>'+L[2]+'</p>'+(les==='n'?'':'<p class="formula">例：<b>'+L[3][v.ax]+'</b></p>')+'<p class="note">口訣：下低上高，壞在下面；上下都低，壞在上面；下高上低，下面自己做主。</p></div>';}},
  capi:{ctl:v=>segBtns('cst',Object.keys(CAPS).map(k=>[k,CAPS[k][0]]),v.cst),
    out:v=>{const s=CAPS[v.cst]; return '<div class="labtxt"><p class="verdict2 out">'+s[0]+'</p><p>'+s[2]+'</p><dl class="kv">'+s[1].map((x,i)=>'<div><dt>'+CAPN[i]+'</dt><dd class="ca-'+acl(x)+'">'+arw(x)+'</dd></div>').join('')+'</dl><dl class="cydl ca-org"><div><dt>腸道</dt><dd>'+s[3]+'</dd></div><div><dt>骨骼</dt><dd>'+s[4]+'</dd></div><div><dt>腎臟</dt><dd>'+s[5]+'</dd></div></dl><p class="note">PTH 升鈣排磷；維生素 D 鈣磷都收；FGF23 排磷並壓低活性維生素 D。「—」表示沒有典型的固定變化。</p></div>';}},
};
function labControls(){
  const v=ui.lv, t=ui.lt;
  if(LAB3[t]) return LAB3[t].ctl(v);
  if(t==='cycle') return cycControls();
  if(t==='vec') return slider('ang','向量方向',-180,180,5,'°')+slider('mag','向量大小',0.2,2,0.1,'mV')+
    '<p class="note">選一個導程看投影：</p><div class="togs">'+LEADS.map(l=>'<button class="tog small'+(v.lead===l[0]?' on':'')+'" data-act="labSet" data-k="lead" data-v="'+l[0]+'">'+l[0]+'<small>'+sgn(l[1])+'°</small></button>').join('')+'</div>';
  if(t==='pv') return slider('edv','EDV（前負荷）',80,180,5,'mL')+slider('esv','ESV',20,120,5,'mL')+slider('ao','主動脈瓣開啟壓（後負荷）',60,130,5,'mmHg')+slider('hr','心率',40,180,5,'bpm')+
    presetBtns([['pv_base','基準'],['pv_pre','前負荷↑'],['pv_after','後負荷↑'],['pv_contr','收縮力↑']]);
  if(t==='sa') return '<div class="togs">'+[['sa','正常'],['symp','交感刺激'],['vagal','迷走刺激']].map(m=>'<button class="tog'+(v.sa===m[0]?' on':'')+'" data-act="labSet" data-k="sa" data-v="'+m[0]+'">'+m[1]+'</button>').join('')+'</div>';
  if(t==='starling') return slider('pc','Pc 微血管靜水壓',0,50,1,'mmHg')+slider('pi','Pi 組織液靜水壓',-5,10,1,'mmHg')+slider('pic','πc 血漿膠體滲透壓',10,35,1,'mmHg')+slider('pii','πi 組織液膠體滲透壓',0,15,1,'mmHg')+
    presetBtns([['st_art','動脈端'],['st_ven','靜脈端'],['st_hyd','靜水壓過高'],['st_prot','低蛋白血症']]);
  return slider('pg','PG 腎絲球靜水壓',30,80,1,'mmHg')+slider('pb','PB 鮑氏囊靜水壓',5,40,1,'mmHg')+slider('pig','πG 血漿膠體滲透壓',15,50,1,'mmHg')+slider('pib','πB 鮑氏囊膠體滲透壓',0,10,1,'mmHg')+slider('kf','Kf 過濾係數',4,15,0.5,'mL/min/mmHg')+
    presetBtns([['nfp_base','講義範例'],['nfp_stone','輸尿管結石'],['nfp_prot','低蛋白血症'],['nfp_aff','入球收縮'],['nfp_effm','出球輕度收縮'],['nfp_effs','出球重度收縮'],['nfp_dm','Kf 下降']]);
}
function labOut(){
  const v=ui.lv, t=ui.lt;
  if(LAB3[t]) return LAB3[t].out(v);
  if(t==='cycle') return cycMarkup();
  if(t==='vec'){
    const rows=LEADS.map(l=>{ const val=v.mag*Math.cos((v.ang-l[1])*Math.PI/180); const w=Math.min(100,Math.abs(val)/2*100);
      return '<tr class="'+(v.lead===l[0]?'on':'')+'"><th>'+l[0]+'</th><td>'+sgn(l[1])+'°</td><td class="num">'+fx2(val)+'</td><td class="barc"><span class="pb '+(val>=0?'pos':'neg')+'" style="width:'+w+'%"></span></td></tr>'; }).join('');
    const L=LEADS.find(l=>l[0]===v.lead); const d=angDiff(v.ang,L[1]); const pv=v.mag*Math.cos(d*Math.PI/180);
    return '<div class="labfig">'+vecSVG(v.ang,v.mag,{all:true,proj:v.lead})+'</div><div class="labtxt"><p class="formula">'+L[0]+' 軸在 '+sgn(L[1])+'°，與向量夾角 '+d+'°<br>投影 = '+v.mag.toFixed(1)+' × cos '+d+'° = <b>'+fx2(pv)+' mV</b>'+(Math.abs(pv)<0.05?'（幾乎垂直，看不到偏移）':pv>0?'（朝正極，正向波）':'（朝負極，負向波）')+'</p>'+
      '<table class="ltab"><thead><tr><th>導程</th><th>軸向</th><th>投影</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  }
  if(t==='pv'){
    const esv=Math.min(v.esv,v.edv-10); const sv=v.edv-esv, ef=sv/v.edv*100, co=sv*v.hr/1000;
    const notes=[]; if(v.edv>120) notes.push('EDV 比基準大：前負荷增加，環往右變寬'); if(v.edv<120) notes.push('EDV 比基準小：充填減少'); if(v.ao>80) notes.push('主動脈瓣較晚打開：後負荷增加，環變高'); if(esv<50) notes.push('ESV 比基準小：射得更乾淨，像收縮力增加'); if(esv>50) notes.push('ESV 比基準大：殘留較多');
    return '<div class="labfig">'+pvSVG([{o:PV_SHAPES.base,cls:'base'},{o:{edv:v.edv,esv:esv,ao:v.ao},cls:'alt'}],'壓力容積環模擬')+'<p class="note">灰色：基準（EDV 120、ESV 50）　紅色：目前設定</p></div>'+
      '<div class="labtxt"><dl class="kv"><div><dt>SV</dt><dd>'+sv+' mL</dd></div><div><dt>EF</dt><dd>'+r1(ef)+'%</dd></div><div><dt>CO</dt><dd>'+co.toFixed(2)+' L/min</dd></div></dl>'+
      '<p class="formula">SV = EDV − ESV = '+v.edv+' − '+esv+'<br>EF = SV ÷ EDV　CO = HR × SV = '+v.hr+' × '+sv+'</p>'+(notes.length?'<ul class="lnotes">'+notes.map(n=>'<li>'+n+'</li>').join('')+'</ul>':'<p class="note">目前就是講義的基準環。</p>')+'</div>';
  }
  if(t==='sa'){
    const info={sa:['75','正常','Phase 4 由 If（HCN）、K⁺ 外流減少與 T 型 Ca²⁺ 內流造成，約 −60 mV 慢慢爬到 −40 mV 閾值。'],
      symp:['約 110','交感刺激','NE → β₁ → Gs → cAMP↑ → If 與 Ca²⁺ 電流↑ → Phase 4 斜率變陡，較快到達閾值。'],
      vagal:['約 50','迷走刺激','ACh → M₂ → Gi → cAMP↓，並打開 ACh 活化的 K⁺ 通道 → 最大舒張電位更負、Phase 4 變緩。']}[v.sa];
    return '<div class="labfig">'+apSVG(v.sa==='sa'?[{kind:'sa'}]:[{kind:'sa',cls:'base'},{kind:v.sa,dash:true,cls:'alt'}],'竇房結動作電位')+'</div>'+
      '<div class="labtxt"><dl class="kv"><div><dt>狀態</dt><dd>'+info[1]+'</dd></div><div><dt>心率</dt><dd>'+info[0]+' bpm</dd></div></dl><p class="formula">'+info[2]+'</p><p class="note">考試要能畫出三條線：正常、斜率變陡（交感）、起點更負且更平（迷走）。</p></div>';
  }
  if(t==='starling'){
    const n=(v.pc-v.pi)-(v.pic-v.pii);
    return '<div class="labfig">'+starlingSVG(v)+'</div><div class="labtxt"><p class="formula">NFP = (Pc − Pi) − (πc − πi)<br>= ('+v.pc+' − '+sgnp(v.pi)+') − ('+v.pic+' − '+v.pii+') = <b>'+sgn(n)+' mmHg</b></p>'+
      '<p class="verdict2 '+(n>0?'out':n<0?'in':'')+'">'+(n>0?'淨濾出：液體往組織走':n<0?'淨回收：液體回到血管':'剛好平衡')+'</p><p class="note">靜水壓升高、血漿蛋白下降、通透性增加或淋巴阻塞，都會造成水腫。</p></div>';
  }
  const n=v.pg+v.pib-v.pb-v.pig, g=Math.max(0,v.kf*n);
  return '<div class="labfig">'+nfpSVG(v)+'</div><div class="labtxt"><p class="formula">NFP = PG + πB − PB − πG<br>= '+v.pg+' + '+v.pib+' − '+v.pb+' − '+v.pig+' = <b>'+sgn(n)+' mmHg</b><br>GFR = Kf × NFP = '+v.kf+' × '+sgnp(n)+' = <b>'+r1(g)+' mL/min</b>'+(n<=0?'（淨過濾壓不大於 0，幾乎不過濾）':'')+'</p>'+
    '<p class="note">PG、πB 促進過濾（向外）；PB、πG 阻止過濾（向內）。講義範例：60 + 0 − 18 − 32 = 10 mmHg，GFR 125 mL/min。出球重度收縮時 πG 大幅上升，GFR 反而下降。</p></div>';
}
// ── 研究室：心臟跳動全覽（同一條時間軸驅動：傳導、去/再極化、收縮、瓣膜、心音、肌節）──
const CYC_PH = [
  {a:0.00,n:'竇房結放電・心房去極化',e:'SA node 的 Phase 4 靠 If（HCN）、K⁺ 外流減少與 T 型 Ca²⁺ 內流慢慢爬到閾值，L 型 Ca²⁺ 通道打開而放電。興奮經心房肌擴散，ECG 出現 P 波。',m:'心房即將收縮；心室在舒張、被動充血。',v:'房室瓣開・半月瓣關',s:'—'},
  {a:0.08,n:'房室結延遲・心房收縮',e:'衝動在 AV node 放慢約 0.1 秒（PR 段），讓心房先收縮完。',m:'心房收縮，把最後約兩成的血擠進心室（心房壓 a 波）。',v:'房室瓣開・半月瓣關',s:'S4（若出現）：心房用力把血擠進僵硬的心室'},
  {a:0.16,n:'心室去極化（QRS）',e:'希氏束 → 左右束支 → 浦金氏纖維。中隔由左向右先去極化，接著心尖、游離壁，最後是基部；心房再極化被 QRS 蓋住。',m:'心室肌被興奮，準備收縮。',v:'房室瓣開 → 即將關閉',s:'—'},
  {a:0.20,n:'等容收縮期',e:'心室肌進入平台期：L 型 Ca²⁺ 內流觸發肌漿網 RyR2 釋放大量 Ca²⁺（CICR），Ca²⁺ 接上 troponin C，橫橋開始拉。',m:'心室壓上升超過心房壓 → 房室瓣關。四個瓣膜全關，容積不變，肌節只出力不縮短。',v:'房室瓣關・半月瓣關',s:'S1：二尖瓣與三尖瓣關閉'},
  {a:0.25,n:'快速射血期',e:'平台期持續，細胞內 Ca²⁺ 最高。',m:'心室壓超過主動脈壓（約 80 mmHg）→ 半月瓣打開，約七成的每搏輸出量在這段射出，肌節明顯縮短。',v:'房室瓣關・半月瓣開',s:'—'},
  {a:0.36,n:'減緩射血・心室再極化（T 波）',e:'K⁺ 外流使心室再極化。心外膜側動作電位較短、先再極化，所以 T 波和 QRS 同方向。',m:'射血變慢，心室壓開始下降。',v:'房室瓣關・半月瓣開 → 即將關閉',s:'—'},
  {a:0.48,n:'等容舒張期',e:'心室肌回到靜止膜電位（約 −90 mV），SERCA 把 Ca²⁺ 收回肌漿網，橫橋放開。',m:'主動脈壓高於心室壓 → 半月瓣關（主動脈壓出現重搏切跡）。四瓣全關，心室壓急降。',v:'房室瓣關・半月瓣關',s:'S2：主動脈瓣與肺動脈瓣關閉'},
  {a:0.56,n:'快速充血期',e:'心室肌靜止；SA node 正在 Phase 4 慢慢爬升。',m:'心室壓低於心房壓 → 房室瓣打開，心房裡累積的血快速流進心室。',v:'房室瓣開・半月瓣關',s:'S3（若出現）：快速充血撞擊心室壁'},
  {a:0.68,n:'減緩充血期',e:'SA node 接近閾值，準備下一次放電。',m:'被動充血變慢。心率加快時，這一段最先被犧牲。',v:'房室瓣開・半月瓣關',s:'—'},
];
const cyc = {t:0, play:!FX.reduce, spd:0.5, snd:true, last:0, raf:0, els:null, pi:-1, sounds:0, T:0.8, ks:1, F:0.56, D:0.24, fill:1};
function cycSetup(hr){ const T=60/hr, ks=Math.sqrt(T/0.8); cyc.T=T; cyc.ks=ks; cyc.F=0.56*ks; cyc.D=Math.max(0.005,T-cyc.F); cyc.fill=Math.min(1,Math.pow(cyc.D/0.24,0.4)); }
const tm = x => x<=0.56 ? x*cyc.ks : cyc.F+(x-0.56)/0.24*cyc.D;
const clamp01 = v => v<0?0:v>1?1:v;
const frac = (t,a,b) => clamp01((t-a)/(b-a));
function curve(keys,t){
  for(let i=0;i<keys.length-1;i++){ const a=tm(keys[i][0]), b=tm(keys[i+1][0]);
    if(t>=a && t<=b){ const k=b>a?(t-a)/(b-a):0, e=(1-Math.cos(Math.PI*k))/2; return keys[i][1]+(keys[i+1][1]-keys[i][1])*e; } }
  return keys[keys.length-1][1];
}
const gau = (t,c,w) => Math.exp(-Math.pow((t-c)/w,2));
const CY = {
  lvp:[[0,5],[0.06,6],[0.12,9],[0.16,10],[0.2,12],[0.25,80],[0.3,112],[0.34,120],[0.42,112],[0.48,98],[0.52,40],[0.56,6],[0.6,3],[0.68,4],[0.8,5]],
  aop:[[0,86],[0.2,81],[0.25,80],[0.3,110],[0.34,118],[0.42,111],[0.48,98],[0.49,93],[0.51,97],[0.56,95],[0.68,91],[0.8,86]],
  lap:[[0,6],[0.08,7],[0.12,11],[0.16,8],[0.2,7],[0.22,9],[0.3,4],[0.45,8],[0.56,12],[0.62,6],[0.8,6]],
  ca:[[0,0.08],[0.19,0.08],[0.22,0.55],[0.28,1],[0.38,0.75],[0.48,0.25],[0.56,0.08],[0.8,0.08]],
};
function cycVolKeys(){ const d=50+58*cyc.fill, edv=d+12; return {edv:edv, keys:[[0,d],[0.06,d+1],[0.16,edv],[0.25,edv],[0.35,50+(edv-50)*0.3],[0.48,50],[0.56,50],[0.68,50+50*cyc.fill],[0.8,d]]}; }
const cyV = t => curve(cycVolKeys().keys,t);
const cyECG = t => 0.15*gau(t,tm(0.04),0.018*cyc.ks) - 0.1*gau(t,tm(0.175),0.006) + 1.0*gau(t,tm(0.19),0.007) - 0.25*gau(t,tm(0.205),0.006) + 0.3*gau(t,tm(0.42),0.035*cyc.ks);
function cySA(t){ const up=0.05*cyc.ks, rp=0.2*cyc.ks; if(t<up) return -40+50*Math.sin(t/up*Math.PI/2); if(t<rp) return 10-70*(1-Math.cos((t-up)/(rp-up)*Math.PI))/2; const k=(t-rp)/(cyc.T-rp); return -60+20*(0.7*k+0.3*k*k); }
function cyVAP(t){ const a=tm(0.185), b=tm(0.19), c=tm(0.205), d=tm(0.38), e=tm(0.47);
  if(t<a) return -90; if(t<b) return -90+110*(t-a)/(b-a); if(t<c) return 20-15*(t-b)/(c-b); if(t<d) return 5-15*(t-c)/(d-c); if(t<e) return -10-80*(1-Math.cos((t-d)/(e-d)*Math.PI))/2; return -90; }
const cySnd = t => gau(t,tm(0.205),0.012)*Math.sin((t-tm(0.205))*2*Math.PI*110) + 0.7*gau(t,tm(0.485),0.008)*Math.sin((t-tm(0.485))*2*Math.PI*160);
function cyPhase(t){ let i=0; CYC_PH.forEach((p,j)=>{ if(t>=tm(p.a)) i=j; }); return i; }
function vapState(t){ const v=cyVAP(t); if(t<tm(0.185)||t>=tm(0.47)) return 'Phase 4 靜止（約 −90 mV，膜內負）'; if(t<tm(0.19)) return 'Phase 0 去極化（快速 Na⁺ 內流）'; if(t<tm(0.205)) return 'Phase 1 短暫再極化'; if(t<tm(0.38)) return 'Phase 2 平台期（Ca²⁺ 內流）'; return 'Phase 3 再極化（K⁺ 外流）・'+mvs(v); }
const mvs = v => { const r=Math.round(v); return (r<0?'−'+Math.abs(r):String(r))+' mV'; };
function saState(t){ if(t<0.05*cyc.ks) return 'Phase 0（L 型 Ca²⁺ 內流）'; if(t<0.2*cyc.ks) return 'Phase 3 再極化'; return 'Phase 4 自發去極化（If）'; }
const pl = pts => pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
function polyAt(pts,f){
  const L=[0]; for(let i=1;i<pts.length;i++) L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  const d=clamp01(f)*L[L.length-1];
  for(let i=1;i<pts.length;i++) if(d<=L[i]){ const k=(d-L[i-1])/((L[i]-L[i-1])||1); return [pts[i-1][0]+(pts[i][0]-pts[i-1][0])*k, pts[i-1][1]+(pts[i][1]-pts[i-1][1])*k]; }
  return pts[pts.length-1];
}
const CP = {
  inter:[[62,62],[95,95],[125,128],[147,150]], bach:[[62,62],[120,46],[180,58],[222,82]],
  his:[[147,150],[151,160],[151,192]], rbb:[[151,192],[146,240],[142,282],[108,262],[66,212]], lbb:[[151,192],[156,240],[160,292],[208,268],[252,205]],
};
function gradDef(id,x1,y1,x2,y2){ let s=''; for(let i=0;i<6;i++) s+='<stop offset="0" stop-color="#2f5c8a"/>'; return '<linearGradient id="'+id+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'">'+s+'</linearGradient>'; }
function leaflets(id,x1,x2,y,len,up){ const m=(x1+x2)/2; return '<g id="'+id+'" class="cy-valve"><line x1="'+x1+'" y1="'+y+'" x2="'+(x1+len)+'" y2="'+y+'" data-h="'+x1+','+y+'" data-s="'+(up?-1:1)+'"/><line x1="'+x2+'" y1="'+y+'" x2="'+(x2-len)+'" y2="'+y+'" data-h="'+x2+','+y+'" data-s="'+(up?1:-1)+'"/><circle cx="'+m+'" cy="'+y+'" r="0" /></g>'; }
function cycHeart(){
  const lab=(x,y,t,c)=>'<text x="'+x+'" y="'+y+'" class="cy-lab '+(c||'')+'" text-anchor="middle">'+t+'</text>';
  return '<svg class="fig cyheart" id="cy-heart" viewBox="0 0 300 330" role="img" aria-label="心臟傳導、收縮與瓣膜動畫" xmlns="http://www.w3.org/2000/svg"><defs>'+
    gradDef('cy-gRA',0,0,1,1)+gradDef('cy-gLA',0,0,1,0)+gradDef('cy-gSE',1,0,0,0)+gradDef('cy-gRV',0,1,0,0)+gradDef('cy-gLV',0,1,0,0)+
    '<marker id="cy-ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" fill="#f0a0a2"/></marker></defs>'+
    '<rect x="50" y="2" width="24" height="56" class="cy-vein"/><rect x="246" y="28" width="16" height="34" class="cy-vein"/>'+
    '<g id="cy-RAg"><path d="M28,96 Q28,52 76,50 Q122,52 124,96 Q122,142 76,146 Q28,142 28,96 Z" fill="url(#cy-gRA)" class="cy-wall"/></g>'+
    '<g id="cy-LAg"><path d="M178,96 Q178,52 225,50 Q272,52 272,96 Q270,142 225,146 Q180,142 178,96 Z" fill="url(#cy-gLA)" class="cy-wall"/></g>'+
    '<rect x="122" y="16" width="20" height="134" class="cy-art pa"/><rect x="158" y="16" width="20" height="134" class="cy-art ao"/>'+
    '<g id="cy-vent"><path d="M28,152 L146,152 L148,298 Q74,264 28,152 Z" fill="url(#cy-gRV)" class="cy-wall"/>'+
    '<path d="M156,152 L274,152 Q272,252 160,316 Q152,308 154,298 Z" fill="url(#cy-gLV)" class="cy-wall"/>'+
    '<path d="M146,152 L156,152 L154,300 L148,298 Z" fill="url(#cy-gSE)" class="cy-wall"/>'+
    '<polyline points="'+pl(CP.his)+'" class="cy-cond"/><polyline points="'+pl(CP.rbb)+'" class="cy-cond"/><polyline points="'+pl(CP.lbb)+'" class="cy-cond"/>'+
    lab(88,215,'右心室')+lab(214,215,'左心室')+'</g>'+
    '<polyline points="'+pl(CP.inter)+'" class="cy-cond thin"/><polyline points="'+pl(CP.bach)+'" class="cy-cond thin"/>'+
    leaflets('cy-tv',42,112,150,35,false)+leaflets('cy-mv',190,260,150,35,false)+leaflets('cy-pv',122,142,146,10,true)+leaflets('cy-av',158,178,146,10,true)+
    '<line id="cy-f1" x1="76" y1="118" x2="76" y2="186" class="cy-flow" marker-end="url(#cy-ah)"/><line id="cy-f2" x1="225" y1="118" x2="225" y2="186" class="cy-flow" marker-end="url(#cy-ah)"/>'+
    '<line id="cy-f3" x1="132" y1="128" x2="132" y2="40" class="cy-flow" marker-end="url(#cy-ah)"/><line id="cy-f4" x1="168" y1="128" x2="168" y2="40" class="cy-flow" marker-end="url(#cy-ah)"/>'+
    '<circle id="cy-sa" cx="62" cy="62" r="6" class="cy-node"/><circle id="cy-avn" cx="147" cy="150" r="5" class="cy-node"/>'+
    '<circle id="cy-d1" r="5" class="cy-dot"/><circle id="cy-d2" r="5" class="cy-dot"/>'+
    lab(76,104,'右心房')+lab(225,104,'左心房')+lab(132,12,'肺動脈','sm')+lab(168,12,'主動脈','sm')+lab(36,70,'SA','node')+lab(128,166,'AV','node')+
    '<text x="150" y="328" class="cy-lab sm" text-anchor="middle">面對病人：畫面左側是右心</text></svg>';
}
const CY_STRIPS = [
  {n:'ECG',f:cyECG,lo:-0.35,hi:1.1},
  {n:'SA node 膜電位（mV）',f:cySA,lo:-70,hi:20},
  {n:'心室肌膜電位（mV）',f:cyVAP,lo:-95,hi:30},
  {n:'壓力（mmHg）　紅：左心室　白：主動脈　藍：左心房',multi:[['aop','cy-aop'],['lap','cy-lap'],['lvp','cy-lvp']],lo:0,hi:130},
  {n:'左心室容積（mL）',f:cyV,lo:40,hi:130},
  {n:'心音',f:cySnd,lo:-1.1,hi:1.1},
];
const CYW=320, CYH=50, CYX0=6, CYX1=314;
const cyX = t => CYX0+t/cyc.T*(CYX1-CYX0);
function cycStrips(){
  const n=CY_STRIPS.length, H=14+n*(CYH+6);
  const s1=cyX(tm(0.2)), s2=cyX(tm(0.48));
  let g='<rect x="'+s1.toFixed(1)+'" y="0" width="'+(s2-s1).toFixed(1)+'" height="'+H+'" class="cy-sys"/><text x="'+((s1+s2)/2).toFixed(1)+'" y="10" class="cy-lab sm" text-anchor="middle">心室收縮期</text>';
  CY_STRIPS.forEach((st,i)=>{
    const y0=14+i*(CYH+6), Y=v=>y0+CYH-(v-st.lo)/(st.hi-st.lo)*CYH;
    g+='<rect x="'+CYX0+'" y="'+y0+'" width="'+(CYX1-CYX0)+'" height="'+CYH+'" class="fg-bg"/>';
    const series = st.multi ? st.multi.map(m=>[t=>curve(CY[m[0]],t),m[1]]) : [[st.f,'cy-tr']];
    series.forEach(sr=>{ const pts=[]; for(let k=0;k<=240;k++){ const t=k/240*cyc.T; pts.push([cyX(t),Y(sr[0](t))]); } g+='<polyline points="'+pl(pts)+'" class="cy-trace '+sr[1]+'"/>'; });
    g+='<text x="'+(CYX0+4)+'" y="'+(y0+10)+'" class="fg-t cy-sl">'+st.n+'</text>';
  });
  g+='<line x1="'+s1.toFixed(1)+'" x2="'+s1.toFixed(1)+'" y1="14" y2="'+H+'" class="cy-ev"/><line x1="'+s2.toFixed(1)+'" x2="'+s2.toFixed(1)+'" y1="14" y2="'+H+'" class="cy-ev"/>';
  g+='<text x="'+(s1+3).toFixed(1)+'" y="'+(H-3)+'" class="cy-lab ev">S1</text><text x="'+(s2+3).toFixed(1)+'" y="'+(H-3)+'" class="cy-lab ev">S2</text>';
  g+='<line id="cy-cur" x1="0" x2="0" y1="0" y2="'+H+'" class="cy-cur"/>';
  return '<svg class="fig cystrips" viewBox="0 0 '+CYW+' '+H+'" role="img" aria-label="心動週期同步曲線" xmlns="http://www.w3.org/2000/svg">'+g+'</svg>';
}
function cycSarc(){
  return '<svg class="fig cysarc" viewBox="0 0 320 92" role="img" aria-label="肌節收縮" xmlns="http://www.w3.org/2000/svg">'+
    '<text x="6" y="12" class="fg-t">肌節（心室肌）：Ca²⁺ 接上 troponin C → 橫橋拉動細肌絲 → 肌節縮短</text>'+
    '<line id="cy-zl" x1="50" x2="50" y1="22" y2="74" class="cy-z"/><line id="cy-zr" x1="270" x2="270" y1="22" y2="74" class="cy-z"/>'+
    '<line id="cy-a1" x1="50" x2="138" y1="32" y2="32" class="cy-actin"/><line id="cy-a2" x1="50" x2="138" y1="64" y2="64" class="cy-actin"/>'+
    '<line id="cy-a3" x1="270" x2="182" y1="32" y2="32" class="cy-actin"/><line id="cy-a4" x1="270" x2="182" y1="64" y2="64" class="cy-actin"/>'+
    '<rect x="100" y="44" width="120" height="8" rx="3" class="cy-myo"/>'+
    '<g id="cy-xb">'+[0,1,2,3,4,5,6,7,8,9].map(i=>{ const x=106+i*12+(i>4?0:0); return '<line x1="'+x+'" x2="'+(x+(i<5?-5:5))+'" y1="44" y2="35" /><line x1="'+x+'" x2="'+(x+(i<5?-5:5))+'" y1="52" y2="61" />'; }).join('')+'</g>'+
    '<text x="50" y="86" class="fg-t" text-anchor="middle">Z 線</text><text x="270" y="86" class="fg-t" text-anchor="middle">Z 線</text>'+
    '<rect x="156" y="78" width="80" height="7" class="fg-bg"/><rect id="cy-cab" x="156" y="78" width="0" height="7" class="cy-cabar"/><text x="152" y="85" class="fg-t" text-anchor="end">細胞內 Ca²⁺</text></svg>';
}
function cycMarkup(){
  cycSetup(ui.lv.chr||75);
  const vk=cycVolKeys(), sv=vk.edv-50, co=sv*(ui.lv.chr||75)/1000;
  return '<div class="cyviz"><div class="cyfig">'+cycHeart()+'<p class="cyleg"><span><i class="r"></i>去極化（膜內轉正）</span><span><i class="b"></i>極化／靜止（膜內負）</span><span><i class="d"></i>興奮傳導</span></p></div>'+
    '<div class="cyfig">'+cycStrips()+cycSarc()+'</div></div>'+
    '<div class="togs cyplay"><button class="tog on" id="cy-play" data-act="cyc" data-c="toggle">暫停</button><button class="tog" data-act="cyc" data-c="prev">上一期</button><button class="tog" data-act="cyc" data-c="next">下一期</button></div>'+
    '<label class="sl"><span class="sl-n">時間軸（拖動可逐格觀察，會自動暫停）</span><input type="range" id="cy-scrub" data-lab="ct" min="0" max="1000" step="1" value="0" aria-label="心動週期時間軸"><b id="cy-time">0.00</b><small>秒／'+cyc.T.toFixed(2)+'</small></label>'+
    '<div class="cyinfo"><p class="cy-ph" id="cy-num"></p><h4 id="cy-name"></h4><dl class="cydl"><div><dt>電</dt><dd id="cy-e"></dd></div><div><dt>機械</dt><dd id="cy-m"></dd></div><div><dt>瓣膜</dt><dd id="cy-v"></dd></div><div><dt>心音</dt><dd id="cy-s"></dd></div></dl>'+
    '<dl class="kv cykv"><div><dt>左心室壓</dt><dd id="cy-k1"></dd></div><div><dt>主動脈壓</dt><dd id="cy-k2"></dd></div><div><dt>左心房壓</dt><dd id="cy-k3"></dd></div><div><dt>左心室容積</dt><dd id="cy-k4"></dd></div></dl>'+
    '<p class="cystate"><b>SA node</b><span id="cy-st1"></span></p><p class="cystate"><b>心室肌</b><span id="cy-st2"></span></p>'+
    '<dl class="kv"><div><dt>每搏輸出量</dt><dd>'+Math.round(sv)+' mL</dd></div><div><dt>心輸出量</dt><dd>'+co.toFixed(1)+' L/min</dd></div><div><dt>舒張期中的充血時間</dt><dd>'+cyc.D.toFixed(2)+' s</dd></div></dl>'+
    '<p class="note">心率加快時，收縮期縮短得少、舒張期縮短得多：減緩充血期最先消失，太快時連快速充血都不夠，每搏輸出量就會下降。</p></div>';
}
function cycBind(){
  const root=document.getElementById('cy-heart'); if(!root){ cyc.els=null; return; }
  const q=id=>document.getElementById(id);
  const stops=id=>Array.prototype.slice.call(q(id).querySelectorAll('stop'));
  cyc.els={root:root, g:{RA:stops('cy-gRA'),LA:stops('cy-gLA'),SE:stops('cy-gSE'),RV:stops('cy-gRV'),LV:stops('cy-gLV')},
    ra:q('cy-RAg'), la:q('cy-LAg'), vent:q('cy-vent'), valves:['cy-tv','cy-mv','cy-pv','cy-av'].map(q), flows:['cy-f1','cy-f2','cy-f3','cy-f4'].map(q),
    d1:q('cy-d1'), d2:q('cy-d2'), sa:q('cy-sa'), avn:q('cy-avn'), cur:q('cy-cur'), scrub:q('cy-scrub'), tv:q('cy-time'),
    num:q('cy-num'), name:q('cy-name'), e:q('cy-e'), m:q('cy-m'), v:q('cy-v'), s:q('cy-s'), k:[q('cy-k1'),q('cy-k2'),q('cy-k3'),q('cy-k4')], st1:q('cy-st1'), st2:q('cy-st2'),
    zl:q('cy-zl'), zr:q('cy-zr'), a:[q('cy-a1'),q('cy-a2'),q('cy-a3'),q('cy-a4')], xb:q('cy-xb'), cab:q('cy-cab')};
  if(cyc.t>=cyc.T) cyc.t=cyc.t%cyc.T;
  cyc.pi=-1; cycDraw(); cycCtl(); cycKick();
}
function setGrad(st,p,q){
  // 0→q：已再極化（藍）；q→p：去極化（紅）；p→1：尚未興奮（藍）
  const R='#2f5c8a', A='#e0464b'; const qq=Math.min(q,p), pe=Math.min(1,p+0.04);
  const o=[0,qq,Math.min(p,qq+0.05),p,pe,1], c=[R,R,A,A,R,R];
  if(p<=0){ for(let i=0;i<6;i++){ st[i].setAttribute('offset','0'); st[i].setAttribute('stop-color',R); } return; }
  for(let i=0;i<6;i++){ st[i].setAttribute('offset',o[i].toFixed(3)); st[i].setAttribute('stop-color',c[i]); }
}
function setValve(g,open){ const ls=g.querySelectorAll('line'); for(const l of ls){ const h=l.getAttribute('data-h'), s=+l.getAttribute('data-s'); l.setAttribute('transform','rotate('+(s*70*open).toFixed(1)+' '+h.replace(',',' ')+')'); } g.setAttribute('class','cy-valve'+(open>0.5?' open':'')); }
function cycDraw(){
  const E=cyc.els; if(!E || !E.root.isConnected) return;
  const t=cyc.t, T=cyc.T;
  setGrad(E.g.RA, frac(t,0,tm(0.05)), frac(t,tm(0.15),tm(0.25)));
  setGrad(E.g.LA, frac(t,tm(0.02),tm(0.08)), frac(t,tm(0.17),tm(0.27)));
  setGrad(E.g.SE, frac(t,tm(0.17),tm(0.19)), frac(t,tm(0.40),tm(0.48)));
  setGrad(E.g.RV, frac(t,tm(0.185),tm(0.22)), frac(t,tm(0.36),tm(0.47)));
  setGrad(E.g.LV, frac(t,tm(0.185),tm(0.24)), frac(t,tm(0.36),tm(0.48)));
  const V=cyV(t), vs=0.8+0.2*clamp01((V-50)/70);
  E.vent.setAttribute('transform','translate(151 152) scale('+(1-(1-vs)*0.45).toFixed(3)+' '+vs.toFixed(3)+') translate(-151 -152)');
  const ak=Math.sin(Math.PI*frac(t,tm(0.07),tm(0.17))), as=(1-0.1*ak).toFixed(3);
  E.ra.setAttribute('transform','translate(76 146) scale('+as+') translate(-76 -146)');
  E.la.setAttribute('transform','translate(225 146) scale('+as+') translate(-225 -146)');
  const c1=tm(0.2), c2=tm(0.56), s1=tm(0.25), s2=tm(0.48);
  const avO = t<c1 ? clamp01((c1-t)/0.015) : t<c2 ? 0 : clamp01((t-c2)/0.02);
  const slO = (t>=s1 && t<s2) ? Math.min(clamp01((t-s1)/0.015), clamp01((s2-t)/0.012)) : 0;
  setValve(E.valves[0],avO); setValve(E.valves[1],avO); setValve(E.valves[2],slO); setValve(E.valves[3],slO);
  const fill = avO>0.5 && (t>=c2 || (t>=tm(0.07)&&t<tm(0.17)));
  E.flows[0].style.opacity=E.flows[1].style.opacity = fill ? '1' : '0';
  E.flows[2].style.opacity=E.flows[3].style.opacity = slO>0.5 ? '1' : '0';
  const dot=(el,p)=>{ if(!p){ el.style.opacity='0'; return; } el.style.opacity='1'; el.setAttribute('cx',p[0].toFixed(1)); el.setAttribute('cy',p[1].toFixed(1)); };
  let p1=null, p2=null;
  if(t<tm(0.05)){ p1=polyAt(CP.inter,t/tm(0.05)); p2=polyAt(CP.bach,t/tm(0.06)); }
  else if(t<tm(0.06)){ p1=CP.inter[CP.inter.length-1]; p2=polyAt(CP.bach,t/tm(0.06)); }
  else if(t<tm(0.15)){ p1=CP.inter[CP.inter.length-1]; }
  else if(t<tm(0.17)) p1=polyAt(CP.his,frac(t,tm(0.15),tm(0.17)));
  else if(t<tm(0.23)){ const f=frac(t,tm(0.17),tm(0.23)); p1=polyAt(CP.rbb,f); p2=polyAt(CP.lbb,f); }
  dot(E.d1,p1); dot(E.d2,p2);
  E.avn.setAttribute('r', (t>=tm(0.05)&&t<tm(0.15)) ? (5+2*Math.abs(Math.sin(t*40))).toFixed(1) : '5');
  E.sa.setAttribute('r', (5+3*clamp01((cySA(t)+60)/20)).toFixed(1));
  const x=cyX(t).toFixed(1); E.cur.setAttribute('x1',x); E.cur.setAttribute('x2',x);
  const pi=cyPhase(t);
  if(pi!==cyc.pi){ cyc.pi=pi; const P=CYC_PH[pi];
    E.num.textContent='第 '+(pi+1)+'／'+CYC_PH.length+' 期'; E.name.textContent=P.n; E.e.textContent=P.e; E.m.textContent=P.m; E.v.textContent=P.v; E.s.textContent=P.s;
    document.querySelectorAll('[data-act="cyc"][data-c="jump"]').forEach(b=>{ b.classList.toggle('on', +b.dataset.v===pi); }); }
  E.k[0].textContent=Math.round(curve(CY.lvp,t))+' mmHg'; E.k[1].textContent=Math.round(curve(CY.aop,t))+' mmHg'; E.k[2].textContent=Math.round(curve(CY.lap,t))+' mmHg'; E.k[3].textContent=Math.round(V)+' mL';
  E.st1.textContent=saState(t)+'・'+mvs(cySA(t)); E.st2.textContent=vapState(t);
  const vk=cycVolKeys(), sh=clamp01((vk.edv-V)/(vk.edv-50)), hl=110-22*sh, zl=160-hl, zr=160+hl;
  E.zl.setAttribute('x1',zl.toFixed(1)); E.zl.setAttribute('x2',zl.toFixed(1)); E.zr.setAttribute('x1',zr.toFixed(1)); E.zr.setAttribute('x2',zr.toFixed(1));
  [[0,zl,1],[1,zl,1],[2,zr,-1],[3,zr,-1]].forEach(a=>{ E.a[a[0]].setAttribute('x1',a[1].toFixed(1)); E.a[a[0]].setAttribute('x2',(a[1]+a[2]*88).toFixed(1)); });
  const ca=curve(CY.ca,t); E.xb.style.opacity=(0.15+0.85*ca).toFixed(2); E.cab.setAttribute('width',(80*ca).toFixed(1));
  if(E.scrub && document.activeElement!==E.scrub) E.scrub.value=String(Math.round(t/T*1000));
  if(E.tv) E.tv.textContent=t.toFixed(2);
}
function cycCtl(){
  const b=document.getElementById('cy-play'); if(b){ b.textContent=cyc.play?'暫停':'播放'; b.classList.toggle('on',cyc.play); }
  document.querySelectorAll('[data-act="cyc"][data-c="spd"]').forEach(x=>x.classList.toggle('on',+x.dataset.v===cyc.spd));
  const s=document.getElementById('cy-snd'); if(s){ s.textContent='心音音效：'+(cyc.snd?'開':'關'); s.classList.toggle('on',cyc.snd); }
}
function cycAdvance(dt){
  const prev=cyc.t; let t=prev+dt*cyc.spd; const wrap=t>=cyc.T; if(wrap) t-=cyc.T;
  [[tm(0.2),'lub'],[tm(0.48),'dub']].forEach(ev=>{ const et=ev[0]; const crossed = wrap ? (et>prev || et<=t) : (prev<et && t>=et); if(crossed){ cyc.sounds++; if(cyc.snd) FX.sfx(ev[1]); } });
  cyc.t=t; cycDraw();
}
function cycLoop(now){
  cyc.raf=0;
  if(ui.scr!=='lab' || ui.lt!=='cycle' || !cyc.els || !cyc.els.root.isConnected || !cyc.play){ cyc.last=0; return; }
  const dt=cyc.last ? Math.min(0.1,(now-cyc.last)/1000) : 0; cyc.last=now;
  cycAdvance(dt);
  cyc.raf=window.requestAnimationFrame(cycLoop);
}
function cycKick(){ if(cyc.play && !cyc.raf && window.requestAnimationFrame){ cyc.last=0; cyc.raf=window.requestAnimationFrame(cycLoop); } }
function cycControls(){
  return '<p class="note">播放速度</p><div class="togs">'+[0.25,0.5,1].map(v=>'<button class="tog small" data-act="cyc" data-c="spd" data-v="'+v+'">'+v+' 倍</button>').join('')+'</div>'+
    slider('chr','心率',40,140,5,'bpm')+
    '<div class="togs"><button class="tog" id="cy-snd" data-act="cyc" data-c="snd">心音音效</button><button class="tog" data-act="cyc" data-c="beat">聽一次 S1–S2</button></div>'+
    (OPT.snd?'':'<p class="note">設定裡的音效目前是關閉的，要先打開才聽得到。</p>')+
    '<p class="note">點一個時期直接跳過去：</p><ol class="cyphase">'+CYC_PH.map((p,i)=>'<li><button class="tog small" data-act="cyc" data-c="jump" data-v="'+i+'">'+(i+1)+'. '+p.n+'</button></li>').join('')+'</ol>';
}
function cycAct(el){
  const c=el.dataset.c;
  if(c==='toggle'){ cyc.play=!cyc.play; if(cyc.play) FX.sfx('sys'); }
  else if(c==='spd') cyc.spd=+el.dataset.v;
  else if(c==='snd') cyc.snd=!cyc.snd;
  else if(c==='beat'){ FX.sfx('lub'); setTimeout(()=>FX.sfx('dub'), 320); }
  else if(c==='jump'||c==='prev'||c==='next'){
    let i = c==='jump' ? +el.dataset.v : cyPhase(cyc.t)+(c==='next'?1:-1);
    i=(i+CYC_PH.length)%CYC_PH.length; cyc.play=false; cyc.t=Math.min(cyc.T-0.001, tm(CYC_PH[i].a)+0.002); }
  labMark(); cycCtl(); cycDraw(); cycKick();
}
function cycInput(k,v){
  if(k==='ct'){ cyc.play=false; cyc.t=Math.min(cyc.T-0.0005, v/1000*cyc.T); cycCtl(); cycDraw(); return; }
  if(k==='chr'){ const f=cyc.t/cyc.T; ui.lv.chr=v; const sp=app.querySelector('[data-labv="chr"]'); if(sp) sp.textContent=v;
    const out=document.getElementById('labOut'); if(out) out.innerHTML=labOut(); cyc.t=f*cyc.T; cycBind(); }
}

V.lab = () => '<main class="screen mid lab-scr'+(ui.lt==='cycle'?' cycmode':'')+'"><section class="win"><p class="eyebrow">研究室</p><h2>互動圖解</h2><p class="note">拖動滑桿就能看到數值與圖形同步變化。十二月課程與心血管、腎臟的畫圖與計算重點都在這裡。</p>'+
  [[3,'酸鹼與內分泌'],[2,'心血管與腎臟']].map(gp=>'<p class="grp-h">'+gp[1]+'</p><div class="seg" role="tablist">'+LAB_TABS.filter(t=>(t[2]||2)===gp[0]).map(t=>'<button class="tog'+(ui.lt===t[0]?' on':'')+'" role="tab" aria-selected="'+(ui.lt===t[0])+'" data-act="labTab" data-t="'+t[0]+'">'+t[1]+'</button>').join('')+'</div>').join('')+
  '<div class="labgrid"><div class="labctl">'+labControls()+'</div><div class="labout" id="labOut">'+labOut()+'</div></div>'+
  '<div class="row">'+backBtn()+'<button class="btn ghost" data-act="focus">考試重點</button></div></section></main>';
// 考試重點
V.focus = () => {
  const fp=ui.fp===2?2:3, FO=FOCUS.filter(f=>PART_OF_T[f.t]===fp);
  const seg='<div class="seg" role="tablist">'+[3,2].map(x=>'<button class="tog'+(x===fp?' on':'')+'" role="tab" aria-selected="'+(x===fp)+'" data-act="fpart" data-p="'+x+'">'+(x===3?'十二月課程':'第三次小考（心血管與腎臟）')+'</button>').join('')+'</div>';
  const LV={must:['老師明確說會考','must'],trap:['老師提過的陷阱','trap'],high:['其他高優先','high']};
  const sec=Object.keys(LV).map(k=>{
    const items=FO.filter(f=>f.lv===k); if(!items.length) return '';
    return '<h3>'+LV[k][0]+'</h3><ul class="focus">'+items.map(f=>{ const n=Q.filter(q=>q.t===f.t&&q.k).length;
      return '<li class="fc '+LV[k][1]+'"><p class="fc-t"><span class="tag">'+TOPICS[f.t]+'</span><span class="src">'+esc(f.date)+'</span>'+esc(f.title)+'</p>'+
        '<details><summary>看答案重點</summary><p>'+esc(f.a)+'</p></details><p class="fc-e"><small>'+esc(f.ev)+'</small></p>'+
        '<div class="row"><button class="btn small" data-act="focusQuiz" data-t="'+f.t+'">練'+TOPICS[f.t]+(n?'重點題 '+n+' 題':'')+'</button></div></li>'; }).join('')+'</ul>';
  }).join('');
  return '<main class="screen mid"><section class="win"><p class="eyebrow">'+(fp===3?'12/2–12/23':'第三次小考')+'</p><h2>考試重點</h2>'+seg+
    '<p class="note">'+(fp===3?'依十二月課堂逐字稿整理，每項都附上依據；並非正式公布的考題。':'依 11/25 整理的〈考試重點與歷史提問〉：老師明示、陷阱、高優先分開標示，非正式考古題。')+'</p>'+
    '<div class="row"><button class="btn primary" data-act="focusQuiz" data-t="all">重點特訓（'+Q.filter(q=>isHot(q)&&q.p===fp).length+' 題）</button><button class="btn" data-act="cards">簡答特訓</button><button class="btn" data-act="lab">研究室</button></div>'+
    sec+'<h3>讀書順序</h3><p>'+esc(fp===3?(D.PLAN3||''):PLAN)+'</p><div class="row">'+backBtn()+'</div></section></main>';
};
// 簡答特訓
V.cards = () => {
  const cp=ui.cp, mine=CARDS.map((c,i)=>i).filter(i=>PART_OF_T[CARDS[i].t]===cp), N=mine.length, okN=mine.filter(i=>S.cards[i]==='ok').length;
  const head='<p class="eyebrow">簡答特訓</p><h2>簡答卡</h2><div class="seg" role="tablist">'+[3,2].map(x=>'<button class="tog'+(x===cp?' on':'')+'" role="tab" aria-selected="'+(x===cp)+'" data-act="cpart" data-p="'+x+'">'+(x===3?'十二月課程':'心血管與腎臟')+'</button>').join('')+'</div><p class="note">老師說簡答題可能要寫幾句到一段：用「刺激 → 受體／通道 → 機轉 → 結果」的順序作答。先想答案，再翻面對照，誠實標記。</p>'+
    '<div class="bar cov"><i style="width:'+Math.round(okN/N*100)+'%"></i><b>會了 '+okN+'／'+N+'</b></div>';
  if(ui.ci>=ui.cord.length){
    return '<main class="screen narrow"><section class="win">'+head+'<p class="empty">這一輪翻完了。'+(okN===N?'全部都會了！':'標記「再看一次」的卡會排在下一輪最前面。')+'</p>'+
      '<div class="row"><button class="btn primary" data-act="cards">再來一輪</button>'+backBtn()+'</div></section></main>';
  }
  const i=ui.cord[ui.ci], c=CARDS[i];
  return '<main class="screen narrow"><section class="win">'+head+
    '<div class="card'+(ui.flip?' flip':'')+'"><p class="qmeta"><span class="tag">'+TOPICS[c.t]+'</span><span class="src">第 '+(ui.ci+1)+'／'+ui.cord.length+' 張'+(S.cards[i]?'・上次：'+(S.cards[i]==='ok'?'會了':'再看一次'):'')+'</span></p>'+
    '<p class="qt">'+esc(c.q)+'</p>'+(ui.flip?'<div class="cardback"><p>'+esc(c.a)+'</p></div>':'')+'</div>'+
    '<div class="row">'+(ui.flip?'<button class="btn primary" data-act="cardMark" data-v="ok">會了</button><button class="btn" data-act="cardMark" data-v="again">再看一次</button>':'<button class="btn primary" data-act="cardFlip">翻面看答案</button>')+'</div>'+
    '<div class="row">'+backBtn()+'</div></section></main>';
};
// 怪物圖鑑
V.bestiary = () => {
  const p=asPart(ui.bp);
  const list=Object.keys(ENEMIES).filter(id=>(ENEMY_PART[id]||1)===p);
  const got=list.filter(id=>S.st.beat[id]).length;
  const cards=list.map(id=>{ const e=ENEMIES[id], n=S.st.beat[id]||0;
    const tag=e.boss?'<span class="crown">首領</span>':e.elite?'<span class="crown">菁英</span>':'';
    return '<li class="be'+(n?' got':'')+'"><div class="be-art">'+(n?spr(e.sp,3):'<span class="q">?</span>')+'</div><div class="be-body"><p class="be-n">'+tag+(n?esc(e.n):'？？？')+'</p>'+
      '<p class="be-m"><small>'+esc(poolName(e.pool))+'・HP '+e.hp+'・攻擊 '+e.atk+(e.rule?'・'+RULES[e.rule].n:'')+(n?'・擊敗 '+n+' 次':'')+'</small></p>'+
      (n?'<p class="be-d">'+esc(e.intro)+'</p><p class="be-d dim">'+esc(e.defeat)+'</p>':'<p class="be-d dim">打倒後解鎖圖鑑資料。</p>')+'</div></li>'; }).join('');
  return '<main class="screen wide-scr"><section class="win"><p class="eyebrow">怪物圖鑑</p><h2>怪物圖鑑 '+got+'／'+list.length+'</h2>'+
    '<div class="seg" role="tablist">'+pTabs.map(x=>'<button class="tog'+(+x===p?' on':'')+'" role="tab" aria-selected="'+(+x===p)+'" data-act="bpart" data-p="'+x+'">'+esc(PARTS[x].n)+'</button>').join('')+'</div>'+
    '<ul class="beasts">'+cards+'</ul><div class="row">'+backBtn()+'</div></section></main>';
};

// ── 渲染 ──
let app=null, lastAtp=null;
function curColor(){
  if(ui.scr==='map'){ const c=CHAPTERS[chapterIdx(ui.sel)]; if(c) return c; }
  const nk=(ui.b&&ui.b.node)||ui.node||'';
  let cid=null;
  if(nk.indexOf('SQ:')===0){ const s=SQ[nk.split(':')[1]]; cid=s&&s.ch; } else if(nk) cid=nk.split(':')[0];
  return CHAPTERS[chapterIdx(cid||curCh(S.part||1))]||CHAPTERS[0];
}
function render(){
  if(!app) return;
  const fn=V[ui.scr]||V.title;
  FX.finishType();
  app.innerHTML=fn();
  drawSprites(app);
  if(ui.scr==='lab' && ui.lt==='cycle') cycBind(); else cyc.els=null;
  paintToast();
  syncTimer();
  try{ const c=curColor(); FX.theme(c.color, (c.part||1)-1); }catch(e){}
  if(ui.scr==='map'){ const on=app.querySelector('.tabs .tab.on'); if(on&&on.parentNode&&on.parentNode.scrollWidth>on.parentNode.clientWidth) on.parentNode.scrollLeft=Math.max(0,on.offsetLeft-12); }
  const an=app.querySelector('.atpn'); if(an && lastAtp!==null && lastAtp!==S.atp) FX.countUp(an, lastAtp, S.atp); lastAtp=S.atp;
  const bb=ui.b;
  if(ui.scr==='battle' && bb && bb.scrollTo){ const t=bb.scrollTo; bb.scrollTo=null; scrollIntoViewIf(t==='fb'?app.querySelector('.fb'):(app.querySelector('.qhead')||app.querySelector('.qwin')), t); }
  flushFx();
  music();
}
function scrollIntoViewIf(el,t){
  if(!el || typeof el.scrollIntoView!=='function') return;
  try{
    const r=el.getBoundingClientRect(), H=window.innerHeight||0; if(!H) return;
    if(t==='fb'){ if(r.bottom>H) el.scrollIntoView({block:r.height>H*0.9?'start':'end', behavior:(FX.level>0&&!FX.reduce)?'smooth':'auto'}); }
    else if(r.top<0) el.scrollIntoView({block:'start'});
  }catch(e){}
}
function onClick(ev){
  const el=ev.target.closest('[data-act]'); if(!el||el.disabled) return;
  const a=ACT[el.dataset.act]; if(a) a(el);
}
function onInput(ev){
  const el=ev.target; if(!el || !el.dataset || !el.dataset.lab || ui.scr!=='lab') return;
  const k=el.dataset.lab;
  if(ui.lt==='cycle'){ cycInput(k,+el.value); labMark(); return; }
  ui.lv[k]=+el.value;
  if(ui.lt==='pv' && ui.lv.esv>ui.lv.edv-10){ ui.lv.esv=ui.lv.edv-10; const e2=app.querySelector('[data-lab="esv"]'); if(e2) e2.value=ui.lv.esv; const s2=app.querySelector('[data-labv="esv"]'); if(s2) s2.textContent=ui.lv.esv; }
  const sp=app.querySelector('[data-labv="'+k+'"]'); if(sp) sp.textContent=ui.lv[k];
  const out=document.getElementById('labOut'); if(out) out.innerHTML=labOut();
  labMark();
}
function onKey(ev){
  const tag=(document.activeElement&&document.activeElement.tagName)||'';
  if(tag==='INPUT'||tag==='TEXTAREA') return;
  if(ui.scr==='scene' && (ev.key==='Enter'||ev.key===' ') && (document.activeElement===document.body||!document.activeElement)){ev.preventDefault(); ACT.adv();}
  if(ui.scr==='battle' && ui.b && ui.b.st==='q' && /^[1-4]$/.test(ev.key)){answer(+ev.key-1);}
}
function start(data){
  app=document.getElementById('app');
  if(data && data.S){S=merge(data.S); ui=data.ui||{scr:'title'};} else load();
  loadOpt();
  try{ if(window.HFM) HFM.build(); }catch(e){}
  if(!document.getElementById('toast')){ const t=document.createElement('div'); t.id='toast'; t.className='toast'; t.setAttribute('role','status'); t.hidden=true; document.body.appendChild(t); }
  app.addEventListener('click', onClick);
  app.addEventListener('input', onInput);
  document.addEventListener('keydown', onKey);
  try{ if(new Date().getHours()<5) S.st.night=1; }catch(e){}
  save();
  render();
}
const hot = window.claude && window.claude.hot;
if(hot && hot.snapshot){ try{ hot.snapshot(()=>({S:S, ui:ui})); }catch(e){} }
window.__GAME = {get S(){return S;}, set S(v){S=v;}, get ui(){return ui;}, ACT, ACH, SIDES, SQ, startScene, startBattle, startQuiz, go, Q, QBY, D, maxHP, cond, sidesDone, sqDone,
  setRandom(f){rnd=f;}, render, answer, cont, exportCode, importCode, timeoutNow(){ if(ui.b&&ui.b.st==='q') answer(-1); }, merge,
  trackFor, phOf, abgRead, ccmState, MENS, LES, AXES, get OPT(){return OPT;}, cyc, cycAt(t){ cyc.play=false; cyc.t=t; cycDraw(); }, cycAdvance, cycTm:tm, CYC_PH, setFx(v){ OPT.fx=v; applyOpt(); }, FX, priority, poolFor, figSVG, ENEMY_PART, PARTS, CHAPTERS, currentChapterOf, chapterUnlocked, labOut};
if(hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
