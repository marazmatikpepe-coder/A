const h=require('./harness');
const GIF=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  // ===== слабый ПК: лёгкий режим включается сам =====
  let {b,page}=await h.launch({viewport:{width:1366,height:768},tmdb:true});
  await page.addInitScript(()=>{ Object.defineProperty(navigator,'hardwareConcurrency',{value:2}); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1800);
  ok('weak PC (2 cores): lite mode switched on automatically', await page.evaluate(()=>document.documentElement.classList.contains('lite')));
  ok('lite: heavy blur removed', await page.evaluate(()=>getComputedStyle(document.querySelector('.overlay')).backdropFilter==='none'));
  await page.locator('#hero').hover(); await page.waitForTimeout(1500);
  ok('lite: trailers do not start by themselves on a weak PC', await page.locator('#hero .tr-box').count()===0);
  await page.locator('#profile-btn').click(); await page.locator('#profile-menu [data-act="settings"]').click(); await page.waitForTimeout(300);
  ok('settings: lite-mode switch present and ON', await page.locator('#set-lite').isChecked());
  await page.locator('#set-lite').evaluate(e=>e.click()); await page.waitForTimeout(200);
  ok('switch OFF removes lite mode right away', !(await page.evaluate(()=>document.documentElement.classList.contains('lite'))));
  ok('choice remembered', (await page.evaluate(()=>localStorage.getItem('akur_lite')))==='0');
  await b.close();
  // ===== нормальный ПК: лёгкий режим выключен =====
  ({b,page}=await h.launch({viewport:{width:1366,height:768},tmdb:true}));
  await page.addInitScript(()=>{ Object.defineProperty(navigator,'hardwareConcurrency',{value:8}); Object.defineProperty(navigator,'deviceMemory',{value:8}); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1500);
  ok('strong PC: lite mode off', !(await page.evaluate(()=>document.documentElement.classList.contains('lite'))));
  await b.close();
  // ===== VK: маски =====
  ({b,page}=await h.launch({viewport:{width:1280,height:720}}));
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1200);
  const vk=await page.evaluate(()=>{ const st=document.getElementById('pl-stage'); st.classList.add('custom'); st.dataset.kind='vk';
    const m=document.querySelector('.pl-vkmask'); const a=getComputedStyle(m,'::after'); const f=document.createElement('iframe'); st.appendChild(f); const c=getComputedStyle(f);
    return {maskShown:getComputedStyle(m).display, cornerW:a.width, cornerH:a.height, top:c.top, height:c.height, stageH:st.clientHeight}; });
  ok('VK: corner mask (VK logo) always on while playing', vk.maskShown==='block' && vk.cornerW==='320px', JSON.stringify(vk));
  ok('VK: iframe margins cropped harder (top -18%, height 136%)', vk.top==='-18%' && vk.height==='136%');
  await b.close();
  // ===== регистрация: цепочка картинок и лёгкая стена =====
  const seed=`window.__PROXY='https://worker.test';window.__NOAUTH=true;`;
  ({b,page}=await h.launch({viewport:{width:1280,height:720},seedPatch:seed}));
  let wk=0, ws=0;
  await page.route('https://image.tmdb.org/**',r=>r.abort());
  await page.route('https://wsrv.nl/**',r=>{ws++; r.abort();});
  await page.route('https://worker.test/t/p/**',r=>{wk++; r.fulfill({contentType:'image/gif',body:GIF});});
  await page.goto('http://app.local/login.html'); await page.waitForTimeout(4500);
  ok('login poster wall: TMDB and wsrv.nl closed -> worker is last resort', wk>=10, 'worker='+wk+' wsrv='+ws);
  await b.close();
  ({b,page}=await h.launch({viewport:{width:1280,height:720},seedPatch:`window.__PROXY='https://worker.test';window.__NOAUTH=true;`}));
  await page.addInitScript(()=>{ Object.defineProperty(navigator,'hardwareConcurrency',{value:8}); Object.defineProperty(navigator,'deviceMemory',{value:8}); });
  let wk2=0; await page.route('https://worker.test/t/p/**',r=>{wk2++; r.fulfill({contentType:'image/gif',body:GIF});});
  await page.goto('http://app.local/login.html'); await page.waitForTimeout(2500);
  const n=await page.evaluate(()=>[...document.querySelectorAll('#wall img')].map(i=>i.src));
  ok('login poster wall: direct TMDB used while it works (no worker traffic)', wk2===0 && n.length===30 && n.every(s=>/image\.tmdb\.org/.test(s)), 'wall='+n.length+' worker='+wk2);
  await b.close();
  ({b,page}=await h.launch({viewport:{width:1280,height:720},seedPatch:`window.__NOAUTH=true;`}));
  await page.addInitScript(()=>{ localStorage.setItem('akur_tv','1'); });
  await page.goto('http://app.local/login.html'); await page.waitForTimeout(1200);
  const tvw=await page.evaluate(()=>[...document.querySelectorAll('#wall img')].map(i=>i.src));
  ok('login on TV: lighter wall (18 posters, w185)', tvw.length===18 && tvw.every(s=>/w185/.test(s)), tvw.length+' '+(tvw[0]||''));
  await b.close();
  // ===== TV: баннер диагностики при ошибке =====
  ({b,page}=await h.launch({viewport:{width:1280,height:720}}));
  await page.addInitScript(()=>{ localStorage.setItem('akur_tv','1'); });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{ setTimeout(()=>{ throw new Error('проверка диагностики'); },0); }); await page.waitForTimeout(400);
  ok('TV: JS error is shown on screen with WebView version', (await page.locator('#akur-diag').innerText()).includes('проверка диагностики') );
  await b.close();
})();
