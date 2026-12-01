import sys, re, json, os
from playwright.sync_api import sync_playwright, expect
URL='http://localhost:8801/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: fails.append(name)

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True,accept_downloads=True)
    pg=ctx.new_page()
    logs=[]
    pg.on('console',lambda m: logs.append((m.type,m.text)) if m.type in ('error','warning') else None)
    pg.on('pageerror',lambda e: logs.append(('pageerror',str(e))))
    pg.goto(URL); pg.wait_for_timeout(1000)
    app=lambda: pg.inner_text('#app')
    low=lambda: app().lower()
    def tap(name, exact=False, nth=0):
        pg.get_by_role('button', name=name, exact=exact).nth(nth).click(); pg.wait_for_timeout(250)
    def shot(n): pg.screenshot(path=f'tests/shots/{n}.png')
    def nav(label): pg.locator('.nav .tab', has_text=label).click(); pg.wait_for_timeout(250)

    # --- schedule a session today (Tuesday) via Train
    nav('Train'); shot('train')
    check('train shows sessions', 'Full body A' in app() and 'Full body B' in app())
    dayname=pg.evaluate("['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][(new Date().getDay()+6)%7]")
    pg.locator('.day.plan', has_text=dayname).click(); pg.wait_for_timeout(300)
    shot('daysheet')
    pg.locator('.sheet .li', has_text='Full body A').click(); pg.wait_for_timeout(300)
    pg.locator('.sheet input[type=time]').fill('07:30'); pg.wait_for_timeout(200)
    tap('Done'); 
    check('schedule shows time', '07:30' in app(), app()[:300])
    nav('Today'); shot('today_sched')
    check('today shows session+time', 'Full body A' in app() and '07:30' in app())
    tap('Start'); pg.wait_for_timeout(300); shot('workout')
    check('workout open with exercises', 'Leg press' in app() and 'Set 1' in app(), app()[:200])
    # complete first set of first exercise, check rest banner
    pg.get_by_role('button', name=re.compile(r'^Set 1 done$')).first.click(); pg.wait_for_timeout(300)
    check('rest timer appears', pg.locator('#restTxt').count()==1)
    shot('rest')
    # change weight in first set through typing, later undone set follows
    w=pg.locator('input[aria-label=weight]').first
    w.fill('50'); w.dispatch_event('change'); pg.wait_for_timeout(300)
    vals=pg.eval_on_selector_all('input[aria-label=weight]','els=>els.map(e=>e.value)')
    check('weight typed', vals[0]=='50' and vals[1]=='50', vals)
    pg.get_by_role('button', name=re.compile(r'^Set 2 done$')).first.click(); pg.wait_for_timeout(200)
    pg.get_by_role('button',name='Easy').first.click(); pg.wait_for_timeout(200)
    # finish the second exercise too, with hard
    pg.get_by_role('button', name=re.compile(r'^Set 1 done$')).first.click(); pg.wait_for_timeout(200)
    pg.get_by_role('button', name=re.compile(r'^Set 1 done$')).first.click() if False else None
    # reload mid-workout: draft must survive
    pg.reload(); pg.wait_for_timeout(1000)
    check('draft survives reload', 'Leg press' in app() and 'Finish' in app(), app()[:200])
    tap('Finish'); pg.wait_for_timeout(400); shot('summary')
    check('summary has next time', 'next time' in low() and 'Leg press' in app(), app()[:300])
    tap('Done', exact=True); pg.wait_for_timeout(300)
    check('today shows done today', 'Done today' in app(), app()[:300])

    # --- bike
    pg.locator('.card', has_text='Bike').get_by_role('button', name='Done').click(); pg.wait_for_timeout(300)
    check('bike logged', 'Logged' in app() or pg.locator('.tag', has_text='Done').count()>=1)
    shot('bike')

    # --- body log
    nav('Body'); shot('body_empty')
    tap('Log'); pg.fill('#f-weightKg','198,4'); pg.fill('#f-waistCm','140'); pg.fill('#f-neckCm','48'); pg.fill('#f-restingHr','82')
    shot('measure'); tap('Save'); pg.wait_for_timeout(300)
    check('weight shown', '198.4' in app(), app()[:200])
    shot('body')
    tap('Profile and goals'); 
    pg.get_by_role('button',name='Male',exact=True).click(); pg.fill('#bd','1988-05-04'); pg.fill('#gw','150')
    shot('profile'); tap('Save'); pg.wait_for_timeout(300)
    check('body fat estimate shown', '≈' in app(), app()[:400])

    # --- library
    nav('Library'); shot('library')
    pg.fill('input[type=search]','goblet'); pg.wait_for_timeout(200)
    check('search works', 'Goblet' in app() and 'Leg press' not in app())
    pg.locator('.li', has_text='Goblet').click(); pg.wait_for_timeout(300); shot('exercise')
    check('exercise detail steps', 'how' in low() and 'watch out' in low())
    pg.go_back(); pg.wait_for_timeout(300)
    check('back goes to library', 'Library' in app() and 'New exercise' in app())
    tap('New exercise'); pg.fill('#xn','Seated row wide'); tap('Save'); pg.wait_for_timeout(300)

    # --- session edit: new session with that exercise
    nav('Train'); tap('New session'); pg.fill('#sn','Upper day'); tap('Add exercise')
    pg.locator('.li', has_text='Seated row wide').click(); pg.wait_for_timeout(200)
    tap('Add to session'); pg.wait_for_timeout(400)
    check('back to session edit with exercise', 'Seated row wide' in app() and 'Upper day' in pg.input_value('#sn'), app()[:300])
    tap('More sets'); shot('sessionedit')
    tap('Save'); pg.wait_for_timeout(300)
    check('session saved', 'Upper day' in app())
    # cardio type
    tap('New session'); pg.fill('#sn','Evening ride'); pg.get_by_role('button',name='Cardio').click(); pg.wait_for_timeout(200)
    check('cardio fields', pg.locator('#mn').count()==1); tap('Save'); pg.wait_for_timeout(300)

    # --- history
    tap('History'); shot('history')
    check('history lists workout', 'Full body A' in app())
    pg.locator('.chips').get_by_role('button',name='Body',exact=True).click(); pg.wait_for_timeout(200)
    check('history body filter', 'Body log' in app() and 'Full body A' not in app())
    pg.go_back(); pg.wait_for_timeout(200)

    # --- today suggestions
    nav('Today'); 
    check('suggestions card', 'Suggestions' in app()); tap('Suggestions'); shot('guidance')
    tap('Why?'); check('why opens', pg.locator('[aria-expanded=true]').count()==1)
    pg.go_back()

    # --- settings: themes
    nav('Settings'); shot('settings')
    pg.get_by_role('button',name='Light',exact=True).click(); pg.wait_for_timeout(200); shot('light')
    check('light applied', pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()")=='#F3F6F4')
    pg.get_by_role('button',name='Christmas').click(); pg.wait_for_timeout(200); shot('xmas')
    pg.get_by_role('button',name='Standard').click(); pg.get_by_role('button',name='Dark',exact=True).click()
    pg.get_by_role('button',name='Violet').click(); pg.wait_for_timeout(200)
    check('accent violet', pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toUpperCase()")=='#B9A2FF')
    pg.get_by_role('button',name='Mint').click()
    pg.get_by_role('button',name='lb · in').click(); pg.wait_for_timeout(200)
    nav('Body'); check('imperial weight', 'lb' in app(), app()[:200]); nav('Settings'); pg.get_by_role('button',name='kg · cm').click()

    # --- export backup (plain)
    with pg.expect_download() as dl:
        pg.get_by_role('button',name='Export').click()
    path='/tmp/backup_plain.json'; dl.value.save_as(path)
    bk=json.load(open(path)); check('plain backup has data', bk['app']=='librevita' and len(bk['data']['workouts'])>=1)

    # --- encryption
    pg.get_by_role('switch',name='Encrypt my data').click(); pg.wait_for_timeout(300); shot('encsetup')
    pg.fill('#p1','correct horse battery'); pg.fill('#p2','correct horse battery'); tap('Encrypt')
    check('needs ack', 'Tick the box' in app())
    pg.get_by_role('checkbox').click(); tap('Encrypt'); pg.wait_for_timeout(2500)
    check('encryption on', 'Locked with your passphrase' in app(), app()[-300:])
    raw=pg.evaluate("""()=>new Promise(r=>{const q=indexedDB.open('librevita');q.onsuccess=()=>{const g=q.result.transaction('kv').objectStore('kv').get('data');g.onsuccess=()=>r(JSON.stringify(g.result))}})""")
    check('stored data is ciphertext', 'Full body A' not in raw and 'ct' in raw)
    pg.reload(); pg.wait_for_timeout(1000); shot('lock')
    check('locked after reload', 'Locked' in app() and pg.locator('#lp').count()==1)
    pg.fill('#lp','wrong'); tap('Unlock'); pg.wait_for_timeout(2500)
    check('wrong pass rejected', 'Wrong passphrase' in app())
    pg.fill('#lp','correct horse battery'); tap('Unlock'); pg.wait_for_timeout(2500)
    check('unlocked', pg.locator('#lp').count()==0 and 'Locked with your passphrase' in app(), app()[:200])
    # encrypted backup + restore flow
    nav('Settings')
    with pg.expect_download() as dl:
        pg.get_by_role('button',name='Export').click()
    dl.value.save_as('/tmp/backup_enc.json'); eb=json.load(open('/tmp/backup_enc.json'))
    check('encrypted backup is ciphertext', eb.get('encrypted') is True and 'data' not in eb)
    # wipe all, restore encrypted backup
    tap('Delete all data'); tap('Delete everything'); pg.wait_for_timeout(1500)
    check('wiped', 'Full body A' not in app())
    nav('Settings')
    with pg.expect_file_chooser() as fc:
        pg.get_by_role('button',name='Import').click()
    fc.value.set_files('/tmp/backup_enc.json'); pg.wait_for_timeout(500)
    pg.fill('input[type=password]','correct horse battery'); tap('Continue'); pg.wait_for_timeout(2500)
    tap('Replace'); pg.wait_for_timeout(1500)
    nav('Train'); check('restored from encrypted backup', 'Full body A' in app())
    nav('Settings'); check('still encrypted after restore', 'Locked with your passphrase' in app())
    # restore plain backup via import
    nav('Settings')
    with pg.expect_file_chooser() as fc:
        pg.get_by_role('button',name='Import').click()
    fc.value.set_files('/tmp/backup_plain.json'); pg.wait_for_timeout(500); tap('Replace'); pg.wait_for_timeout(1500)
    # bad file
    open('/tmp/junk.json','w').write('{"hello":1}')
    nav('Settings')
    with pg.expect_file_chooser() as fc:
        pg.get_by_role('button',name='Import').click()
    fc.value.set_files('/tmp/junk.json'); pg.wait_for_timeout(500)
    check('junk backup refused', 'not a LibreVita backup' in app())
    # turn encryption off
    nav('Settings'); pg.get_by_role('switch',name='Encrypt my data').click(); pg.wait_for_timeout(300); tap('Turn off'); pg.wait_for_timeout(1500)
    pg.reload(); pg.wait_for_timeout(1000)
    check('plain again after reload', 'Today' in app() and pg.locator('#lp').count()==0)

    # --- android back from deep screen
    nav('Train'); tap('History'); pg.go_back(); pg.wait_for_timeout(200)
    check('back from history to train', 'sessions' in low())

    print('CONSOLE:', [l for l in logs])
    check('no console errors', not [l for l in logs if l[0] in ('error','pageerror')], logs)
    b.close()
print('FAILS:', fails); sys.exit(1 if fails else 0)
