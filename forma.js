(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const stage=$('#experience'),sticky=$('#sticky'),canvas=$('#film'),ctx=canvas.getContext('2d',{alpha:false}),bank=$('#video-bank'),play=$('#play'),loading=$('#loading'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const nav=performance.getEntriesByType('navigation')[0];if('scrollRestoration' in history)history.scrollRestoration='manual';if(!location.hash){window.scrollTo(0,0)}
const lengths=[5,2.75,5,5,5,5,5,10],starts=[];let duration=0;lengths.forEach(t=>{starts.push(duration);duration+=t});
const scenes=[
['Москва / Архитектура жизни','Пространство,<br><em>созданное для вас.</em>','От масштаба города до нюансов вашего дома.',0],
['Архитектура / Погружение','Всё начинается<br><em>с пространства.</em>','За панорамными окнами — новая история.',0],
['FORMA / Индивидуальный интерьер','Дом обретает<br><em>характер.</em>','Материалы, свет и мебель становятся единым целым.',1],
['Кухни / Инженерия','Красота<br><em>изнутри.</em>','Натуральные фактуры. Продуманная конструкция. Точность деталей.',2],
['Мягкая мебель / Модульность','Форма следует<br><em>за жизнью.</em>','Гостиная, которая меняется вместе с вашими привычками.',3],
['Гардеробные / Организация','Порядок<br><em>в каждой детали.</em>','Лаконичные фасады, свет и продуманное хранение.',4],
['Спальни / Уют','Тишина.<br><em>Ваше время.</em>','Тёплые материалы и мягкий свет создают пространство отдыха.',5],
['FORMA / Архитектура интерьера','Единая<br><em>архитектура.</em>','Вся квартира — один замысел. Откройте коллекции ниже.',6]];
const jumps=[0,11.7,16.8,21.7,26.7,31.7,42.1];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),fmt=t=>'00:'+String(Math.min(Math.floor(duration),Math.max(0,Math.floor(t)))).padStart(2,'0'),prefix=i=>'assets/v6/'+String(i).padStart(2,'0')+'/',sheetURL=(i,type,n)=>prefix(i)+type+String(n).padStart(3,'0')+'.webp';
const ui={scene:$('#scene'),eyebrow:$('#eyebrow'),headline:$('#headline'),subtitle:$('#subtitle'),clock:$('#clock'),scrub:$('#scrub'),progress:$('#progress-fill'),hint:$('#hint'),transition:$('#transition')};
let top=0,range=1,end=0,interacted=false,idleReady=false,lastPaint=0,lastRender=0,videoTimer=0,progressLast=-1,transitionLast=-1;
let mobile=matchMedia('(max-width:760px)').matches,display=0,target=0,lastTarget=0,lastInput=0,lastTick=0,raf=0,playing=false,playBase=0,playStart=0,fast=false,currentScene=-1,drawKey='',clockLast='',hintLast='',lastRequest=0,gradient=null;
const hq=new Map(),pendingHQ=new Map(),failures=new Map(),videos=new Map(),first=new Map(),firstPending=new Set();
const HQW=1600,HQH=900,HQFPS=12,HQTILES=4;let activeDrawScene=-1;const hqURL=(i,n)=>'assets/hq/'+String(i).padStart(2,'0')+'/h'+String(n).padStart(3,'0')+'.webp';
function locate(t){let i=0;while(i<lengths.length-1&&t>=starts[i+1])i++;return{i,t:clamp(t-starts[i],0,lengths[i]-1/24)}}
function loadImg(url,map,pending,key,cb){if(map.has(key)||pending.has(key)||failures.has(key))return;const im=new Image();pending.set(key,im);im.decoding='async';im.onload=()=>{if(pending.get(key)!==im)return;const done=()=>{if(pending.get(key)!==im)return;pending.delete(key);map.set(key,im);cb()};im.decode?im.decode().then(done,done):done()};im.onerror=()=>{if(pending.get(key)!==im)return;pending.delete(key);failures.set(key,true);cb()};im.src=url}
function loadFirst(i){if(i<0||i>=lengths.length||first.has(i)||firstPending.has(i))return;firstPending.add(i);const im=new Image();im.decoding='async';im.onload=()=>{firstPending.delete(i);first.set(i,im);paint()};im.onerror=()=>firstPending.delete(i);im.src=prefix(i)+'first.webp'}
function hqIndex(l){return Math.floor(clamp(Math.round(l.t*HQFPS),0,Math.ceil(lengths[l.i]*HQFPS)-1)/HQTILES)}
function hqAround(l){if(!idleReady&&!interacted&&!playing)return;
 const goal=locate(target),g=hqIndex(goal),n=hqIndex(l),dir=target>=display?1:-1,max=mobile?3:5;
 const order=interacted?[[l.i,n],[goal.i,g],[goal.i,g+dir],[l.i,n+dir],[goal.i,g-dir]]:[[0,0],[0,1],[0,2]];
 if(goal.t>lengths[goal.i]-.5)order.push([goal.i+1,0]);
 if(goal.t<.4&&goal.i>0)order.push([goal.i-1,Math.ceil(lengths[goal.i-1]*HQFPS/HQTILES)-1]);
 const rank=k=>{const [i,j]=k.split(':').map(Number);return Math.min(Math.abs(starts[i]+j*HQTILES/HQFPS-target),Math.abs(starts[i]+j*HQTILES/HQFPS-display))};
 for(const k of [...hq.keys()].sort((a,b)=>rank(b)-rank(a))){if(hq.size<=max)break;hq.delete(k)}
 // One image decode at a time; never cancel a nearly completed decode.
 if(pendingHQ.size)return;
 for(const [i,j] of order){if(i<0||i>=lengths.length||j<0||j>=Math.ceil(lengths[i]*HQFPS/HQTILES))continue;
 const key=i+':'+j;if(hq.has(key)||pendingHQ.has(key)||failures.has(key))continue;
 loadImg(hqURL(i,j),hq,pendingHQ,key,()=>{paint();queue()});break}
}
function ensureVideo(i){if(i<0||i>=lengths.length)return null;if(videos.has(i))return videos.get(i);const v=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.tabIndex=-1;v.src=prefix(i)+'film.mp4';bank.appendChild(v);const update=()=>{if(playing){paint();requestVideo(locate(display))}};v.addEventListener('loadeddata',update);v.addEventListener('seeked',()=>{paint();if(playing)queue()});v.addEventListener('error',()=>{v.dataset.failed='1'});videos.set(i,v);return v}
function requestVideo(l){if(!playing)return;const v=ensureVideo(l.i);if(!v||v.dataset.failed||v.readyState<1)return;for(const [i,o] of videos){if(i!==l.i&&!o.paused)o.pause();if(Math.abs(i-l.i)>1){o.pause();o.removeAttribute('src');o.load();o.remove();videos.delete(i)}}const now=performance.now();if(playing){if(!v.seeking&&Math.abs(v.currentTime-l.t)>.25){try{v.currentTime=l.t}catch{}}if(v.paused)v.play().catch(()=>{});return}if(!v.paused)v.pause();if(v.seeking||Math.abs(v.currentTime-l.t)<.04||now-lastRequest<(fast?(mobile?125:85):(mobile?75:45)))return;lastRequest=now;try{v.currentTime=l.t}catch{}}
function drawSource(img,x,y,cw,ch,key){if(!ctx||!canvas.width||!canvas.height||key===drawKey)return;const w=canvas.width,h=canvas.height;let dw=w,dh=h,dx=0,dy=0;
 if(mobile){dh=Math.min(Math.round(h*.57),Math.round(w*1.02));dy=Math.max(Math.round(h*.075),Math.round(h*.365-dh*.5))}
 const scale=Math.max(dw/cw,dh/ch),sw=dw/scale,sh=dh/scale;ctx.fillStyle='#171410';ctx.fillRect(0,0,w,h);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';ctx.drawImage(img,x+(cw-sw)*.5,y+(ch-sh)*.5,sw,sh,dx,dy,dw,dh);if(mobile){if(!gradient){gradient=ctx.createLinearGradient(0,dy,0,dy+dh);gradient.addColorStop(0,'#171410');gradient.addColorStop(.07,'#17141000');gradient.addColorStop(.92,'#17141000');gradient.addColorStop(1,'#171410')}ctx.fillStyle=gradient;ctx.fillRect(0,dy,dw,dh)}
 canvas.classList.add('ready');drawKey=key;canvas.dataset.frame=key;activeDrawScene=Number(key.split(':')[1]);loading.hidden=true;
}
function paint(){const l=locate(display),v=videos.get(l.i),hf=clamp(Math.round(l.t*HQFPS),0,Math.ceil(lengths[l.i]*HQFPS)-1);
 if(playing&&v&&v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-l.t)<.20){drawSource(v,0,0,v.videoWidth,v.videoHeight,'hd:'+l.i+':'+Math.round(v.currentTime*24));return}
 const sheet=hq.get(l.i+':'+Math.floor(hf/HQTILES));if(sheet){let n=hf%HQTILES;drawSource(sheet,(n%2)*HQW,Math.floor(n/2)*HQH,HQW,HQH,'hq:'+l.i+':'+hf);return}
 // No blurry proxy: draw the nearest available sharp sample, or keep a sharp canvas until the new sample arrives.
 let nearest=null,dist=Infinity;for(const [key,img] of hq){const [i,j]=key.split(':').map(Number);if(i!==l.i)continue;const frame=clamp(hf,j*HQTILES,Math.min((j+1)*HQTILES-1,Math.ceil(lengths[i]*HQFPS)-1)),d=Math.abs(frame-hf);if(d<dist){dist=d;nearest={img,frame}}}if(nearest&&dist<=8){const n=nearest.frame%HQTILES;drawSource(nearest.img,(n%2)*HQW,Math.floor(n/2)*HQH,HQW,HQH,'hq:'+l.i+':'+nearest.frame);return}
 if(playing&&v&&v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-l.t)<.55){drawSource(v,0,0,v.videoWidth,v.videoHeight,'hd:'+l.i+':'+Math.round(v.currentTime*24));return}
 if(activeDrawScene===l.i&&drawKey)return;const f=first.get(l.i);if(f){drawSource(f,0,0,f.naturalWidth,f.naturalHeight,'first:'+l.i);return}if(!drawKey)loading.hidden=false;
}
function resize(){mobile=matchMedia('(max-width:760px)').matches;const dpr=Math.min(devicePixelRatio||1,mobile?1.5:1.5,1920/Math.max(1,canvas.clientWidth),1080/Math.max(1,canvas.clientHeight)),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);top=window.scrollY+stage.getBoundingClientRect().top;range=Math.max(1,stage.offsetHeight-sticky.offsetHeight);end=top+stage.offsetHeight;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gradient=null;drawKey=''}paint();queue()}
function updateScene(i){if(i===currentScene)return;currentScene=i;const c=scenes[i],s=ui.scene;s.classList.toggle('intro',i===0);ui.eyebrow.textContent=c[0];ui.headline.innerHTML=c[1];ui.subtitle.textContent=c[2];s.classList.remove('animate');requestAnimationFrame(()=>s.classList.add('animate'));$$('[data-jump]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.jump===c[3])));const active=$('[data-jump="'+c[3]+'"]');if(mobile&&active){const rail=active.parentElement;if(active.offsetLeft+active.offsetWidth>rail.scrollLeft+rail.clientWidth||active.offsetLeft<rail.scrollLeft)rail.scrollTo({left:Math.max(0,active.offsetLeft-rail.offsetLeft-8),behavior:'auto'})}}
function render(){const l=locate(display);updateScene(l.i);const clock=fmt(display)+' / '+fmt(duration);if(clock!==clockLast){ui.clock.textContent=clock;ui.scrub.setAttribute('aria-valuenow',String(Math.round(display)));clockLast=clock}
 const progress=Math.round(display/duration*1000)/1000;if(progress!==progressLast){ui.progress.style.transform='scaleX('+progress+')';progressLast=progress}
 const hint=display<1?'Прокрутите вниз, чтобы войти внутрь':'Прокрутите в обе стороны';if(hint!==hintLast){ui.hint.textContent=hint;hintLast=hint}
 const gap=Math.abs(display-starts[7]),opacity=gap<.22?1-gap/.22:0;if(opacity!==transitionLast){ui.transition.style.opacity=String(opacity);transitionLast=opacity}
 if(interacted||playing)loadFirst(l.i);if(!playing||!videos.get(l.i)||videos.get(l.i).readyState<2)hqAround(l);
 if(playing){requestVideo(l);if(l.t>lengths[l.i]-1.2)ensureVideo(l.i+1)}paint()
}
function scrollPosition(t){if(reduce)return;window.scrollTo({top:top+t/duration*range,behavior:'instant'})}
function pause(){if(!playing)return;playing=false;for(const v of videos.values()){v.pause();v.removeAttribute('src');v.load();v.remove()}videos.clear();play.setAttribute('aria-pressed','false');$('#play-icon').textContent='▷';$('#play-label').textContent=display>=duration-.15?'Повторить фильм':'Смотреть фильм'}
function frame(now){raf=0;const dt=Math.min(50,Math.max(10,now-(lastTick||now-16)));lastTick=now;if(playing){display=target=clamp(playBase+(now-playStart)/1000,0,duration);fast=false;scrollPosition(display);render();if(display>=duration){pause();return}queue();return}
 const y=window.scrollY;if(y>end||y+innerHeight<top)return;if(!reduce)target=clamp((y-top)/range)*duration;const move=target-lastTarget;if(Math.abs(move)>.001){lastInput=now;interacted=true}lastTarget=target;const delta=target-display;fast=Math.abs(delta)>.65||Math.abs(move)/dt>.015;display+=delta*(1-Math.exp(-dt/35));if(Math.abs(target-display)<.025)display=target;
 if(now-lastRender>=28||display===target){lastRender=now;render()}if(display!==target||now-lastInput<130)queue()
}
function queue(){if(!raf)raf=requestAnimationFrame(frame)}
function seek(t){interacted=true;pause();display=target=lastTarget=clamp(t,0,duration);fast=false;scrollPosition(display);render();queue()}
play.addEventListener('click',()=>{interacted=true;if(playing){pause();queue();return}if(display>=duration-.1)seek(0);playBase=display;playStart=performance.now();playing=true;play.setAttribute('aria-pressed','true');$('#play-icon').textContent='Ⅱ';$('#play-label').textContent='Пауза';requestVideo(locate(display));queue()});
$$('[data-jump]').forEach(b=>b.addEventListener('click',()=>seek(jumps[+b.dataset.jump])));const scrub=$('#scrub');scrub.addEventListener('click',e=>{const r=scrub.getBoundingClientRect();seek((e.clientX-r.left)/r.width*duration)});scrub.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();seek(e.key==='Home'?0:e.key==='End'?duration:display+(e.key==='ArrowRight'?1:-1))}});
window.addEventListener('scroll',queue,{passive:true});window.addEventListener('wheel',pause,{passive:true});window.addEventListener('touchstart',e=>{if(!e.target.closest('.film-bottom'))pause()},{passive:true});window.addEventListener('resize',resize,{passive:true});window.addEventListener('pageshow',resize);window.addEventListener('keydown',e=>{if(playing&&['PageDown','PageUp','ArrowDown','ArrowUp','End','Home',' '].includes(e.key)&&e.target!==play)pause()});
const rooms=[['Инженерия / Кухни','Точность каждой линии.','Гармония фасадов, камня и продуманных систем хранения.','04_Kitchen.webp','Кухня из ореха и травертина',2],['Мягкая мебель / Модульность','Свобода формы.','Модули, мягкие текстуры и композиции для разных сценариев жизни.','05_Sofa.webp','Модульный диван',3],['Хранение / Гардеробные','Порядок как искусство.','Глубокие оттенки дерева, стекло и продуманная внутренняя организация.','06_Wardrobe.webp','Гардеробная',4],['Спальни / Комфорт','Пространство тишины.','Мягкие формы, тактильные ткани и свет для спокойного вечера.','07_Bedroom-v9.webp','Спальня',5]];
let selected=0;function selectRoom(i){selected=i;const r=rooms[i];$$('[data-room]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.room===i)));$('#room-image').src='assets/gallery/'+r[3];$('#room-image').alt=r[4];$('#room-tag').textContent=r[0];$('#room-title').textContent=r[1];$('#room-description').textContent=r[2]}
$$('[data-room]').forEach(b=>b.addEventListener('click',()=>selectRoom(+b.dataset.room)));$$('[data-gallery]').forEach(b=>b.addEventListener('click',()=>{selectRoom(+b.dataset.gallery);$('#catalog').scrollIntoView({behavior:reduce?'instant':'smooth'})}));$('#room-go').addEventListener('click',()=>seek(jumps[rooms[selected][5]]));selectRoom(0);
$('#compare-slider').addEventListener('input',e=>$('#compare').style.setProperty('--position',e.target.value+'%'));
if('IntersectionObserver'in window&&!reduce){document.documentElement.classList.add('js');const o=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');o.unobserve(e.target)}}),{threshold:.08});$$('.reveal').forEach(el=>o.observe(el))}
$('#request').addEventListener('click',()=>$('#inquiry').showModal());$('#brief').addEventListener('submit',e=>{e.preventDefault();const data=new FormData(e.target);const url=URL.createObjectURL(new Blob(['FORMA / Проект\n'+data.get('category')+'\n\n'+data.get('notes')],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='FORMA-request.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#inquiry').close()});
resize();loadFirst(0);render();queue();const warm=()=>{idleReady=true;hqAround(locate(display))};window.addEventListener('load',()=>{if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1800});else setTimeout(warm,450)},{once:true});
})();

