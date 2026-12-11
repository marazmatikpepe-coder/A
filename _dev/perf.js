// Замер отклика пульта в режиме ТВ на «слабой приставке» (CPU x8). node perf.js
const h=require('./harness'); const fs=require('fs');
const N=+process.env.N||140;
(async()=>{
  const patch=`(function(){const T=window.__SEED.titles;const G=[["Боевик","Драма"],["Комедия"],["Фантастика","Приключения"],["Драма"],["Мультфильм","Семейный"]];
   for(let i=0;i<${N};i++){T["x"+i]={type:i%5?"movie":"series",title:"Фильм длинное название "+i,year:1990+i%35,poster:"https://image.tmdb.org/t/p/w342/p"+i+".jpg",backdrop:"https://image.tmdb.org/t/p/w1280/b"+i+".jpg",genres:G[i%5],description:"Описание фильма "+i+" ".repeat(3)+"очень длинное описание для проверки",duration:90+i%40,videoUrl:"https://vk.com/video-1_"+i,createdAt:2000+i,forKids:i%5===4,tmdbId:1000+i,trailer:"TRL"+(i%7)};}})();`;
  const {b,page}=await h.launch({weak:true,viewport:{width:1920,height:1080},tmdb:true,seedPatch:patch+`window.__PROXY='https://worker.test';`});
  const P=fs.readFileSync('/tmp/poster.jpg'), BD=fs.readFileSync('/tmp/bd.jpg'), mp4=fs.readFileSync(__dirname+'/test.mp4');
  await page.route(/image\.tmdb\.org|worker\.test\/t\/p/,r=>r.fulfill({contentType:'image/jpeg',body:/w1280|w780|\/b\d/.test(r.request().url())?BD:P}));
  await page.route('https://worker.test/yt/**',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'access-control-allow-origin':'*','accept-ranges':'bytes'},body:mp4}));
  await page.addInitScript(()=>{ localStorage.setItem('akur_tv','1');
    window.__lat=[]; let t0=0;
    addEventListener('keydown',()=>{t0=performance.now();},true);
    addEventListener('keyup',()=>{ const s=t0; requestAnimationFrame(()=>requestAnimationFrame(()=>{ window.__lat.push(performance.now()-s); })); },true);
  });
  const cdp=await page.context().newCDPSession(page);
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(4000);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:+process.env.RATE||8});
  const keys=(process.env.KEYS||'ArrowDown ArrowDown ArrowRight ArrowRight ArrowRight ArrowRight ArrowRight ArrowDown ArrowRight ArrowRight ArrowLeft ArrowDown ArrowDown ArrowRight ArrowRight ArrowDown ArrowUp ArrowUp ArrowRight').split(' ');
  for(const k of keys){ await page.keyboard.press(k); await page.waitForTimeout(+process.env.GAP||900); }
  const lat=await page.evaluate(()=>window.__lat);
  console.log('nav ms:',lat.map(x=>Math.round(x)).join(' '));
  const s=lat.slice().sort((a,b)=>a-b); console.log('median',Math.round(s[s.length>>1]),'max',Math.round(s[s.length-1]));
  console.log('focus:',await h.active(page));
  // OK на карточке -> открытие окна фильма
  const t=await page.evaluate(()=>new Promise(res=>{const s=performance.now(); const o=document.querySelector('#detail-overlay'); new MutationObserver((m,ob)=>{ if(o.classList.contains('show')){ob.disconnect(); requestAnimationFrame(()=>requestAnimationFrame(()=>res(performance.now()-s)));} }).observe(o,{attributes:true}); document.activeElement.click(); }));
  console.log('open details ms:',Math.round(t));
  await page.waitForTimeout(2500);
  lat.length=0; await page.evaluate(()=>window.__lat=[]);
  for(const k of ['ArrowDown','ArrowRight','ArrowRight','ArrowDown','ArrowUp']){ await page.keyboard.press(k); await page.waitForTimeout(900); }
  console.log('in details ms:',(await page.evaluate(()=>window.__lat)).map(Math.round).join(' '));
  await b.close();
})();
