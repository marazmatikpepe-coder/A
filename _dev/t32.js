const h=require('./harness');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  // ТВ: база «не отвечает» — код всё равно виден, пульт доходит до кнопок
  const tv=await h.launch({viewport:{width:1280,height:720},seedPatch:`window.__NOAUTH=true; window.__txFail=true;`});
  await tv.page.addInitScript(()=>{ try{localStorage.setItem('akur_tv','1')}catch(e){} });
  await tv.page.goto('http://app.local/login.html'); await tv.page.waitForTimeout(1200);
  const code=(await tv.page.locator('#qr-code').innerText());
  ok('code visible', /^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(code), code);
  ok('qr svg', await tv.page.locator('#qr-box svg').count()===1);
  ok('card not focusable', await tv.page.evaluate(()=>document.querySelector('.card').tabIndex===-1));
  ok('no page scroll needed', await tv.page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2), await tv.page.evaluate(()=>document.documentElement.scrollHeight+'/'+innerHeight));
  const f=()=>tv.page.evaluate(()=>document.activeElement&&document.activeElement.id);
  console.log('start focus', await f());
  await tv.page.keyboard.press('ArrowDown'); console.log('down1', await f());
  await tv.page.keyboard.press('ArrowDown'); console.log('down2', await f());
  await tv.page.keyboard.press('ArrowUp'); console.log('up', await f());
  const f2=await f(); ok('focus on qr buttons', ['qr-email','qr-guest'].includes(f2), f2);
  await tv.page.keyboard.press('ArrowDown'); ok('reaches guest button', (await f())==='qr-guest');
  await tv.page.keyboard.press('ArrowUp'); ok('back to email button', (await f())==='qr-email');
  await tv.page.screenshot({path:'/tmp/tv_login2.png'});
  // ТВ: заставка на главной не висит
  const ix=await h.launch({viewport:{width:1280,height:720}});
  await ix.page.addInitScript(()=>{ try{localStorage.setItem('akur_tv','1')}catch(e){} });
  await ix.page.goto('http://app.local/index.html'); await ix.page.waitForTimeout(2000);
  ok('splash gone on TV', await ix.page.evaluate(()=>{const s=document.getElementById('splash');return !s||getComputedStyle(s).display==='none'}));
  process.exit(0);
})();
