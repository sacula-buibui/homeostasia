// 第三部像素圖：3 張新繪 + 換色
const NEW={
  muteking:{pal:{e:'#c9c9e0',h:'#2a2a3a',s:'#e8e8f0',k:'#0a0a14',b:'#5a5a7a',c:'#3a3a52',d:'#8a8ab0'},px:[
    '...e..e..e..e...','...eeeeeeeeee...','...hhhhhhhhhh...','..hhsssssssshh..','..hsskksskkssh..','..hsskksskkssh..','..hssssssssssh..','..hsskkkkkkssh..','..hhsssssssshh..','...hhssssssh h..'.replace(' ','h'),'..bbbbbbbbbbbb..','.bbcccddddcccbb.','bbccccdddd ccccb'.replace(' ','c'),'bcccccddddcccccb','bcccccccccccccccb'.slice(0,16),'bbbbbbbbbbbbbbbb']},
  insipid:{pal:{a:'#2a6a8a',b:'#8fd0e8',c:'#dff4fb',d:'#0a1a2a'},px:[
    '..aaa......aaa..','.abdba....abdba.','.abbbaaaaaabbba.','..abbbbbbbbbba..','.abbbbbbbbbbbba.','abbbbbbbbbbbbbba','abbddddddddddbba','abbbbbbbbbbbbbba','abbccccccccccbba','.abccccccccccba.','.aabccccccccbaa.','abbaabbbbbbaabba','aaaa.aaaaaa.aaaa']},
  gravesowl:{pal:{a:'#3a2210',b:'#a86a2a',c:'#fff3c8',d:'#120804',e:'#e7b94a',f:'#e8c890'},px:[
    '.aa..........aa.','.aba........aba.','.abbaaaaaaaabba.','.abccccbbccccba.','abccddccccddccba','abccddccccddccba','abbccccbbccccbba','abbbbbbeebbbbbba','abbffffeeffffbba','abbfaffffffafbba','.abbffaffaffbba.','.abbbffffffbbba.','..aabbbbbbbbaa..','....ee....ee....']},
};
const H=(h,c,d,s)=>({h,s:s||'#f0ccaa',e:'#1a1210',b:s||'#f0ccaa',c,d});
const RE={
  henle:{from:'general',pal:H('#4a4a5a','#3a6a9a','#cfe4f0')}, aqua:{from:'villager',pal:H('#4fb0d8','#2a7ab0','#dff4fb')},
  hassel:{from:'elder2',pal:H('#dcdcdc','#8a6a1a','#f5e6a0')}, lang:{from:'elder',pal:H('#e9e4da','#2a7a6a','#bfe8d8')},
  beta:{from:'lady',pal:H('#6a3a2a','#3fa080','#dff8ec')}, alpha:{from:'post',pal:H('#2a2a2a','#c96a2a','#f5d8a0')},
  leydig:{from:'guard',pal:H('#3a3a5a','#2f4a8a','#a8c0f0')}, serto:{from:'lady2',pal:H('#7a5a3a','#5b86dc','#dfe8f8')},
  grafa:{from:'lady',pal:H('#d87a9a','#f0b0c8','#fff0f6')}, lutea:{from:'lady2',pal:H('#c9962a','#e7c94a','#fff8d0')},
  relay:{from:'villager',pal:H('#8a4ab0','#b080e0','#f0e0ff')}, collo:{from:'merchant',pal:H('#7a3a1a','#d0843f','#f5d8a0')},
  kocher:{from:'elder3',pal:H('#b0b0b0','#e8e8e8','#8ab0c8')}, chief:{from:'lady2',pal:H('#4a7a4a','#8fc08f','#eaffea')},
  hypo:{from:'elder2',pal:H('#5a1a2a','#b8394f','#f5d0d8')}, pit:{from:'general',pal:H('#6a4a2a','#8a2a4a','#e7b94a')}, neuro:{from:'post2',pal:H('#3a5a8a','#4a4a8a','#c0c0f0')},
  klotho:{from:'elder3',pal:H('#d8d8f0','#6a5a9a','#e8e0ff')}, osteo:{from:'guard',pal:H('#8a7a5a','#b0a080','#fff8e8')},
  adre:{from:'knight',pal:H('#8a5a9a','#5a2a6a','#e0c0f0')}, medu:{from:'knight',pal:H('#d04030','#8a1a1a','#ffc0a0')},
  droughtimp:{from:'radical',pal:{a:'#e8c070',b:'#b0803a',c:'#2a1a08'}}, washout:{from:'wave',pal:{a:'#2a6ab0',b:'#a8d8f8'}},
  acidslug:{from:'mucus',pal:{a:'#7a9a1a',b:'#d0e84a',c:'#2a3a08',d:'#2a3a08'}}, flipscale:{from:'golem',pal:{a:'#6a5010',b:'#c9a640',c:'#f5e6a0',d:'#1a1204'}},
  ketodragon:{from:'dragon',pal:{a:'#6a1a0a',b:'#d0502a',c:'#f5b050',d:'#1a0804',e:'#fff3c8'}},
  sugarwraith:{from:'fog',pal:{a:'#d08ab0',b:'#fbe0ee',c:'#5a2a44',d:'#5a2a44'}}, resistgolem:{from:'golem',pal:{a:'#2a4a3a',b:'#5a8a70',c:'#a8d0b8',d:'#0a140e'}},
  hungryking:{from:'chimera',pal:{a:'#c89ae0',b:'#a070b8',c:'#e7b94a',d:'#f2e6d0',e:'#8a58a8'}},
  duststray:{from:'ghost',pal:{a:'#6a8ac0',b:'#d8e4f8',c:'#1a2a4a',d:'#1a2a4a'}}, heatwarden:{from:'flame',pal:{a:'#5a1a0a',b:'#d8582a',c:'#f5b050',d:'#fff3c8'}},
  falsecrown:{from:'crystal',pal:{a:'#8a6a1a',b:'#e7c04a',c:'#fff3c0',d:'#2a1a04'}},
  cramp:{from:'tentacle',pal:{a:'#6a1a3a',b:'#c84a7a',c:'#2a0a18'}}, nosurge:{from:'slime',pal:{a:'#5a5a8a',b:'#c8c8e8',c:'#1a1a34',d:'#1a1a34'}},
  briar:{from:'tentacle',pal:{a:'#2a3a1a',b:'#6a7a3a',c:'#d87a9a'}}, noisebug:{from:'dust',pal:{a:'#6a4a9a',b:'#c8b0f0'}},
  deafgate:{from:'box',pal:{a:'#2a2440',b:'#5a508a',c:'#a8a0d8',d:'#0c0a18',e:'#3a3460',f:'#d8d0f8'}}, mimic:{from:'ghost2',pal:{a:'#8ab0b8',b:'#e8f8fa',c:'#2a4a50',d:'#2a4a50'}},
  goiterslime:{from:'slime',pal:{a:'#a85a2a',b:'#f0a860',c:'#3a1a08',d:'#3a1a08'}}, frostmoth:{from:'berry',pal:{a:'#4a7a9a',b:'#c8e8f8',c:'#8ab8d8',d:'#ffffff',e:'#2a4a6a'}},
  lostletter:{from:'scroll',pal:{a:'#8a2a3a',b:'#fff0e0',c:'#5a1a24',d:'#b8394f'}}, milkghost:{from:'ghost',pal:{a:'#c8c0b0',b:'#fffcf4',c:'#5a5040',d:'#5a5040'}},
  giant:{from:'golem',pal:{a:'#5a2a2a',b:'#b06a5a',c:'#e8b8a0',d:'#1a0a08'}}, saltcrystal:{from:'crystal',pal:{a:'#8a9ab0',b:'#dce8f4',c:'#ffffff',d:'#2a3a4a'}},
  boneeater:{from:'vibrio',pal:{a:'#5a4a2a',b:'#c0a878',c:'#1a1408',d:'#f0e8d0',e:'#fff8e8'}}, phosphor:{from:'flame',pal:{a:'#1a5a5a',b:'#4ac0b0',c:'#b0f8e0',d:'#ffffff'}},
  licorice:{from:'merchant',pal:H('#1a1a1a','#3a1a1a','#e08080')}, burnout:{from:'knight',pal:H('#1a1a24','#2a2a3a','#6a6a8a','#8a8a9a')},
  moonface:{from:'heartmon',pal:{a:'#7a1a2a',b:'#e07a7a',c:'#ffd0c8',d:'#1a0608',e:'#a83a4a'}},
  ureaimp:{from:'drop',pal:{a:'#8a7a1a',b:'#f0e070',c:'#2a2404',d:'#2a2404'}}, compfox:{from:'chimera',pal:{a:'#ffb070',b:'#f08a3a',c:'#fff0d8',d:'#ffffff',e:'#d86a1a'}},
  incretinbee:{from:'berry',pal:{a:'#2a1a04',b:'#f0c030',c:'#c8e8f8',d:'#ffffff',e:'#5a3a04'}}, sealedletter:{from:'scroll',pal:{a:'#3a4a7a',b:'#e8ecf8',c:'#1a2444',d:'#5b86dc'}},
  polysperm:{from:'vibrio',pal:{a:'#5a7ab0',b:'#e8f0ff',c:'#1a2440',d:'#a8c0f0',e:'#ffffff'}}, cascade:{from:'wave',pal:{a:'#6a3ab0',b:'#d8b8ff'}},
  fiveK:{from:'heartmon',pal:{a:'#5a1a08',b:'#e8702a',c:'#ffd8a0',d:'#1a0602',e:'#8a2a0a'}}, pomcsnake:{from:'tentacle',pal:{a:'#5a2a10',b:'#c87a3a',c:'#1a0a04'}},
  vitdthief:{from:'radical',pal:{a:'#fff0a0',b:'#e8a820',c:'#3a2404'}}, nightbell:{from:'clock',pal:{a:'#3a2a4a',b:'#b090c8',c:'#1a0a24',d:'#f0d060',e:'#6a4a80'}},
};
module.exports={NEW,RE};
