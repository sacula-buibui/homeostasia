# 在真實瀏覽器確認背景音樂真的有聲音：python3 tools/music_check.py（先 node build.js）
import asyncio, http.server, threading, functools, os
from playwright.async_api import async_playwright
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'dist')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_GET(s):   # 模擬 GitHub Pages 的子路徑
        if s.path.startswith('/homeostasia/'): s.path=s.path[12:]
        super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),functools.partial(H,directory=R)); threading.Thread(target=srv.serve_forever,daemon=True).start()
RMS="""async()=>{const c=new AudioContext();await c.resume();const a=c.createAnalyser();a.fftSize=16384;for(const e of HFM.el)if(!e.paused)c.createMediaStreamSource(e.captureStream()).connect(a);await new Promise(r=>setTimeout(r,900));const d=new Float32Array(16384);a.getFloatTimeDomainData(d);c.close();return Math.sqrt(d.reduce((s,x)=>s+x*x,0)/d.length)}"""
ST="()=>({...HFM.state,el:HFM.el.map(e=>[e.dataset.id,e.paused,+e.currentTime.toFixed(1),+e.volume.toFixed(2)])})"
async def one(p,name,url,w,h,init=None):
    b=await p.chromium.launch(args=['--autoplay-policy=user-gesture-required']); c=await b.new_context(viewport={'width':w,'height':h}); g=await c.new_page(); er=[]
    if init: await g.add_init_script(init)
    g.on('pageerror',lambda e:er.append(str(e))); await g.goto(url); await g.evaluate("()=>{__GAME.setFx(0);__GAME.S.started=true;__GAME.S.cls='meta';__GAME.go('title')}")
    print('==',name); await g.screenshot(path=f'/tmp/mus_{name}0.png'); await g.click('#musbtn'); await g.click('[data-m=onoff]')
    async def wait(t):
        await g.wait_for_function("t=>HFM.state.cur===t&&HFM.state.playing&&!HFM.state.status",arg=t,timeout=20000); await g.wait_for_timeout(2300); s=await g.evaluate(ST); r=await g.evaluate(RMS); live=[e for e in s['el'] if not e[1]]
        print('  ',t,'RMS %.4f'%r,live,await g.inner_text('[data-m=now]')); assert r>.002 and len(live)==1 and live[0][0]==t,s
    await wait('01'); await g.screenshot(path=f'/tmp/mus_{name}.png')
    await g.evaluate("__GAME.startScene('c16_intro','c16:0')"); await wait('05')
    await g.evaluate("__GAME.startBattle('muteking',null)"); await wait('07'); await g.evaluate("__GAME.startBattle('noisebug',null)"); await wait('06')
    for t in ('04','02','03','01'): await g.click(f'[data-pick="{t}"]')     # 快速連按
    await wait('01')
    await g.evaluate("()=>{const a=HFM.el.find(e=>!e.paused);a.currentTime=(HFM.state.canVol?HFM.TR['01'][2]:a.duration)-2.5}"); await g.wait_for_timeout(3300); s=await g.evaluate(ST); print('   循環後',s['el']); assert any(e[0]=='01' and not e[1] and e[2]<3 for e in s['el'])
    await g.click('[data-m=onoff]'); await g.wait_for_timeout(900); s=await g.evaluate(ST); print('   關閉',s['el']); assert all(e[1] for e in s['el'])
    await g.click('[data-m=onoff]'); await wait('01'); await g.reload(); await g.wait_for_timeout(400); assert not (await g.evaluate(ST))['playing']
    await g.mouse.click(5,5); await wait('01')     # 重新整理後，第一次點擊就接續播放
    print('   頁面錯誤',er); assert not er; await b.close()
async def m():
    async with async_playwright() as p:
        await one(p,'web','http://127.0.0.1:8765/homeostasia/',375,812); await one(p,'file','file://'+R+'/恆定大陸.html',1280,800)
        # 模擬 iPhone：不能調音量
        await one(p,'ios','http://127.0.0.1:8765/homeostasia/',390,844,"Object.defineProperty(HTMLMediaElement.prototype,'volume',{get(){return 1},set(v){}})")
        # 各種卡住的情況：直接播放停住／被系統中斷／整站停住／全部失敗
        async def case(name,init=None,media='go',fetch_='go',cdn='go',sec=9,want=True):
            b=await p.chromium.launch(); c=await b.new_context(viewport={'width':390,'height':844}); g=await c.new_page(); hold=[]
            if init: await g.add_init_script(init)
            async def rt(r):
                k=cdn if 'jsdelivr' in r.request.url else media if r.request.resource_type=='media' else fetch_
                if k=='hang': hold.append(r); return
                if k=='fail': await r.abort(); return
                if 'jsdelivr' in r.request.url: await r.fulfill(path=R+'/music/01.mp3',headers={'Access-Control-Allow-Origin':'*','Content-Type':'audio/mpeg'}); return
                await r.continue_()
            await g.route('**/music/*.mp3',rt); await g.goto('http://127.0.0.1:8765/homeostasia/'); await g.click('#musbtn'); await g.click('[data-m=onoff]'); seen=[]
            for _ in range(sec*2):
                await g.wait_for_timeout(500); x=await g.inner_text('[data-m=now]'); seen.append(x) if not seen or seen[-1]!=x else None
            s=await g.evaluate(ST); print('==',name,seen,s['el']); ok=any(not e[1] and e[2]>.3 for e in s['el']); assert ok==want and '載入中…' not in seen[-1] and '下載中' not in seen[-1],s; await b.close()
        IOS="Object.defineProperty(HTMLMediaElement.prototype,'volume',{get(){return 1},set(v){}});"
        await case('串流停住→改用下載',media='hang',sec=9); await case('串流停住（iPhone）',IOS,media='hang',sec=9); await case('串流失敗',media='fail',sec=4)
        await case('播放被系統中斷兩次',IOS+"let n=0;const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(n++<2){this.load();return Promise.reject(new DOMException('x','AbortError'))}return P.call(this)}",sec=9)
        await case('GitHub 停住→備用來源',media='hang',fetch_='hang',sec=20); await case('全部失敗→說明原因',media='hang',fetch_='fail',cdn='fail',sec=8,want=False)
asyncio.run(m()); print('音樂檢查通過')
