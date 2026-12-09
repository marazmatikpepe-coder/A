const h=require('./harness');
const GIF=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const seed=`window.__PROXY='https://worker.test';`;
  // 1) всё доступно: картинки идут напрямую, воркер для картинок не трогаем
  let {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:seed});
  let wImg=0; await page.route('https://worker.test/t/p/**',r=>{wImg++; r.fulfill({contentType:'image/gif',body:GIF});});
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(2500);
  const srcs=await page.evaluate(()=>[...document.querySelectorAll('img')].map(i=>i.src).filter(s=>/tmdb|wsrv|worker/.test(s)));
  ok('PROXY_URL set: images still go directly to TMDB, not through the worker', wImg===0 && srcs.length>0 && srcs.every(s=>/image\.tmdb\.org/.test(s)), 'worker img requests='+wImg+' sample='+srcs[0]);
  await b.close();
  // 2) прямой доступ закрыт -> wsrv.nl
  ({b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:seed}));
  wImg=0; let ws=0;
  await page.route('https://image.tmdb.org/**',r=>r.abort());
  await page.route('https://wsrv.nl/**',r=>{ws++; r.fulfill({contentType:'image/gif',body:GIF});});
  await page.route('https://worker.test/t/p/**',r=>{wImg++; r.fulfill({contentType:'image/gif',body:GIF});});
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(3500);
  ok('TMDB blocked: falls back to wsrv.nl (fast CDN), not the worker', ws>0 && wImg===0, 'wsrv='+ws+' worker='+wImg);
  await b.close();
  // 3) закрыто и TMDB и wsrv -> последний запасной путь: воркер
  ({b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:seed}));
  wImg=0;
  await page.route('https://image.tmdb.org/**',r=>r.abort());
  await page.route('https://wsrv.nl/**',r=>r.abort());
  await page.route('https://worker.test/t/p/**',r=>{wImg++; r.fulfill({contentType:'image/gif',body:GIF});});
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(4000);
  ok('TMDB and wsrv.nl both blocked: worker is the last resort and serves images', wImg>0, 'worker='+wImg);
  await b.close();
  // 4) ТВ: фиксированная ширина раскладки (иначе на ТВ с 720p включалась мобильная версия)
  for (const f of ['index.html','login.html','link.html']) {
    ({b,page}=await h.launch({viewport:{width:1280,height:720}}));
    await page.addInitScript(()=>{ localStorage.setItem('akur_tv','1'); });
    await page.goto('http://app.local/'+f); await page.waitForTimeout(800);
    ok('TV: '+f+' viewport width=1600', (await page.evaluate(()=>document.querySelector('meta[name=viewport]').content))==='width=1600');
    await b.close();
  }
  ({b,page}=await h.launch({viewport:{width:1280,height:720}}));
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(800);
  ok('PC: viewport meta untouched', (await page.evaluate(()=>document.querySelector('meta[name=viewport]').content))==='width=device-width, initial-scale=1.0');
  await b.close();
})();
