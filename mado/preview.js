// Gesture simulation with local sample content. Never loads the device script.
const get=id=>document.getElementById(id);
const stage=get('stage'),launcher=get('launcher'),rail=get('rail'),panel=get('panel');
const hint=get('hint');
const samples=[
 ['Ghi chú','#fffcee','<path fill="#ffca32" d="M0 0H40V12H0z"/><path stroke="#c5bdad" stroke-width="1.4" d="M4 18h32M4 25h32M4 32h32"/>',
  '<div class="sample"><small>Ghi chú</small><h2>Hẹn chiều nay</h2><label><input type="checkbox" checked>Sạc máy ảnh</label><label><input type="checkbox">Mua hai ly matcha</label><label><input type="checkbox">Ngắm hoàng hôn</label></div>'],
 ['Tin nhắn','#25b86d','<path fill="#fff" d="M20 7c8 0 14 5 14 12S28 31 20 31q-3 0-6-1l-7 3 2-6Q5 24 5 19C5 12 12 7 20 7"/>',
  '<div class="msg"><header><b>H</b>Hana</header><div class="thread"><p>Tớ đến hồ rồi ☀</p><p>Chờ tớ năm phút nha!</p><p>Ừ, bên cổng gỗ nhé.</p></div><form><input aria-label="Nhắn thử" placeholder="Tin nhắn" maxlength="140" autocomplete="off"><button aria-label="Gửi thử">↑</button></form><div class="keys"></div></div>'],
 ['Thời tiết','#4c98f7','<circle cx="15" cy="15" r="9" fill="#ffe159"/><path d="M12 31a6 6 0 0 1-1-12 9 9 0 0 1 17 0 6 6 0 1 1 0 12Z" fill="white"/>',
  '<div class="sample sky"><h2>Đà Lạt</h2><b>21°</b><p>Trời hửng nắng</p><p>Hoàng hôn · 17:39</p></div>'],
 ['Lịch','#fff','<path fill="#ee4261" d="M0 0H40V11H0Z"/><text x="20" y="33" text-anchor="middle" font-size="23" fill="#221935">1</text>',
  '<div class="sample calendar"><small>Thứ Sáu · Tháng Một</small><br><strong>01</strong><p>16:30 · Hẹn Hana</p><p>17:15 · Chụp ảnh</p><p>18:00 · Về nhà</p></div>' ],
 ['Tệp','#fff','<path fill="#52a2f6" d="M4 10H16L19 13H36V30H4Z"/><path fill="#1782de" d="M4 15H36V30H4Z"/>',
  '<div class="sample"><small>Trên iPhone</small><h2>Tệp gần đây</h2><p class="chip">📁 Chuyến đi Đà Lạt</p><label>📄 Lịch trình.pdf</label><label>🌄 Hoàng hôn.jpg</label></div>'],
 ['Đồng hồ','#18161e','<circle fill="#fff" cx="20" cy="20" r="16"/><path stroke="#18161e" stroke-width="2" d="M20 8V20L29 24"/><path stroke="#f45d3d" d="M20 20L10 12"/>',
  '<div class="sample moon"><h2>Đà Lạt</h2><strong>17:39</strong><p>Mặt trời vừa lặn</p></div>']
];
for(const [name,symbol,bg,title,description] of [
 ['Bản đồ','↗','#309a89','Hồ Xuân Hương','Đi bộ · 8 phút'],
 ['Máy tính','±','#ee8926','12 × 16','192'],
 ['Sách','☰','#b96636','Tủ sách','Mùa hạ · Trang 25'],
 ['Nhắc việc','✓','#4564d1','Hôm nay','Ghé tiệm hoa lúc 16:00'],
 ['Ví','▤','#213345','Thẻ lên tàu','Đà Lạt · 08:15'],
 ['Dịch','文','#8456bd','Chào buổi sáng','おはよう']
])samples.push([name,bg,'<text x="20" y="28" text-anchor="middle" font-size="24" fill="white">'+symbol+'</text>','<div class="sample"><small>'+name+'</small><h2>'+title+'</h2><p class="chip">'+description+'</p></div>']);
const pins=new Set([0,1,2]);
let current=null,last=null,drag=null,holdTimer,exitTimer,full=false,topRatio=.60;
function button(host,label,cb,html){
 const b=document.createElement('button');b.setAttribute('aria-label',label);b.innerHTML=html;b.onclick=cb;host.append(b);return b;
}
function icon(i){
 const [,bg,paths]=samples[i];
 return '<svg class="appicon" viewBox="0 0 40 40" aria-hidden="true"><rect fill="'+bg+'" width="40" height="40"/>'+paths+'</svg>';
}
const shade=get('shade'),target=get('target'),back=get('back');
const dock=get('dock'),bar=get('bar'),content=get('app'),previous=get('prev'),next=get('next'),counter=get('counter');
const ids=[],recent=[],views=new Map(),presentations=new Map();
let page=0,choices=[],expanded=false,adding=false,headingDrag=null;
let context,when=-500;
// A browser cannot inspect system playback. Use ambient audio only on iOS.
const mobileApple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(mobileApple&&!navigator.audioSession){
 get('sound').checked=false;get('sound').disabled=true;
 get('sound').parentElement.lastChild.textContent='Tắt tiếng để giữ nhạc';
}
function prepare(){
 if(!get('sound').checked)return;
 try{
  if(mobileApple){
   navigator.audioSession.type='ambient';
   if(navigator.audioSession.type!=='ambient')return;
  }
  if(!context)context=new (window.AudioContext||window.webkitAudioContext)();
  if(context.state==='suspended')context.resume().catch(()=>{});
 }catch{}
}
function feedback(strong=false){
 const t=performance.now();
 if(t-when<(strong?42:80))return;
 when=t;
 try{if(get('vibrate').checked&&navigator.vibrate)navigator.vibrate(strong?14:7);}catch{}
 if(!get('sound').checked||!context||(mobileApple&&navigator.audioSession?.type!=='ambient'))return;
 const b=context.createBuffer(1,280,22050),v=b.getChannelData(0);
 for(let i=0;i<280;i++)v[i]=(strong ? .27 : .15)*Math.exp(-i/56)*(.54*Math.sin(i*.62)+.46*(Math.random()*2-1));
 const out=context.createBufferSource();out.buffer=b;out.connect(context.destination);out.start();
}
stage.addEventListener('pointerdown',prepare,true);
// Local chat demo. Typed messages live in this tab only.
function setupChat(view){
 const form=view.querySelector('form'),field=form.querySelector('input'),thread=view.querySelector('.thread');
 form.onsubmit=e=>{
  e.preventDefault();
  if(!field.value.trim())return;
  const msg=document.createElement('p');
  msg.className='mine';msg.textContent=field.value;thread.append(msg);
  thread.scrollTop=thread.scrollHeight;field.value='';focusY=1;layout();
 };
 for(const keys of ['qwertyuiop','asdfghjkl','zxcvbnm⌫',' ']){
  const row=document.createElement('div');
  view.querySelector('.keys').append(row);
  for(const k of keys)button(row,k===' '?'Dấu cách':k,()=>{
   field.value=k==='⌫'?Array.from(field.value).slice(0,-1).join(''):(field.value+k).slice(0,140);
  },k===' '?'dấu cách':k);
 }
}
let nub=false,nubTimer,focusY=1;
// Weather is the sample landscape app. Chat and the other samples are portrait.
const landscapeApp=()=>current===2;
const tabPresentation=()=>presentations.get(current);
function scheduleNub(){
 clearTimeout(nubTimer);
 if(current===null&&rail.hidden&&!nub)nubTimer=setTimeout(()=>{
  if(!drag&&rail.hidden&&current===null){nub=true;layout();}
 },5000);
}
const rowHeight=34, railHitWidth=48, chatBarWidth=41;
function capacity(){return clamp(Math.floor((stage.clientHeight-109)/rowHeight),1,6);}
function layout(){
 const y=Math.round(stage.clientHeight*topRatio),showing=current!==null,picking=!rail.hidden;
 const W=stage.clientWidth,H=stage.clientHeight;
 stage.classList.toggle('open',showing);
 stage.classList.toggle('picking',picking);
 panel.classList.toggle('full',full);
 const {x,y:top,width,height,side,fit}=measure();
 panel.classList.toggle('large',!side&&expanded&&!full);
 panel.classList.toggle('wide',side&&!full);
 panel.classList.toggle('landscape-app',landscapeApp()&&!full);
 panel.classList.toggle('fit',side&&fit&&!full);
 panel.style.setProperty('--zoom',(width-chatBarWidth)/320);
 get('expand').textContent=side?(fit?'CHAT':'FIT'):(expanded?'⤡':'⤢');
 get('expand').setAttribute('aria-label',side?(fit?'Mở chế độ chat':'Xem trọn app'):'Phóng to hoặc thu nhỏ');
 panel.style.width=width+'px';panel.style.height=height+'px';
 panel.classList.toggle('slim',!side&&width<227);
 panel.style.right=(W-width-x)+'px';panel.style.top=(top+height/2)+'px';
 launcher.style.top=get('guide').style.top=y+'px';
 launcher.querySelector('span').innerHTML=icon(last??0);
 launcher.hidden=showing;
 launcher.classList.toggle('nub',nub&&!picking);
 get('number').hidden=showing||nub||!ids.length||picking;get('number').textContent=ids.length;
 back.hidden=!full;bar.hidden=full;
 get('dockWrap').hidden=!showing||full||(!side&&expanded)||picking;
 get('outside').hidden=!showing||full||picking;
 shade.hidden=!picking;
 get('guide').hidden=showing||picking||nub;
 get('guide').textContent=ids.length?'Mở lại tab':'Giữ rồi rê';
 previous.hidden=next.hidden=counter.hidden=!picking||choices.length<=capacity();
 if(picking){
  const paged=choices.length>capacity();
  rail.classList.toggle('paged',paged);
  const top=clamp(Math.round(adding?(H-rail.offsetHeight)/2:y-rowHeight/2),
    paged?64:17,H-rail.offsetHeight-(paged?45:17));
  rail.style.top=top+'px';
  previous.style.top=(top-34)+'px';next.style.top=(top+rail.offsetHeight)+'px';
  counter.style.top=(top-50)+'px';
  counter.textContent=(page+1)+'/'+Math.ceil(choices.length/capacity());
 }
 if(current===1&&!full){
  content.scrollTop=side&&!fit?focusY*(content.scrollHeight-content.clientHeight):0;
 }
 hint.textContent=picking?'Rê qua icon rồi thả để chọn. Kéo vào tên lửa để mở toàn màn hình.':full?'Mô phỏng toàn màn hình. Chạm Đóng để quay lại.':showing?(side?'Bấm CHAT để phóng vùng nhập hoặc FIT để xem trọn.':'Chạm ra ngoài để thu gọn. Chạm ＋ để thêm tab.'):nub?'Chạm vạch sáng để mở lại.':ids.length?'Chạm thẻ để mở lại. Vuốt ra mép để giấu thẻ.':'Giữ thẻ rồi rê đến app bạn muốn mở.';
}
function hideRail(){
 rail.hidden=true;target.classList.remove('armed');rail.replaceChildren();
}
function forget(i){
 for(const list of [ids,recent]){const k=list.indexOf(i);if(k>=0)list.splice(k,1);}
 views.delete(i);presentations.delete(i);
 if(!ids.length){expanded=false;offsets[0]=[0,0];offsets[1]=[0,0];}
}
function toolbar(){
 dock.replaceChildren();
 if(current===null||full)return;
 get('star').textContent=pins.has(current)?'★':'☆';
 get('star').setAttribute('aria-pressed',String(pins.has(current)));
 get('title').innerHTML=icon(current)+'<span>'+samples[current][0]+'</span>';
 for(const i of ids){
  const b=button(dock,'Tab '+samples[i][0],()=>choose(i),icon(i));
  b.setAttribute('aria-pressed',String(current===i));
 }
 const active=dock.querySelector('[aria-pressed=true]');
 if(active)dock.scrollTop=active.offsetTop-(dock.clientHeight-active.offsetHeight)/2;
}
function choose(i,maximize=false){
 const first=current===null;
 clearTimeout(nubTimer);nub=false;focusY=1;hideRail();current=last=i;full=maximize;clearTimeout(exitTimer);
 if(!full){
  if(!ids.includes(i))ids.push(i);
  const k=recent.indexOf(i);if(k>=0)recent.splice(k,1);recent.push(i);
 }
 if(!presentations.has(i))presentations.set(i,{chat:false,expanded:false,widths:[null,null]});
 expanded=tabPresentation().expanded;
 if(!views.has(i)){
  const child=document.createElement('div');child.innerHTML=samples[i][3];views.set(i,child.firstElementChild);
  if(i===1)setupChat(views.get(i));
 }
 content.replaceChildren(views.get(i));content.scrollTop=0;
 panel.inert=false;panel.setAttribute('aria-hidden','false');
 panel.classList.remove('exit');if(first)panel.classList.remove('show');
 layout();toolbar();void panel.offsetWidth;
 panel.classList.add('show');feedback(true);
}
function collapse(){
 hideRail();
 if(current!==null){
  if(full)forget(current);
  current=null;full=false;panel.setAttribute('aria-hidden','true');
  panel.classList.add('exit');panel.classList.remove('show');
  panel.inert=true;feedback(true);
  exitTimer=setTimeout(()=>{panel.classList.remove('exit');content.replaceChildren();},280);
 }
 layout();scheduleNub();
}
function openRail(plus=false){
 clearTimeout(nubTimer);nub=false;
 adding=plus;
 const order=[...new Set([...pins,last,...samples.map((_,i)=>i)])].filter(i=>i!==null);
 choices=plus?[...order.filter(i=>!ids.includes(i)),...order.filter(i=>ids.includes(i))]:order;
 drawRail(0);
}
function drawRail(p){
 const n=capacity(),count=Math.ceil(choices.length/n);
 page=(p+count)%count;rail.hidden=false;rail.replaceChildren();
 for(const i of choices.slice(page*n,page*n+n)){
  const b=button(rail,samples[i][0],()=>choose(i),icon(i));b.dataset.id=i;
 }
 layout();
}
previous.onclick=()=>{feedback();drawRail(page-1);};
next.onclick=()=>{feedback();drawRail(page+1);};
get('add').onclick=()=>{feedback();openRail(true);};
get('star').onclick=()=>{
 if(pins.has(current))pins.delete(current);
 else{const old=[...pins];pins.clear();pins.add(current);old.forEach(i=>pins.add(i));}
 feedback();toolbar();
};
get('expand').onclick=()=>{
 if(horizontal()&&!landscapeApp()){
  const state=tabPresentation();
  state.chat=!state.chat;focusY=1;
 }else tabPresentation().expanded=expanded=!expanded;
 layout();toolbar();feedback();
};
get('minimize').onclick=collapse;
get('close').onclick=()=>{
 forget(current);
 if(recent.length)choose(recent.at(-1));else collapse();
};
let resizing=null;
const offsets=[[0,0],[0,0]];
const horizontal=()=>stage.clientWidth>stage.clientHeight;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function glow(x){
 stage.classList.toggle('glowing',x!==null);
 stage.style.setProperty('--glint',(x===null?40:clamp(x*100,5,95))+'%');
}
function measure(){
 const W=stage.clientWidth,H=stage.clientHeight,wide=horizontal();
 const side=wide&&!landscapeApp(),state=tabPresentation(),fit=side&&!state?.chat;
 const ratio=landscapeApp()?9/16:2.16;
 const footer=42,cap=H-(wide?28:32),margin=expanded&&!side?16:66;
 const maxW=side?Math.min(W-72,Math.max(320,(H-28)*1.12)+chatBarWidth):
  Math.min(W-margin-8,(cap-footer)/ratio);
 const minW=Math.min(maxW,side?265:174);
 const desired=state?.widths[+wide];
 const defaultW=side?320+chatBarWidth:W*(landscapeApp() ? .82 : .74);
 const width=full?W:fit?Math.min(W-72,(cap/ratio)+chatBarWidth):
  expanded&&!side?maxW:clamp(desired??defaultW,minW,maxW);
 const height=full?H:side?(fit?Math.max(244,(width-chatBarWidth)*ratio):cap):
  width*ratio+(width<227?64:footer);
 const [dx,dy]=offsets[+wide];
 const x0=wide?W-width-margin:(W-width-margin+8)/2,y0=(H-height)/2;
 const x=full?0:clamp(x0+(expanded&&!side?0:dx),8,W-width-margin);
 const y=full?0:clamp(y0+(expanded&&!side?0:dy),8,H-height-8);
 return {x,y,x0,y0,width,height,maxW,minW,W,H,wide,side,fit,ratio,margin};
}
function setPosition(f,x,y){
 offsets[+f.wide]=[clamp(x,8,f.W-f.width-f.margin)-f.x0,clamp(y,9,f.H-f.height-9)-f.y0];
}
function grab(e,side){
 if(!e.isPrimary||full||resizing||headingDrag)return;
 if(!side&&expanded&&(!horizontal()||landscapeApp()))return;
 const state=tabPresentation(),frame=measure();
 const info={id:e.pointerId,x:e.clientX,y:e.clientY,frame,side,expanded,state,chat:state.chat,focusY,
   previous:state.widths[+frame.wide],offset:offsets[+frame.wide]};
 if(side)resizing=info;else headingDrag=info;
 e.currentTarget.setPointerCapture(e.pointerId);
 stage.classList.add('drag');glow(side<0?0:side>0?1:.5);feedback();
}
function changeBox(e){
 const d=headingDrag||resizing;
 if(!d||d.id!==e.pointerId)return;
 const dx=e.clientX-d.x,dy=e.clientY-d.y,f=d.frame;
 if(d.side){
  if(f.side)d.state.chat=true;else expanded=false;
  const a=f.side?-dx:d.side*dx,b=f.side?d.side*dy:dy/f.ratio;
  const value=clamp(f.width+(Math.abs(a)>Math.abs(b)?a:b),f.minW,f.maxW);
  d.state.widths[+f.wide]=value;
  setPosition(measure(),f.x+(f.side||d.side<0?f.width-value:0),f.y);
 }else{
  if(f.side&&d.state.chat)focusY=clamp(d.focusY-dy/180,0,1);
  setPosition(f,f.x+dx,f.y+dy);
  glow(.5+dx/f.width);
 }
 layout();
}
function finishBox(cancel){
 const d=headingDrag||resizing;
 if(!d)return;
 if(cancel){
  expanded=d.expanded;d.state.chat=d.chat;focusY=d.focusY;
  d.state.widths[+d.frame.wide]=d.previous;
  offsets[+d.frame.wide]=d.offset;
 }else{d.state.expanded=expanded;feedback(true);}
 headingDrag=resizing=null;stage.classList.remove('drag');glow(null);layout();
}
for(const [key,n] of [['title',0],['leftGrip',-1],['rightGrip',1]]){
 const node=get(key);
 node.onpointerdown=e=>grab(e,n);node.onpointermove=changeBox;
 node.onpointerup=e=>finishBox(false);
 node.onpointercancel=node.onlostpointercapture=()=>finishBox(true);
}
get('outside').onclick=collapse;
shade.onclick=()=>{hideRail();layout();scheduleNub();};
back.onclick=collapse;
function tap(){
 if(!rail.hidden){hideRail();layout();}
 else if(current!==null)collapse();
 else if(recent.length)choose(recent.at(-1));
 else openRail();
}
function aim(x,y){
 if(rail.hidden||!drag)return;
 const r=rail.getBoundingClientRect(), box=target.getBoundingClientRect();
 const distance=rail.classList.contains('left')?x-r.left:r.right-x;
 const row=Math.floor((y-r.top)*rail.children.length/r.height);
 if(Math.abs(x-drag.x)>=9||Math.abs(y-drag.y)>=9)drag.moved=true;
 const inward=(x-(drag.anchor??drag.x))*(rail.classList.contains('left')?1:-1);
 if(inward<0||(drag.dragged&&inward<10)||(distance<=railHitWidth&&Math.abs(x-drag.lastX)<2&&Math.abs(y-drag.lastY)>4)){drag.dragged=null;drag.anchor=x;}
 else if(inward>18&&!drag.dragged)drag.dragged=drag.selected;
 drag.lastX=x;drag.lastY=y;
 const over=drag.selected && Math.hypot(x-box.left-box.width/2,y-box.top-box.height/2)<=box.width/2 && (drag.moved||drag.hold);
 if(over){drag.moved=true;if(drag.dragged)drag.selected=drag.dragged;}
 else if(distance>=-5&&distance<=railHitWidth+8&&rail.children[row])drag.selected=rail.children[row];
 const ready=over||(distance>=-5&&distance<=railHitWidth+8&&rail.children[row]);
 target.classList.toggle('armed',!!over);
 if(ready&&drag.selected&&!drag.selected.classList.contains('active'))feedback();
 for(const b of rail.children)b.classList.toggle('active',!!ready&&b===drag.selected);
}
// A browser may synthesize a second click on the newly revealed icon
// after pointerup. Only consume that click, never a new tap or a keypress.
let finishedTouch=0;
stage.addEventListener('pointerdown',()=>{finishedTouch=0;},true);
stage.addEventListener('click',e=>{
 if(finishedTouch&&e.detail&&performance.now()-finishedTouch<560){
  e.preventDefault();e.stopImmediatePropagation();finishedTouch=0;
 }
},true);
// Some touch browsers withhold a click just after a resize. Complete a
// deliberate tap on the original button and consume any synthetic click.
for(const b of bar.querySelectorAll('button:not(.grip)')){
 let press=null;
 b.onpointerdown=e=>{
  if(e.isPrimary&&e.pointerType==='touch')press=e;
 };
 b.onpointercancel=()=>{press=null;};
 b.onpointerup=e=>{
  if(!press||press.pointerId!==e.pointerId)return;
  const distance=Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY);
  press=null;finishedTouch=performance.now();
  if(distance<10&&b.contains(document.elementFromPoint(e.clientX,e.clientY)))b.click();
 };
}
function down(e){
 if(!e.isPrimary||e.button!==0||drag)return;
 clearTimeout(nubTimer);
 const fromRail=e.currentTarget===rail;glow(.5);
 const owner=fromRail?rail:launcher;
 owner.setPointerCapture(e.pointerId);
 drag={nub,x:e.clientX,y:e.clientY,r:topRatio,dir:'',id:e.pointerId,picking:fromRail,moved:fromRail};
 if(fromRail){aim(e.clientX,e.clientY);return;}
 holdTimer=setTimeout(()=>{
  if(!drag||drag.dir)return;
  drag.hold=drag.picking=true;openRail();aim(drag.x,drag.y);
 },220);
}
function move(e){
 if(!drag||e.pointerId!==drag.id)return;
 glow(.5+(e.clientX-drag.x)/88);
 if(drag.picking){aim(e.clientX,e.clientY);return;}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.dir&&Math.hypot(dx,dy)<6)return;
 if(!drag.dir){drag.dir=Math.abs(dy)>Math.abs(dx)?'y':'x';feedback();}
 clearTimeout(holdTimer);
 if(drag.dir==='y'){
  nub=false;topRatio=Math.max(.11,Math.min(.89,drag.r+dy/stage.clientHeight));layout();
 }else if(current===null&&dx<=-24){
  drag.x=e.clientX;drag.y=e.clientY;drag.picking=true;openRail();aim(e.clientX,e.clientY);
 }
}
function release(e){
 if(!drag||e.pointerId!==drag.id)return;
 clearTimeout(holdTimer);
 const d=drag,dx=e.clientX-d.x;
 if(e.pointerType==='touch'&&e.type==='pointerup')finishedTouch=performance.now();
 if(d.picking&&e.type==='pointerup')aim(e.clientX,e.clientY);
 drag=null;glow(null);stage.classList.remove('drag');panel.style.transform='';
 if(e.type!=='pointerup'){topRatio=d.r;nub=d.nub;hideRail();layout();scheduleNub();return;}
 if(d.picking){
  const active=rail.querySelector('.active');
  if(d.moved&&active)choose(Number(active.dataset.id),target.classList.contains('armed'));
  else if(d.moved){hideRail();scheduleNub();}
  else if(active)active.classList.remove('active');
  layout();return;
 }
 if(!d.dir)tap();
 else if(d.dir==='x'&&dx<=-24)openRail();
 else if(d.dir==='x'&&dx>=10){nub=true;feedback(true);layout();}
 else {if(d.dir==='y')feedback(true);layout();scheduleNub();}
}
for(const node of [launcher,rail]){
 node.onpointerdown=down;node.onpointermove=move;
 node.onpointerup=node.onpointercancel=node.onlostpointercapture=release;
 node.oncontextmenu=e=>e.preventDefault();
}
launcher.onclick=e=>{if(!e.detail)tap();};
get('reset').onclick=()=>{ids.length=recent.length=0;views.clear();presentations.clear();nub=expanded=false;offsets[0]=[0,0];offsets[1]=[0,0];topRatio=.60;last=null;pins.clear();[0,1,2].forEach(i=>pins.add(i));collapse();};
let wasHorizontal=horizontal();
window.onresize=()=>{
 // Visual viewport and browser chrome updates can fire during a held gesture.
 if(horizontal()===wasHorizontal){if(!rail.hidden&&!drag)drawRail(page);else layout();return;}
 wasHorizontal=horizontal();
 finishBox(true);clearTimeout(holdTimer);
 drag=null;panel.style.transform='';stage.classList.remove('drag');glow(null);
 target.classList.remove('armed');
 if(!rail.hidden)drawRail(page);else layout();
};
get('demo').onclick=()=>choose(1);
get('demoWide').onclick=()=>choose(2);
layout();
const copy=get('copy'),input=get('url'),out=copy.querySelector('span');
input.onclick=()=>input.select();
let resetCopy;
copy.onclick=async()=>{
  clearTimeout(resetCopy);
  let ok=false;
  try{await navigator.clipboard.writeText(input.value);ok=true;}
  catch(_){input.select();input.setSelectionRange(0,input.value.length);try{ok=document.execCommand('copy');}catch(_){}}
  copy.classList.toggle('ok',ok);
  out.textContent=ok?'Đã sao chép link repo':'Nhấn giữ đường dẫn để sao chép';
  resetCopy=setTimeout(()=>{copy.classList.remove('ok');out.textContent='Sao chép link repo';},2600);
};
