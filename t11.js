const h=require('./harness');
(async()=>{
  for (const [name,vp] of [['desktop',{width:1280,height:720}],['phone',{width:390,height:780}]]) {
    const {b,page}=await h.launch({viewport:vp});
    await page.addInitScript(()=>{window.__NOAUTH=true});
    await page.goto('http://app.local/login.html'); await page.waitForTimeout(1200);
    await page.screenshot({path:`/tmp/h/login_${name}.png`});
    const info=await page.evaluate(()=>({posters:document.querySelectorAll('.wall .poster').length,top:document.querySelectorAll('.top-item').length,feats:document.querySelectorAll('.feat').length,svgIcons:document.querySelectorAll('[data-ic] svg').length,docH:document.documentElement.scrollHeight,overflowX:document.documentElement.scrollWidth>innerWidth}));
    console.log(name,JSON.stringify(info));
    if(name==='desktop'){
      await page.locator('.tab').nth(1).click(); console.log('register title:',await page.locator('#auth-title').textContent());
      await page.evaluate(()=>scrollTo(0,document.querySelector('#top10').offsetTop)); await page.waitForTimeout(400);
      await page.screenshot({path:'./login_scroll.png'});
      // remote: Down/Enter from email field
      await page.evaluate(()=>scrollTo(0,0)); await page.locator('#email').focus();
      const seq=[];for(let i=0;i<5;i++){await page.keyboard.press('ArrowDown');await page.waitForTimeout(150);seq.push(await h.active(page))}
      console.log('remote Down x5:',seq.map(s=>s.slice(0,28)));
    }
    await b.close();
  }
})();
