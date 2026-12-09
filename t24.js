const h=require('./harness');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:900},tmdb:true,seedPatch:`window.__SEED.users.u1.isAdmin=true;`});
  page.on('pageerror',e=>console.log('PAGEERR',e.message));
  await page.goto('http://app.local/admin.html'); await page.waitForTimeout(3000);
  await page.evaluate(()=>{const t=[...document.querySelectorAll('.tab-btn,[data-tab]')].find(x=>/mport|Импорт/.test(x.textContent+x.dataset.tab));t&&t.click()}); await page.waitForTimeout(300);
  await page.locator('#qs-text').fill('Новый сериал (2019)\nсезон 1 (2019) https://vk.com/video-5_5\nсезон 2\nсерия 1 https://vk.com/video-6_1\nсерия 2 https://vk.com/video-6_2');
  await page.locator('#qs-dry').check(); await page.locator('#qs-btn').click(); await page.waitForTimeout(2500);
  console.log((await page.locator('#qs-log').innerText()).split('\n').slice(0,12).join('\n'));
  ok('dry run writes nothing',await page.evaluate(()=>Object.values(window.__MEM.titles).filter(t=>t.title==='Новый сериал').length)===0);
  await page.locator('#qs-dry').uncheck(); await page.locator('#qs-btn').click(); await page.waitForTimeout(3000);
  const r=await page.evaluate(()=>{const M=window.__MEM;const sid=Object.keys(M.titles).find(k=>M.titles[k].title==='Новый сериал');if(!sid)return null;const ses=Object.entries(M.seasons).filter(([_,s])=>s.seriesId===sid).map(([id,s])=>({id,n:s.seasonNumber,type:s.seasonType,url:s.videoUrl}));const out={age:M.titles[sid].age,sid,ses,eps:{}};ses.forEach(s=>out.eps[s.n]=Object.values(M.episodes).filter(e=>e.seasonId===s.id).map(e=>[e.episodeNumber,e.title,e.startTime,e.endTime,e.videoUrl||null]).sort());return out});
  console.log(JSON.stringify(r));
  ok('series created with age from TMDB',r&&r.age===16);
  ok('season 1: timeline from TMDB runtimes (40 and 45 min)',r&&r.eps[1]&&r.eps[1][0][2]===0&&r.eps[1][0][3]===2400&&r.eps[1][1][2]===2400&&r.eps[1][1][3]===5100);
  ok('season 2: per-episode links',r&&r.eps[2]&&r.eps[2].length===2&&r.eps[2][0][4]==='https://vk.com/video-6_1');
  await b.close();
})();
