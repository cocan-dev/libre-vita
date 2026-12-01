import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_context(viewport={'width':390,'height':844}).new_page()
    pg.clock.install()
    pg.goto('http://localhost:8801/'); pg.wait_for_timeout(800)
    app=lambda: pg.inner_text('#app')
    pg.locator('.nav .tab',has_text='Settings').click()
    pg.get_by_role('switch',name='Encrypt my data').click()
    pg.fill('#p1','long enough pass'); pg.fill('#p2','long enough pass'); pg.get_by_role('checkbox').click(); pg.get_by_role('button',name='Encrypt').click()
    pg.wait_for_timeout(3000)
    pg.get_by_role('button',name='1 min').click(); pg.wait_for_timeout(300)
    ok1='Locked with your passphrase' in app()
    pg.clock.run_for(30000); pg.wait_for_timeout(200)
    ok2=pg.locator('#lp').count()==0
    pg.mouse.click(200,200); pg.clock.run_for(30000); pg.wait_for_timeout(200)   # activity resets the timer
    ok3=pg.locator('#lp').count()==0
    pg.clock.run_for(70000); pg.wait_for_timeout(300)
    ok4=pg.locator('#lp').count()==1
    gone='Full body' not in app() and 'Settings' not in app().replace('Locked','')
    print('encrypted',ok1,'not locked at 30s',ok2,'activity resets',ok3,'locked after idle',ok4,'screen hides data',gone)
    sys.exit(0 if (ok1 and ok2 and ok3 and ok4 and gone) else 1)
