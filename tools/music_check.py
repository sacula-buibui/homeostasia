import asyncio, http.server, threading, functools, os, sys
from playwright.async_api import async_playwright
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'dist')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),functools.partial(H,directory=R)); threading.Thread(target=srv.serve_forever,daemon=True).start()
RMS="""async()=>{const a=HFM.ac.createAnalyser();a.fftSize=8192;HFM.master.connect(a);await new Promise(r=>setTimeout(r,500));const d=new Float32Array(8192);a.getFloatTimeDomainData(d);HFM.master.disconnect(a);return Math.sqrt(d.reduce((s,x)=>s+x*x,0)/d.length)}"""
async def one(p,name,url,w,h):
    b=await p.chromium.launch(args=['--autoplay-policy=user-gesture-required']); c=await b.new_context(viewport={'width':w,'height':h}); g=await c.new_page(); er=[]
    g.on('pageerror',lambda e:er.append(str(e))); await g.goto(url); await g.evaluate("()=>{__GAME.setFx(0);__GAME.S.started=true;__GAME.S.cls='meta';__GAME.go('title')}")
    print(name,'初始',await g.evaluate("HFM.state")); await g.click('#musbtn'); await g.screenshot(path=f'/tmp/mus_{name}.png'); await g.click('[data-m=onoff]')
    async def wait(t):
        await g.wait_for_function("t=>HFM.state.cur===t",arg=t,timeout=20000); await g.wait_for_timeout(2300); print('  ',t,'RMS %.4f'%await g.evaluate(RMS),await g.inner_text('[data-m=now]'))
    await wait('01')
    await g.evaluate("__GAME.startScene('c16_intro','c16:0')"); await wait('05')
    await g.evaluate("__GAME.startBattle('muteking',null)"); await wait('07')
    await g.evaluate("__GAME.startBattle('noisebug',null)"); await wait('06')
    await g.click('[data-pick="04"]'); await wait('04'); await g.click('[data-pick="02"]'); await wait('02'); await g.click('[data-pick="03"]'); await wait('03')
    await g.fill('#musvol','0'); await g.wait_for_timeout(1200); print('   音量0 RMS %.5f'%await g.evaluate(RMS)); await g.fill('#musvol','60')
    # 循環接點：把 06 的實際播放跳到循環點前 1.5 秒
    await g.click('[data-m=onoff]'); await g.wait_for_timeout(700); print('   關閉後',await g.evaluate("HFM.state.cur"))
    ov=await g.evaluate("[document.documentElement.scrollWidth,innerWidth]"); print('   寬度',ov,'錯誤',er); await b.close()
async def loop(p):   # 離線接起兩次播放，確認接點沒有空隙
    b=await p.chromium.launch(); g=await b.new_page(); await g.goto('http://127.0.0.1:8765/index.html')
    print('接點音量(前/中/後)',await g.evaluate("""async()=>{const o={};for(const id in HFM.TR){const L=HFM.TR[id][2];const ab=await (await fetch('music/'+id+'.mp3')).arrayBuffer();const c=new OfflineAudioContext(1,32000*8,32000);const bf=await c.decodeAudioData(ab);
     for(const at of [-(L-4),4]){const s=c.createBufferSource();s.buffer=bf;s.connect(c.destination);if(at<0)s.start(0,-at);else s.start(at)}const d=(await c.startRendering()).getChannelData(0);const r=(a,b)=>{let q=0;for(let i=a*32000|0;i<b*32000;i++)q+=d[i]*d[i];return +Math.sqrt(q/((b-a)*32000)).toFixed(3)};o[id]=[bf.duration.toFixed(1),r(3,3.9),r(3.9,4.2),r(4.2,5.2)]}return o}""")); await b.close()
async def m():
    async with async_playwright() as p:
        await one(p,'web','http://127.0.0.1:8765/index.html',375,812); await one(p,'file','file://'+R+'/恆定大陸.html',1280,800); await loop(p)
asyncio.run(m())
