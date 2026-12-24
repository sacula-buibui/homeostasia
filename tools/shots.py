import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'file://' + os.path.join(ROOT, 'dist', '恆定大陸.html')
OUT = os.path.join(ROOT, 'shots'); os.makedirs(OUT, exist_ok=True)
WIDTHS = [(375, 812), (820, 1180), (1440, 900)]

SETUP = """() => { const G = window.__GAME; G.setRandom((() => { let s = 99; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; })());
  G.S.started = true; G.S.name = '傑夫'; G.S.cls = 'meta'; G.S.atp = 180; G.S.items = {jelly:2, adren:1, shield:1, scissors:1};
  ['c7','c8','c9'].forEach(c => { const ch = G.CHAPTERS.find(x => x.id === c); ch.nodes.forEach((n, i) => { G.S.done[c + ':' + i] = 1; }); });
  G.S.done['c10:0'] = 1; G.S.part = 2; G.S.ch2 = 'c10'; G.S.st.beat = {ectopic:1, achfog:2, asystole:1, noise:1}; G.S.cards = {0:'ok', 1:'again'}; }"""

SCREENS = [
  ('title', "G => G.go('title')"),
  ('map2', "G => G.go('map', {sel:'c10'})"),
  ('scene', "G => { G.startScene('c9_loop', 'c9:2'); G.ACT.skip(); }"),
  ('battle_vec', """G => { G.startBattle('axis', null); const q = G.Q.find(q => q.fig && q.fig.type === 'vec' && q.fig.ang === 60); G.ui.b.cur = {qid:q.id, order:[0,1,2,3], removed:[]}; G.render(); }"""),
  ('battle_pv', """G => { G.startBattle('afterload', null); const q = G.Q.find(q => q.fig && q.fig.type === 'pv' && q.fig.v === 'after'); G.ui.b.cur = {qid:q.id, order:[0,1,2,3], removed:[]}; G.answer(1); }"""),
  ('battle_ap', """G => { G.startBattle('ectopic', null); const q = G.Q.find(q => q.fig && q.fig.type === 'ap' && q.fig.v === 'vagal'); G.ui.b.cur = {qid:q.id, order:[0,1,2,3], removed:[]}; G.render(); }"""),
  ('win', """G => { G.startBattle('ectopic', null); let k = 0; while (G.ui.b.st !== 'win' && k++ < 20) { if (G.ui.b.st === 'q') G.answer(G.ui.b.cur.order.indexOf(G.QBY[G.ui.b.cur.qid].a)); else G.cont(); } }"""),
  ('lab_cycle', "G => { G.ACT.lab(); G.cycAt(G.cycTm(0.3)); }"),
  ('lab_vec', "G => { G.ACT.lab(); G.ui.lt = 'vec'; G.render(); }"),
  ('lab_pv', "G => { G.ACT.lab(); G.ui.lt = 'pv'; G.ui.lv.edv = 150; G.render(); }"),
  ('lab_nfp', "G => { G.ACT.lab(); G.ui.lt = 'nfp'; G.render(); }"),
  ('p3_map', "G => { ['c16','c17','c18','c19'].forEach(c => G.CHAPTERS.find(x => x.id === c).nodes.forEach((n, i) => { G.S.done[c + ':' + i] = 1; })); G.S.part = 3; G.S.ch3 = 'c20'; G.go('map', {sel:'c20'}); }"),
  ('p3_scene', "G => { G.startScene('c26_intro', 'c26:0'); G.ui.li = 1; G.render(); }"),
  ('p3_boss', "G => { G.startBattle('muteking', null); }"),
  ('p3_abgq', "G => { G.startBattle('flipscale', null); const q = G.Q.find(q => q.fig && q.fig.type === 'abg'); G.ui.b.cur = {qid:q.id, order:[0,1,2,3], removed:[]}; G.render(); }"),
  ('p3_mensq', "G => { G.startBattle('cramp', null); const q = G.Q.find(q => q.fig && q.fig.type === 'mens'); G.ui.b.cur = {qid:q.id, order:[0,1,2,3], removed:[]}; G.answer(0); }"),
  ('lab_abg', "G => { G.ACT.lab(); G.ui.lt = 'abg'; G.ui.lv.co2 = 25; G.ui.lv.hco3 = 12; G.render(); }"),
  ('lab_ccm', "G => { G.ui.lt = 'ccm'; G.ui.lv.stp = 16; G.render(); }"),
  ('lab_mens', "G => { G.ui.lt = 'mens'; G.render(); }"),
  ('lab_axis', "G => { G.ui.lt = 'axis'; G.ui.lv.les = 'ab'; G.render(); }"),
  ('lab_capi', "G => { G.ui.lt = 'capi'; G.ui.lv.cst = 'ckd'; G.render(); }"),
  ('p3_best', "G => { G.CHAPTERS.forEach(() => 0); Object.keys(G.ENEMY_PART).forEach(k => { G.S.st.beat[k] = 1; }); G.go('bestiary', {bp: 3}); }"),
  ('focus', "G => G.ACT.focus()"),
  ('cards', "G => { G.ACT.cards(); G.ACT.cardFlip(); }"),
  ('bestiary', "G => { G.ACT.bestiary(); }"),
  ('practice', "G => G.ACT.practice()"),
  ('settings', "G => G.ACT.settings()"),
]

