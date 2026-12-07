const h=require('./harness');
const short=s=>s.replace(/\s+/g,' ').slice(0,36);
const EMO=`[...document.body.querySelectorAll('*')].filter(e=>e.children.length===0&&/[\\u{1F300}-\\u{1FAFF}\\u2600-\\u27BF\\u2B50\\u2705\\u274C\\u2728\\u25B6\\u2605\\u2715\\u2713\\u2039\\u203A]/u.test(e.textContent)).map(e=>e.textContent.trim().slice(0,20))`;
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  // ---- A: multiple profiles, none chosen on this device -> chooser; remote control
  const seedA=`window.__SEED.users.u1.profilesMeta={main:{name:'Папа',avatar:{t:'face',n:0},kids:false},k1:{name:'Миша',avatar:{t:'face',n:5},kids:true}};`;
  let {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:seedA});
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1500);
  ok('chooser shown when device has no saved profile',await page.locator('#profiles-overlay.show').count()===1);
  console.log('focus in chooser:',short(await h.active(page)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('Back does not dismiss the forced chooser',await page.locator('#profiles-overlay.show').count()===1);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
  console.log('Right ->',short(await h.active(page)));
  await page.keyboard.press('Enter'); await page.waitForTimeout(1000);
  ok('OK on tile picks profile (kids)',await page.evaluate(()=>document.documentElement.classList.contains('kids')));
  ok('chooser closed',await page.locator('#profiles-overlay.show').count()===0);
  // top-right menu by remote
  await page.evaluate(()=>document.querySelector('#profile-btn').focus());
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('menu open, focus:',short(await h.active(page)));
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
  console.log('Down in menu ->',short(await h.active(page)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('Back closes profile menu',await page.locator('#profile-menu.show').count()===0);
  // editor by remote: open manage -> tile edit -> type name (letters incl. B and и)
  await page.evaluate(()=>document.querySelector('#profile-btn').click()); await page.waitForTimeout(150);
  await page.locator('#profile-menu [data-act="manage"]').click(); await page.waitForTimeout(200);
  await page.locator('#pf-add, #pf-grid [data-add]').first().click(); await page.waitForTimeout(250);
  await page.locator('#pe-name').click(); await page.keyboard.type('Bobи 2',{delay:20});
  ok('typing in profile name works (B, и, space)',(await page.locator('#pe-name').inputValue())==='Bobи 2',await page.locator('#pe-name').inputValue());
  await page.keyboard.press('Escape'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200);
  console.log('editor Down from name ->',short(await h.active(page)));
  console.log('emoji in DOM (kids profile + overlays):',JSON.stringify(await page.evaluate(EMO)));
  await b.close();
  // ---- B: 15 devices limit
  const seedB=`const d={};for(let i=0;i<15;i++)d['dev'+i]={name:'Windows, Chrome '+i,last:Date.now()-i*3600000};window.__SEED.users.u1.devices=d;`;
  ({b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:seedB}));
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1500);
  ok('16th device is blocked with a dialog',await page.locator('#devices-overlay.show').count()===1);
  console.log('dialog title:',(await page.locator('#devices-modal h2').innerText()));
  ok('Back cannot close the forced device dialog',(await (async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(200);return page.locator('#devices-overlay.show').count()})())===1);
  await page.locator('[data-del="dev3"]').click(); await page.waitForTimeout(1200);
  ok('after removing one device the app continues',await page.locator('#devices-overlay.show').count()===0);
  const devs=await page.evaluate(()=>Object.keys(window.__MEM.users.u1.devices).length);
  ok('this device registered, total 15',devs===15,devs);
  await b.close();
  // ---- C: phone layout
  ({b,page}=await h.launch({viewport:{width:390,height:800},tmdb:true}));
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1800);
  const ov=await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth>innerWidth+1,btn:document.querySelector('#profile-btn').getBoundingClientRect().right<=innerWidth}));
  ok('phone: no horizontal overflow, profile button inside screen',!ov.overflowX&&ov.btn,JSON.stringify(ov));
  await page.screenshot({path:'./phone.png'});
  await b.close();
})();
