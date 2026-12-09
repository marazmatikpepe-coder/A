const h=require('./harness');
const SEED=`const S=window.__SEED; S.users.u1.isAdmin=true; S.support={threads:{
 ann:{name:'Анна',email:'ann@mail.ru',last:'Нет звука',lastFrom:'user',ts:1700000300000,unreadAdmin:true},
 _system:{name:'Система',last:'Ссылка не открылась',lastFrom:'system',ts:1700000100000}},
 messages:{ann:{a1:{from:'user',text:'Нет звука',ts:1700000300000,titleId:'m1',img:'https://i.ibb.co/x/y.jpg'}},_system:{s1:{from:'system',text:'Ссылка не открылась',ts:1700000100000}}}};`;
(async()=>{
  const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x);
  const {b,page}=await h.launch({viewport:{width:1280,height:800},seedPatch:SEED});
  await page.goto('http://app.local/admin.html'); await page.waitForTimeout(2500);
  ok('Messages tab exists', await page.locator('#tabbtn-messages').count()===1);
  await page.locator('#tabbtn-messages').click(); await page.waitForTimeout(300);
  ok('two dialogs listed (user + system)', await page.locator('.am-th').count()===2);
  ok('unread badge on tab', (await page.locator('#tabbtn-messages').innerText()).includes('1'));
  await page.locator('.am-th[data-uid="ann"]').click(); await page.waitForTimeout(400);
  const t=await page.locator('#am-msgs').innerText();
  ok('conversation shows message + film name', t.includes('Нет звука') && t.includes('🎬'), t.replace(/\n/g,' | '));
  ok('photo shown', await page.locator('#am-msgs img').count()===1);
  await page.locator('#am-text').fill('Здравствуйте! Уже чиним'); await page.locator('#am-send').click(); await page.waitForTimeout(400);
  const th=await page.evaluate(()=>JSON.stringify(window.__MEM.support.threads.ann));
  ok('reply saved: from admin, unreadUser set, unreadAdmin cleared', /"lastFrom":"admin"/.test(th)&&/"unreadUser":true/.test(th)&&/"unreadAdmin":false/.test(th), th);
  ok('admin message stored', /"from":"admin"/.test(await page.evaluate(()=>JSON.stringify(window.__MEM.support.messages.ann))));
  page.once('dialog',d=>d.accept());
  await page.locator('#am-del').click(); await page.waitForTimeout(400);
  ok('thread deleted', await page.evaluate(()=>!window.__MEM.support.threads.ann && !window.__MEM.support.messages.ann));
  await b.close();
})();