async def main():
  problems = []
  async with async_playwright() as p:
    b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for (w, h) in WIDTHS:
      ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
      page = await ctx.new_page()
      errs = []
      page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_TUNNEL' not in m.text and 'fonts.g' not in m.text else None)
      page.on('pageerror', lambda e: errs.append(str(e)))
      await page.goto(URL)
      await page.wait_for_timeout(300)
      await page.evaluate("() => { window.__GAME.setFx(0); }")
      await page.evaluate(SETUP)
      for name, code in SCREENS:
        await page.evaluate("(code) => { const G = window.__GAME; (0, eval)(code)(G); }", code)
        await page.wait_for_timeout(120)
        ov = await page.evaluate("""() => { const W = document.documentElement.clientWidth; const bad = [];
          document.querySelectorAll('#app *').forEach(el => { if (el.closest('.tabs')) return; const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(el.tagName + '.' + el.className + ' ' + Math.round(r.left) + '→' + Math.round(r.right)); });
          return {sw: document.documentElement.scrollWidth, W, bad: bad.slice(0, 5)}; }""")
        if ov['sw'] > ov['W'] + 1 or ov['bad']:
          problems.append(f'{w}px {name}: 橫向溢出 scrollWidth={ov["sw"]} > {ov["W"]} {ov["bad"]}')
        await page.screenshot(path=os.path.join(OUT, f'{w}_{name}.png'), full_page=(name.startswith('lab_') or name in ('p3_best', 'p3_map', 'focus', 'lab_vec', 'title', 'map2', 'settings', 'bestiary')))
      if errs: problems.append(f'{w}px console errors: {errs[:5]}')
      await ctx.close()

    # 完整特效：WebGL 背景（Worker/主執行緒）、首領登場、粒子、浮動數字
    ctx = await b.new_context(viewport={'width': 820, 'height': 1000})
    page = await ctx.new_page(); errs = []
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_TUNNEL' not in m.text and 'fonts.g' not in m.text else None)
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto(URL); await page.wait_for_timeout(300)
    await page.evaluate("() => window.__GAME.setFx(2)")
    await page.evaluate(SETUP)
    await page.evaluate("() => window.__GAME.go('map', {sel:'c10'})")
    await page.wait_for_timeout(1500)
    gl = await page.evaluate("() => ({on: window.__GAME.FX.bgOn, cls: document.documentElement.className, canvas: !!document.getElementById('fxbg')})")
    await page.screenshot(path=os.path.join(OUT, 'fx_bg_map.png'))
    await page.evaluate("() => window.__GAME.startBattle('fibrin', null)")
    await page.wait_for_timeout(900)
    boss = await page.evaluate("() => !!document.querySelector('#fxl .fxboss')")
    await page.screenshot(path=os.path.join(OUT, 'fx_boss.png'))
    await page.wait_for_timeout(1700)
    await page.evaluate("() => { const G = window.__GAME; for (let k = 0; k < 3; k++) { G.answer(G.ui.b.cur.order.indexOf(G.QBY[G.ui.b.cur.qid].a)); if (k < 2) G.cont(); } }")
    await page.wait_for_timeout(180)
    parts = await page.evaluate("() => window.__GAME.FX.particles")
    num = await page.evaluate("() => document.querySelectorAll('#fxl .fxnum').length")
    await page.screenshot(path=os.path.join(OUT, 'fx_crit.png'))
    await page.wait_for_timeout(1500)
    await page.evaluate("() => { const G = window.__GAME; G.cont(); G.answer(G.ui.b.cur.order.findIndex(o => o !== G.QBY[G.ui.b.cur.qid].a)); }")
    await page.wait_for_timeout(120)
    await page.screenshot(path=os.path.join(OUT, 'fx_wrong.png'))
    await page.wait_for_timeout(2000)
    settled = await page.evaluate("() => window.__GAME.FX.settled()")
    await page.evaluate("() => { const G = window.__GAME; G.startScene('c15_intro', 'c15:0'); }")
    await page.wait_for_timeout(400)
    typing = await page.evaluate("() => !!document.querySelector('.say.typing')")
    await page.screenshot(path=os.path.join(OUT, 'fx_typewriter.png'))
    print('FX2:', json.dumps({'gl': gl, 'boss': boss, 'particles_after_crit': parts, 'floating_numbers': num, 'settled_after': settled, 'typewriter': typing, 'errors': errs[:5]}, ensure_ascii=False))
    if not boss: problems.append('首領登場特效沒出現')
    if parts <= 0: problems.append('答對後沒有粒子')
    if not settled: problems.append('特效沒有收乾淨')
    if not typing: problems.append('打字機沒有啟動')
    if errs: problems.append('FX console errors: ' + str(errs[:5]))
    await ctx.close(); await b.close()
  print('\n'.join(problems) if problems else 'Playwright：三種寬度、' + str(len(SCREENS)) + ' 個畫面皆無橫向溢出、無錯誤')

asyncio.run(main())
