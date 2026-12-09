const h=require('./harness');
const SEED=`const S=window.__SEED; for(let i=15;i<=40;i++){S.titles['m'+i]={type:'movie',title:'Фильм '+i,year:1990+i,poster:S.titles.m1.poster,genres:['Драма','Комедия','Боевик'][i%3]?[['Драма','Комедия','Боевик','Фантастика'][i%4]]:['Драма'],description:'d',duration:90+i,videoUrl:'https://vk.com/video-1_'+i,createdAt:2000+i,ratingSum:4*(i%5+1),ratingCount:i%5+1};} S.stats={views:{m7:50,m8:30,m20:20}};`;
const short=s=>s.replace(/\s+/g,' ').slice(0,36);
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:720},tmdb:true,seedPatch:SEED});
  await page.goto('http://app.local/index.html'); await page.waitForTimeout(2200);
  const nav=await page.evaluate(()=>{const r=document.querySelector('.sidebar').getBoundingClientRect();const a=document.querySelector('.nav-item.active').getBoundingClientRect(),p=document.querySelector('#nav-pill').getBoundingClientRect();return {top:r.top,h:Math.round(r.height),w:Math.round(r.width),pillOk:Math.abs(p.left-a.left)<3&&Math.abs(p.width-a.width)<3}});
  console.log(JSON.stringify(nav)); ok('menu is a top bar on PC',nav.top===0&&nav.h<90&&nav.w>1200);
  ok('highlight pill sits under active tab',nav.pillOk);
  await page.locator('.nav-item[data-view="genres"]').click(); await page.waitForTimeout(600);
  const nav2=await page.evaluate(()=>{const a=document.querySelector('.nav-item.active').getBoundingClientRect(),p=document.querySelector('#nav-pill').getBoundingClientRect();return Math.abs(p.left-a.left)<3});
  ok('pill follows the clicked tab',nav2);
  await page.locator('.nav-item[data-view="home"]').click(); await page.waitForTimeout(400);
  const titlesList=await page.evaluate(()=>[...document.querySelectorAll('.row-sec .section-title')].map(x=>x.textContent.trim()));
  console.log('rows at start:',titlesList.length,JSON.stringify(titlesList));
  ok('first rows: popular, top-10, new',titlesList.includes('Популярное сейчас')&&titlesList.includes('Топ-10 в AKUR')&&titlesList.includes('Новинки'));
  const top=await page.evaluate(()=>[...document.querySelectorAll('.shelf.numbered .card')].map(c=>c.dataset.rank+':'+c.dataset.id));
  console.log('top10:',top.join(' '));
  ok('Top-10 is ranked by OUR views (m7, m8 first)',top[0].endsWith('m7')&&top[1].endsWith('m8')&&top.length===10);
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await page.waitForTimeout(900);
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await page.waitForTimeout(900);
  const more=await page.evaluate(()=>document.querySelectorAll('.row-sec').length);
  ok('scrolling down appends more rows (towards 20)',more>titlesList.length,`${titlesList.length} -> ${more}`);
  await page.evaluate(()=>window.scrollTo(0,0)); await page.waitForTimeout(300);
  // horizontal infinite
  const n0=await page.evaluate(()=>document.querySelector('.row-sec[data-key="pop"] .shelf').children.length);
  await page.evaluate(()=>{const s=document.querySelector('.row-sec[data-key="pop"] .shelf');s.scrollLeft=s.scrollWidth});
  await page.waitForTimeout(500);
  const n1=await page.evaluate(()=>document.querySelector('.row-sec[data-key="pop"] .shelf').children.length);
  ok('scrolling a row right loads more cards',n1>n0,`${n0} -> ${n1}`);
  // remote: Right x40 on first row never wraps back to start before cap
  await page.evaluate(()=>document.querySelector('.row-sec[data-key="pop"] .card').focus());
  let idxs=[];for(let i=0;i<30;i++){await page.keyboard.press('ArrowRight');await page.waitForTimeout(40);idxs.push(await page.evaluate(()=>{const a=document.activeElement;return [...a.parentElement.children].indexOf(a)}))}
  console.log('indices:',idxs.join(','));
  ok('remote Right keeps going (cards keep appearing)',idxs[29]>25&&idxs.every((v,i)=>i===0||v===idxs[i-1]+1));
  // remote Down through rows
  await page.evaluate(()=>{window.scrollTo(0,0);document.querySelector('.row-sec .card').focus()});
  const seen=new Set();for(let i=0;i<26;i++){await page.keyboard.press('ArrowDown');await page.waitForTimeout(200);seen.add(await page.evaluate(()=>{const s=document.activeElement.closest('.row-sec');return s?s.dataset.key:'x'}))}
  console.log('rows reached by remote:',[...seen].length);
  ok('remote Down reaches many rows (infinite vertical)',seen.size>=9,[...seen].join());
  // up to top bar
  await page.evaluate(()=>{window.scrollTo(0,0);document.querySelector('#hero [data-play]').focus()});
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(200);
  console.log('Up from hero button ->',short(await h.active(page)));
  ok('Up reaches the top menu',(await h.active(page)).includes('nav-item'));
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200);
  console.log('Down from menu ->',short(await h.active(page)));
  await page.evaluate(()=>window.scrollTo(0,0)); await page.waitForTimeout(300);
  await page.screenshot({path:'./topnav_home.png'});
  await page.evaluate(()=>document.querySelector('.row-sec[data-key="top"]').scrollIntoView({block:'center'})); await page.waitForTimeout(500);
  await page.screenshot({path:'./top10_row.png'});
  await b.close();
})();
