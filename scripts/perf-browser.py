# Замер загрузки в Chrome с троттлингом сети: python3 scripts/perf-browser.py (нужен dev-server на :3100)
import json, time
from playwright.sync_api import sync_playwright
B='http://localhost:3100'
PROFILES={'Без ограничений':None,'Fast 3G (1.6 Мбит/с, 150 мс)':(1.6*1024*1024/8,750*1024/8*0+ (750*1024/8),150),'Slow 3G (400 Кбит/с, 400 мс)':(400*1024/8,400*1024/8,400)}
PROFILES['Fast 3G (1.6 Мбит/с, 150 мс)']=(1.6*1024*1024/8,750*1024/8,150)
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for name,prof in PROFILES.items():
        ctx=br.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page()
        cdp=ctx.new_cdp_session(pg); cdp.send('Network.enable'); cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
        if prof: cdp.send('Network.emulateNetworkConditions',{'offline':False,'downloadThroughput':prof[0],'uploadThroughput':prof[1],'latency':prof[2]})
        tot=[0]; n=[0]
        cdp.on('Network.loadingFinished',lambda e: (tot.__setitem__(0,tot[0]+e.get('encodedDataLength',0)),n.__setitem__(0,n[0]+1)))
        t=time.time(); pg.goto(B+'/'); pg.wait_for_selector('#f_name',timeout=120000); dt=time.time()-t
        print('%-34s форма регистрации видна через %5.1f с, передано %6.1f КБ, запросов %d'%(name,dt,tot[0]/1024,n[0]))
        ctx.close()
    br.close()
