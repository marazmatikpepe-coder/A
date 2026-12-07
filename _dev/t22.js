const h=require('./harness');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:800},tmdb:true,seedPatch:`window.__SEED.users.u1.isAdmin=true; window.__SEED.titles.m1.age=12;`});
  page.on('pageerror',e=>console.log('PAGEERR',e.message));
  await page.goto('http://app.local/admin.html'); await page.waitForTimeout(6000);
  const st=await page.evaluate(()=>[...document.querySelectorAll('#admin-stats .st')].map(x=>x.innerText.replace(/\n/g,' ')));
  console.log(JSON.stringify(st));
  ok('counters shown (films, series, seasons, episodes...)',st.length>=6&&st[0].includes('фильмов'));
  const ages=await page.evaluate(()=>({m2:window.__MEM.titles.m2.age,m1:window.__MEM.titles.m1.age,s1:window.__MEM.titles.s1.age}));
  console.log(JSON.stringify(ages));
  ok('ages filled from TMDB (movie 18, series 16), existing kept',ages.m2===18&&ages.s1===16&&ages.m1===12);
  await page.screenshot({path:'./admin_stats.png'});
  await b.close();
})();
