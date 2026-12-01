"""Render documentation images from the popup with example data; no portal requests."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'docs/images'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',headless=True)
 errors=[]
 for name in ['watch','setup','alert','activity']:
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
  page.locator('[data-tab="'+('watch' if name=='alert' else name)+'"]').click()
  page.locator('#topic').evaluate("e=>e.value='example-topic-only'")
  page.locator('body').screenshot(path=str(out/(name+'.png')),animations='disabled')
  assert 'SlotRadar' in page.locator('#brand').inner_text()
  page.close()
 page=browser.new_page(viewport={'width':1100,'height':770},device_scale_factor=2)
 cards=[('1','Download','Get the ZIP from the latest GitHub release.','prenotami-slot-tracker-<version>.zip'),('2','Extract','Keep the extracted folder on your computer.','The folder must contain manifest.json'),('3','Open extensions','Enter this address in Chrome.','chrome://extensions'),('4','Load the extension','Turn on Developer mode, then click Load unpacked.','Select the extracted folder')]
 from html import escape
 html='''<html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#0b0d14;color:#e9ebf3;padding:45px;font-family:Segoe UI,sans-serif}h1{font-size:34px;margin:12px 0}p{color:#b5bacd;font-size:18px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin:30px 0}.card{border:1px solid #343954;background:#141826;padding:26px;border-radius:16px}b{color:#ab9eff;font-size:25px}h2{font-size:23px}.control{background:#22283c;padding:14px;border-radius:8px;font:14px Consolas,monospace}footer{color:#b5bacd}</style><b>SlotRadar</b><h1>Install in Chrome</h1><p>Download → extract → open extensions → load folder</p><div class="grid">'''
 for n,title,body,control in cards:html+=f'<div class="card"><b>{n}</b><h2>{title}</h2><p>{body}</p><div class="control">{escape(control)}</div></div>'
 html+='</div><footer>Illustrated guide. After loading, open the Extensions menu and pin SlotRadar.</footer></html>'
 page.set_content(html);page.screenshot(path=str(out/'install.png'),full_page=True)
 browser.close()
 assert not errors,errors
print('Rendered five images from example data. No popup JavaScript errors.')


