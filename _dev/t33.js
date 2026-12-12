const h=require('./harness');
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const tv=await h.launch({viewport:{width:1280,height:720}});
  await tv.page.addInitScript(()=>{ try{localStorage.setItem('akur_tv','1')}catch(e){} });
  await tv.page.goto('http://app.local/index.html'); await tv.page.waitForTimeout(2500);
  for(let i=0;i<25;i++){ await tv.page.keyboard.press('ArrowDown'); await tv.page.waitForTimeout(120); }
  await tv.page.waitForTimeout(800);
  const st=()=>tv.page.evaluate(()=>({total:document.querySelectorAll('.card .poster').length, unloaded:document.querySelectorAll('.card .poster[data-fs]').length, broken:[...document.querySelectorAll('.card .poster')].filter(i=>i.dataset.fs===undefined&&i.getAttribute('src')&&i.complete&&!i.naturalWidth).length}));
  const a=await st(); console.log('after scroll down',JSON.stringify(a));
  ok('far posters unloaded', a.unloaded>0);
  for(let i=0;i<30;i++){ await tv.page.keyboard.press('ArrowUp'); await tv.page.waitForTimeout(100); }
  await tv.page.waitForTimeout(1000);
  const b=await tv.page.evaluate(()=>{const vis=[...document.querySelectorAll('.card .poster')].filter(i=>{const r=i.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth});return {vis:vis.length, withSrc:vis.filter(i=>i.getAttribute('src')).length}});
  console.log('back at top',JSON.stringify(b)); ok('visible posters have src', b.vis>0&&b.vis===b.withSrc);
  process.exit(0);
})();
