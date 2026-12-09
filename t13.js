const h=require('./harness');
(async()=>{
  const {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true});
  page.on('console',m=>console.log('LOG',m.type(),m.text().slice(0,160)));
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(2000);
  console.log(await page.evaluate(()=>({hover:matchMedia('(hover:hover)').matches,kbd:document.documentElement.classList.contains('kbd'),art:localStorage.getItem('akur_art_v2')&&localStorage.getItem('akur_art_v2').slice(0,200),yt:!!window.YT})));
  await page.locator('#hero').hover({position:{x:400,y:200}}); await page.waitForTimeout(1500);
  console.log(await page.evaluate(()=>({yt:!!window.YT,calls:window.__ytCalls,trbox:document.querySelectorAll('.tr-box').length})));
  await b.close();
})();
