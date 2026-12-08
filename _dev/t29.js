const h=require('./harness');
const fs=require('fs');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  // ===== ПК: поведение трейлеров =====
  let {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true});
  await page.addInitScript(()=>{ Object.defineProperty(navigator,'userActivation',{value:{hasBeenActive:true}}); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(2000);
  await page.mouse.move(5,5); await page.locator('#hero').hover(); await page.waitForTimeout(1400);
  ok('hero trailer starts on hover',await page.locator('#hero .tr-box.on').count()===1);
  await page.mouse.move(640,690); await page.waitForTimeout(600);
  ok('trailer keeps playing after mouse leaves the hero',await page.locator('#hero .tr-box.on').count()===1);
  ok('pause button visible even without hover',(await page.evaluate(()=>getComputedStyle(document.querySelector('#hero-vctl [data-act="pause"]')).opacity))==='1');
  await page.evaluate(()=>window.scrollTo(0,900)); await page.waitForTimeout(700);
  ok('scrolling the hero out of view stops the trailer',await page.locator('#hero .tr-box').count()===0);
  await page.evaluate(()=>window.scrollTo(0,0)); await page.waitForTimeout(400);
  await page.locator('#hero').hover(); await page.waitForTimeout(1400);
  ok('trailer can start again after scrolling back',await page.locator('#hero .tr-box.on').count()===1);
  await page.locator('.card[data-id="m3"]').first().click(); await page.waitForTimeout(300);
  ok('opening a film info stops the hero trailer',await page.locator('#hero .tr-box').count()===0);
  await page.waitForTimeout(1200);
  ok('info: trailer autoplays',await page.locator('#detail-hero .tr-box.on').count()===1);
  await page.locator('#detail-play').click(); await page.waitForTimeout(500);
  ok('pressing Watch stops the info trailer',await page.locator('#detail-hero .tr-box').count()===0);
  await b.close();

  // ===== VK: интерфейс скрыт всегда, переключателя нет =====
  ({b,page}=await h.launch({viewport:{width:1280,height:720}}));
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1500);
  await page.locator('#profile-btn').click(); await page.locator('#profile-menu [data-act="settings"]').click(); await page.waitForTimeout(300);
  const st=await page.locator('#settings-modal').innerText();
  ok('settings: VK-interface switch removed',!/интерфейс VK/i.test(st));
  ok('settings: other switches still there',/Запускать трейлер/.test(st));
  const css=await page.evaluate(()=>{const m=document.querySelector('.pl-vkmask'); return !!m;});
  ok('VK pause mask element exists',css);
  await b.close();

  // ===== ТВ: лёгкий режим, трейлер только видеофайлом через воркер =====
  ({b,page}=await h.launch({viewport:{width:1920,height:1080},tmdb:true,seedPatch:`window.__PROXY='https://worker.test';`}));
  const mp4=fs.readFileSync(__dirname+'/test.mp4');
  let ytReq=0, ytIframe=0;
  await page.route('https://worker.test/yt/**',r=>{ytReq++; r.fulfill({status:200,contentType:'video/mp4',headers:{'access-control-allow-origin':'*','accept-ranges':'bytes'},body:mp4});});
  await page.route('https://www.youtube.com/**',r=>{ytIframe++; r.abort();});
  await page.addInitScript(()=>{ localStorage.setItem('akur_tv','1'); Object.defineProperty(navigator,'userActivation',{value:{hasBeenActive:true}}); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(2200);
  ok('TV: backdrop-filter removed by TV css',await page.evaluate(()=>{const o=document.querySelector('.overlay'); return getComputedStyle(o).backdropFilter==='none';}));
  ok('TV: smooth scroll off',await page.evaluate(()=>getComputedStyle(document.querySelector('.shelf')).scrollBehavior==='auto'));
  const bg=await page.evaluate(()=>document.querySelector('.hero-slide.active .hero-bg').style.backgroundImage);
  ok('TV: banner goes through proxy at reduced size (w780 instead of w1280)',/worker\.test\/t\/p\/w780\//.test(bg),bg);
  await page.locator('.card[data-id="m3"]').first().click(); await page.waitForTimeout(1800);
  ok('TV: info trailer is a <video> from the worker',await page.locator('#detail-hero video').count()===1 && ytReq>=1, 'worker requests: '+ytReq);
  ok('TV: YouTube player never loaded',ytIframe===0, 'yt requests: '+ytIframe);
  await b.close();

  // ===== ПК с воркером: сначала видеофайл =====
  ({b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:`window.__PROXY='https://worker.test';`}));
  ytReq=0;
  await page.route('https://worker.test/yt/**',r=>{ytReq++; r.fulfill({status:404,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});});
  await page.addInitScript(()=>{ Object.defineProperty(navigator,'userActivation',{value:{hasBeenActive:true}}); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(2000);
  await page.locator('#hero').hover(); await page.waitForTimeout(2500);
  ok('PC: worker tried first, then falls back to YouTube player',ytReq>=1 && (await page.evaluate(()=>(window.__ytCalls||[]).length))>0, 'worker:'+ytReq);
  await b.close();
})();
