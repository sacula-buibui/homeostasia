// 建置：第一部資料（data_part1.json）＋第二部模組 → dist/homeostasia.html（發布用片段）與 dist/恆定大陸.html（獨立 HTML）
const fs = require('fs');
const path = require('path');
const src = p => path.join(__dirname, 'src', p);

const P1 = JSON.parse(fs.readFileSync(src('data_part1.json'), 'utf8'));
const T2 = ['cep', 'ecg', 'pump', 'blood', 'vas', 'spec', 'reg', 'renal'];
const story2 = require(src('story2.js'));
const {NEW, RE} = require(src('sprites2.js'));
const info2 = require(src('info2.js'));
const T3 = ['tub', 'acid', 'panc', 'rpm', 'rpf', 'endo', 'thy', 'hyp', 'cap', 'adr'];
const story3 = require(src('story3.js')), sprites3 = require(src('sprites3.js')), info3 = require(src('info3.js'));

// 第二部題目：自編題的選項以固定種子打亂（畫面上還會再隨機排列一次），國考原題保留原本順序
let seed = 20261125;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const mix = q => {
  if (q.s.startsWith('國考')) return q;
  const idx = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return Object.assign({}, q, {o: idx.map(i => q.o[i]), a: idx.indexOf(q.a)});
};
const Q2 = [].concat(...T2.map(t => require(src('q2_' + t + '.js')))).map(mix);
const Q3 = require(src('q3.js')).map(mix);

// 像素圖：新圖 + 換色
const SPRITES = Object.assign({}, P1.SPRITES);
for (const [k, s] of Object.entries(NEW).concat(Object.entries(sprites3.NEW))) { if (SPRITES[k]) throw new Error('像素圖 id 重複：' + k); SPRITES[k] = s; }
for (const [k, r] of Object.entries(RE).concat(Object.entries(sprites3.RE))) {
  if (SPRITES[k]) throw new Error('像素圖 id 重複：' + k);
  const b = SPRITES[r.from]; if (!b) throw new Error('換色來源不存在：' + r.from);
  SPRITES[k] = b.base ? {base: b.base, pal: r.pal} : {px: b.px, pal: r.pal};
}
for (const [k, s] of Object.entries(SPRITES)) {
  const px = s.base || s.px; const used = new Set(px.join('').replace(/\./g, ''));
  used.forEach(c => { if (!s.pal[c]) throw new Error('像素圖 ' + k + ' 缺少顏色 ' + c); });
}

const merge = (a, b, what) => { const dup = Object.keys(b).filter(k => a[k]); if (dup.length) throw new Error(what + ' id 重複：' + dup.join(',')); return Object.assign({}, a, b); };
const TOPICS = {beh: '行為生理學', ans: '自律神經', resp: '呼吸生理', gi: '消化道調控', dig: '消化吸收與肝臟',
  cep: '心臟電生理', ecg: '心電圖', pump: '心臟幫浦', blood: '血液與止血', vas: '血管與微循環', spec: '特殊循環', reg: '心血管調節', renal: '腎臟生理',
  tub: '腎小管與體液', acid: '酸鹼與利尿劑', panc: '胰臟內分泌', rpm: '性分化與男性生殖', rpf: '女性生殖與妊娠', endo: '內分泌概論', thy: '甲狀腺與副甲狀腺', hyp: '下視丘與腦下垂體', cap: '鈣磷恆定', adr: '腎上腺與壓力'};
const TOPIC_DATE = {beh: '9/23', ans: '9/23・9/28', resp: '9/30・10/7', gi: '10/14', dig: '10/21',
  cep: '10/28', ecg: '11/4・11/14', pump: '11/4・11/14', blood: '11/11', vas: '11/11・11/18', spec: '11/18', reg: '11/25', renal: '11/25',
  tub: '12/2', acid: '12/9', panc: '12/9', rpm: '12/16', rpf: '12/16', endo: '12/16', thy: '12/16', hyp: '12/23', cap: '12/23', adr: '12/23'};
