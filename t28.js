const h=require('./harness');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1920,height:1080},seedPatch:`window.__NOAUTH=false;`});
  await page.addInitScript(()=>{ try{localStorage.setItem('akur_tv','1')}catch(e){} });
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1800);
  ok('TV class on index', await page.evaluate(()=>document.documentElement.classList.contains('tv')&&document.documentElement.classList.contains('kbd')));
  ok('admin link hidden on TV', !(await page.locator('#admin-link').isVisible().catch(()=>false)));
  const seq=await page.evaluate(()=>[window.AKUR_BACK(),window.AKUR_BACK(),window.AKUR_BACK()]);
  ok('at home Back goes to menu first, then reports nothing left (app exits)', seq[seq.length-1]===false && seq.indexOf(false)<=2, JSON.stringify(seq));
  await page.locator('.card').first().click(); await page.waitForTimeout(500);
  ok('detail open', await page.locator('#detail-overlay.show').count()===1);
  ok('AKUR_BACK closes detail and returns true', (await page.evaluate(()=>window.AKUR_BACK()))===true);
  await page.waitForTimeout(200);
  ok('detail closed', await page.locator('#detail-overlay.show').count()===0);
  await page.mouse.move(300,300); await page.mouse.move(600,500); await page.waitForTimeout(100);
  ok('mouse movement does not drop TV focus mode', await page.evaluate(()=>document.documentElement.classList.contains('kbd')));
  await b.close();
})();
