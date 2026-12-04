# E2E нового маршрута: запуск dev-сервера (LOCAL_PGLITE) на :3100 заранее
import json, sys
from playwright.sync_api import sync_playwright
B='http://localhost:3100'; res=[]
def ok(c,m):
    res.append((bool(c),m)); print(('PASS ' if c else 'FAIL ')+m)
PROFILES=['daily','open','classhour','tarbie','extra','contest','master','seminar','week','parents','project','other']
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=br.new_context(viewport={'width':390,'height':800}); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/'); pg.wait_for_timeout(800)
    # регистрация
    pg.fill('#f_name','Тест Мұғалім'); 
    try: pg.fill('#f_subject','Математика')
    except Exception: pass
    pg.fill('#f_school','Тест мектеп'); pg.check('#f_agree')
    pg.click('[data-act=register]'); pg.wait_for_timeout(1500)
    tok=pg.evaluate("localStorage.getItem('dl_token')"); ok(tok,'registered, token stored')
    # админ ставит этап choose
    api=ctx.request
    r=api.post(B+'/api/admin_login',data={'password':'test-pass-123'}); ok(r.ok,'admin login')
    api.post(B+'/api/a_stage',data={'stage':'choose'}); pg.wait_for_timeout(4500)
    pg.wait_for_timeout(1500)
    try: pg.click('.btn.gold[data-act=go]'); pg.wait_for_timeout(800)
    except Exception: pass
    ok(pg.locator('.tcard').count()==12,'choose screen shows 12 format cards: %d'%pg.locator('.tcard').count())
    for pid in PROFILES:
        pg2=ctx.new_page(); pg2.goto('%s/ustaz/?mode=masterclass&profile=%s&ui=kk'%(B,pid)); pg2.wait_for_timeout(2500)
        st=pg2.evaluate("window.USTAZ_LC && window.USTAZ_LC.state().profile")
        bar=pg2.locator('#mcbar').count(); save=pg2.locator('#mcsave').count()
        ok(st==pid and bar==1 and save==1,'profile %s opens (state=%s)'%(pid,st))
        pg2.close()
    # автосохранение и восстановление на «втором устройстве»
    pg3=ctx.new_page(); pg3.goto(B+'/ustaz/?mode=masterclass&profile=daily&ui=kk'); pg3.wait_for_timeout(2500)
    pg3.evaluate("(()=>{const s=window.USTAZ_LC.state();s.ev=s.ev||{};s.ev.topic='Дроби E2E';window.USTAZ_LC.set(s);})()")
    pg3.wait_for_timeout(6500)
    g=api.get(B+'/api/prompt_get?tech=daily',headers={'x-token':tok}).json()
    ok(g.get('prompt') and (g['prompt'].get('params') or {}).get('lc'),'autosave reached the server')
    pg4=ctx.new_page(); pg4.goto(B+'/ustaz/?mode=masterclass&profile=daily&ui=kk'); pg4.wait_for_timeout(2500)
    ok(pg4.evaluate("window.USTAZ_LC.state().ev.topic")=='Дроби E2E','state restored on another page/device')
    # без параметра сайт обычный
    pg5=ctx.new_page(); pg5.goto(B+'/ustaz/'); pg5.wait_for_timeout(1500)
    ok(pg5.locator('#mcbar').count()==0,'plain Ұстаз Промпт unchanged (no masterclass bar)')
    ok(not errs,'no page errors: %s'%errs[:2])
    br.close()
f=[m for c,m in res if not c]; print('\nPASS %d FAIL %d'%(len(res)-len(f),len(f))); sys.exit(1 if f else 0)
