import sys, json
from playwright.sync_api import sync_playwright
URL='http://localhost:8801/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True,service_workers='allow')
    pg=ctx.new_page()
    logs=[]
    pg.on('console',lambda m: logs.append((m.type,m.text)))
    pg.on('pageerror',lambda e: logs.append(('pageerror',str(e))))
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.screenshot(path='tests/shots/today.png')
    print(pg.inner_text('#app')[:400])
    for t in logs: print(t)
    b.close()
