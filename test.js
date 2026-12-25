// 自動測試：資料完整性 + 以 jsdom 實際點擊兩部所有劇情分支、支線、戰鬥規則、模式、研究室、成就與按鈕；
// 主流程在特效 level 0 跑，另有一輪 level 2（打字機、粒子、首領登場、FLIP…）確認特效不影響邏輯。
const fs = require('fs');
const path = require('path');
const {JSDOM, VirtualConsole} = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, 'dist', 'homeostasia.html'), 'utf8');
const standalone = fs.readFileSync(path.join(__dirname, 'dist', '恆定大陸.html'), 'utf8');

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; if (fails < 120) console.log('  ✗ ' + msg); } };
const section = t => console.log('\n■ ' + t);
const envs = [];

function boot(seed, doc, opt) {
  opt = opt || {};
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/getContext|Not implemented/.test(String(e.message))) errors.push(String(e.message) + (e.detail ? ' ' + e.detail : '')); });
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(doc || ('<!doctype html><html><head></head><body>' + html + '</body></html>'), {runScripts: 'dangerously', virtualConsole: vc, url: 'https://example.test/', pretendToBeVisual: true,
    beforeParse(w) { if (opt.before) opt.before(w); else w.HTMLCanvasElement.prototype.getContext = () => null; }});
  const w = dom.window; w.__plays = 0;
  w.HTMLMediaElement.prototype.play = function () { w.__plays++; return opt.blockAudio ? Promise.reject(Object.assign(new Error('x'), {name: 'NotAllowedError'})) : Promise.resolve(); }; w.HTMLMediaElement.prototype.pause = () => {}; w.HTMLMediaElement.prototype.load = () => {};
  const G = w.__GAME;
  let s = seed || 12345;
  G.setRandom(() => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; });
  G.setFx(opt.fx == null ? 0 : opt.fx);
  const env = {w, G, errors, doc: w.document};
  envs.push(env);
  return env;
}
const acts = new Set();
function click(env, sel) {
  const el = typeof sel === 'string' ? env.doc.querySelector(sel) : sel;
  if (!el) throw new Error('找不到元素 ' + sel + '（畫面：' + env.G.ui.scr + '）');
  if (el.disabled) throw new Error('元素已停用 ' + sel);
  acts.add(el.dataset.act);
  el.click();
  scan(env);
}
const BAD = /undefined|NaN|\[object|\{name\}|\{sides[23]?\}|Infinity/;
function scan(env) {
  const t = env.doc.getElementById('app').textContent;
  ok(!BAD.test(t), '畫面出現異常字串（' + env.G.ui.scr + '）：' + (t.match(new RegExp('.{0,30}(' + BAD.source + ').{0,30}')) || [''])[0]);
  ok(env.errors.length === 0, '執行期錯誤：' + env.errors.join(' | '));
  env.errors.length = 0;
}
const correctIndex = G => { const b = G.ui.b; return b.cur.order.indexOf(G.QBY[b.cur.qid].a); };
const wrongIndex = G => { const b = G.ui.b; const q = G.QBY[b.cur.qid]; return [0, 1, 2, 3].find(i => b.cur.order[i] !== q.a && b.cur.removed.indexOf(b.cur.order[i]) < 0); };
const ansBtn = (env, i) => env.doc.querySelectorAll('[data-act="ans"]')[i];

// ───────── 1. 資料完整性 ─────────
section('資料完整性');
const {G: G0} = boot();
const D = G0.D, Q = G0.Q;
const SC = D.SCENES, EN = D.ENEMIES, SP = D.SPEAKERS, CH = D.CHAPTERS, SPR = D.SPRITES, SIDES = D.SIDES;
const TOPIC_KEYS = Object.keys(D.TOPICS);
const P1T = D.PARTS[1].topics, P2T = D.PARTS[2].topics, P3T = D.PARTS[3].topics;
ok(new Set(Q.map(q => q.id)).size === Q.length, '題目 id 不可重複');
const qtexts = new Set(); Q.forEach(q => { ok(!qtexts.has(q.q), '重複題幹：' + q.q); qtexts.add(q.q); });
Q.forEach(q => {
  ok(Array.isArray(q.o) && q.o.length === 4, '選項須為 4 個：' + q.q);
  ok(Number.isInteger(q.a) && q.a >= 0 && q.a < 4, '正解索引錯誤：' + q.q);
  ok(new Set(q.o.map(x => x.trim())).size === 4, '選項重複：' + q.q);
  ok(q.e && q.e.length > 8, '詳解太短：' + q.q);
  ok([1, 2, 3].includes(q.d), '難度錯誤：' + q.q);
  ok(TOPIC_KEYS.includes(q.t), '主題錯誤：' + q.q);
  ok(!/以上皆|以上都|以上三者|以上兩者/.test(q.o.join('')), '有「以上皆是」類選項：' + q.q);
  ok(D.TOPIC_DATE[q.t], '缺少講義日期：' + q.t);
  if (q.fig) { const s = G0.figSVG(q.fig); ok(/^<svg/.test(s) && !/NaN|undefined/.test(s), '題目圖形產生失敗：' + q.q); ok(/圖/.test(q.q), '有附圖但題幹沒提到圖：' + q.q); }
});
// 答案位置不應集中在同一個選項
{ const pos = [0, 0, 0, 0]; Q.filter(q => q.p === 2).forEach(q => pos[q.a]++); const n2 = Q.filter(q => q.p === 2).length;
  ok(pos.every(c => c > n2 * 0.15), '第二部正解位置分布不均：' + pos.join('/')); }
ok(Q.filter(q => q.p === 2).length >= 300, '第二部題目太少');
P2T.forEach(t => ok(Q.filter(q => q.t === t).length >= 30, '第二部主題題目不足：' + t));
{ const q3 = Q.filter(q => q.p === 3), pos = [0, 0, 0, 0]; q3.forEach(q => pos[q.a]++);
  ok(pos.every(c => c > q3.length * 0.15), '第三部正解位置分布不均：' + pos.join('/')); ok(q3.length >= 250, '第三部題目太少'); P3T.forEach(t => ok(q3.filter(q => q.t === t).length >= 24, '第三部主題題目不足：' + t));
  q3.filter(q => q.fig && q.fig.type === 'abg').forEach(q => { const [n, d] = G0.abgRead(q.fig.co2, q.fig.hco3); console.log('  酸鹼圖題：' + n + '｜' + d + ' → ' + q.o[q.a]); ok(q.o[q.a].indexOf(n) >= 0, '酸鹼圖題答案與判讀不符：' + q.q); }); }
ok(Q.filter(q => q.k).length >= 30, '必考題太少');
// 圖形題的答案與計算一致（向量投影）
Q.filter(q => q.fig && q.fig.type === 'vec').forEach(q => {
  const ang = q.fig.ang, m = q.fig.mag || 1; const pr = a => m * Math.cos((ang - a) * Math.PI / 180);
  const txt = q.o[q.a];
  if (/投影分別/.test(q.q)) ok(txt.indexOf(pr(0).toFixed(1).replace('-', '−')) >= 0 || txt.indexOf('+' + pr(0).toFixed(1)) >= 0, '向量題答案與計算不符：' + q.q);
  if (/幾乎記錄不到|幾乎沒有偏移/.test(q.q)) { const zero = [['Lead I', 0], ['Lead II', 60], ['Lead III', 120]].find(l => Math.abs(pr(l[1])) < 0.05); ok(zero && txt === zero[0], '向量題「垂直導程」答案錯誤：' + q.q); }
  if (/正向偏移最大/.test(q.q)) { const best = [['Lead I', 0], ['Lead II', 60], ['Lead III', 120]].sort((a, b) => pr(b[1]) - pr(a[1]))[0]; ok(txt === best[0], '向量題「最大正向」答案錯誤：' + q.q); }
});
const setFlags = new Set();
const allFx = [];
for (const sc of Object.values(SC)) { if (sc.fx) allFx.push(sc.fx); (sc.choices || []).forEach(c => c.fx && allFx.push(c.fx)); }
allFx.forEach(fx => (fx.flags || []).forEach(f => setFlags.add(f)));
const sideIds = new Set(SIDES.map(s => s.id));
function condValid(c) {
  if (!c) return true; if (c[0] === '!') c = c.slice(1);
  if (/^(p[23])?sides>=\d+$/.test(c) || /^atp>=\d+$/.test(c) || ['cls', 'cleared', 'cleared2', 'cleared3'].includes(c)) return true;
  const m = c.match(/^done_(\w+)$/); if (m) return sideIds.has(m[1]);
  return setFlags.has(c);
}
const itemKeys = ['jelly', 'adren', 'shield', 'scissors'];
for (const [id, sc] of Object.entries(SC)) {
  ok(sc.lines && sc.lines.some(l => !l[2]), '場景至少要有一行無條件台詞：' + id);
  sc.lines.forEach(l => { ok(SP[l[0]], '未知說話者 ' + l[0] + ' 在 ' + id); ok(l[1] && l[1].length, '空台詞 ' + id); ok(condValid(l[2]), '台詞條件無效（旗標從未設定）：' + id + ' ' + l[2]); ok(l[1].length <= 140, '台詞太長（手機會擠）：' + id); });
  if (sc.next) ok(SC[sc.next], '場景 ' + id + ' 的 next 不存在：' + sc.next);
  (sc.branch || []).forEach(b => { ok(SC[b.go], '分歧目標不存在：' + id + ' → ' + b.go); ok(condValid(b.if), '分歧條件無效：' + id + ' ' + b.if); });
  if (sc.choices) {
    ok(!sc.next && !sc.branch, '場景同時有 choices 與 next/branch：' + id);
    ok(sc.choices.some(c => !c.need), '每組選項至少要有一個無條件選項：' + id);
    sc.choices.forEach(c => { ok(c.go === 'END' || SC[c.go], '選項目標不存在：' + id + ' → ' + c.go); ok(condValid(c.need), '選項條件無效：' + id); });
  }
  [sc.fx].concat((sc.choices || []).map(c => c.fx)).forEach(fx => { if (fx && fx.items) Object.keys(fx.items).forEach(k => ok(itemKeys.includes(k), '未知道具 ' + k)); if (fx && fx.cls) ok(['circuit', 'meta', 'memory'].includes(fx.cls), '未知術式'); });
}
for (const s of Object.values(SP)) if (s.sp) ok(SPR[s.sp], '說話者圖像不存在：' + s.sp);
const poolOf = p => p === 'all' ? Q.filter(q => q.p === 1) : p === 'p2' ? Q.filter(q => q.p === 2) : p === 'exam' ? Q.filter(q => q.p === 1 && q.s.startsWith('國考'))
  : p === 'exam2' ? Q.filter(q => q.p === 2 && q.s.startsWith('國考')) : p === 'hot' ? Q.filter(q => q.k && q.p === 2) : p === 'p3' ? Q.filter(q => q.p === 3) : p === 'hot3' ? Q.filter(q => q.k && q.p === 3) : p === 'exam3' ? Q.filter(q => q.p === 3 && q.s.startsWith('國考')) : Q.filter(q => q.t === p);
for (const [id, e] of Object.entries(EN)) {
  ok(SPR[e.sp], '敵人圖像不存在：' + id);
  const pool = poolOf(e.pool);
  ok(pool.length > 0, '敵人出題池不存在：' + id + ' ' + e.pool);
  const usable = e.maxD ? pool.filter(q => q.d <= e.maxD) : pool;
  ok(usable.length >= e.hp * 2, '敵人 ' + id + ' 題庫不足（' + usable.length + '）');
  if (e.rule === 'hard') ok(usable.filter(q => q.d >= 2).length >= e.hp * 2, '高難度敵人 ' + id + ' 的難題不足');
  ok(!e.rule || ['nomiss', 'speed', 'hard'].includes(e.rule), '未知規則：' + id);
  ok(e.hurt.length && e.hit.length && e.intro && e.defeat, '敵人台詞缺漏：' + id);
  if (e.boss) ok(e.phase, '首領缺第二階段台詞：' + id);
  ok(G0.ENEMY_PART[id], '敵人沒有出現在任何章節或支線：' + id);
  if (G0.ENEMY_PART[id] === 2) ok(['p2', 'exam2', 'hot'].includes(e.pool) || P2T.includes(e.pool), '第二部敵人出了第一部的題：' + id);
  if (G0.ENEMY_PART[id] === 3) ok(['p3', 'exam3', 'hot3'].includes(e.pool) || P3T.includes(e.pool), '第三部敵人出了別部的題：' + id);
}
const entryScenes = new Set(), enemiesUsed = new Set();
CH.forEach(c => c.nodes.forEach(n => {
  if (n.k === 'story') { ok(SC[n.id], '節點場景不存在：' + n.id); entryScenes.add(n.id); }
  if (n.k === 'battle') { ok(EN[n.id], '節點敵人不存在：' + n.id); enemiesUsed.add(n.id); }
}));
CH.forEach(c => { if ((c.part || 1) === 2) ok(P2T.includes(c.topic) || c.topic === 'p2', '第二部章節主題錯誤：' + c.id); if (c.part === 3) ok(P3T.includes(c.topic) || c.topic === 'p3', '第三部章節主題錯誤：' + c.id); });
SIDES.forEach(s => {
  const c = CH.find(x => x.id === s.ch); ok(c, '支線章節不存在：' + s.id);
  ok(c && s.after >= 0 && s.after < c.nodes.length, '支線開放條件錯誤：' + s.id);
  ok(SPR[s.sp], '支線委託人圖像不存在：' + s.id);
  ok(s.steps.length > 0 && s.reward, '支線缺步驟或報酬：' + s.id);
  s.steps.forEach(st => { if (st.k === 'story') { ok(SC[st.id], '支線場景不存在：' + st.id); entryScenes.add(st.id); } else { ok(EN[st.id], '支線敵人不存在：' + st.id); enemiesUsed.add(st.id); } });
});
const reach = new Set(); const stack = [...entryScenes];
while (stack.length) { const id = stack.pop(); if (reach.has(id)) continue; reach.add(id); const sc = SC[id]; if (sc.next) stack.push(sc.next); (sc.branch || []).forEach(b => stack.push(b.go)); (sc.choices || []).forEach(c => c.go !== 'END' && stack.push(c.go)); }
Object.keys(SC).forEach(id => ok(reach.has(id), '孤立場景（無法到達）：' + id));
Object.keys(EN).forEach(id => ok(enemiesUsed.has(id), '未使用的敵人：' + id));
const canEnd = {}; let changed = true;
while (changed) { changed = false; for (const [id, sc] of Object.entries(SC)) { if (canEnd[id]) continue;
  let e = false; if (!sc.next && !sc.choices && !sc.branch) e = true; if (sc.next && canEnd[sc.next]) e = true;
  if (sc.choices && sc.choices.some(c => c.go === 'END' || canEnd[c.go])) e = true; if (e) { canEnd[id] = true; changed = true; } } }
Object.keys(SC).forEach(id => ok(canEnd[id], '場景無法走到結尾：' + id));
ok(new Set(G0.ACH.map(a => a.id)).size === G0.ACH.length, '成就 id 重複');
for (const [k, s] of Object.entries(SPR)) { const px = s.base || s.px; ok(Array.isArray(px) && px.length >= 5 && px.every(r => typeof r === 'string'), '像素圖格式錯誤：' + k); }
ok(D.FOCUS.length >= 8 && D.FOCUS.every(f => D.TOPICS[f.t] && f.title && f.a && f.ev), '考試重點資料不完整');
ok(D.CARDS.length >= 25 && D.CARDS.every(c => D.TOPICS[c.t] && c.q && c.a.length > 10), '簡答卡資料不完整');
console.log('  題目 ' + Q.length + '（第二部 ' + Q.filter(q => q.p === 2).length + '、必考 ' + Q.filter(q => q.k).length + '）、場景 ' + Object.keys(SC).length + '、敵人 ' + Object.keys(EN).length + '、章節 ' + CH.length + '、支線 ' + SIDES.length + '、成就 ' + G0.ACH.length + '、旗標 ' + setFlags.size + '、像素圖 ' + Object.keys(SPR).length);

// ───────── 2. 劇情：在「無旗標」與「全旗標」兩種狀態下走遍所有選項 ─────────
section('劇情：走遍三部所有場景與選項（含條件台詞、條件選項與分歧）');
{
  const seenScenes = new Set(), seenChoices = new Set(), seenText = new Set();
  let paths = 0;
  const penv = [boot(101), boot(202)];
  function prep(e, full) {
    e.G.S = e.G.merge({v: 1});
    e.G.S.started = true;
    if (full) { setFlags.forEach(f => { e.G.S.flags[f] = 1; }); e.G.S.atp = 999; e.G.S.cls = 'circuit'; e.G.S.cleared = true; e.G.S.cleared2 = true;
      SIDES.forEach(s => s.steps.forEach((x, i) => { e.G.S.done['SQ:' + s.id + ':' + i] = 1; })); }
  }
  function runFrom(sceneId, seq, full) {
    const e = penv[full ? 1 : 0]; prep(e, full);
    const node = (CH.find(c => c.nodes.some(n => n.id === sceneId)) || {id: 'c1'}).id + ':0';
    e.G.startScene(sceneId, node); scan(e);
    const counts = [], visits = {}; let guard = 0, fi = 0;
    while (e.G.ui.scr === 'scene' && guard++ < 400) {
      const id = e.G.ui.scene; seenScenes.add(id);
      seenText.add(e.G.ui.lines[e.G.ui.li][1]);
      const chs = e.doc.querySelectorAll('[data-act="choose"]');
      if (chs.length) {
        visits[id] = (visits[id] || 0) + 1;
        const k = fi < seq.length ? Math.min(seq[fi], chs.length - 1) : (visits[id] - 1) % chs.length;
        counts.push(chs.length); fi++;
        seenChoices.add(id + ':' + chs[k].dataset.i);
        click(e, chs[k]);
      } else click(e, '[data-act="adv"]');
    }
    ok(guard < 400, '劇情卡在迴圈：' + sceneId + ' ' + seq.join(','));
    ok(e.G.ui.scr === 'map' || e.G.ui.scr === 'battle' || e.G.ui.scr === 'shop', '劇情結束後應回到地圖：' + sceneId + '（' + e.G.ui.scr + '）');
    paths++;
    return counts;
  }
  for (const full of [false, true]) {
    for (const id of entryScenes) {
      const queue = [[]];
      while (queue.length && paths < 9000) {
        const seq = queue.shift();
        const counts = runFrom(id, seq, full);
        for (let p = seq.length; p < Math.min(counts.length, 5); p++)
          for (let k = 1; k < counts[p]; k++) queue.push(seq.concat(Array(p - seq.length).fill(0)).concat([k]));
      }
    }
  }
  // 分歧：逐一讓每個分歧條件成立再走一次
  const makeTrue = (e, c) => { if (!c) return; if (c[0] === '!') return; let m = c.match(/^p([23])sides>=(\d+)$/);
    if (m) { SIDES.filter(s => (CH.find(x => x.id === s.ch).part || 1) === +m[1]).slice(0, +m[2]).forEach(s => s.steps.forEach((x, i) => { e.G.S.done['SQ:' + s.id + ':' + i] = 1; })); return; }
    m = c.match(/^sides>=(\d+)$/); if (m) { SIDES.filter(s => (CH.find(x => x.id === s.ch).part || 1) === 1).slice(0, +m[1]).forEach(s => s.steps.forEach((x, i) => { e.G.S.done['SQ:' + s.id + ':' + i] = 1; })); return; }
    if (c === 'cls') { e.G.S.cls = 'meta'; return; } if (c === 'cleared') { e.G.S.cleared = true; return; } e.G.S.flags[c] = 1; };
  let branchRuns = 0;
  for (const [id, sc] of Object.entries(SC)) (sc.branch || []).forEach((br, j) => {
    const e = penv[0]; prep(e, false); makeTrue(e, br.if);
    e.G.startScene(id, 'c1:0'); let g = 0;
    while (e.G.ui.scr === 'scene' && g++ < 200) { const sid = e.G.ui.scene; seenScenes.add(sid); seenText.add(e.G.ui.lines[e.G.ui.li][1]);
      const c = e.doc.querySelector('[data-act="choose"]'); if (c) { seenChoices.add(sid + ':' + c.dataset.i); click(e, c); } else click(e, '[data-act="adv"]'); }
    ok(e.G.ui.scr !== 'scene', '分歧路線卡住：' + id + ' → ' + br.go); branchRuns++;
  });
  console.log('  分歧路線 ' + branchRuns + ' 條');
  Object.keys(SC).forEach(id => ok(seenScenes.has(id), '實際點擊時沒到達場景：' + id));
  let total = 0;
  for (const [id, sc] of Object.entries(SC)) (sc.choices || []).forEach((c, i) => { total++; ok(seenChoices.has(id + ':' + i), '選項沒被點過：' + id + ' #' + i + '「' + c.tx + '」'); });
  let lines = 0; for (const [id, sc] of Object.entries(SC)) sc.lines.forEach(l => { lines++; ok(seenText.has(l[1]), '台詞從未顯示：' + id + '「' + l[1].slice(0, 20) + '」（條件 ' + (l[2] || '無') + '）'); });
  console.log('  走過 ' + paths + ' 條路徑；場景 ' + seenScenes.size + '/' + Object.keys(SC).length + '；選項 ' + seenChoices.size + '/' + total + '；台詞 ' + lines + ' 行全部顯示過');
  // 條件台詞：有旗標時出現、沒旗標時消失
  const e1 = boot(); e1.G.S.started = true; e1.G.startScene('c1_end', 'c1:7'); const nNo = e1.G.ui.lines.length;
  const e2 = boot(); e2.G.S.started = true; e2.G.S.flags.watson_wrong = 1; e2.G.S.flags.drank = 1; e2.G.startScene('c1_end', 'c1:7');
  ok(e2.G.ui.lines.length === nNo + 1, '條件台詞數量不正確（' + nNo + ' vs ' + e2.G.ui.lines.length + '）');
  // 第二部：沒有術式時先選術式；有術式時直接出發
  const e3 = boot(); e3.G.S.started = true; e3.G.startScene('c7_intro', 'c7:0'); click(e3, '[data-act="skip"]'); click(e3, '[data-act="adv"]'); click(e3, '[data-act="skip"]');
  ok(e3.G.ui.scene === 'c7_cls' && e3.doc.querySelectorAll('[data-act="choose"]').length === 3, '第二部新玩家應先選術式');
  click(e3, '[data-act="choose"][data-i="2"]'); ok(e3.G.S.cls === 'memory' && e3.G.ui.scene === 'c7_go', '第二部選術式失敗');
  const f3 = boot(); f3.G.S.started = true; f3.G.startScene('c16_intro', 'c16:0'); click(f3, '[data-act="skip"]'); click(f3, '[data-act="adv"]');
  ok(f3.G.ui.scene === 'c16_cls' && f3.doc.querySelectorAll('[data-act="choose"]').length === 3, '第三部新玩家應先選術式');
  click(f3, '[data-act="choose"][data-i="1"]'); ok(f3.G.S.cls === 'meta' && f3.G.ui.scene === 'c16_go', '第三部選術式失敗');
  const e4 = boot(); e4.G.S.started = true; e4.G.S.cls = 'meta'; e4.G.startScene('c7_intro', 'c7:0'); click(e4, '[data-act="skip"]'); click(e4, '[data-act="adv"]');
  ok(e4.G.ui.scene === 'c7_go', '已有術式時不應再選');
  // 第一部全破旗標影響第二部開場台詞
  const e5 = boot(); e5.G.S.started = true; e5.G.S.cleared = true; e5.G.startScene('c7_intro', 'c7:0');
  ok(/熵帝倒下之後/.test(e5.G.ui.lines[0][1]), '第一部全破後，第二部開場應提到熵帝');
  // 擺渡：ATP 不足時隱藏，搭船扣 10 ATP
  const e6 = boot(); e6.G.S.started = true; e6.G.S.atp = 5; e6.G.startScene('c11_intro', 'c11:0'); click(e6, '[data-act="skip"]');
  ok(e6.doc.querySelectorAll('[data-act="choose"]').length === 1, 'ATP 不足時應隱藏搭船選項');
  e6.G.S.atp = 30; e6.G.render(); click(e6, '[data-act="choose"][data-i="0"]'); ok(e6.G.S.atp === 20, '搭船沒有扣 10 ATP（' + e6.G.S.atp + '）');
  // 隨堂問答：答錯也要能繼續，獎勵只給一次
  const e7 = boot(); e7.G.S.started = true; e7.G.startScene('c14_bowman', 'c14:2'); click(e7, '[data-act="skip"]'); const a0 = e7.G.S.atp;
  const right = () => [...e7.doc.querySelectorAll('[data-act="choose"]')].find(x => x.textContent.trim() === '10 mmHg');
  click(e7, right()); ok(e7.G.S.flags.nfp_right && e7.G.S.atp === a0 + 20, 'NFP 隨堂問答答對沒有獎勵');
  e7.G.startScene('c14_bowman', 'c14:2'); click(e7, '[data-act="skip"]'); click(e7, right()); ok(e7.G.S.atp === a0 + 20, '隨堂問答獎勵被重複發放');
  const rights = Object.entries(SC).filter(([k, sc]) => (sc.choices || []).some(c => c.fx && (c.fx.flags || []).some(f => /_right$/.test(f)))).map(([k, sc]) => sc.choices.findIndex(c => c.fx && (c.fx.flags || []).some(f => /_right$/.test(f))));
  ok(new Set(rights).size >= 3, '隨堂問答的正解位置不應總在同一個（' + rights.join(',') + '）');
}

// ───────── 3. 每個敵人：勝利、落敗或挑戰失敗 ─────────
section('戰鬥：每個敵人的勝利、落敗與規則');
const inPool = (q, p) => p === 'all' ? q.p === 1 : p === 'p2' ? q.p === 2 : p === 'exam' ? (q.p === 1 && q.s.startsWith('國考')) : p === 'exam2' ? (q.p === 2 && q.s.startsWith('國考')) : p === 'hot' ? !!q.k && q.p === 2 : p === 'p3' ? q.p === 3 : p === 'hot3' ? !!q.k && q.p === 3 : p === 'exam3' ? (q.p === 3 && q.s.startsWith('國考')) : q.t === p;
for (const id of Object.keys(EN)) {
  const e = EN[id];
  let env = boot(7); let G = env.G; G.S.started = true;
  G.startBattle(id, null); scan(env);
  const seenQ = new Set(); let turns = 0;
  ok(!!env.doc.querySelector('.rulebox') === !!e.rule, id + '：規則提示顯示錯誤');
  ok(!!env.doc.getElementById('tbar') === (e.rule === 'speed'), id + '：限時條顯示錯誤');
  ok(env.doc.querySelector('.finfo'), id + '：缺少戰鬥資訊列');
  while (G.ui.b.st !== 'win' && turns++ < 50) {
    const b = G.ui.b; ok(!seenQ.has(b.cur.qid), id + '：同一場戰鬥重複出題'); seenQ.add(b.cur.qid);
    const q = G.QBY[b.cur.qid];
    ok(inPool(q, e.pool), id + '：出了不屬於出題池的題目（' + q.t + '）');
    if (e.maxD) ok(q.d <= e.maxD, id + '：出了超過難度上限的題目');
    if (e.rule === 'hard') ok(q.d >= 2, id + '：高難度戰出了 ★ 題');
    if (q.fig) ok(env.doc.querySelector('.figbox svg'), id + '：圖形題沒有顯示圖');
    click(env, ansBtn(env, correctIndex(G)));
    ok(env.doc.querySelector('.fb.ok'), id + '：答對卻沒有顯示答對');
    click(env, '[data-act="next"]');
  }
  ok(G.ui.b.st === 'win', id + '：全部答對卻沒有勝利');
  ok(G.ui.b.reward.atp === e.atp && G.ui.b.reward.xp === e.xp, id + '：獎勵不符');
  ok(env.doc.querySelectorAll('.bstats div').length === 5 && G.S.st.beat[id] === 1, id + '：勝利資訊或圖鑑紀錄錯誤');
  click(env, '[data-act="leaveBattle"]'); ok(G.ui.scr === 'map', id + '：勝利後沒有回地圖');
  env = boot(9); G = env.G; G.S.started = true; G.startBattle(id, null);
  turns = 0;
  while (!['lose', 'fail'].includes(G.ui.b.st) && turns++ < 50) {
    click(env, ansBtn(env, wrongIndex(G)));
    ok(env.doc.querySelector('.fb.ng'), id + '：答錯卻沒有顯示答錯');
    click(env, '[data-act="next"]');
  }
  if (e.rule === 'nomiss') {
    ok(G.ui.b.st === 'fail' && turns === 1, id + '：一擊必殺應在第一次答錯就失敗');
    ok(G.S.hp === 100 && G.S.st.deaths === 0, id + '：挑戰失敗不應扣血或算倒下');
  } else {
    ok(G.ui.b.st === 'lose', id + '：一直答錯卻沒有落敗');
    ok(Math.ceil(100 / e.atk) === turns, id + '：落敗所需答錯次數與傷害不一致（' + turns + '）');
    ok(G.S.hp === G.maxHP() && G.S.st.deaths === 1, id + '：落敗後 HP 沒回滿或沒記錄');
  }
  ok(G.S.wrong.length === turns && Object.keys(G.S.due).length === turns, id + '：錯題沒記進記憶迴廊或沒排入間隔複習');
  click(env, '[data-act="retry"]'); ok(G.ui.b.st === 'q' && G.ui.b.ehp === e.hp && G.ui.b.retried, id + '：再戰沒有重置');
  click(env, '[data-act="flee"]'); click(env, '[data-act="cancel"]'); ok(G.ui.scr === 'battle', id + '：取消撤退沒回到戰鬥');
  click(env, '[data-act="flee"]'); click(env, '[data-act="confirmFlee"]'); ok(G.ui.scr === 'map', id + '：撤退沒回地圖');
}
// 出題牌堆：新題優先、錯題隔幾題才回來、最近作答的題目排後面
{
  const {G} = boot(31); G.S.started = true;
  const pool = G.poolFor('cep'); const q0 = pool[0], q1 = pool[1], q2 = pool[2];
  G.S.qs[q0.id] = {c: 1, w: 0}; G.S.recent = [q0.id];
  ok(G.priority(q1) < G.priority(q0), '沒做過的題目應比最近做過的優先');
  G.S.qs[q2.id] = {c: 0, w: 1}; G.S.wrong = [q2.id]; G.S.st.answered = 10; G.S.due[q2.id] = 15;
  ok(G.priority(q2) > G.priority(q1), '錯題在間隔到之前不應馬上出現');
  G.S.st.answered = 15; ok(G.priority(q2) < G.priority(q1), '錯題間隔到了應最優先');
}
// 限時：超時視為答錯；計時器實際倒數
{
  const env = boot(5); const {G, doc} = env; G.S.started = true;
  G.startBattle('lotto', null); const hp0 = G.S.hp;
  G.timeoutNow(); scan(env);
  ok(G.ui.b.st === 'fb' && G.ui.b.timeout && /時間到/.test(doc.querySelector('.verdict').textContent), '超時沒有視為答錯');
  ok(G.S.hp === hp0 - EN.lotto.atk && G.ui.b.timeouts === 1, '超時沒有扣血或沒記錄');
  click(env, '[data-act="next"]');
  G.ui.b.t0 = Date.now() - 21000; G.render(); scan(env);
  ok(G.ui.b.st === 'fb' && G.ui.b.timeouts === 2, '計時器到期沒有自動判定超時');
  click(env, '[data-act="next"]');
  let n = 0; while (G.ui.b.st !== 'win' && n++ < 20) { if (G.ui.b.st === 'q') click(env, ansBtn(env, correctIndex(G))); else click(env, '[data-act="next"]'); }
  ok(G.ui.b.st === 'win' && G.S.st.timedPerfect === 0, '有超時的限時戰不應拿到「快問快答」');
  const env2 = boot(6); env2.G.S.started = true; env2.G.startBattle('achfog', null); n = 0;
  while (env2.G.ui.b.st !== 'win' && n++ < 20) { if (env2.G.ui.b.st === 'q') click(env2, ansBtn(env2, correctIndex(env2.G))); else click(env2, '[data-act="next"]'); }
  ok(env2.G.S.ach.timed, '限時戰全程沒超時應解鎖「快問快答」');
}
// 道具與會心
{
  const env = boot(3); const {G} = env; G.S.started = true;
  G.S.items = {jelly: 2, adren: 1, shield: 1, scissors: 1}; G.S.hp = 50;
  G.startBattle('slot', null);
  click(env, '[data-act="item"][data-k="jelly"]'); ok(G.S.hp === 90 && G.S.items.jelly === 1, '果凍沒回 40 HP');
  click(env, '[data-act="item"][data-k="jelly"]'); ok(G.S.hp === 100, '果凍回血超過上限');
  ok(env.doc.querySelector('[data-act="item"][data-k="jelly"]').disabled, '滿血時果凍應停用');
  click(env, '[data-act="item"][data-k="scissors"]');
  ok(env.doc.querySelectorAll('.opt.cut').length === 2, '剪刀沒剪掉兩個選項');
  ok(G.ui.b.cur.removed.indexOf(G.QBY[G.ui.b.cur.qid].a) < 0, '剪刀剪到正解');
  click(env, '[data-act="item"][data-k="adren"]'); ok(G.ui.b.adren, '腎上腺素沒生效');
  click(env, ansBtn(env, correctIndex(G)));
  ok(G.ui.b.ehp === EN.slot.hp - 2, '腎上腺素沒造成雙倍傷害');
  click(env, '[data-act="next"]');
  click(env, '[data-act="item"][data-k="shield"]'); const hp0 = G.S.hp;
  click(env, ansBtn(env, wrongIndex(G)));
  ok(G.S.hp === hp0 && !G.ui.b.shield, '護盾沒擋下傷害或沒被消耗');
  click(env, '[data-act="next"]');
  ok(G.S.ach.items4, '四種道具都用過應解鎖「道具達人」');
  const c0 = G.S.st.crits;
  let phaseSeen = false;
  for (let k = 0; k < 3; k++) { click(env, ansBtn(env, correctIndex(G))); click(env, '[data-act="next"]'); const lg = env.doc.querySelector('.log'); if (lg && /部分增強/.test(lg.textContent)) phaseSeen = true; }
  ok(G.S.st.crits === c0 + 1 && G.ui.b.crits === 1, '連答三題應記錄一次會心一擊');
  ok(G.ui.b.phase && phaseSeen, '首領半血時沒有第二階段台詞');
  env.doc.dispatchEvent(new env.w.KeyboardEvent('keydown', {key: '1'}));
  ok(G.ui.b.st === 'fb', '數字鍵 1～4 無法作答');
  click(env, '[data-act="next"]'); G.S.items.adren = 1; G.ui.b.ehp = 1; G.render();
  click(env, '[data-act="item"][data-k="adren"]'); click(env, ansBtn(env, correctIndex(G))); click(env, '[data-act="next"]');
  ok(G.ui.b.st === 'win' && G.S.ach.adrenko, '腎上腺素終結首領沒解鎖成就');
}
// 職業效果
{
  const e1 = boot(); e1.G.S.started = true; e1.G.S.cls = 'circuit'; e1.G.startBattle('ectopic', null);
  ok(e1.G.ui.b.shield && e1.doc.querySelector('.st.s'), '迴路術士開場應有護盾');
  const e2 = boot(); e2.G.S.started = true; e2.G.S.cls = 'meta'; e2.G.startBattle('ectopic', null);
  let n = 0; while (e2.G.ui.b.st !== 'win' && n++ < 10) { if (e2.G.ui.b.st === 'q') click(e2, ansBtn(e2, correctIndex(e2.G))); else click(e2, '[data-act="next"]'); }
  ok(e2.G.ui.b.reward.atp === Math.round(EN.ectopic.atp * 1.3), '代謝術士 ATP 加成錯誤');
  const e3 = boot(); e3.G.S.started = true; e3.G.S.cls = 'memory'; e3.G.startBattle('ectopic', null);
  n = 0; while (e3.G.ui.b.st !== 'win' && n++ < 10) { if (e3.G.ui.b.st === 'q') click(e3, ansBtn(e3, correctIndex(e3.G))); else click(e3, '[data-act="next"]'); }
  ok(e3.G.ui.b.reward.xp === Math.round(EN.ectopic.xp * 1.3), '記憶術士經驗加成錯誤');
  e3.G.S.wrong = [Q[0].id]; e3.G.S.qs[Q[0].id] = {c: 0, w: 1}; e3.G.S.due[Q[0].id] = 3; const atp0 = e3.G.S.atp;
  e3.G.go('review'); click(e3, '[data-act="startReview"]'); click(e3, ansBtn(e3, correctIndex(e3.G)));
  ok(e3.G.S.atp === atp0 + 5 && e3.G.S.wrong.length === 0 && !e3.G.S.due[Q[0].id], '記憶術士複習加成或錯題移出錯誤');
  const e4 = boot(); e4.G.S.started = true; e4.G.go('map'); ok(e4.doc.querySelector('.clspick'), '沒有職業時地圖應顯示術式選擇');
  click(e4, '[data-act="pickCls"][data-k="meta"]'); ok(e4.G.S.cls === 'meta' && !e4.doc.querySelector('.clspick'), '補選術式失敗');
}

// ───────── 4. 完整破關：三部主線 + 全部支線 + 所有結局 ─────────
section('完整破關：三部主線、全部支線、九種結局');
{
  const env = boot(2024); const {G, doc} = env;
  click(env, '[data-act="newGame"]'); doc.getElementById('nameInput').value = '傑夫';
  click(env, '[data-act="setName"]'); ok(G.ui.scr === 'scene' && G.S.name === '傑夫' && G.ui.scene === 'c0_intro', '命名後沒開始第一部序章');
  let battles = 0, wrongs = 0, deaths = 0;
  const visits = {};
  const playScene = () => { let g = 0; while (G.ui.scr === 'scene' && g++ < 300) {
    const c = doc.querySelectorAll('[data-act="choose"]');
    if (c.length) { const id = G.ui.scene; visits[id] = (visits[id] || 0) + 1; click(env, c[(visits[id] - 1) % c.length]); }
    else click(env, '[data-act="adv"]'); } };
  const playBattle = () => { battles++; let t = 0;
    while (['q', 'fb'].includes(G.ui.b.st) && t++ < 80) {
      if (G.ui.b.st === 'q') {
        if (t % 4 === 1) { const its = [...doc.querySelectorAll('[data-act="item"]:not([disabled])')]; if (its.length) click(env, its[(battles + t) % its.length]); }
        const wrong = (t % 5 === 0) && G.S.hp > 40 && G.ui.b.rule !== 'nomiss'; if (wrong) wrongs++;
        click(env, ansBtn(env, wrong ? wrongIndex(G) : correctIndex(G)));
      } else click(env, '[data-act="next"]');
    }
    if (G.ui.b.st !== 'win') { deaths++; click(env, '[data-act="retry"]'); return playBattle(); }
    click(env, '[data-act="leaveBattle"]'); };
  const drive = () => { let g = 0; while (g++ < 30) {
    if (G.ui.scr === 'scene') playScene(); else if (G.ui.scr === 'battle') playBattle();
    else if (G.ui.scr === 'shop') { const buy = doc.querySelector('[data-act="buy"]:not([disabled])'); if (buy) click(env, buy); const rest = doc.querySelector('[data-act="rest"]:not([disabled])'); if (rest) click(env, rest); click(env, '[data-act="leaveShop"]'); }
    else break; } };
  const playPart = p => { let guard = 0;
    while (guard++ < 500) {
      if (G.ui.scr !== 'map') G.go('map');
      if (p > 1 && !doc.querySelector('.partseg .tog.on[data-p="' + p + '"]')) click(env, '.partseg [data-act="part"][data-p="' + p + '"]');
      const sq = doc.querySelector('[data-act="sq"]');
      if (sq) { click(env, sq); drive(); continue; }
      const btn = doc.querySelector('.node.now [data-act="node"]');
      if (!btn) break;
      click(env, btn); drive();
    }
    for (const s of SIDES.filter(s => (CH.find(c => c.id === s.ch).part || 1) === p)) { let g = 0; while (!G.sqDone(G.SQ[s.id]) && g++ < 10) { G.go('quests', {qtab: 'side'}); const b = doc.querySelector('[data-act="sq"][data-id="' + s.id + '"]'); if (!b) break; click(env, b); drive(); } }
  };
  drive();
  ok(!!G.S.cls, '序章沒有選到術式');
  playPart(1);
  const p1 = CH.filter(c => !(c.part > 1)), p2 = CH.filter(c => c.part === 2), p3 = CH.filter(c => c.part === 3);
  ok(p1.every(c => c.nodes.every((n, i) => G.S.done[c.id + ':' + i])), '第一部有主線節點沒完成');
  ok(G.S.cleared && G.S.flags.end_a && G.S.flags.true_end, '第一部應走到調和結局與真結局');
  ok(p2.every(c => !G.S.done[c.id + ':0']), '第一部破關時不應自動進行第二部');
  // 第二部
  G.go('title'); click(env, '[data-act="part"][data-p="2"]'); ok(G.ui.scr === 'map' && G.ui.sel === 'c7' && G.S.part === 2, '標題畫面進入第二部失敗');
  playPart(2);
  ok(p2.every(c => c.nodes.every((n, i) => G.S.done[c.id + ':' + i])), '第二部有主線節點沒完成');
  ok(p3.every(c => !G.S.done[c.id + ':0']), '第二部破關時不應自動進行第三部');
  G.go('title'); click(env, '[data-act="part"][data-p="3"]'); ok(G.ui.scr === 'map' && G.ui.sel === 'c16' && G.S.part === 3, '標題畫面進入第三部失敗');
  playPart(3);
  ok(p3.every(c => c.nodes.every((n, i) => G.S.done[c.id + ':' + i])), '第三部有主線節點沒完成');
  ok(G.S.cleared3 && G.S.flags.end3_b, '第三部第一輪應走到「向下調節」');
  G.go('map', {sel: 'c26'}); scan(env); click(env, '.node [data-act="node"][data-i="3"]');
  click(env, '[data-act="skip"]'); click(env, '[data-act="choose"][data-i="1"]'); playScene();
  ok(G.S.flags.end3_a && G.S.flags.true_end3 && G.ui.scr === 'map' && G.ui.sel === 'c26', '重看第三部結局應能走到「夠了」與真結局');
  G.ACT.part({dataset: {p: '2'}});
  ok(G.sidesDone() === SIDES.length, '支線沒全部完成（' + G.sidesDone() + '／' + SIDES.length + '）');
  ok(G.S.cleared2 && G.S.flags.end2_a && G.S.flags.true_end2, '第二部應走到「油門與煞車」與真結局');
  console.log('  打了 ' + battles + ' 場、故意答錯 ' + wrongs + ' 題、重打 ' + deaths + ' 次；LV ' + G.S.lv + '、ATP ' + G.S.atp + '、錯題 ' + G.S.wrong.length);
  G.go('map', {sel: 'c6'}); click(env, '.node [data-act="node"][data-i="3"]');
  click(env, '[data-act="skip"]'); click(env, '[data-act="choose"][data-i="1"]'); playScene();
  ok(G.S.flags.end_b, '重看結局沒能選到冰封結局');
  G.go('map', {sel: 'c15'}); click(env, '.node [data-act="node"][data-i="3"]');
  click(env, '[data-act="skip"]'); click(env, '[data-act="choose"][data-i="1"]'); playScene();
  ok(G.S.flags.end2_b && G.ui.scr === 'map' && G.ui.sel === 'c15', '重看第二部結局沒能選到「血流不止」或沒回到第二部地圖');
  const expect = ['first_win', 'prologue', 'seal1', 'seal5', 'final', 'end_a', 'end_b', 'true_end', 'exam', 'side7', 'side_all', 'items4', 'shop10',
    'p2_start', 'bell1', 'bell2', 'bell3', 'bell4', 'bell5', 'bell6', 'bell7', 'bell8', 'final2', 'end2_a', 'end2_b', 'true_end2', 'exam2', 'oracle', 'p2side6', 'p2side_all', 'beast20', 'p3_start', 'beacon1', 'beacon2', 'beacon3', 'beacon4', 'beacon5', 'beacon6', 'beacon7', 'beacon8', 'beacon9', 'beacon10', 'final3', 'end3_a', 'end3_b', 'true_end3', 'exam3', 'oracle3', 'p3side_all'];
  expect.forEach(a => ok(G.S.ach[a], '破關後應解鎖成就：' + a + (a === 'items4' ? JSON.stringify([G.S.st.used, G.S.items]) : '')));
  console.log('  已解鎖成就 ' + Object.keys(G.S.ach).length + '／' + G0.ACH.length);
  G.go('quests', {qtab: 'side'}); ok(doc.querySelectorAll('.sq.done').length === SIDES.length, '任務日誌支線完成數錯誤');
  click(env, '[data-act="qtab"][data-t="main"]'); ok(doc.querySelectorAll('.ql.done').length === CH.length, '任務日誌主線完成數錯誤');
  click(env, '[data-act="gotoCh"][data-c="c12"]'); ok(G.ui.scr === 'map' && G.ui.sel === 'c12', '任務日誌前往章節失敗');
  ok(doc.querySelectorAll('.tabs .tab').length === p2.length, '第二部地圖應只顯示第二部章節');
  click(env, '.partseg [data-act="part"][data-p="1"]'); ok(doc.querySelectorAll('.tabs .tab').length === p1.length && G.ui.sel === 'c6', '切回第一部失敗');
  click(env, '[data-act="bestiary"]'); ok(doc.querySelectorAll('.be').length === Object.keys(EN).filter(k => G0.ENEMY_PART[k] === 1).length, '怪物圖鑑第一部數量錯誤');
  click(env, '[data-act="bpart"][data-p="2"]'); ok(doc.querySelectorAll('.be.got').length === Object.keys(EN).filter(k => G0.ENEMY_PART[k] === 2).length, '第二部敵人都打過，圖鑑應全亮');
  click(env, '[data-act="bpart"][data-p="3"]'); ok(doc.querySelectorAll('.be.got').length === Object.keys(EN).filter(k => G0.ENEMY_PART[k] === 3).length, '第三部敵人都打過，圖鑑應全亮');
  const code = G.exportCode(); ok(code.length > 100, '匯出代碼太短');
  const env2 = boot(1); env2.G.go('settings'); env2.doc.getElementById('importBox').value = code; click(env2, '[data-act="importSave"]');
  ok(env2.G.S.cleared2 && env2.G.S.cleared3 && env2.G.S.ch3 === G.S.ch3 && env2.G.S.name === '傑夫' && Object.keys(env2.G.S.ach).length === Object.keys(G.S.ach).length && env2.G.S.ch2 === G.S.ch2, '匯入存檔後資料不一致');
  env2.G.go('settings'); env2.doc.getElementById('importBox').value = '亂打一通'; click(env2, '[data-act="importSave"]');
  ok(env2.G.ui.scr === 'settings' && env2.G.S.cleared, '錯誤代碼不應覆蓋存檔');
  click(env, '[data-act="map"]'); click(env, '[data-act="title"]'); ok(doc.querySelector('[data-act="cont"]'), '有存檔時應有「繼續冒險」');
  click(env, '[data-act="cont"]'); ok(G.ui.scr === 'map', '繼續冒險沒進地圖');
}
// 未達支線門檻 → 不會進真結局
{
  const env = boot(); const {G} = env; G.S.started = true; G.S.cls = 'circuit';
  G.startScene('c6_end', 'c6:3'); click(env, '[data-act="skip"]'); click(env, '[data-act="choose"][data-i="0"]');
  let g = 0; while (G.ui.scr === 'scene' && g++ < 50) click(env, '[data-act="adv"]');
  ok(G.S.flags.end_a && !G.S.flags.true_end, '第一部支線不足時不應進入真結局');
  G.startScene('c15_end', 'c15:3'); click(env, '[data-act="skip"]'); click(env, '[data-act="choose"][data-i="0"]');
  g = 0; while (G.ui.scr === 'scene' && g++ < 50) click(env, '[data-act="adv"]');
  ok(G.S.flags.end2_a && !G.S.flags.true_end2, '第二部支線不足時不應進入真結局');
  G.startScene('c26_end', 'c26:3'); click(env, '[data-act="skip"]'); click(env, '[data-act="choose"][data-i="1"]');
  g = 0; while (G.ui.scr === 'scene' && g++ < 50) click(env, '[data-act="adv"]');
  ok(G.S.flags.end3_a && !G.S.flags.true_end3, '第三部支線不足時不應進入真結局');
}
// 第三部獨立開始
{
  const env = boot(78); const {G, doc} = env;
  click(env, '[data-act="newGame3"]'); ok(G.ui.scr === 'name' && G.ui.part === 3 && /第三部/.test(doc.body.textContent), '新玩家點第三部應先命名');
  click(env, '[data-act="setName"]'); ok(G.ui.scene === 'c16_intro' && G.S.part === 3, '命名後沒開始第三部');
  let g = 0; while (G.ui.scr === 'scene' && g++ < 80) { const c = doc.querySelector('[data-act="choose"]'); if (c) click(env, c); else click(env, '[data-act="adv"]'); }
  ok(G.ui.scr === 'map' && G.ui.sel === 'c16' && G.S.cls === 'circuit' && G.chapterUnlocked(16) && !G.chapterUnlocked(17), '第三部序幕結束後應回到第三部地圖');
  ok(doc.querySelectorAll('.tabs .tab').length === 11, '第三部地圖章節數錯誤');
  click(env, '[data-act="title"]'); ok(doc.querySelector('[data-act="cont"] small').textContent.indexOf('第三部') >= 0, '繼續冒險應顯示目前在第三部');
  G.ACT.newGame3(); ok(G.ui.scr === 'map' && G.ui.sel === 'c16', '已有存檔時 newGame3 應直接進第三部地圖');
}
// 第二部獨立開始：新玩家直接從標題進第二部
{
  const env = boot(77); const {G, doc} = env;
  click(env, '[data-act="newGame2"]'); ok(G.ui.scr === 'name' && G.ui.part === 2, '新玩家點第二部應先命名');
  click(env, '[data-act="setName"]'); ok(G.ui.scene === 'c7_intro' && G.S.part === 2, '命名後沒開始第二部');
  let g = 0; while (G.ui.scr === 'scene' && g++ < 80) { const c = doc.querySelector('[data-act="choose"]'); if (c) click(env, c); else click(env, '[data-act="adv"]'); }
  ok(G.ui.scr === 'map' && G.ui.sel === 'c7' && G.S.cls === 'circuit', '第二部序幕結束後應回到第二部地圖並有術式');
  ok(!G.chapterUnlocked(1) && G.chapterUnlocked(0) && G.chapterUnlocked(7), '兩部的第一章都應開放，其餘依序解鎖');
  click(env, '[data-act="title"]'); ok(doc.querySelector('[data-act="cont"] small').textContent.indexOf('第二部') >= 0, '繼續冒險應顯示目前在第二部');
  click(env, '[data-act="part"][data-p="2"]'); ok(G.ui.scr === 'map' && G.ui.sel === 'c7', '已有存檔時點第二部應直接進地圖');
  G.ACT.newGame2(); ok(G.ui.scr === 'map' && G.ui.sel === 'c7', '已有存檔時 newGame2 應直接進第二部地圖');
}

// ───────── 5. 其他模式與按鈕 ─────────
section('其他模式、研究室、考試重點、簡答卡、設定');
{
  const env = boot(77); const {G, doc} = env;
  click(env, '[data-act="practice"]'); ok(G.ui.scr === 'practice' && G.ui.topics.join() === P3T.join(), '新玩家試煉塔應預設第三部主題'); click(env, '[data-act="grp"][data-g="2"]');
  P2T.slice(1).forEach(t => click(env, '[data-act="togTopic"][data-t="' + t + '"]'));
  ok(G.ui.topics.length === 1 && G.ui.topics[0] === P2T[0], '主題切換錯誤');
  click(env, '[data-act="togTopic"][data-t="' + P2T[0] + '"]'); ok(G.ui.topics.length === 1, '不可把主題全部關掉');
  ['20', '50', 'all', '10'].forEach(n => click(env, '[data-act="setCount"][data-n="' + n + '"]'));
  const exN = Q.filter(q => q.t === P2T[0] && q.s.startsWith('國考')).length, hotN = Q.filter(q => q.t === P2T[0] && q.k).length;
  click(env, '[data-act="setSrc"][data-s="exam"]'); ok(new RegExp('符合條件：' + exN + ' 題').test(doc.body.textContent), '只出國考題的數量顯示錯誤');
  click(env, '[data-act="setSrc"][data-s="hot"]'); ok(new RegExp('符合條件：' + hotN + ' 題').test(doc.body.textContent), '只出必考題的數量顯示錯誤');
  click(env, '[data-act="setSrc"][data-s="all"]');
  click(env, '[data-act="grp"][data-g="1"]'); ok(G.ui.topics.join() === P1T.join(), '「只選第一部」錯誤');
  click(env, '[data-act="grp"][data-g="all"]'); ok(G.ui.topics.length === TOPIC_KEYS.length, '「全部主題」錯誤');
  click(env, '[data-act="grp"][data-g="2"]');
  click(env, '[data-act="startPractice"]'); ok(G.ui.b.list.length === 10, '試煉塔題數不是 10');
  let i = 0, qn = 0;
  while (G.ui.b.st !== 'done' && i++ < 30) {
    if (G.ui.b.st === 'q') { const wrong = !(qn++ % 2); const q = G.QBY[G.ui.b.cur.qid]; const pickI = wrong ? wrongIndex(G) : correctIndex(G); const pickText = q.o[G.ui.b.cur.order[pickI]];
      click(env, ansBtn(env, pickI));
      ok(doc.querySelector('.fb .expbox .exp-h') && doc.querySelector('.fb .expbox .exp').textContent === q.e, '作答後沒有顯示解析區塊');
      ok(doc.querySelector('.fb .pick.ok span').textContent === q.o[q.a], '解析沒有寫出正解內容');
      ok(doc.querySelector('.fb .exp-src').textContent.indexOf(q.s) === 0, '解析沒有標出處');
      if (wrong) ok(doc.querySelector('.fb .pick.ng span').textContent === pickText, '答錯時沒有顯示你選的選項');
      else ok(!doc.querySelector('.fb .pick.ng'), '答對時不應顯示「你選」');
    } else click(env, '[data-act="next"]'); }
  ok(G.ui.b.st === 'done' && G.ui.b.answered === 10, '試煉塔沒有結算');
  ok(doc.querySelectorAll('.misslist li').length === G.ui.b.missed.length && G.ui.b.missed.length === 5, '結算錯題列表數量不符');
  ok([...doc.querySelectorAll('.misslist li')].every(li => li.querySelector('details[open]') && li.querySelector('.pick.ng') && li.querySelector('.exp').textContent.length > 8), '結算的錯題沒有展開解析與你選的答案');
  ok(doc.querySelectorAll('.rightlist li').length === 5 && [...doc.querySelectorAll('.rightlist .exp')].every(e => e.textContent.length > 8), '結算的答對題目沒有解析');
  const wrongIds = G.ui.b.hist.filter(h => !h.ok).map(h => h.id), setup0 = G.ui.b.setup;
  click(env, '[data-act="redoWrong"]'); ok(G.ui.b.title === '錯題重做' && G.ui.b.list.length === 5 && G.ui.b.list.every(id => wrongIds.includes(id)), '「錯題再做一次」題目不對');
  i = 0; while (G.ui.b.st !== 'done' && i++ < 20) { if (G.ui.b.st === 'q') click(env, ansBtn(env, correctIndex(G))); else click(env, '[data-act="next"]'); }
  ok(G.ui.b.st === 'done' && !doc.querySelector('[data-act="redoWrong"]') && /全部答對/.test(doc.body.textContent), '錯題重做全對後結算錯誤');
  ok(G.ui.b.setup === setup0, '錯題重做應保留原本的試煉塔設定');
  click(env, '[data-act="againPractice"]'); ok(G.ui.scr === 'practice' && G.ui.topics.join() === P2T.join(), '再來一輪沒保留設定');
  click(env, '[data-act="startPractice"]'); click(env, ansBtn(env, correctIndex(G))); click(env, '[data-act="next"]');
  click(env, '[data-act="endQuiz"]'); ok(G.ui.b.st === 'done' && G.ui.b.answered === 1, '中途結算失敗');
  click(env, '[data-act="againPractice"]');
  click(env, '[data-act="setPMode"][data-m="survival"]'); ok(!doc.querySelector('[data-act="setCount"]'), '生存模式不應顯示題數');
  click(env, '[data-act="startPractice"]'); ok(G.ui.b.mode === 'survival' && G.ui.b.lives === 3, '生存模式沒開始');
  for (let k = 0; k < 35; k++) { click(env, ansBtn(env, correctIndex(G))); click(env, '[data-act="next"]'); }
  ok(G.ui.b.list.length >= 35, '生存模式題目用完後沒有接續');
  let lives = 3; while (G.ui.b.st !== 'done') { click(env, ansBtn(env, wrongIndex(G))); ok(G.ui.b.lives === --lives, '生存模式扣命錯誤'); click(env, '[data-act="next"]'); }
  ok(G.S.st.survBest === 35 && G.S.ach.survival30, '生存模式紀錄或成就錯誤（' + G.S.st.survBest + '）');
  ok(/新紀錄/.test(doc.body.textContent), '生存模式沒有顯示新紀錄');
  click(env, '[data-act="againPractice"]'); click(env, '[data-act="setPMode"][data-m="normal"]');
  // 兩部全部題目各作答一次（同時檢查每題都能正常顯示）
  click(env, '[data-act="grp"][data-g="all"]'); click(env, '[data-act="setCount"][data-n="all"]'); click(env, '[data-act="startPractice"]');
  ok(G.ui.b.list.length === Q.length, '全部題目數量錯誤');
  const seen = new Set(); i = 0;
  while (G.ui.b.st !== 'done' && i++ < 3000) {
    if (G.ui.b.st === 'q') { seen.add(G.ui.b.cur.qid); ok(doc.querySelectorAll('.opt').length === 4, '選項不是 4 個');
      const q = G.QBY[G.ui.b.cur.qid]; if (q.fig) ok(doc.querySelector('.figbox svg'), '圖形題沒顯示圖：' + q.q); if (q.k) ok(doc.querySelector('.qmeta .hot'), '必考題沒有標記');
      click(env, ansBtn(env, correctIndex(G))); ok(doc.querySelector('.fb.ok .exp').textContent.length > 5, '詳解沒顯示'); }
    else click(env, '[data-act="next"]');
  }
  ok(seen.size === Q.length, '全部練習沒有涵蓋所有題目');
  ok(G.S.ach.seen_all && G.S.ach.m_beh && G.S.ach.m_renal && G.S.ach.m_cep && P3T.every(t => G.S.ach['m_' + t]) && G.S.ach.exam_all && G.S.ach.hot_all && G.S.ach.c500, '全部答對後成就沒解鎖');
  click(env, '[data-act="title"]');
  // 記憶迴廊
  G.S.wrong = Q.slice(0, 7).map(q => q.id); G.S.started = true;
  click(env, '[data-act="review"]'); ok(doc.querySelectorAll('.rlist li').length === 7, '記憶迴廊列表數量錯誤');
  click(env, '[data-act="map"]'); ok(G.ui.scr === 'map', '迴廊回地圖失敗');
  click(env, '[data-act="shopFromMap"]'); ok(G.ui.scr === 'shop' && !G.ui.node, '地圖開商店失敗'); click(env, '[data-act="leaveShop"]');
  click(env, '[data-act="quests"]'); ok(G.ui.scr === 'quests', '地圖開任務日誌失敗'); click(env, '[data-act="map"]');
  click(env, '[data-act="ach"]'); ok(G.ui.scr === 'ach' && doc.querySelectorAll('.ac').length === G0.ACH.length, '成就畫面數量錯誤');
  ok(doc.querySelectorAll('.ac:not(.got)').length > 0 && /隱藏成就/.test(doc.body.textContent), '隱藏成就沒有遮蔽');
  click(env, '[data-act="map"]');
  click(env, '[data-act="review"]'); click(env, '[data-act="startReview"]'); i = 0;
  while (G.ui.b.st !== 'done' && i++ < 60) { if (G.ui.b.st === 'q') click(env, ansBtn(env, correctIndex(G))); else click(env, '[data-act="next"]'); }
  ok(G.S.wrong.length === 0 && G.S.st.reviewOut === 7, '複習答對後沒移出錯題');
  click(env, '[data-act="review"]');
  G.S.wrong = [Q[1].id]; G.render();
  click(env, '[data-act="clearWrong"]'); click(env, '[data-act="cancel"]'); ok(G.ui.scr === 'review', '取消清空沒回迴廊');
  click(env, '[data-act="clearWrong"]'); click(env, '[data-act="confirmClearWrong"]'); ok(G.S.wrong.length === 0 && doc.querySelector('.empty'), '清空錯題失敗');
  G.go('title');
  click(env, '[data-act="stats"]'); ok(doc.querySelectorAll('.stats li').length === TOPIC_KEYS.length, '圖鑑主題數量錯誤'); click(env, '[data-act="title"]');
  click(env, '[data-act="quests"]'); click(env, '[data-act="qtab"][data-t="side"]'); ok(doc.querySelectorAll('.sq').length === SIDES.length, '任務日誌支線數量錯誤');
  G.go('title');
  // 研究室：五個工具，滑桿與預設值
  click(env, '[data-act="lab"]'); ok(G.ui.scr === 'lab' && doc.getElementById('labOut'), '研究室沒開');
  const slide = (k, v) => { const el = doc.querySelector('[data-lab="' + k + '"]'); ok(el, '找不到滑桿 ' + k); el.value = String(v); el.dispatchEvent(new env.w.Event('input', {bubbles: true})); scan(env); };
  const out = () => doc.getElementById('labOut').textContent;
  // 第三部五個工具
  if (G.ui.lt !== 'abg') { ok(G.S.part !== 3, '第三部研究室應預設酸鹼判讀器'); click(env, '[data-act="labTab"][data-t="abg"]'); }
  ok(G.ui.lt === 'abg' && /7\.40/.test(out()) && /正常範圍/.test(out()), '酸鹼判讀器基準值錯誤');
  const pre = v => click(env, '[data-act="labSet"][data-k="preset"][data-v="' + v + '"]');
  [['ab_vom', /代謝性鹼中毒/], ['ab_dia', /代謝性酸中毒/], ['ab_dka', /代謝性酸中毒.*呼吸代償中/], ['ab_op', /呼吸性酸中毒.*未代償/], ['ab_copd', /呼吸性酸中毒.*腎臟代償中/], ['ab_hyp', /呼吸性鹼中毒.*未代償/], ['ab_n', /正常範圍/]].forEach(([k, re]) => { pre(k); ok(re.test(out()), '酸鹼預設判讀錯誤：' + k + ' ' + out().slice(-160)); });
  slide('co2', 70); slide('hco3', 12); ok(/混合性酸中毒/.test(out()), '混合性酸中毒判讀錯誤');
  for (let c = 15; c <= 90; c += 5) for (let h = 5; h <= 48; h += 3) { const p = G.phOf(c, h), r = G.abgRead(c, h)[0]; ok(p < 7.35 ? /酸中毒/.test(r) : p > 7.45 ? /鹼中毒/.test(r) : /正常/.test(r), '酸鹼判讀與 pH 矛盾：' + c + ',' + h + ' ' + p.toFixed(2) + r); }
  click(env, '[data-act="labTab"][data-t="ccm"]'); ok(/內髓最深處 300/.test(out()) && G.ccmState(1).A[0] === 200 && G.ccmState(1).I[0] === 400, '逆流倍增第一步應為 400／200');
  { let last = 0; for (let k = 0; k <= 16; k++) { const v = G.ccmState(k).I[5]; ok(v >= last && v <= 1200, '髓質濃度應逐步上升'); last = v; } ok(last >= 700, '梯度最後應明顯建立（' + last + '）'); const f = G.ccmState(16); ok(f.I.every((v, i) => !i || v >= f.I[i - 1]), '髓質應越深越濃'); console.log('  逆流倍增第 16 步間質：' + f.I.join('、')); }
  slide('stp', 16); slide('adh', 0); ok(/尿液約 60/.test(out()), '沒有 ADH 時應排稀尿'); pre('cc_f'); pre('cc_0'); ok(/尿液約 300/.test(out()), '沒有梯度時尿液不應濃於 300');
  click(env, '[data-act="labTab"][data-t="mens"]'); for (let d = 1; d <= 28; d++) slide('day', d);
  pre('mn_14'); ok(/LH surge/.test(out()), '第 14 天應為 LH surge'); pre('mn_21'); ok(/分泌期/.test(out()) && G.MENS.p4(21) > G.MENS.p4(10) * 5, '黃體期黃體素應高');
  click(env, '[data-act="labTab"][data-t="axis"]');
  Object.keys(G.AXES).forEach(ax => { click(env, '[data-act="labSet"][data-k="ax"][data-v="' + ax + '"]'); const n = doc.querySelectorAll('[data-k="les"]').length; for (let j = 0; j < n; j++) { const b = doc.querySelectorAll('[data-k="les"]')[j]; click(env, b); ok(/例：|正常/.test(out()), '內分泌軸缺例子'); } });
  click(env, '[data-act="labSet"][data-k="ax"][data-v="hpt"]'); click(env, '[data-act="labSet"][data-k="les"][data-v="ab"]'); ok(/Graves/.test(out()) && /TSH ↓/.test(out()), 'Graves 應為 TSH 低');
  click(env, '[data-act="labSet"][data-k="ax"][data-v="hpa"]'); ok(!/Graves|undefined/.test(out()), '切換軸後不適用的病灶應回到正常');
  click(env, '[data-act="labTab"][data-t="capi"]'); doc.querySelectorAll('[data-k="cst"]').length === 7 || ok(false, '鈣磷情境數量錯誤');
  for (let j = 0; j < 7; j++) click(env, doc.querySelectorAll('[data-k="cst"]')[j]);
  click(env, '[data-act="labTab"][data-t="cycle"]');
  // 心臟跳動全覽：各時期的電、機械、瓣膜、心音要對得上
  ok(G.ui.lt === 'cycle' && doc.getElementById('cy-heart') && doc.querySelectorAll('.cystrips polyline').length === 8, '研究室應能打開心臟跳動全覽');
  const tmc = G.cycTm, at = b => { G.cycAt(tmc(b)); scan(env); };
  const vrot = id => [...doc.querySelectorAll('#' + id + ' line')].map(l => +/rotate\((-?[\d.]+)/.exec(l.getAttribute('transform'))[1]);
  const isOpen = id => vrot(id).every(a => Math.abs(a) > 60), isShut = id => vrot(id).every(a => Math.abs(a) < 1);
  const lvRed = () => { const st = [...doc.querySelectorAll('#cy-gLV stop')]; return st.some((x, i) => x.getAttribute('stop-color') === '#e0464b' && i < 5 && +st[i + 1].getAttribute('offset') > +x.getAttribute('offset') - 1e-9 && +st[3].getAttribute('offset') - +st[2].getAttribute('offset') > 0.01); };
  const ph = () => doc.getElementById('cy-name').textContent;
  at(0.02); ok(/竇房結放電/.test(ph()) && isOpen('cy-mv') && isShut('cy-av') && !lvRed() && doc.getElementById('cy-d1').style.opacity === '1', '0.02 s：SA 放電、房室瓣開、心室靜止、傳導點在跑');
  at(0.1); ok(/房室結延遲/.test(ph()) && doc.getElementById('cy-f1').style.opacity === '1', '0.10 s：房室結延遲與心房收縮充血');
  at(0.22); ok(/等容收縮/.test(ph()) && isShut('cy-mv') && isShut('cy-tv') && isShut('cy-av') && /S1/.test(doc.getElementById('cy-s').textContent), '等容收縮期：四瓣全關並標示 S1');
  const v22 = parseInt(doc.getElementById('cy-k4').textContent);
  at(0.3); ok(/快速射血/.test(ph()) && isOpen('cy-av') && isOpen('cy-pv') && isShut('cy-mv') && lvRed() && /平台期/.test(doc.getElementById('cy-st2').textContent), '快速射血期：半月瓣開、心室去極化平台期');
  ok(parseInt(doc.getElementById('cy-k4').textContent) < v22 && doc.getElementById('cy-f3').style.opacity === '1', '射血時容積應下降並顯示血流');
  at(0.5); ok(/等容舒張/.test(ph()) && isShut('cy-av') && isShut('cy-mv') && /S2/.test(doc.getElementById('cy-s').textContent) && !lvRed(), '等容舒張期：四瓣全關、S2、心室已再極化');
  at(0.6); ok(/快速充血/.test(ph()) && isOpen('cy-mv') && parseInt(doc.getElementById('cy-k4').textContent) > 50, '快速充血期：房室瓣開、容積回升');
  ok(!/-\d/.test(doc.getElementById('labOut').textContent), '膜電位應使用負號 −，不應出現連字號');
  click(env, '[data-act="cyc"][data-c="next"]'); ok(/減緩充血/.test(ph()) && !G.cyc.play, '「下一期」錯誤');
  click(env, '[data-act="cyc"][data-c="next"]'); ok(/竇房結放電/.test(ph()), '最後一期的下一期應回到第一期');
  click(env, '[data-act="cyc"][data-c="prev"]'); ok(/減緩充血/.test(ph()), '「上一期」錯誤');
  click(env, '[data-act="cyc"][data-c="jump"][data-v="4"]'); ok(/快速射血/.test(ph()) && doc.querySelector('[data-act="cyc"][data-c="jump"][data-v="4"]').classList.contains('on'), '點時期跳轉錯誤');
  click(env, '[data-act="cyc"][data-c="spd"][data-v="1"]'); ok(G.cyc.spd === 1, '速度切換錯誤');
  click(env, '[data-act="cyc"][data-c="snd"]'); ok(!G.cyc.snd && /關/.test(doc.getElementById('cy-snd').textContent), '心音音效開關錯誤'); click(env, '[data-act="cyc"][data-c="snd"]');
  click(env, '[data-act="cyc"][data-c="beat"]');
  click(env, '[data-act="cyc"][data-c="toggle"]'); ok(G.cyc.play && doc.getElementById('cy-play').textContent === '暫停', '播放鍵錯誤');
  G.cyc.t = tmc(0.19); const s0 = G.cyc.sounds; G.cycAdvance(0.03 / G.cyc.spd); ok(G.cyc.sounds === s0 + 1, '經過 S1 時應發出心音');
  G.cyc.t = G.cyc.T - 0.01; G.cycAdvance(0.02 / G.cyc.spd); ok(G.cyc.t < 0.02, '時間軸應循環回到 0');
  click(env, '[data-act="cyc"][data-c="toggle"]'); ok(!G.cyc.play, '暫停鍵錯誤');
  slide('ct', 500); ok(Math.abs(G.cyc.t - G.cyc.T / 2) < 0.002 && doc.getElementById('cy-time').textContent === (G.cyc.T / 2).toFixed(2), '時間軸拖動錯誤');
  const sv75 = parseInt([...doc.querySelectorAll('#labOut .kv dd')].slice(-3)[0].textContent);
  slide('chr', 130); const kvs = [...doc.querySelectorAll('#labOut .kv dd')].slice(-3).map(x => x.textContent);
  ok(Math.abs(G.cyc.T - 60 / 130) < 1e-9 && parseInt(kvs[0]) < sv75 && parseFloat(kvs[2]) < 0.24 && doc.getElementById('cy-heart'), '心率 130 時每搏輸出量與充血時間應下降（' + kvs.join('/') + '）');
  ok(Math.abs(G.cyc.t - G.cyc.T / 2) < 0.002, '改心率時應保留目前在週期中的位置');
  click(env, '[data-act="labTab"][data-t="vec"]'); ok(!G.cyc.els, '離開心臟頁應解除動畫綁定');
  slide('ang', 0); ok(/III\+120°−0\.50/.test(out()), '向量 0° 時 Lead III 應為 −0.50（' + out().slice(0, 200) + '）');
  click(env, '[data-act="labSet"][data-k="lead"][data-v="aVF"]'); slide('ang', 90); ok(/投影 = 1\.0 × cos 0° = \+1\.00 mV/.test(out()), 'aVF 投影計算錯誤');
  click(env, '[data-act="labTab"][data-t="pv"]'); ok(/SV70 mL/.test(out()) && /4\.90 L\/min/.test(out()), 'PV loop 基準值錯誤');
  slide('edv', 150); ok(/SV100 mL/.test(out()), '前負荷增加後 SV 錯誤');
  slide('esv', 120); ok(+doc.querySelector('[data-lab="esv"]').value === 120 && /SV30 mL/.test(out()), 'ESV 夾限錯誤');
  slide('edv', 100); ok(+doc.querySelector('[data-lab="esv"]').value === 90, 'EDV 變小時 ESV 應跟著夾限');
  click(env, '[data-act="labSet"][data-k="preset"][data-v="pv_after"]'); ok(/SV50 mL/.test(out()), '後負荷預設錯誤');
  click(env, '[data-act="labTab"][data-t="sa"]'); click(env, '[data-act="labSet"][data-k="sa"][data-v="vagal"]'); ok(/約 50 bpm/.test(out()), '迷走模式心率錯誤');
  click(env, '[data-act="labTab"][data-t="starling"]'); ok(/\+10 mmHg/.test(out()) && /淨濾出/.test(out()), 'Starling 動脈端錯誤');
  click(env, '[data-act="labSet"][data-k="preset"][data-v="st_ven"]'); ok(/−5 mmHg/.test(out()) && /淨回收/.test(out()), 'Starling 靜脈端錯誤');
  slide('pi', -3); ok(/\(−3\)/.test(out()), '負的組織液靜水壓應加括號');
  click(env, '[data-act="labTab"][data-t="nfp"]'); ok(/\+10 mmHg/.test(out()) && /125 mL\/min/.test(out()), 'NFP 講義範例錯誤');
  click(env, '[data-act="labSet"][data-k="preset"][data-v="nfp_effs"]'); ok(/75 mL\/min/.test(out()), '出球重度收縮 GFR 應下降');
  click(env, '[data-act="labSet"][data-k="preset"][data-v="nfp_effm"]'); ok(/162\.5 mL\/min/.test(out()), '出球輕度收縮 GFR 應上升');
  slide('pb', 40); ok(/幾乎不過濾/.test(out()) && /0 mL\/min/.test(out()), 'NFP 為負時 GFR 應為 0');
  ok(G.S.ach.lab_all, '五個研究室工具都用過應解鎖「研究員」');
  // 考試重點與必考特訓
  click(env, '[data-act="focus"]'); ok(doc.querySelectorAll('.fc').length === D.FOCUS.filter(f => P3T.includes(f.t)).length && doc.querySelectorAll('.fc.must').length === 5, '第三部考試重點數量錯誤');
  click(env, '[data-act="fpart"][data-p="2"]'); ok(doc.querySelectorAll('.fc').length === D.FOCUS.filter(f => P2T.includes(f.t)).length && doc.querySelectorAll('.fc.must').length === 5, '第二部考試重點數量錯誤'); click(env, '[data-act="fpart"][data-p="3"]');
  doc.querySelectorAll('[data-act="focusQuiz"]').forEach(b => acts.add('focusQuiz'));
  click(env, '.fc.must [data-act="focusQuiz"]'); ok(G.ui.b.list.length >= 5 && G.ui.b.focus, '單一主題必考特訓沒開始');
  click(env, '[data-act="endQuiz"]'); click(env, '[data-act="focus"]');
  click(env, '[data-act="focusQuiz"][data-t="all"]'); ok(G.ui.b.list.length === Q.filter(q => q.k && q.p === 3).length && G.ui.b.list.every(id => G.QBY[id].k && G.QBY[id].p === 3), '全部必考特訓題目錯誤');
  i = 0; while (G.ui.b.st !== 'done' && i++ < 200) { if (G.ui.b.st === 'q') click(env, ansBtn(env, correctIndex(G))); else click(env, '[data-act="next"]'); }
  ok(G.S.ach.focus && doc.querySelector('[data-act="focus"]'), '完成必考特訓應解鎖「考前衝刺」並可回考試重點');
  click(env, '[data-act="focus"]');
  // 簡答卡
  click(env, '[data-act="cards"]'); ok(G.ui.scr === 'cards' && G.ui.cp === 3 && G.ui.cord.length === D.CARDS.filter(c => P3T.includes(c.t)).length, '簡答卡沒開');
  { click(env, '[data-act="cpart"][data-p="2"]'); const m = G.ui.cord.length; ok(m === D.CARDS.filter(c => P2T.includes(c.t)).length, '第二部簡答卡數量錯誤'); for (let k = 0; k < m; k++) { click(env, '[data-act="cardFlip"]'); click(env, '[data-act="cardMark"][data-v="ok"]'); } click(env, '[data-act="cpart"][data-p="3"]'); }
  const nCards = G.ui.cord.length;
  click(env, '[data-act="cardFlip"]'); ok(doc.querySelector('.cardback'), '翻面沒顯示答案');
  click(env, '[data-act="cardMark"][data-v="again"]'); ok(G.S.cards[G.ui.cord[0]] === 'again' && G.ui.ci === 1, '「再看一次」沒記錄');
  for (let k = 1; k < nCards; k++) { click(env, '[data-act="cardFlip"]'); click(env, '[data-act="cardMark"][data-v="ok"]'); }
  ok(/這一輪翻完了/.test(doc.body.textContent), '一輪結束沒有提示');
  click(env, '[data-act="cards"]'); ok(G.S.cards[G.ui.cord[0]] === 'again', '標「再看一次」的卡應排在下一輪最前面');
  click(env, '[data-act="cardFlip"]'); click(env, '[data-act="cardMark"][data-v="ok"]'); ok(G.S.ach.cards_all, '全部標記會了應解鎖成就');
  G.go('title');
  // 設定
  click(env, '[data-act="settings"]'); click(env, '[data-act="exportSave"]'); ok(doc.getElementById('exportBox').value.length > 50, '匯出代碼沒顯示');
  env.w.navigator.clipboard = {writeText: () => Promise.resolve()}; click(env, '[data-act="copyExport"]');
  click(env, '[data-act="setFx"][data-v="1"]'); ok(G.OPT.fx === 1 && G.FX.level === 1, '特效切換到精簡失敗');
  click(env, '[data-act="setFx"][data-v="2"]'); ok(G.OPT.fx === 2 && G.FX.level === 2, '特效切換到完整失敗');
  click(env, '[data-act="setFx"][data-v="0"]'); ok(G.FX.level === 0, '關閉特效失敗');
  click(env, '[data-act="setSnd"]'); ok(G.OPT.snd === 0, '關閉音效失敗'); click(env, '[data-act="setSnd"]');
  click(env, '[data-act="setTw"]'); ok(G.OPT.tw === 0, '關閉打字機失敗'); click(env, '[data-act="setTw"]');
  ok(doc.querySelector('.fxinfo dl dt'), '特效說明沒顯示');
  ok(JSON.parse(env.w.localStorage.getItem('homeostasia_opt_v1')).fx === 0, '特效設定沒有保存');
  doc.getElementById('nameInput').value = '改名'; click(env, '[data-act="setName"]'); ok(G.S.name === '改名', '設定改名失敗');
  click(env, '[data-act="importSave"]'); ok(G.ui.scr === 'settings', '空白匯入不應離開設定');
  click(env, '[data-act="resetAll"]'); click(env, '[data-act="cancel"]'); ok(G.ui.scr === 'settings', '取消重置沒回設定');
  click(env, '[data-act="resetAll"]'); click(env, '[data-act="confirmReset"]'); ok(G.ui.scr === 'title' && !G.S.started && G.OPT.fx === 0, '重置失敗或清掉了顯示設定');
  click(env, '[data-act="newGame"]'); doc.getElementById('nameInput').value = '  '; click(env, '[data-act="setName"]'); ok(G.S.name === '見習生', '空白名字應回到預設');
  G.go('title'); click(env, '[data-act="newGame"]'); ok(G.ui.scr === 'confirm', '已有進度時應先確認');
  click(env, '[data-act="cancel"]'); ok(G.ui.scr === 'title', '取消重新開始沒回標題');
  click(env, '[data-act="newGame"]'); click(env, '[data-act="confirmNew"]'); ok(G.ui.scr === 'name', '確認重新開始沒進命名');
  G.S.started = true; G.S.atp = 100; G.S.hp = 10; G.go('shop', {node: null});
  click(env, '[data-act="buy"][data-k="adren"]'); ok(G.S.atp === 60 && G.S.items.adren >= 1, '購買失敗');
  click(env, '[data-act="rest"]'); ok(G.S.hp === G.maxHP() && G.S.atp === 40, '休息失敗');
  ok(doc.querySelector('[data-act="rest"]').disabled, '滿血時休息應停用');
  G.S.atp = 0; G.render(); ok([...doc.querySelectorAll('[data-act="buy"]')].every(b => b.disabled), 'ATP 不足時應無法購買');
  click(env, '[data-act="leaveShop"]');
  ok(doc.querySelector('.tab.locked').disabled && doc.querySelector('.node.lock button').disabled, '未開放章節／節點應停用');
  ok(doc.querySelector('.sq.lock') && !doc.querySelector('.sq.lock [data-act="sq"]'), '未開放支線不應有按鈕');
  click(env, '[data-act="selCh"][data-i="0"]');
  G.startScene('c1_intro', 'c1:0'); click(env, '[data-act="skip"]'); ok(doc.querySelectorAll('[data-act="choose"]').length === 2, '略過對話沒跳到選項');
}
// 舊版存檔（沒有第二部欄位）可以正常載入
{
  const env = boot(3); const {G} = env;
  const old = {v: 1, started: true, name: '舊檔', cls: 'meta', lv: 5, xp: 10, hp: 120, atp: 300, items: {jelly: 1}, done: Object.fromEntries(CH.slice(0, 3).flatMap(c => c.nodes.map((n, i) => [c.id + ':' + i, 1]))), fx: {}, flags: {}, qs: {}, wrong: [Q[0].id, 'zzz'], ch: 'c3', cleared: false, ach: {}, st: {wins: 3}};
  const code = Buffer.from(unescape(encodeURIComponent(JSON.stringify(old))), 'binary').toString('base64');
  ok(G.importCode(code) && G.S.ch2 === 'c7' && G.S.ch3 === 'c16' && G.S.cleared3 === false && G.S.part === 1 && Array.isArray(G.S.recent) && G.S.st.beat && G.S.wrong.length === 1, '舊版存檔沒有補齊第二部欄位');
  G.go('title'); scan(env); G.ACT.cont(); scan(env); ok(G.ui.scr === 'map' && G.ui.sel === 'c3', '舊存檔繼續冒險應回到原本章節');
}
// 背景音樂：每個畫面對到正確的曲子，面板可操作且預設關閉
{
  const env = boot(4); const {G, w, doc} = env; const T = () => G.trackFor(G.ui);
  ok(w.HFM.state.on === 0 && doc.getElementById('musbtn') && doc.getElementById('musbox').hidden, '音樂應預設關閉且有按鈕');
  G.S.started = true; G.go('title'); ok(T() === '01', '標題曲錯誤'); G.go('map', {sel: 'c0'}); ok(T() === '01', '地圖曲錯誤');
  G.startScene('c1_intro', 'c1:0'); ok(T() === '05', '劇情曲錯誤'); G.startBattle('noisebug', null); ok(T() === '06', '戰鬥曲錯誤'); G.startBattle('muteking', null); ok(T() === '07', '首領曲錯誤');
  G.go('practice', {topics: P3T.slice(), count: 10, src: 'all', pmode: 'normal'}); ok(T() === '03', '試煉塔曲錯誤'); click(env, '[data-act="startPractice"]'); ok(T() === '03', '刷題曲錯誤');
  G.S.wrong = [Q[0].id]; G.go('review'); ok(T() === '02', '複習曲錯誤'); click(env, '[data-act="startReview"]'); ok(T() === '02', '複習作答曲錯誤');
  G.ACT.lab(); ok(T() === '04', '研究室曲錯誤'); G.ACT.focus(); ok(T() === '04', '考試重點曲錯誤');
  doc.getElementById('musbtn').click(); ok(!doc.getElementById('musbox').hidden && doc.querySelectorAll('#musbox [data-pick]').length === 8, '音樂面板錯誤');
  doc.querySelector('#musbox [data-pick="04"]').click(); ok(w.HFM.state.pick === '04' && w.HFM.state.on === 1, '選曲沒有生效'); ok(w.__plays >= 1 && w.HFM.state.cur === '04' && w.HFM.el.some(a => /music\/04\.mp3$/.test(a.src)), '選曲後沒有開始播放');
  doc.querySelector('#musbox [data-m="onoff"]').click(); ok(w.HFM.state.on === 0, '關閉音樂失敗'); doc.querySelector('#musbox [data-m="close"]').click(); ok(doc.getElementById('musbox').hidden, '關閉面板失敗');
  ok(JSON.parse(w.localStorage.getItem('homeostasia_music_v1')).pick === '04', '音樂設定沒保存'); ok(env.errors.length === 0, '音樂介面有錯誤：' + env.errors.join());
}
// 獨立 HTML 版本能正常開啟
{
  const env = boot(1, standalone);
  ok(/^<!doctype html>/i.test(standalone) && /<meta charset="utf-8">/.test(standalone) && /<html lang="zh-Hant">/.test(standalone), '獨立 HTML 缺少文件標頭');
  ok(env.doc.querySelector('[data-act="newGame2"]') && env.errors.length === 0, '獨立 HTML 無法啟動');
  click(env, '[data-act="newGame2"]'); click(env, '[data-act="setName"]'); ok(env.G.ui.scr === 'scene' && env.G.ui.scene === 'c7_intro', '獨立 HTML 無法開始第二部');
}

// ───────── 6. 特效 level 2：打字機、粒子、首領登場、FLIP；且不影響邏輯 ─────────
section('特效（level 2）');
function fxBefore(w) {
  const ctx2d = new Proxy({}, {get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; }});
  w.HTMLCanvasElement.prototype.getContext = function (type) { return type === '2d' ? ctx2d : null; };
  w.Element.prototype.animate = function () { const a = {onfinish: null, oncancel: null, cancel() {}, finished: null};
    a.finished = new Promise(res => setTimeout(() => { if (a.onfinish) a.onfinish(); res(); }, 30)); return a; };
  w.Element.prototype.getBoundingClientRect = function () { return {left: 100, top: 120, width: 80, height: 40, right: 180, bottom: 160, x: 100, y: 120}; };
  w.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const env = boot(55, null, {fx: 2, before: fxBefore}); const {G, doc, w} = env;
  ok(G.FX.level === 2, '特效 level 2 沒啟用');
  ok(!G.FX.bgOn, '沒有 WebGL 時背景應自動退回 CSS');
  G.S.started = true; G.S.cls = 'meta';
  G.startScene('c7_hcn', 'c7:2'); scan(env);
  ok(doc.querySelector('.say.typing'), '打字機沒有啟動');
  const li0 = G.ui.li; click(env, '[data-act="adv"]'); ok(G.ui.li === li0 && !doc.querySelector('.say.typing') && doc.querySelector('.say').textContent.length > 10, '打字中點一下應先顯示整句');
  click(env, '[data-act="adv"]'); ok(G.ui.li === li0 + 1, '整句顯示後再點一下才換下一句');
  await sleep(1600); ok(!doc.querySelector('.say.typing'), '打字機沒有自然結束');
  click(env, '[data-act="skip"]'); click(env, '[data-act="choose"][data-i="0"]'); scan(env);
  // 首領戰
  G.startBattle('asystole', null); scan(env);
  ok(doc.querySelector('#fxl .fxboss'), '首領登場時間軸沒有出現');
  click(env, ansBtn(env, correctIndex(G))); ok(doc.querySelector('#fxl .fxnum'), '答對沒有浮動數字');
  ok(G.FX.particles > 0, '答對沒有粒子');
  click(env, '[data-act="next"]');
  click(env, ansBtn(env, wrongIndex(G))); ok(doc.querySelector('.qwin.fx-chroma') && doc.querySelector('#fxl .fxnum.ng'), '答錯沒有色差或扣血數字');
  click(env, '[data-act="next"]');
  let n = 0; while (G.ui.b.st !== 'win' && n++ < 30) { if (G.ui.b.st === 'q') click(env, ansBtn(env, correctIndex(G))); else click(env, '[data-act="next"]'); }
  ok(G.ui.b.st === 'win' && G.ui.b.reward.up >= 1, '首領戰勝利或升級失敗');
  ok(doc.querySelector('#fxl .fxnum.crit'), '會心一擊沒有金色數字');
  click(env, '[data-act="leaveBattle"]');
  G.S.atp = 200; G.go('shop', {node: null}); click(env, '[data-act="buy"][data-k="shield"]'); ok(doc.querySelector('#fxl .fxfly'), '購買沒有 FLIP 飛入動畫');
  G.go('lab', {lt: 'vec', lv: Object.assign({}, G.ui.lv || {ang: 60, mag: 1, lead: 'I', edv: 120, esv: 50, ao: 80, hr: 70, sa: 'symp', pc: 30, pi: 0, pic: 25, pii: 5, pg: 60, pb: 18, pig: 32, pib: 0, kf: 12.5})}); scan(env);
  await sleep(2600);
  ok(G.FX.settled(), '特效結束後應全部收乾淨（粒子 ' + G.FX.particles + '）');
  ok(!doc.querySelector('#fxl .fxboss, #fxl .fxnum, #fxl .fxfly'), '特效元素沒有被移除');
  ok(env.errors.length === 0, '特效執行期錯誤：' + env.errors.join(' | '));
  // 同一個種子、同樣的點擊，level 0 與 level 2 的結果必須完全相同
  const runSame = fx => { const e = boot(4242, null, {fx: fx, before: fx ? fxBefore : null}); const g = e.G; g.S.started = true; g.S.cls = 'circuit';
    for (const id of ['ectopic', 'axis', 'colossus']) { g.startBattle(id, null); let k = 0;
      while (!['win', 'lose', 'fail'].includes(g.ui.b.st) && k++ < 60) { if (g.ui.b.st === 'q') click(e, ansBtn(e, k % 4 === 0 && g.ui.b.rule !== 'nomiss' ? wrongIndex(g) : correctIndex(g))); else click(e, '[data-act="next"]'); }
      click(e, '[data-act="leaveBattle"]'); }
    const s = g.S; return JSON.stringify([s.hp, s.atp, s.xp, s.lv, s.wrong, s.st.correct, s.st.crits, Object.keys(s.ach).sort(), s.due]); };
  ok(runSame(0) === runSame(2), '特效等級不同時遊戲結果不一致');
  G.go('title'); G.setFx(0); ok(G.FX.level === 0 && !G.FX.typing(), '關閉特效後打字機應停止');

  // ───────── 7. 按鈕覆蓋率 ─────────
  section('按鈕動作覆蓋率');
  const allActs = Object.keys(G0.ACT);
  const missing = allActs.filter(a => !acts.has(a));
  ok(missing.length === 0, '這些按鈕動作沒有被點過：' + missing.join(', '));
  console.log('  點過 ' + acts.size + '/' + allActs.length + ' 種按鈕動作');
  console.log('\n共 ' + checks + ' 項檢查，' + (fails ? fails + ' 項失敗' : '全部通過'));
  envs.forEach(e => { try { e.w.close(); } catch (x) {} });
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('測試中斷：', e && e.stack || e); process.exit(1); });