const PARTS = {
  1: {n: '第一部・恆定大陸', sub: '9/23–10/21・行為、自律、呼吸、消化', topics: ['beh', 'ans', 'resp', 'gi', 'dig']},
  2: {n: '第二部・循環之環', sub: '第三次小考・心血管與腎臟', topics: T2},
  3: {n: '第三部・信使之冠', sub: '12/2–12/23・腎小管、酸鹼、內分泌與生殖', topics: T3},
};
const data = {
  Q: P1.Q.concat(Q2, Q3),
  SPEAKERS: merge(merge(P1.SPEAKERS, story2.SPEAKERS2, '說話者'), story3.SPEAKERS3, '說話者'),
  ENEMIES: merge(merge(P1.ENEMIES, story2.ENEMIES2, '敵人'), story3.ENEMIES3, '敵人'),
  CHAPTERS: P1.CHAPTERS.concat(story2.CHAPTERS2, story3.CHAPTERS3),
  SCENES: merge(merge(P1.SCENES, story2.SCENES2, '場景'), story3.SCENES3, '場景'),
  SPRITES,
  SIDES: P1.SIDES.concat(story2.SIDES2, story3.SIDES3),
  TOPICS, TOPIC_DATE, PARTS,
  FOCUS: info2.FOCUS.concat(info3.FOCUS), PLAN: info2.PLAN, PLAN3: info3.PLAN, CARDS: info2.CARDS.concat(info3.CARDS),
};
const json = JSON.stringify(data).replace(/</g, '\\u003c');

const tpl = fs.readFileSync(src('template.html'), 'utf8');
const fx = fs.readFileSync(src('fx.js'), 'utf8');
const game = fs.readFileSync(src('game.js'), 'utf8');
const music = fs.readFileSync(src('music.js'), 'utf8');
const scripts = '<script>window.__DATA__=' + json + ';</script>\n<script>' + fx + '</script>\n<script>' + music + '</script>\n<script>' + game + '</script>';
const body = tpl.replace('<!--SCRIPTS-->', () => scripts);
fs.mkdirSync(path.join(__dirname, 'dist'), {recursive: true});
fs.writeFileSync(path.join(__dirname, 'dist', 'homeostasia.html'), body);

const cut = body.indexOf('<div id="app">');
const head = body.slice(0, cut), rest = body.slice(cut);
const standalone = '<!doctype html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  '<meta name="theme-color" content="#170d12">\n' + head +
  '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}</style>\n' +
  '</head>\n<body>\n' + rest + '\n</body>\n</html>\n';
fs.writeFileSync(path.join(__dirname, 'dist', 'index.html'), standalone);   // 線上版：音樂放在 music/ 資料夾
fs.mkdirSync(path.join(__dirname, 'dist', 'music'), {recursive: true});
const mdir = path.join(__dirname, 'music');
const embeds = fs.readdirSync(mdir).filter(f => /^\d\d\.mp3$/.test(f)).sort().map(f => { fs.copyFileSync(path.join(mdir, f), path.join(__dirname, 'dist', 'music', f)); return '<script type="text/plain" id="mus-' + f.slice(0, 2) + '">' + fs.readFileSync(path.join(mdir, f)).toString('base64') + '</script>'; }).join('\n');
fs.writeFileSync(path.join(__dirname, 'dist', '恆定大陸.html'), standalone.replace('</body>', () => embeds + '\n</body>'));   // 單檔版：音樂內嵌
console.log('built', (Buffer.byteLength(standalone) / 1024).toFixed(1) + ' KB', data.Q.length + ' questions (P2 ' + Q2.length + ', P3 ' + Q3.length + ')',
  Object.keys(data.SCENES).length + ' scenes', Object.keys(data.ENEMIES).length + ' enemies', data.SIDES.length + ' side quests', data.CHAPTERS.length + ' chapters');
