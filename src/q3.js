// 展開第三部題庫為引擎格式
const A=require('./q3_a.js'),{R:B,EXTRA}=require('./q3_b.js');
const ALL=Object.assign({},A,B);
const out=[];
for(const t of Object.keys(ALL)){
  for(const r of ALL[t].q.concat(EXTRA[t]||[])){
    if(typeof r[0]==='string') out.push({t,d:r[1],s:r[0],q:r[2],o:r.slice(3,7),a:r[7],e:r[8]});
    else { const q={t,d:r[0],s:'課堂 '+ALL[t].date,q:r[1],o:r.slice(2,6),a:0,e:r[6]}; if(r[7]) q.k=1; if(r[8]) q.fig=r[8]; out.push(q); }
  }
}
module.exports=out;
const {OPT,EXP,KEY}=require('./q3_fix.js');
const find=p=>{const m=out.filter(q=>q.q.startsWith(p)); if(m.length!==1) throw new Error('題幹前綴須唯一：'+p+'（'+m.length+'）'); return m[0];};
OPT.forEach(([p,o])=>{const q=find(p); q.o=o;});
Object.keys(EXP).forEach(p=>{find(p).e=EXP[p];});
out.forEach(q=>{delete q.k;}); KEY.forEach(([p,k])=>{find(p).k=k;});
out.push(...require('./q3_c.js')); // 腦垂體簡報補充題
