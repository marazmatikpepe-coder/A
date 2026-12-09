const h=require('./harness');
const MOCK=`(function(){window.__vkh={};window.VK={VideoPlayer:function(f){return {on:function(ev,cb){window.__vkh[ev]=cb;},play(){},pause(){},seek(){},setVolume(){},mute(){},unmute(){}}}};window.__emit=(ev,st)=>window.__vkh[ev]&&window.__vkh[ev](st);})();`;
const SEED=`window.__SEED.titles.m6.age=18;`;
const EMO=`[...document.body.querySelectorAll('*')].filter(e=>e.children.length===0&&/[\\u{1F300}-\\u{1FAFF}\\u2600-\\u27BF\\u2B50\\u2705\\u274C\\u2728\\u25B6\\u2605\\u2715\\u2713\\u2039\\u203A]/u.test(e.textContent)).map(e=>e.textContent.trim().slice(0,20))`;
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  for(const [name,vp] of [['phone',{width:390,height:800}],['phone-landscape',{width:800,height:380}],['desktop',{width:1280,height:720}]]){
    const {b,page}=await h.launch({viewport:vp,tmdb:true,seedPatch:SEED});
    await page.addInitScript(MOCK);
    await page.goto('http://app.local/index.html'); await page.waitForTimeout(1500);
    await page.evaluate(()=>document.querySelector('.card[data-id="m6"]').click()); await page.waitForTimeout(500);
    await page.locator('#detail-play').click(); await page.waitForTimeout(500);
    const pinOk=await page.evaluate(()=>{const k=document.querySelector('.pin-keys').getBoundingClientRect(),c=document.querySelector('.pin-card').getBoundingClientRect();return c.top>=-1&&c.bottom<=innerHeight+1&&k.right<=innerWidth});
    ok(name+': PIN dialog fits the screen',pinOk);
    if(name==='phone') await page.screenshot({path:'./pin_phone.png'});
    await page.locator('.pin-key[data-k="3"]').click();await page.locator('.pin-key[data-k="5"]').click();await page.waitForTimeout(400);
    await page.locator('.pin-key[data-k="3"]').click();await page.locator('.pin-key[data-k="5"]').click();await page.waitForTimeout(1000);
    await page.evaluate(()=>document.querySelector('#player-iframe').dispatchEvent(new Event('load'))); await page.waitForTimeout(250);
    await page.evaluate(()=>window.__emit('timeupdate',{state:'playing',time:120,duration:6000,volume:1,muted:false})); await page.waitForTimeout(300);
    const fit=await page.evaluate(()=>{const c=document.querySelector('.pl-controls').getBoundingClientRect();const over=[...document.querySelectorAll('.pl-controls button, .pl-controls .pl-time')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>innerWidth+1).length;return {over,bottom:Math.round(c.bottom),h:innerHeight}});
    ok(name+': player controls fit on screen',fit.over===0,JSON.stringify(fit));
    if(name!=='desktop') await page.screenshot({path:`/tmp/h/player_${name}.png`});
    ok(name+': no emoji in DOM',(await page.evaluate(EMO)).length===0, JSON.stringify(await page.evaluate(EMO)));
    await b.close();
  }
})();
