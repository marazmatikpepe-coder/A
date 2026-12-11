const h=require('./harness'); const fs=require('fs');
(async()=>{
  const patch=fs.readFileSync(__dirname+'/perf.js','utf8').match(/const patch=`([\s\S]*?)`;/)[1].replace('${N}','140');
  const {b,page}=await h.launch({weak:true,viewport:{width:1920,height:1080},tmdb:true,seedPatch:patch+`window.__PROXY='https://worker.test';`});
  const P=fs.readFileSync('/tmp/poster.jpg'), BD=fs.readFileSync('/tmp/bd.jpg'), mp4=fs.readFileSync(__dirname+'/test.mp4');
  await page.route(/image\.tmdb\.org|worker\.test\/t\/p/,r=>r.fulfill({contentType:'image/jpeg',body:/w1280|w780|\/b\d/.test(r.request().url())?BD:P}));
  await page.route('https://worker.test/yt/**',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'access-control-allow-origin':'*'},body:mp4}));
  await page.addInitScript(()=>{ localStorage.setItem('akur_tv','1'); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(4000);
  const cdp=await page.context().newCDPSession(page);
  await page.context().tracing; 
  await b.contexts()[0]; 
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval',{interval:200}); await cdp.send('Profiler.start');
  for(const k of 'ArrowDown ArrowDown ArrowRight ArrowRight ArrowRight ArrowDown ArrowRight ArrowDown ArrowDown ArrowRight ArrowUp'.split(' ')){ await page.keyboard.press(k); await page.waitForTimeout(300); }
  const {profile}=await cdp.send('Profiler.stop');
  const self={}; const byId={}; profile.nodes.forEach(n=>byId[n.id]=n);
  const dt=profile.timeDeltas; const cnt={}; profile.samples.forEach((s,i)=>{cnt[s]=(cnt[s]||0)+(dt[i]||0);});
  for(const [id,t] of Object.entries(cnt)){ const n=byId[id]; const k=n.callFrame.functionName+' '+n.callFrame.url.split('/').pop()+':'+n.callFrame.lineNumber; self[k]=(self[k]||0)+t; }
  Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,25).forEach(([k,t])=>console.log((t/1000).toFixed(1)+'ms',k));
  await b.close();
})();
