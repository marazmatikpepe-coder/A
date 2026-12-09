const h=require('./harness');
const MOCKVK=`window.VK={VideoPlayer:function(f){return {on:function(ev,cb){ if(ev==='timeupdate') window.__vkcb=cb; }}}};`;
const SEED=`const T=window.__SEED.titles; ['m1','m2','m3','m4'].forEach(k=>T[k].forKids=true);`;
const short=s=>s.replace(/\s+/g,' ').slice(0,40);
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:SEED});
  await page.addInitScript(MOCKVK);
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1800);
  ok('profile button visible, auto main profile',await page.locator('#profile-btn').isVisible(), (await page.locator('#profile-btn').innerText()).trim());
  ok('history row hidden when empty',await page.locator('#sec-history').isHidden());
  // watch movie 25 min then close
  await page.locator('.card[data-id="m5"]').first().click(); await page.waitForTimeout(500);
  await page.locator('#detail-play').click(); await page.waitForTimeout(400);
  await page.evaluate(()=>document.querySelector('#player-iframe').dispatchEvent(new Event('load'))); await page.waitForTimeout(300);
  await page.evaluate(()=>window.__vkcb({time:1500})); await page.waitForTimeout(200);
  await page.locator('#close-player-btn').click(); await page.waitForTimeout(400);
  if(await page.locator('#rate-overlay.show').count()) await page.locator('#rate-skip').click();
  await page.waitForTimeout(300);
  const fr=await page.evaluate(()=>[...document.querySelectorAll('#shelf-history .frame-card')].map(c=>c.dataset.id+' | '+c.querySelector('.frame-text').innerText.replace(/\n/g,' / ')+' | bar='+c.querySelector('.frame-bar i').style.width));
  console.log('frames:',JSON.stringify(fr));
  ok('history frame shows 25 of 100 min + progress bar',fr.length===1&&fr[0].includes('25 из 100 мин')&&fr[0].includes('bar=25%'));
  const sec=await page.evaluate(()=>{const s=document.querySelector('#sec-history').getBoundingClientRect(),hr=document.querySelector('#hero').getBoundingClientRect();return {below:s.top>=hr.bottom-2}});
  ok('history row sits right under hero',sec.below);
  await page.locator('.frame-card').first().hover(); 
  await page.locator('.frame-card .frame-play').first().click(); await page.waitForTimeout(500);
  console.log('resume src:',decodeURIComponent(await page.locator('#player-iframe').getAttribute('src')));
  ok('click on frame resumes from saved moment',/t=1495/.test(decodeURIComponent(await page.locator('#player-iframe').getAttribute('src'))));
  await page.locator('#close-player-btn').click(); await page.waitForTimeout(300);
  if(await page.locator('#rate-overlay.show').count()) await page.locator('#rate-skip').click();
  // --- add kids profile
  await page.locator('#profile-btn').click(); await page.waitForTimeout(200);
  console.log('menu:',(await page.locator('#profile-menu').innerText()).replace(/\n+/g,' | '));
  await page.locator('#profile-menu [data-act="manage"]').click(); await page.waitForTimeout(300);
  await page.locator('#pf-grid [data-add]').click(); await page.waitForTimeout(300);
  await page.locator('#pe-name').fill('Маша');
  await page.locator('#pe-kids').check();
  await page.locator('#pe-grid .pe-opt').nth(7).click();
  await page.locator('#pe-save').click(); await page.waitForTimeout(400);
  const meta=await page.evaluate(()=>JSON.stringify(window.__MEM.users.u1.profilesMeta));
  console.log('saved meta:',meta.slice(0,200));
  ok('new kids profile saved',meta.includes('Маша')&&meta.includes('"kids":true'));
  await page.locator('#pf-manage').click(); await page.waitForTimeout(150);
  // switch
  await page.locator('#pf-grid [data-pid]').nth(1).click(); await page.waitForTimeout(900);
  const kids=await page.evaluate(()=>({cls:document.documentElement.classList.contains('kids'),banner:getComputedStyle(document.querySelector('#kids-banner')).display,navHidden:getComputedStyle(document.querySelector('.nav-item[data-view="genres"]')).display,cards:[...new Set([...document.querySelectorAll('.card')].map(c=>c.dataset.id))].sort().join(','),hist:getComputedStyle(document.querySelector('#sec-history')).display,btn:document.querySelector('#profile-btn').innerText.trim(),faces:document.querySelectorAll('.kface').length}));
  console.log(JSON.stringify(kids));
  ok('kids mode on, banner shown, genres hidden',kids.cls&&kids.banner!=='none'&&kids.navHidden==='none');
  ok('kids profile shows only kids titles',kids.cards==='m1,m2,m3,m4');
  ok('kids profile has own (empty) history',kids.hist==='none');
  ok('funny faces decorate section titles',kids.faces>0);
  await page.screenshot({path:'./kids.png'});
  // back to main: history still there
  await page.locator('#profile-btn').click(); await page.waitForTimeout(200);
  await page.locator('#profile-menu [data-pid="main"]').click(); await page.waitForTimeout(900);
  ok('main profile history intact after switching',await page.locator('#shelf-history .frame-card').count()===1&&!(await page.evaluate(()=>document.documentElement.classList.contains('kids'))));
  // data paths
  const paths=await page.evaluate(()=>Object.keys(window.__MEM.users.u1));
  console.log('user keys:',paths);
  await page.screenshot({path:'./home.png'});
  await b.close();
})();
