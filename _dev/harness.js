const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const ROOT=process.env.AKUR_ROOT||require('path').resolve(__dirname,'..');
exports.launch=async function(opts={}){
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:opts.viewport||{width:1280,height:720}});
  const page=await ctx.newPage();
  // по умолчанию тестовый «компьютер» мощный (иначе включится лёгкий режим); слабый — opts.weak или свой initScript
  if(!opts.weak) await ctx.addInitScript(()=>{ try{ Object.defineProperty(navigator,'hardwareConcurrency',{value:8,configurable:true}); Object.defineProperty(navigator,'deviceMemory',{value:8,configurable:true}); }catch(e){} });
  page.on('pageerror',e=>console.log('PAGEERROR',e.message));
  page.on('console',m=>{ if(m.type()==='error') console.log('CONSOLE.ERR',m.text().slice(0,200)); });
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='app.local'){
      if(u.pathname==='/firebase-config.js'){
        const seed=fs.readFileSync(require('path').join(__dirname,'seed.js'),'utf8'), stub=fs.readFileSync(require('path').join(__dirname,'stub-config.js'),'utf8');
        const extra=opts.seedPatch?`\n${opts.seedPatch}\n`:'';
        return route.fulfill({contentType:'text/javascript',body:`${seed}${extra}\n${stub}`});
      }
      if(u.pathname==='/test.mp4') return route.fulfill({contentType:'video/mp4',body:fs.readFileSync(require('path').join(__dirname,'test.mp4'))});
      if(u.pathname==='/test.vtt') return route.fulfill({contentType:'text/vtt',body:fs.readFileSync(require('path').join(__dirname,'test.vtt'))});
      const f=path.join(ROOT,u.pathname==='/'?'index.html':u.pathname);
      if(fs.existsSync(f)) return route.fulfill({path:f});
      return route.fulfill({status:404,body:''});
    }
    if(u.hostname==='vk.com'&&u.pathname==='/video_ext.php') return route.fulfill({contentType:'text/html',body:'<html><body style="background:#123"></body></html>'});
    const isW=u.hostname==='worker.test'&&u.pathname.startsWith('/3/');
    if(u.hostname==='api.themoviedb.org'||isW){
      if(!opts.tmdb) return route.fulfill({contentType:'application/json',body:'{}'});
      const p=u.pathname; let body={};
      if(/\/search\//.test(p)) body={results:[{id:555}]};
      else if(/\/images$/.test(p)) body={backdrops:[{file_path:'/bd'+p.split('/')[3]+'.jpg',iso_639_1:null,vote_average:6}],logos:[{file_path:'/logo_en.png',iso_639_1:'en',vote_average:3},{file_path:'/logo_ru.png',iso_639_1:'ru',vote_average:2}]};
      else if(/\/season\/\d+$/.test(p)) body={air_date:'2019-05-01',episodes:[{episode_number:1,name:'Первая',runtime:40},{episode_number:2,name:'Вторая',runtime:45}]};
      else if(/\/release_dates$/.test(p)) body={results:[{iso_3166_1:'RU',release_dates:[{certification:'18+'}]}]};
      else if(/\/content_ratings$/.test(p)) body={results:[{iso_3166_1:'RU',rating:'16+'}]};
      else if(/\/videos$/.test(p)) body={results:[{site:'YouTube',type:'Trailer',key:'TRL123',iso_639_1:'en'}]};
      else if(/\/tv\/\d+$/.test(p)) body={id:555,name:'Новый сериал',original_name:'New Show',first_air_date:'2019-05-01',overview:'о',genres:[{id:1,name:'Драма'}],poster_path:'/p.jpg',backdrop_path:'/b.jpg',networks:[{name:'Сеть'}],episode_run_time:[40],number_of_seasons:2,credits:{cast:[{id:1,name:'Иван',profile_path:null}]},videos:{results:[]}};
      else body={credits:{cast:Array.from({length:16},(_,i)=>({id:900+i,name:'Актёр '+(i+1),character:'Роль '+(i+1),profile_path:'/p'+i+'.jpg'}))}};
      return route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
    }
    if(u.hostname==='www.youtube.com'&&u.pathname==='/iframe_api') return route.fulfill({contentType:'text/javascript',body:`window.YT={Player:function(el,o){const self=this;const f=document.createElement('iframe');f.src='about:blank';f.className='fake-yt';el.parentNode.replaceChild(f,el);window.__ytCalls=window.__ytCalls||[];window.__ytCalls.push(['create',o.videoId,JSON.stringify(o.playerVars)]);let muted=true;this.mute=()=>{muted=true;window.__ytCalls.push(['mute'])};this.unMute=()=>{muted=false;window.__ytCalls.push(['unMute'])};this.setVolume=()=>{};this.playVideo=()=>{setTimeout(()=>o.events.onStateChange({data:1,target:self}),20)};this.pauseVideo=()=>{o.events.onStateChange({data:2,target:self})};this.destroy=()=>{f.remove();window.__ytCalls.push(['destroy'])};setTimeout(()=>o.events.onReady({target:self}),40);}};setTimeout(()=>window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady(),10);`});
    if(u.hostname==='image.tmdb.org'||(u.hostname==='worker.test'&&u.pathname.startsWith('/t/p/'))) return route.fulfill({contentType:'image/gif',body:Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64')});
    return route.abort();
  });
  return {b,page};
};
exports.active=p=>p.evaluate(()=>{const a=document.activeElement;if(!a||a===document.body)return 'BODY';const d=a.dataset||{};return (a.className||a.tagName)+(a.id?'#'+a.id:'')+(d.id?'['+d.id+']':'')+(d.view?'['+d.view+']':'')+' "'+(a.textContent||'').trim().slice(0,22)+'"'});
