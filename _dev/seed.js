const poster=(n,c)=>"data:image/svg+xml;utf8,"+encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='450'><rect width='300' height='450' fill='${c}'/><text x='20' y='230' fill='white' font-size='40'>${n}</text></svg>`);
const titles={};const cols=["#2f9e6b","#1d6f4b","#0e3b2a","#4cc58a","#245f48","#2d7a5a"];
for(let i=1;i<=14;i++){titles["m"+i]={type:"movie",title:"Фильм "+i,year:2000+i,poster:poster("M"+i,cols[i%6]),genres:i%2?["Боевик","Драма"]:["Комедия","Приключения"],description:"Описание "+i,duration:100,videoUrl:"https://vk.com/video-1_"+i,createdAt:1000+i,ratingSum:8*i,ratingCount:i};}
titles.s1={type:"series",title:"Таймкодный сериал",year:2019,poster:poster("S1","#2f9e6b"),genres:["Драма"],description:"Сериал одним файлом на сезон",createdAt:5000};
titles.s2={type:"series",title:"Посерийный сериал",year:2020,poster:poster("S2","#1d6f4b"),genres:["Драма"],description:"Каждая серия отдельно",createdAt:5001};
const seasons={ se11:{seriesId:"s1",seasonNumber:1,seasonType:"timeline",videoUrl:"https://vk.com/video-9_1"}, se12:{seriesId:"s1",seasonNumber:2,seasonType:"timeline",videoUrl:"https://vk.com/video-9_2"}, se21:{seriesId:"s2",seasonNumber:1,seasonType:"episodes"} };
const episodes={ e111:{seasonId:"se11",episodeNumber:1,title:"Пилот",startTime:0,endTime:2400}, e112:{seasonId:"se11",episodeNumber:2,title:"Вторая",startTime:2400,endTime:4800}, e113:{seasonId:"se11",episodeNumber:3,title:"Третья",startTime:4800,endTime:7200},
 e121:{seasonId:"se12",episodeNumber:1,title:"Новый сезон",startTime:0,endTime:2700}, e122:{seasonId:"se12",episodeNumber:2,title:"Вторая s2",startTime:2700,endTime:5400},
 e211:{seasonId:"se21",episodeNumber:1,title:"Один",videoUrl:"https://vk.com/video-8_1",duration:40}, e212:{seasonId:"se21",episodeNumber:2,title:"Два",videoUrl:"https://vk.com/video-8_2",duration:40} };
window.__SEED={titles,seasons,episodes,studios:{},actors:{},users:{u1:{isAdmin:false,history:{}}}};
