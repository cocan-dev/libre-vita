import sys, re
from playwright.sync_api import sync_playwright
URL='http://localhost:8802/'
fails=[]
import shutil
open('/tmp/lvtest/version.js','w').write("self.APP_VERSION = '0.1.0';\n"); shutil.copy('css/app.css','/tmp/lvtest/css/app.css')
def check(n,c,x=''):
    print(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if (x and not c) else '')); 
    if not c: fails.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},accept_downloads=True)
    pg=ctx.new_page(); logs=[]
    pg.on('console',lambda m: logs.append((m.type,m.text)) if m.type in('error','warning') else None)
    pg.on('pageerror',lambda e: logs.append(('pageerror',str(e))))
    app=lambda: pg.inner_text('#app')
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); pg.wait_for_timeout(800)
    # put some data in, so we can prove it survives
    pg.locator('.nav .tab',has_text='Body').click(); pg.get_by_role('button',name='Log',exact=True).click()
    pg.fill('#f-weightKg','199'); pg.get_by_role('button',name='Save').click(); pg.wait_for_timeout(400)
    # offline reload
    ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(1200)
    check('works offline', 'Body' in app() and '199' in app(), app()[:150])
    ctx.set_offline(False)
    pg.locator('.nav .tab',has_text='Settings').click(); pg.wait_for_timeout(300)
    check('shows version 0.1.0', 'Version 0.1.0' in app(), app()[-500:])
    # publish a new version on the server
    open('/tmp/lvtest/version.js','w').write("self.APP_VERSION = '0.2.0';\n")
    s=open('/tmp/lvtest/css/app.css').read(); open('/tmp/lvtest/css/app.css','w').write(s+"\n/* v0.2.0 */\n")
    # the page must NOT change by itself
    pg.wait_for_timeout(500)
    check('no automatic change', 'Version 0.1.0' in app())
    if pg.get_by_role('button',name='Check',exact=True).count(): pg.get_by_role('button',name='Check',exact=True).click()
    pg.wait_for_timeout(4000)
    t=app(); check('update found, waiting', 'Update ready' in t and '0.2.0' in t, t[-400:])
    check('still running 0.1.0 until tap', 'Version 0.1.0' in t)
    pg.screenshot(path='tests/shots/update_ready.png')
    # Today banner
    pg.locator('.nav .tab',has_text='Today').click(); pg.wait_for_timeout(300)
    check('today banner', 'Update ready' in app())
    # Later hides it
    pg.get_by_role('button',name='Later').click(); pg.wait_for_timeout(200)
    check('later hides banner', 'Update ready' not in app())
    pg.locator('.nav .tab',has_text='Settings').click(); pg.wait_for_timeout(200)
    # update only
    pg.get_by_role('button',name='Update',exact=True).click(); pg.wait_for_timeout(300)
    pg.screenshot(path='tests/shots/update_sheet.png')
    with pg.expect_navigation(): pg.get_by_role('button',name='Update only').click()
    pg.wait_for_timeout(1500)
    pg.locator('.nav .tab',has_text='Settings').click(); pg.wait_for_timeout(300)
    check('now 0.2.0', 'Version 0.2.0' in app(), app()[-500:])
    pg.locator('.nav .tab',has_text='Body').click(); pg.wait_for_timeout(300)
    check('data survived update', '199' in app())
    keys=pg.evaluate("caches.keys()"); check('old cache removed', keys==['librevita-0.2.0'], keys)
    ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(1000); check('offline after update', '199' in app()); ctx.set_offline(False)
    # automatic mode
    pg.locator('.nav .tab',has_text='Settings').click(); pg.get_by_role('button',name='Automatic').click(); pg.wait_for_timeout(300)
    open('/tmp/lvtest/version.js','w').write("self.APP_VERSION = '0.3.0';\n")
    pg.get_by_role('button',name='Check',exact=True).click(); pg.wait_for_timeout(5000)
    with pg.expect_navigation(timeout=8000):
        pg.evaluate("Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_timeout(1500)
    pg.locator('.nav .tab',has_text='Settings').click(); pg.wait_for_timeout(500)
    check('automatic applies 0.3.0', 'Version 0.3.0' in app(), app()[-400:])
    print('CONSOLE',logs); check('no console errors', not [l for l in logs if l[0] in('error','pageerror')], logs)
    b.close()
print('FAILS',fails); sys.exit(1 if fails else 0)
