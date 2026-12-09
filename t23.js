const h=require('./harness');
(async()=>{
  const {b,page}=await h.launch({viewport:{width:1280,height:800},tmdb:true,seedPatch:`window.__SEED.users.u1.isAdmin=true;`});
  page.on('console',m=>console.log('LOG',m.type(),m.text().slice(0,200)));
  page.on('pageerror',e=>console.log('PAGEERR',e.message));
  page.on('request',r=>{ if(/themoviedb/.test(r.url())) console.log('REQ',r.url().slice(0,110)) });
  await page.goto('http://app.local/admin.html'); await page.waitForTimeout(3500);
  console.log(await page.evaluate(()=>document.querySelector('#admin-stats').innerText.replace(/\n/g,' | ')));
  await b.close();
})();
