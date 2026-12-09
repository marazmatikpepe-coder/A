const h=require('./harness');
const short=s=>s.replace(/\s+/g,' ').slice(0,40);
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true});
  await page.addInitScript(()=>{ Object.defineProperty(navigator,'userActivation',{value:{hasBeenActive:true}}); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(2000);
  const hero=await page.evaluate(()=>({slides:document.querySelectorAll('.hero-slide').length,bg:(document.querySelector('.hero-slide.active .hero-bg').style.backgroundImage||'').slice(0,80),blur:document.querySelector('.hero-slide.active .hero-bg').classList.contains('blur'),logo:!!document.querySelector('.hero-content .title-logo'),badges:[...document.querySelectorAll('.hero-slide')].length}));
  console.log(JSON.stringify(hero));
  ok('hero uses TMDB backdrop (not zoomed poster)',/bd555|bd/.test(hero.bg)&&!hero.blur);
  ok('hero shows logo instead of title text',hero.logo);
  const badges=[];for(let i=0;i<10;i++){badges.push(await page.locator('.hero-badge').textContent());await page.locator('#hero-next').click();await page.waitForTimeout(150)}
  console.log('badges cycle:',[...new Set(badges)]);
  await page.mouse.move(5,5); await page.waitForTimeout(200);
  await page.locator('#hero').hover(); await page.waitForTimeout(1500);
  ok('hover starts trailer in hero',await page.locator('#hero .tr-box.on').count()===1);
  ok('YouTube UI is hidden: controls=0 disablekb=1',(await page.evaluate(()=>window.__ytCalls[0][2])).includes('"controls":0'));
  ok('sound requested (unMute called)',(await page.evaluate(()=>window.__ytCalls.map(c=>c[0]))).includes('unMute'));
  ok('mute button visible',await page.locator('#hero-vctl.on').count()===1);
  await page.locator('#hero-vctl [data-act="mute"]').click(); await page.waitForTimeout(100);
  ok('mute click mutes',(await page.evaluate(()=>window.__ytCalls.map(c=>c[0]))).filter(x=>x==='mute').length>=2);
  await page.locator('#hero-vctl [data-act="pause"]').click(); await page.waitForTimeout(100);
  ok('pause button toggles icon',await page.locator('#hero-vctl [data-act="pause"] svg').count()===1);
  await page.mouse.move(5,5); await page.waitForTimeout(300);
  ok('after pause + mouse leave the trailer box stays (paused)',await page.locator('#hero .tr-box').count()===1);
  await page.locator('#hero-vctl [data-act="pause"]').click(); await page.waitForTimeout(100);  // снова играет
  // detail
  await page.locator('.card[data-id="m3"]').first().click(); await page.waitForTimeout(900);
  const d=await page.evaluate(()=>({logo:getComputedStyle(document.querySelector('#detail-logo')).display,title:getComputedStyle(document.querySelector('#detail-title')).display,cast:document.querySelectorAll('.cast-card').length,fb:document.querySelector('#detail-bd').classList.contains('fb'),src:document.querySelector('#detail-bd').src.slice(-24)}));
  console.log(JSON.stringify(d));
  ok('detail: logo shown, text title hidden',d.logo!=='none'&&d.title==='none');
  ok('detail: backdrop real (not blurred poster)',!d.fb);
  ok('detail: 16 cast cards',d.cast===16);
  await page.waitForTimeout(900);
  ok('detail: trailer starts by itself (no hover needed)',await page.locator('#detail-hero .tr-box.on').count()===1);
  await page.mouse.move(5,5); await page.waitForTimeout(400);
  ok('detail: trailer keeps playing after mouse leaves',await page.locator('#detail-hero .tr-box').count()===1);
  // remote nav in detail
  await page.evaluate(()=>document.querySelector('#detail-play').focus());
  const seq=async(k,n)=>{const o=[];for(let i=0;i<n;i++){await page.keyboard.press(k);await page.waitForTimeout(300);o.push(short(await h.active(page)))}return o};
  console.log('Down x3:',await seq('ArrowDown',3));
  console.log('Right x20 (cast row, loops?):',(await seq('ArrowRight',20)).map(x=>x.slice(0,22)).join(' | '));
  console.log('Down x4 (reach end):',await seq('ArrowDown',4));
  console.log('modal scrollTop',await page.evaluate(()=>document.querySelector('#detail-modal').scrollTop),'scrollable',await page.evaluate(()=>document.querySelector('#detail-modal').scrollHeight>document.querySelector('#detail-modal').clientHeight));
  // emoji scan
  const emo=await page.evaluate(()=>{const re=/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B50\u2705\u274C\u2728\u25B6\u2605\u2715\u2713]/u;return [...document.body.querySelectorAll('*')].filter(e=>e.children.length===0&&re.test(e.textContent)).map(e=>e.textContent.trim().slice(0,30))});
  ok('no emoji in rendered DOM',emo.length===0,JSON.stringify(emo));
  await b.close();
})();
