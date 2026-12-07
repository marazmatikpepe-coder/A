const h=require('./harness');
const {chromium}=require('playwright');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  // ===== ТВ: login.html в режиме ТВ =====
  const tv=await h.launch({viewport:{width:1920,height:1080},seedPatch:`window.__NOAUTH=true;`});
  await tv.page.addInitScript(()=>{ try{localStorage.setItem('akur_tv','1')}catch(e){} });
  const navs=[]; tv.page.on('framenavigated',f=>navs.push(f.url()));
  await tv.page.goto('http://app.local/login.html'); await tv.page.waitForTimeout(1500);
  ok('TV mode class set', await tv.page.evaluate(()=>document.documentElement.classList.contains('tv')));
  ok('QR view is shown first on TV', await tv.page.locator('#view-qr.active').count()===1);
  ok('QR svg drawn', await tv.page.locator('#qr-box svg').count()===1);
  const code=(await tv.page.locator('#qr-code').innerText()).replace('-','');
  ok('10-char code from safe alphabet', /^[A-HJKMNP-Z2-9]{10}$/.test(code), code);
  const mem=await tv.page.evaluate(()=>JSON.stringify(window.__MEM.qr));
  ok('session qr/<code> created with timestamp', mem.includes(code)&&mem.includes('created'), mem);
  const svg=await tv.page.locator('#qr-box').innerHTML();
  require('fs').writeFileSync('/tmp/tv_qr.svg',svg);
  await tv.page.screenshot({path:'/tmp/tv_login.png'});
  // фокус на ТВ: первая кнопка получает фокус для пульта
  const foc=await tv.page.evaluate(()=>document.activeElement&&document.activeElement.id);
  ok('remote focus lands on a button', foc==='qr-email', foc);
  // ===== телефон подтверждает (воркер подменён) =====
  const ph=await h.launch({viewport:{width:390,height:800},seedPatch:`window.__PROXY='https://worker.test';`});
  let called=null;
  await ph.page.route('https://worker.test/qr/approve', async r=>{ called=JSON.parse(r.request().postData()); r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,email:'tester@mail.ru'})}); });
  await ph.page.goto('http://app.local/link.html?c='+code); await ph.page.waitForTimeout(1200);
  ok('phone: code prefilled from QR', (await ph.page.locator('#code').inputValue()).replace('-','')===code);
  ok('phone: shows who is signed in', (await ph.page.locator('#who').innerText()).includes('tester@mail.ru'));
  await ph.page.locator('#go').click(); await ph.page.waitForTimeout(600);
  ok('phone: sends code + ID token to worker', called&&called.code===code&&typeof called.idToken==='string', JSON.stringify(called));
  ok('phone: success message', (await ph.page.locator('#msg').innerText()).includes('Готово'));
  // имитируем действие воркера: он дописывает token в сессию (в «общей базе» ТВ). У двух страниц отдельная память-заглушка → пишем в ТВ.
  await tv.page.evaluate(c=>{ window.__MEM.qr[c].token='CUSTOM.JWT.TOKEN'; window.__MEM.qr[c].uid='tvuser'; window.__notify(); }, code);
  await tv.page.waitForTimeout(1500);
  ok('TV signed in with the custom token', await tv.page.evaluate(()=>sessionStorage.getItem('__ct'))==='CUSTOM.JWT.TOKEN');
  ok('TV session record removed after login', await tv.page.evaluate(c=>!(window.__MEM.qr&&window.__MEM.qr[c]),code));
  ok('TV goes to the site after login', navs.some(u=>/index\.html/.test(u)), navs.join(' > '));
  // ===== ошибки воркера на телефоне =====
  const ph2=await h.launch({viewport:{width:390,height:800},seedPatch:`window.__PROXY='https://worker.test';`});
  await ph2.page.route('https://worker.test/qr/approve', r=>r.fulfill({status:410,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({error:'expired',message:'Код устарел. Обновите QR-код на ТВ'})}));
  await ph2.page.goto('http://app.local/link.html'); await ph2.page.waitForTimeout(800);
  await ph2.page.locator('#code').fill('abc'); await ph2.page.locator('#go').click();
  ok('short code rejected before sending', (await ph2.page.locator('#msg').innerText()).includes('10 символов'));
  await ph2.page.locator('#code').fill('k7m4q9xtpa'); await ph2.page.locator('#go').click(); await ph2.page.waitForTimeout(500);
  ok('worker error shown to user', (await ph2.page.locator('#msg').innerText()).includes('устарел'));
  ok('code field auto-formats', (await ph2.page.locator('#code').inputValue())==='K7M4Q-9XTPA');
  // ===== гость на телефоне: просим войти, и после входа вернёмся =====
  const ph3=await h.launch({viewport:{width:390,height:800},seedPatch:`window.__NOAUTH=true;`});
  await ph3.page.goto('http://app.local/link.html?c='+code); await ph3.page.waitForTimeout(800);
  ok('not logged in: asks to sign in', await ph3.page.locator('#v-login:not(.hide)').count()===1);
  const href=await ph3.page.locator('#login-btn').getAttribute('href');
  ok('login link carries next=link.html?c=…', decodeURIComponent(href).includes('next=link.html?c='+code), href);
  // ===== обычный (не ТВ) вход не изменился =====
  const pc=await h.launch({viewport:{width:1280,height:720},seedPatch:`window.__NOAUTH=true;`});
  await pc.page.goto('http://app.local/login.html'); await pc.page.waitForTimeout(800);
  ok('PC: email form first, no QR', await pc.page.locator('#view-auth.active').count()===1 && !(await pc.page.locator('#to-qr').isVisible()));
  ok('PC: no TV class', !(await pc.page.evaluate(()=>document.documentElement.classList.contains('tv'))));
  for(const x of [tv,ph,ph2,ph3,pc]) await x.b.close();
})();
