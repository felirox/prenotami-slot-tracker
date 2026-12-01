"""Render documentation images from the popup with example data; no portal requests."""
from pathlib import Path
import re
import base64
from html import escape
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'docs/images'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',headless=True)
 errors=[]
 for name in ['watch','setup','alert','phone']:
  page=browser.new_page(viewport={'width':380,'height':600},device_scale_factor=2)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda route:route.abort())
  page.evaluate('''(name)=>{
   const now=Date.now();
   const rows=[{key:'visa',label:'Visa appointment',url:'https://example.invalid/visa'},{key:'passport',label:'Passport appointment',url:'https://example.invalid/passport'}];
   const state={prefs:{lang:'en'},credentials:name==='setup'?null:{username:'example@example.com',password:'example-only'},selection:rows,catalog:{at:now,rows:rows.map(s=>({name:s.label,desc:'Example service',cat:'Consular services',url:s.url,sel:s.key}))},engine:{on:true,phase:name==='alert'?'found':'watching',nextAt:now+30000,results:{visa:{kind:name==='alert'?'open':'full'},passport:{kind:'full'}},found:name==='alert'?{label:'Visa appointment',human:true}:null},activity:[{t:now-60000,level:'info',key:'log.started'},{t:now-45000,level:'info',key:'log.catalogRead',params:{n:2}},{t:now-30000,level:'info',text:'Visa appointment: sold out (example result).'}]};
   window.chrome={storage:{local:{get:async()=>state,set:async()=>{},remove:async()=>{}},onChanged:{addListener:()=>{}}},runtime:{sendMessage:async()=>({ok:true}),getManifest:()=>({version:'1.1.0'})}};
  }''',name)
  html=(root/'src/popup/popup.html').read_text()
  html=re.sub(r'<script.*?</script>','',html)
  html=html.replace('<link rel="stylesheet" href="popup.css">','<style>'+(root/'src/popup/popup.css').read_text()+'</style>')
  page.set_content(html)
  for file in ['src/shared/i18n.js','src/shared/common.js','src/popup/popup.js']:page.add_script_tag(content=(root/file).read_text(encoding='utf-8'))
  page.locator('[data-tab="'+('watch' if name=='alert' else 'setup' if name=='phone' else name)+'"]').click()
  page.locator('#topic').evaluate("e=>e.value='example-topic-only'")
  specs={
   'setup':('01 / SET UP','Save your portal login', '#tab-setup .card:first-child', [('#user','1'),('#saveLogin','2')], [('1','Enter your login','Use the email and password you use on Prenot@mi.'),('2','Save','SlotRadar uses these details to sign in when the session expires.')], 'Saved on this computer without encryption. Use Forget to remove it.'),
   'watch':('02 / WATCH','Choose your services', 'body', [('#services','1'),('.hero','2'),('#power','3')], [('1','Tick the services you need','Your choices save as you select them. Check the service descriptions.'),('2','Read the status','The countdown shows when the next check starts. Results appear beside each service.'),('3','Start or stop here','This example is already running, so the button says Stop watching.')], 'Keep the browser running and the computer awake.'),
   'alert':('03 / RESPOND','Open the booking page', '#banner', [('#openBooking','1'),('#silence','2'),('#resume','3')], [('1','Open booking page','Check the form and complete the booking on Prenot@mi.'),('2','Silence','Stops the sound. It does not submit a booking.'),('3','Resume watching','Restart checks when you are ready. The Watch tab also shows any automatic resume time.')], 'An alert is not a reservation. You complete the form and email verification.'),
   'phone':('OPTIONAL / PHONE','Set up phone alerts', '#tab-setup .card:nth-child(3)', [('#topic','1'),('#testTopic','2')], [('1','Use your own topic','Subscribe to the same topic in the ntfy app, then save it here.'),('2','Send test','Check that a notification arrives on your phone.')], 'Use a random topic and keep it private. The topic shown here is an example.')
  }
  tag,title,selector,markers,notes,footer=specs[name]
  page.locator('#user').evaluate('e=>e.blur()')
  # Number badges are added only to the documentation render, never to the app.
  for target,number in markers:
   page.locator(target).evaluate("""(el,n)=>{const r=el.getBoundingClientRect(); const badge=document.createElement('span'); badge.textContent=n; badge.style.cssText=`position:absolute;left:${Math.max(1,r.left-9)}px;top:${r.top+window.scrollY-8}px;background:#fff;color:#30256e;border:2px solid #7c6cff;border-radius:50%;width:23px;height:23px;display:grid;place-items:center;font:700 12px Segoe UI;z-index:9999;box-shadow:0 1px 6px #0008`;document.body.appendChild(badge)}""",number)
  if selector=='body':
   shot=page.locator('body').screenshot(animations='disabled')
  else:
   box=page.locator(selector).bounding_box()
   page.set_viewport_size({'width':380,'height':max(600,int(box['y']+box['height']+20))})
   box=page.locator(selector).bounding_box()
   shot=page.screenshot(clip={'x':0,'y':max(0,box['y']-10),'width':380,'height':box['height']+20},animations='disabled')
  assert 'SlotRadar' in page.locator('#brand').inner_text()
  page.close()
  sheet=browser.new_page(viewport={'width':820,'height':650},device_scale_factor=2)
  notes_html=''.join(f'<li><span class="num">{n}</span><div><h3>{escape(h)}</h3><p>{escape(t)}</p></div></li>' for n,h,t in notes)
  html=f"""<!doctype html><meta charset="utf-8"><style>
  *{{box-sizing:border-box}}body{{margin:0;padding:30px;background:#f4f3fa;color:#202334;font-family:Segoe UI,sans-serif}}small{{font-size:12px;font-weight:700;letter-spacing:1.5px;color:#6553ab}}h1{{font-size:28px;margin:6px 0 22px;letter-spacing:-.5px}}.grid{{display:grid;grid-template-columns:380px 1fr;gap:28px;align-items:start}}img{{width:380px;display:block;border-radius:12px;border:1px solid #d8d6e6}}ul{{margin:0;padding:0;list-style:none}}li{{display:flex;gap:12px;margin:10px 0 26px}}.num{{flex:0 0 25px;height:25px;display:grid;place-items:center;border-radius:50%;background:#6553ab;color:white;font-weight:700;font-size:13px}}h3{{font-size:17px;margin:0 0 6px}}p{{font-size:15px;line-height:1.55;margin:0;color:#505569}}aside{{font-size:14px;line-height:1.5;border-top:1px solid #d8d6e6;padding-top:16px;color:#505569}}footer{{font-size:12px;color:#74788a;margin-top:20px}}
  </style><small>{tag}</small><h1>{title}</h1><div class="grid"><img src="data:image/png;base64,{base64.b64encode(shot).decode()}"><div><ul>{notes_html}</ul><aside>{footer}</aside></div></div><footer>SlotRadar · Interface shown with example data</footer>"""
  sheet.set_content(html)
  sheet.locator('body').screenshot(path=str(out/(name+'.png')))
  sheet.close()
 browser.close()
 assert not errors,errors
print('Rendered four annotated guides; no popup JavaScript errors.')
