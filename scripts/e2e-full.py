# Полный маршрут в Chrome: участник (телефон 390px), доска 16:9, админка. Нужен dev-сервер на :3100.
import sys, os
from playwright.sync_api import sync_playwright
B='http://localhost:3100'; OUT='/tmp/shots'; os.makedirs(OUT, exist_ok=True); res=[]
def ok(c,m): res.append((bool(c),m)); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    adm=br.new_context(viewport={'width':1366,'height':900}); ap=adm.new_page(); aerr=[]; ap.on('pageerror',lambda e:aerr.append(str(e)))
    ap.goto(B+'/admin.html'); ap.fill('#pw','test-pass-123'); ap.click('#loginbtn'); ap.wait_for_timeout(1500)
    R=adm.request
    def stage(s): R.post(B+'/api/a_stage',data={'stage':s})
    ctx=br.new_context(viewport={'width':390,'height':844}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/'); pg.wait_for_timeout(800); pg.screenshot(path=OUT+'/01_welcome.png')
    pg.fill('#f_name','Айгүл Серікова'); pg.fill('#f_school','№5 мектеп'); pg.check('#f_agree'); pg.click('[data-act=register]'); pg.wait_for_timeout(1200)
    tok=pg.evaluate("localStorage.getItem('dl_token')"); ok(tok,'register')
    def goto(scr): pg.evaluate("location.hash='#/%s'"%scr); pg.wait_for_timeout(700)
    goto('choose'); ok(pg.locator('.tcard').count()==12,'12 formats'); pg.screenshot(path=OUT+'/02_choose.png',full_page=True)
    pg.click('[data-act=pick][data-v=open]'); pg.wait_for_timeout(1000)
    ok('Менің промптым' in pg.inner_text('body'),'prompt screen'); 
    # constructor
    pg.click('[data-act=genopen]'); pg.wait_for_timeout(2500)
    ok('mode=masterclass' in pg.url and 'profile=open' in pg.url,'constructor opened with profile')
    ok(pg.evaluate("document.querySelector('#mcbar') && getComputedStyle(document.querySelector('.nav')||document.body).display")!=None,'masterclass bar')
    pg.evaluate("(()=>{const s=window.USTAZ_LC.state();s.ev=s.ev||{};s.ev.topic='Аралас сандарды көбейту';window.USTAZ_LC.set(s);})()")
    pg.screenshot(path=OUT+'/03_constructor.png')
    pg.click('#mcsave'); pg.wait_for_timeout(2500)
    ok('/#/workshop' in pg.url or pg.url.endswith('#/workshop'),'saved and returned: '+pg.url)
    g=R.get(B+'/api/prompt_get?tech=open',headers={'x-token':tok}).json()['prompt']
    ok(g and g['is_final'] and len(g['final_text'])>50,'final prompt stored (%d chars)'%(len(g['final_text']) if g else 0))
    pg.screenshot(path=OUT+'/04_workshop.png',full_page=True)
    goto('generator'); pg.click('[data-act=refine]'); pg.wait_for_timeout(300); ok('ПРОМПТ:' in pg.inner_text('body'),'refine instruction'); pg.screenshot(path=OUT+'/05_myprompt.png',full_page=True)
    goto('ai'); ok(pg.locator('[data-act=pickai]').count()>=4,'AI cards'); pg.click('[data-act=pickai][data-v=claude]'); pg.wait_for_timeout(800); pg.screenshot(path=OUT+'/06_ai.png',full_page=True)
    goto('submit'); pg.click('[data-act=got][data-v=link]'); pg.wait_for_timeout(300)
    pg.fill('#f_url','https://progressia.vercel.app/'); pg.fill('#f_title','Аралас сандар — интерактив'); pg.check('[data-f=consent]'); pg.wait_for_timeout(200)
    pg.screenshot(path=OUT+'/07_submit.png',full_page=True)
    pg.click('[data-act=submitwork]'); pg.wait_for_timeout(1500); ok('Жұмыс сақталды' in pg.inner_text('body'),'submit confirmation')
    # second participant to vote
    c2=br.new_context(viewport={'width':390,'height':844}); p2=c2.new_page(); p2.goto(B+'/'); p2.wait_for_timeout(600)
    p2.fill('#f_name','Ерлан Б.'); p2.fill('#f_school','Гимназия'); p2.check('#f_agree'); p2.click('[data-act=register]'); p2.wait_for_timeout(1000)
    d=R.get(B+'/api/a_dash').json(); pid=d['products'][0]['id']; R.post(B+'/api/a_product',data={'id':pid,'status':'approved'})
    # admin screens
    ap.bring_to_front(); ap.reload(); ap.wait_for_timeout(2500)
    for tab in ['overview','people','groups','help','board','report','settings']:
        ap.click('[data-a=tab][data-v=%s]'%tab); ap.wait_for_timeout(500); ap.screenshot(path=OUT+'/adm_%s.png'%tab,full_page=True)
    ap.click('[data-a=tab][data-v=people]'); ap.wait_for_timeout(400); ok(ap.locator('[data-a=person]').count()>=2,'participants listed'); ok(ap.locator('table.t thead tr').first.locator('th').count()==14,'14 columns')
    ap.click('[data-a=person]'); ap.wait_for_timeout(900); ok('Настройки конструктора' in ap.inner_text('body') and 'Первоначальный промпт' in ap.inner_text('body'),'participant card'); ap.screenshot(path=OUT+'/adm_person.png',full_page=True)
    # gallery + vote
    goto('gallery'); pg.wait_for_timeout(1200); pg.screenshot(path=OUT+'/08_gallery.png',full_page=True); ok(pg.locator('select[data-gf]').count()==5,'5 gallery filters')
    R.post(B+'/api/a_voting',data={'voting':'open'}); stage('vote')
    p2.evaluate("location.hash='#/vote'"); p2.wait_for_timeout(4500); p2.evaluate("location.hash='#/gallery'"); p2.wait_for_timeout(1200); p2.evaluate("location.hash='#/vote'"); p2.wait_for_timeout(800)
    p2.screenshot(path=OUT+'/09_vote.png',full_page=True)
    p2.click('[data-act=votepick]'); p2.wait_for_timeout(600); p2.click('[data-act=votelock]'); p2.wait_for_timeout(800); ok('қабылданды' in p2.inner_text('body'),'vote accepted')
    R.post(B+'/api/a_voting',data={'voting':'closed'}); R.post(B+'/api/a_voting',data={'results_shown':True})
    pg.reload(); pg.wait_for_timeout(1500); goto('result'); pg.wait_for_timeout(1500); pg.screenshot(path=OUT+'/10_result.png',full_page=True); ok('Көрермендер таңдауы' in pg.inner_text('body'),'result shows nomination')
    goto('resources'); pg.click('[data-act=uqr]'); pg.wait_for_timeout(400); pg.screenshot(path=OUT+'/11_resources.png',full_page=True); ok(pg.locator('#uqr canvas').count()==1,'resources QR')
    goto('cloud'); pg.fill('#f_words','шабыт, жаңалық'); pg.click('[data-act=sendwords]'); pg.wait_for_timeout(800); ok('Рақмет' in pg.inner_text('body'),'cloud words')
    goto('feedback'); pg.click('[data-act=scale][data-v="5"]'); pg.fill('#f_sug','Өте пайдалы'); pg.click('[data-act=sendfb]'); pg.wait_for_timeout(800); ok('рақмет' in pg.inner_text('body').lower(),'feedback sent'); pg.screenshot(path=OUT+'/12_feedback.png',full_page=True)
    goto('end'); pg.wait_for_timeout(600); pg.screenshot(path=OUT+'/13_end.png',full_page=True); ok('Назарларыңызға рақмет' in pg.inner_text('body'),'end screen')
    # board 16:9
    bc=br.new_context(viewport={'width':1600,'height':900}); bp=bc.new_page(); berr=[]; bp.on('pageerror',lambda e:berr.append(str(e)))
    for scr in ['welcome','stats','groups','gallery','voting','nominations','ustaz','cloud','thanks']:
        R.post(B+'/api/a_board',data={'screen':scr}); bp.goto(B+'/board.html'); bp.wait_for_timeout(1800); bp.screenshot(path=OUT+'/board_%s.png'%scr)
    R.post(B+'/api/a_board',data={'screen':'workprompt','ref':pid}); bp.goto(B+'/board.html'); bp.wait_for_timeout(1800); bp.screenshot(path=OUT+'/board_workprompt.png'); ok('ПРОМПТ' in bp.inner_text('body').upper() or len(bp.inner_text('body'))>100,'board prompt view')
    ok(not errs and not aerr and not berr,'no page errors %s %s %s'%(errs[:2],aerr[:2],berr[:2]))
    br.close()
f=[m for c,m in res if not c]; print('\nPASS %d FAIL %d'%(len(res)-len(f),len(f))); sys.exit(1 if f else 0)
