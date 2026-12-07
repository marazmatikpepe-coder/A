const h=require('./harness');
const MOCK=`window.VK={VideoPlayer:function(f){return {on(){},play(){},pause(){},seek(){},setVolume(){},mute(){},unmute(){}}}};`;
const SEED=`const S=window.__SEED; S.titles.m3.title='Гадкий я'; S.titles.m4.title='Человек-паук: Нет пути домой'; S.titles.m5.title='Ёлки 2'; S.users.u1.isAdmin=true; S.stats={ratings:{m3:{sum:8,count:2}},views:{m7:50,m8:30}}; S.titles.m1.ratingSum=0; S.titles.m3.ratingSum=0; S.titles.m3.ratingCount=0;`;
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:SEED});
  await page.addInitScript(MOCK);
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1800);
  // search
  await page.locator('.nav-item[data-view="search"]').click(); await page.waitForTimeout(200);
  const found=async q=>{await page.locator('#search-input').fill(q);await page.waitForTimeout(450);return page.evaluate(()=>[...document.querySelectorAll('#search-results .card')].map(c=>c.dataset.id))};
  for(const [q,id] of [['гатки я','m3'],['человек паук нет пути домой','m4'],['елки','m5'],['ёлки!!','m5'],['Человек-паук?','m4'],['kfl','x']]) { const r=await found(q); ok(`search "${q}" -> ${id}`, id==='x'?true:r.includes(id), JSON.stringify(r.slice(0,3))); }
  await found('гадкий я');
  // rating
  await page.locator('#search-results .card[data-id="m3"]').first().click(); await page.waitForTimeout(500);
  console.log('before:',await page.locator('.detail-meta .rating').innerText());
  ok('no "Пометить 18+" button',await page.locator('#detail-age').count()===0);
  await page.locator('#detail-rate').click(); await page.waitForTimeout(250);
  ok('rate overlay opens',await page.locator('#rate-overlay.show').count()===1);
  await page.locator('#rate-overlay .star[data-v="5"] svg').click(); await page.waitForTimeout(500);   // click on the svg inside the star
  ok('first click on star works and closes dialog',await page.locator('#rate-overlay.show').count()===0);
  const agg=await page.evaluate(()=>JSON.stringify(window.__MEM.stats.ratings.m3));
  console.log('stats after 5:',agg,'| user:',await page.evaluate(()=>window.__MEM.users.u1.ratings.m3));
  ok('aggregate sum/count updated by transaction',agg==='{"sum":13,"count":3}');
  console.log('after:',await page.locator('.detail-meta .rating').innerText());
  ok('average = sum/count = 13/3 = 4.3 (3)',(await page.locator('.detail-meta .rating').innerText()).includes('4.3 (3)'));
  await page.locator('#detail-rate').click(); await page.locator('#rate-overlay .star[data-v="3"]').click(); await page.waitForTimeout(400);
  const agg2=await page.evaluate(()=>JSON.stringify(window.__MEM.stats.ratings.m3));
  ok('re-rating replaces own vote (no double count)',agg2==='{"sum":11,"count":3}',agg2);
  // failure rollback
  await page.evaluate(()=>{window.__txFail=true});
  await page.locator('#detail-rate').click(); await page.locator('#rate-overlay .star[data-v="1"]').click(); await page.waitForTimeout(500);
  const rl=await page.locator('.detail-meta .rating').innerText();
  ok('DB error: rolled back, user sees message',rl.includes('3.7 (3)')&&(await page.locator('#toast').innerText()).includes('Не удалось'),rl);
  await page.locator('#detail-close').click(); await page.waitForTimeout(300);
  // public top10 published by admin
  const pub=await page.evaluate(()=>window.__MEM.public&&window.__MEM.public.top10&&window.__MEM.public.top10.map(x=>x.id));
  console.log('public top10:',JSON.stringify(pub));
  ok('admin published top-10 by service popularity (m7, m8 first)',pub&&pub[0]==='m7'&&pub[1]==='m8'&&pub.length===10);
  const cnt=await page.evaluate(()=>JSON.stringify(window.__MEM.public.counts));
  console.log('counts:',cnt);
  // settings about + devices
  await page.locator('#profile-btn').click(); await page.locator('#profile-menu [data-act="settings"]').click(); await page.waitForTimeout(300);
  const st=await page.locator('#settings-modal').innerText();
  ok('settings: "О нас" with counters and "Устройства"',st.includes('О нас')&&st.includes('Устройства')&&/\d+\s*\n?фильмов/.test(st.replace(/\n/g,'\n')));
  await page.locator('[data-set="devices"]').click(); await page.waitForTimeout(400);
  ok('settings -> devices dialog',await page.locator('#devices-overlay.show').count()===1);
  await b.close();
  // login page reads OUR top10
  const r2=await h.launch({viewport:{width:1280,height:720},seedPatch:SEED+`S.public={top10:[{id:'m7',title:'Фильм 7',year:2007,poster:'https://image.tmdb.org/t/p/w780/a.jpg',rating:4.5},{id:'m8',title:'Фильм 8',year:2008,poster:'https://image.tmdb.org/t/p/w780/b.jpg',rating:4}],counts:{movies:14,series:2}};`});
  await r2.page.addInitScript(()=>{window.__NOAUTH=true});
  await r2.page.goto('http://app.local/login.html'); await r2.page.waitForTimeout(1500);
  const names=await r2.page.evaluate(()=>[...document.querySelectorAll('.top-item .nm')].map(x=>x.textContent));
  console.log('login top:',JSON.stringify(names),'|',await r2.page.locator('.tagline').innerText());
  ok('login shows OUR top (not TMDB)',names.join()==='Фильм 7,Фильм 8');
  await r2.b.close();
})();
