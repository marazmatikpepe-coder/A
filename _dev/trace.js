const h=require('./harness'); const fs=require('fs');
(async()=>{
  const patch=fs.readFileSync(__dirname+'/perf.js','utf8').match(/const patch=`([\s\S]*?)`;/)[1].replace('${N}','140');
  const {b,page}=await h.launch({weak:true,viewport:{width:1920,height:1080},tmdb:true,seedPatch:patch+`window.__PROXY='https://worker.test';`});
  const P=fs.readFileSync('/tmp/poster.jpg'), BD=fs.readFileSync('/tmp/bd.jpg'), mp4=fs.readFileSync(__dirname+'/test.mp4');
  await page.route(/image\.tmdb\.org|worker\.test\/t\/p/,r=>r.fulfill({contentType:'image/jpeg',body:/w1280|w780|\/b\d/.test(r.request().url())?BD:P}));
  await page.route('https://worker.test/yt/**',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'access-control-allow-origin':'*'},body:mp4}));
  await page.addInitScript(()=>{ localStorage.setItem('akur_tv','1'); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(4000);
  await b.startTracing(page,{path:'/tmp/tr.json',categories:['devtools.timeline','disabled-by-default-devtools.timeline']});
  if(process.env.IDLE) await page.waitForTimeout(3300); else for(const k of (process.env.KEYS||'ArrowDown ArrowDown ArrowRight ArrowRight ArrowRight ArrowDown ArrowRight ArrowDown ArrowDown ArrowRight ArrowUp').split(' ')){ await page.keyboard.press(k); await page.waitForTimeout(300); }
  await b.stopTracing();
  const ev=JSON.parse(fs.readFileSync('/tmp/tr.json')).traceEvents;
  const tot={}; ev.filter(e=>e.ph==='X'&&e.dur).forEach(e=>{tot[e.name]=(tot[e.name]||0)+e.dur;});
  Object.entries(tot).sort((a,b)=>b[1]-a[1]).slice(0,22).forEach(([k,t])=>console.log((t/1000).toFixed(1)+'ms',k));
  await b.close();
})();
