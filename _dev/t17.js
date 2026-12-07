const h=require('./harness');
const MOCKVK=`window.VK={VideoPlayer:function(f){return {on:function(ev,cb){ if(ev==='timeupdate') window.__vkcb=cb; }}}};`;
const SEED=`const T=window.__SEED.titles; T.m6.age=18; T.m7.age=18; T.m1.forKids=true; T.m2.forKids=true; T.m2.age=16;`;
const short=s=>s.replace(/\s+/g,' ').slice(0,40);
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:SEED});
  await page.addInitScript(MOCKVK);
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1600);
  const open=async id=>{await page.locator(`.card[data-id="${id}"]`).first().click();await page.waitForTimeout(500);};
  const pinShown=()=>page.locator('#pin-overlay.show').count();
  // 1. normal movie: no PIN
  await open('m3'); await page.locator('#detail-play').click(); await page.waitForTimeout(500);
  ok('regular film plays without PIN',(await pinShown())===0&&await page.locator('#player-overlay.show').count()===1);
  await page.locator('#close-player-btn').click(); await page.waitForTimeout(300);
  if(await page.locator('#rate-overlay.show').count()) await page.locator('#rate-skip').click();
  // 2. first 18+ launch: create PIN
  await open('m6'); await page.locator('#detail-play').click(); await page.waitForTimeout(500);
  ok('18+ first launch asks to create PIN',(await pinShown())===1&&(await page.locator('#pin-title').innerText()).includes('Придумайте'));
  console.log('keys:',await page.locator('.pin-key').allInnerTexts().then(a=>a.map(x=>x.trim()||'icon').join(' ')));
  await page.locator('.pin-key[data-k="4"]').click(); await page.locator('.pin-key[data-k="7"]').click(); await page.waitForTimeout(500);
  ok('moved to confirm step',(await page.locator('#pin-title').innerText()).includes('Повторите'));
  // mismatch -> restart
  await page.keyboard.press('1'); await page.keyboard.press('2'); await page.waitForTimeout(900);
  ok('mismatch restarts with message',(await page.locator('#pin-title').innerText()).includes('Придумайте')&&(await page.locator('#pin-msg').innerText()).includes('не совпали'));
  await page.keyboard.press('4'); await page.keyboard.press('7'); await page.waitForTimeout(500);
  await page.keyboard.press('Backspace'); await page.waitForTimeout(100);
  ok('Backspace deletes a digit (does not close dialog)',(await pinShown())===1&&await page.locator('#pin-dots i.on').count()===0);
  await page.keyboard.press('4'); await page.keyboard.press('7'); await page.waitForTimeout(1000);
  const cfg=await page.evaluate(()=>window.__MEM.users.u1.settings&&window.__MEM.users.u1.settings.pin);
  ok('PIN saved as hash (not plain)',cfg&&cfg.on===true&&cfg.h&&!JSON.stringify(cfg).includes('47'),JSON.stringify(cfg).slice(0,70));
  ok('after creating PIN the film starts',await page.locator('#player-overlay.show').count()===1&&(await pinShown())===0);
  await page.locator('#close-player-btn').click(); await page.waitForTimeout(300);
  if(await page.locator('#rate-overlay.show').count()) await page.locator('#rate-skip').click();
  // 3. second 18+ launch: needs unlock window reset -> simulate by new page load
  await page.reload(); await page.waitForTimeout(1500);
  await open('m7'); await page.locator('#detail-play').click(); await page.waitForTimeout(500);
  ok('second launch asks for PIN with disable offer',(await pinShown())===1&&(await page.locator('#pin-title').innerText()).includes('18+')&&await page.locator('#pin-extra').isVisible());
  await page.keyboard.press('1'); await page.keyboard.press('1'); await page.waitForTimeout(900);
  ok('wrong PIN: shake + message, still locked',(await pinShown())===1&&(await page.locator('#pin-msg').innerText()).includes('Неверный')&&await page.locator('#player-overlay.show').count()===0);
  // X closes
  await page.locator('.pin-key[data-k="x"]').click(); await page.waitForTimeout(300);
  ok('X closes dialog without playing',(await pinShown())===0&&await page.locator('#player-overlay.show').count()===0);
  // disable offer
  await page.locator('#detail-play').click(); await page.waitForTimeout(400);
  await page.locator('#pin-extra').click(); await page.waitForTimeout(300);
  console.log('disable dialog:',(await page.locator('#pin-title').innerText()));
  await page.keyboard.press('4'); await page.keyboard.press('7'); await page.waitForTimeout(900);
  const cfg2=await page.evaluate(()=>window.__MEM.users.u1.settings.pin.on);
  ok('PIN disabled after entering code again',cfg2===false&&await page.locator('#player-overlay.show').count()===1);
  await page.locator('#close-player-btn').click(); await page.waitForTimeout(300);
  if(await page.locator('#rate-overlay.show').count()) await page.locator('#rate-skip').click();
  // 4. settings: enable again
  await page.reload(); await page.waitForTimeout(1500);
  await page.locator('#profile-btn').click(); await page.locator('#profile-menu [data-act="settings"]').click(); await page.waitForTimeout(300);
  console.log('settings text:',(await page.locator('#settings-modal').innerText()).replace(/\n+/g,' | ').slice(0,170));
  await page.locator('[data-pin="on"]').click(); await page.waitForTimeout(300);
  await page.keyboard.press('4'); await page.keyboard.press('7'); await page.waitForTimeout(900);
  ok('PIN re-enabled in settings',await page.evaluate(()=>window.__MEM.users.u1.settings.pin.on)===true);
  await page.screenshot({path:'./settings.png'});
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // 5. remote: Right/Enter on keypad
  await page.reload(); await page.waitForTimeout(1500);
  await open('m6'); await page.locator('#detail-play').click(); await page.waitForTimeout(500);
  console.log('keypad focus:',short(await h.active(page)));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200);
  console.log('after Right,Down:',short(await h.active(page)));
  await page.screenshot({path:'./pin.png'});
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('Back closes PIN dialog',(await pinShown())===0);
  // 6. kids can't see 16+/18+
  await b.close();
  // profile TTL
  const seedT=`window.__SEED.users.u1.profilesMeta={main:{name:'Папа',avatar:{t:'face',n:0},kids:false},k1:{name:'Миша',avatar:{t:'face',n:5},kids:true}};`;
  const r=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:seedT});
  await r.page.goto('http://app.local/index.html'); await r.page.waitForTimeout(1500);
  ok('first visit: asks which profile',await r.page.locator('#profiles-overlay.show').count()===1);
  await r.page.locator('#pf-grid [data-pid="main"]').click(); await r.page.waitForTimeout(800);
  await r.page.reload(); await r.page.waitForTimeout(1500);
  ok('within the hour: no question on re-entry',await r.page.locator('#profiles-overlay.show').count()===0);
  await r.page.evaluate(()=>{const k=Object.keys(localStorage).find(x=>x.startsWith('akur_profile_'));const v=JSON.parse(localStorage[k]);v.at=Date.now()-61*60*1000;localStorage[k]=JSON.stringify(v)});
  await r.page.reload(); await r.page.waitForTimeout(1500);
  ok('after 1 hour: asks again',await r.page.locator('#profiles-overlay.show').count()===1);
  await r.b.close();
})();
