const h=require('./harness');
const short=s=>s.replace(/\s+/g,' ').slice(0,34);
(async()=>{
  const {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true});
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(1800);
  await page.evaluate(()=>document.querySelector('.card[data-id="s1"]').focus());
  await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
  const seq=async(k,n,w=280)=>{const o=[];for(let i=0;i<n;i++){await page.keyboard.press(k);await page.waitForTimeout(w);o.push(short(await h.active(page)))}return o};
  const st=()=>page.evaluate(()=>{const m=document.querySelector('#detail-modal');return 'scrollTop='+Math.round(m.scrollTop)+'/'+(m.scrollHeight-m.clientHeight)});
  console.log('opened focus:',short(await h.active(page)),await st());
  console.log('Down x8:',await seq('ArrowDown',8)); console.log(await st());
  console.log('Up x8  :',await seq('ArrowUp',8)); console.log(await st());
  console.log('Right x4 on top:',await seq('ArrowRight',4));
  // cast row
  await page.evaluate(()=>document.querySelector('.cast-card').focus());
  console.log('cast Right x18:',(await seq('ArrowRight',18,150)).map(x=>x.replace(/.*\"(.*)\"?/,'$1').slice(0,12)).join(','),await st());
  console.log('cast Left x2:',(await seq('ArrowLeft',2,150)).map(x=>x.slice(-14)).join(' | '));
  await b.close();
})();
