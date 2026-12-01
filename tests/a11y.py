import sys, re
from playwright.sync_api import sync_playwright
URL='http://localhost:8801/'
issues=[]
JS="""()=>{
 const out=[];
 const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
 document.querySelectorAll('#app button, #app input, #app a, #app [role=switch], #app [role=checkbox]').forEach(e=>{
   if(!vis(e))return; const r=e.getBoundingClientRect();
   const name=(e.getAttribute('aria-label')||e.textContent||e.placeholder||'').trim();
   const lab=e.id&&document.querySelector('label[for='+e.id+']');
   if(!name&&!lab&&!e.getAttribute('aria-label')) out.push('NO NAME: '+e.outerHTML.slice(0,90));
   if((r.width<44||r.height<44)&&!e.closest('.stp .v')) out.push('SMALL '+Math.round(r.width)+'x'+Math.round(r.height)+': '+(name||e.className));
 });
 const sc=document.querySelector('.scr'); if(sc&&sc.scrollWidth>sc.clientWidth+1) out.push('H-OVERFLOW '+sc.scrollWidth+'>'+sc.clientWidth);
 return out}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for vw,vh in ((390,844),(320,640)):
        ctx=b.new_context(viewport={'width':vw,'height':vh},has_touch=True,is_mobile=True)
        pg=ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(800)
        def scan(n):
            for i in pg.evaluate(JS): issues.append(f'{vw}px {n}: {i}')
        tab=lambda l:(pg.locator('.nav .tab',has_text=l).click(),pg.wait_for_timeout(200))
        # schedule so workout exists
        tab('Train'); scan('train')
        day=pg.evaluate("['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][(new Date().getDay()+6)%7]")
        pg.locator('.day.plan',has_text=day).click(); pg.wait_for_timeout(200); pg.locator('.sheet .li',has_text='Full body A').click(); pg.wait_for_timeout(200); scan('daysheet'); pg.get_by_role('button',name='Done').click()
        tab('Today'); scan('today'); pg.get_by_role('button',name='Start').click(); pg.wait_for_timeout(300); scan('workout')
        pg.get_by_role('button',name=re.compile(r'^Set 1 done$')).first.click(); pg.wait_for_timeout(200); scan('workout+rest')
        pg.get_by_role('button',name='Finish').click(); pg.wait_for_timeout(300); scan('summary'); pg.get_by_role('button',name='Done',exact=True).click(); pg.wait_for_timeout(200)
        for t in ('Body','Library','Settings'): tab(t); scan(t.lower())
        tab('Body'); pg.get_by_role('button',name='Log',exact=True).click(); pg.wait_for_timeout(200); scan('measure'); pg.go_back()
        pg.get_by_role('button',name='Profile and goals').click(); pg.wait_for_timeout(200); scan('profile'); pg.go_back()
        tab('Train'); pg.get_by_role('button',name='New session').click(); pg.wait_for_timeout(200); scan('sessionedit'); pg.go_back()
        pg.locator('.li',has_text='Full body A').first.click(); pg.wait_for_timeout(200); scan('sessionedit existing'); pg.go_back()
        tab('Library'); pg.locator('.li').first.click(); pg.wait_for_timeout(200); scan('exercise'); pg.go_back()
        tab('Settings'); pg.get_by_role('switch',name='Encrypt my data').click(); pg.wait_for_timeout(200); scan('encsetup')
        ctx.close()
    b.close()
for i in issues: print(i)
print('ISSUES',len(issues))
