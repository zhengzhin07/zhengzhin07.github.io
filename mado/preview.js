// Gesture simulation with local sample content. Never loads the device script.
const get=id=>document.getElementById(id);
const stage=get('stage'),launcher=get('launcher'),rail=get('rail'),panel=get('panel');
const menu=get('switcher'),hint=get('hint'),items=get('items'),tabs=[...document.querySelectorAll('.tabs button')];
const samples=[
 ['Ghi chú','#fffcee','<path fill="#ffca32" d="M0 0H40V12H0z"/><path stroke="#c5bdad" stroke-width="1.4" d="M4 18h32M4 25h32M4 32h32"/>',
  '<div class="sample"><small>Ghi chú</small><h2>Hẹn chiều nay</h2><label><input type="checkbox" checked>Sạc máy ảnh</label><label><input type="checkbox">Mua hai ly matcha</label><label><input type="checkbox">Ngắm hoàng hôn</label></div>'],
 ['Tin nhắn','#25b86d','<path fill="#fff" d="M20 7c8 0 14 5 14 12S28 31 20 31q-3 0-6-1l-7 3 2-6Q5 24 5 19C5 12 12 7 20 7"/>',
  '<div class="sample msg"><h2>Hana</h2><p>Tớ đến hồ rồi ☀</p><p>Chờ tớ năm phút nha!</p><p>Ừ, bên cổng gỗ nhé.</p></div>'],
 ['Thời tiết','#4c98f7','<circle cx="15" cy="15" r="9" fill="#ffe159"/><path d="M12 31a6 6 0 0 1-1-12 9 9 0 0 1 17 0 6 6 0 1 1 0 12Z" fill="white"/>',
  '<div class="sample sky"><h2>Đà Lạt</h2><b>21°</b><p>Trời hửng nắng</p><p>Hoàng hôn · 17:39</p></div>'],
 ['Lịch','#fff','<path fill="#ee4261" d="M0 0H40V11H0Z"/><text x="20" y="33" text-anchor="middle" font-size="23" fill="#221935">1</text>',
  '<div class="sample calendar"><small>Thứ Sáu · Tháng Một</small><br><strong>01</strong><p>16:30 · Hẹn Hana</p><p>17:15 · Chụp ảnh</p><p>18:00 · Về nhà</p></div>']
,
 ['Tệp','#fff','<path fill="#52a2f6" d="M4 10H16L19 13H36V30H4Z"/><path fill="#1782de" d="M4 15H36V30H4Z"/>',
  '<div class="sample"><small>Trên iPhone</small><h2>Tệp gần đây</h2><p class="chip">📁 Chuyến đi Đà Lạt</p><label>📄 Lịch trình.pdf</label><label>🌄 Hoàng hôn.jpg</label></div>'],
 ['Đồng hồ','#18161e','<circle fill="#fff" cx="20" cy="20" r="16"/><path stroke="#18161e" stroke-width="2" d="M20 8V20L29 24"/><path stroke="#f45d3d" d="M20 20L10 12"/>',
  '<div class="sample moon"><h2>Đà Lạt</h2><strong>17:39</strong><p>Mặt trời vừa lặn</p></div>']
];
const pins=new Set([0,1,2]);
let current=null,last=null,mode=2,drag=null,holdTimer,exitTimer,full=false,topRatio=.60;
function button(host,label,cb,html){
 const b=document.createElement('button');b.setAttribute('aria-label',label);b.innerHTML=html;b.onclick=cb;host.append(b);return b;
}
function icon(i){
 const [,bg,paths]=samples[i];
 return '<svg class="appicon" viewBox="0 0 40 40" aria-hidden="true"><rect fill="'+bg+'" width="40" height="40"/>'+paths+'</svg>';
}
const shade=get('shade'),target=get('target'),grid=get('grid'),back=get('back');
const all=samples.map((_,i)=>i);
function layout(){
 const y=Math.max(35,Math.min(stage.clientHeight-35,stage.clientHeight*topRatio));
 const showing=current!==null, picking=!rail.hidden;
 launcher.style.top=get('guide').style.top=y+'px';
 launcher.style.right=(showing?panel.offsetWidth:0)+'px';
 launcher.querySelector('span').innerHTML=icon(last??0);
 launcher.hidden=full;
 back.hidden=!full;
 shade.hidden=grid.hidden=!picking;
 stage.classList.toggle('open',showing);
 stage.classList.toggle('picking',picking);
 stage.classList.toggle('switching',showing&&picking);
 get('guide').hidden=showing||picking||!menu.hidden;
 if(picking){
   rail.classList.toggle('left',showing);
   const step=rail.offsetHeight/rail.children.length;
   rail.style.top=Math.max(14,Math.min(stage.clientHeight-rail.offsetHeight-15,y-step/2))+'px';
 }
 hint.textContent=!menu.hidden?'Chạm ☆ để ghim ứng dụng lên đầu dải.':picking?'Rê dọc dải icon và thả. Kéo vào tên lửa để mở toàn màn hình.':full?'Mô phỏng toàn màn hình. Chạm Đóng để quay lại.':showing?'Giữ thẻ để đổi app. Vuốt thẻ ra mép phải để cất.':'Thử giữ thẻ bên phải rồi rê lên xuống.';
}
function hideRail(){
 rail.hidden=true;
 target.classList.remove('armed');
 rail.replaceChildren();
}
function choose(i,maximize=false){
 hideRail();menu.hidden=true;current=last=i;full=maximize;clearTimeout(exitTimer);
 panel.classList.remove('exit','show');panel.classList.toggle('full',full);
 panel.inert=false;panel.innerHTML=samples[i][3];panel.setAttribute('aria-hidden','false');
 void panel.offsetWidth;panel.classList.add('show');layout();
}
function collapse(){
 hideRail();menu.hidden=true;
 if(current!==null){
  current=null;full=false;panel.setAttribute('aria-hidden','true');
  panel.classList.add('exit');panel.classList.remove('show','full');
  panel.inert=true;
  exitTimer=setTimeout(()=>panel.classList.remove('exit'),280);
 }
 layout();
}
function openRail(){
 menu.hidden=true;rail.hidden=false;rail.replaceChildren();
 for(const i of new Set([...pins,last,...all])){
  if(i===null)continue;
  const b=button(rail,samples[i][0],()=>choose(i),icon(i));b.dataset.id=i;
 }
 layout();
}
grid.onclick=()=>{hideRail();mode=2;drawMenu();};
shade.onclick=()=>{hideRail();layout();};
back.onclick=collapse;
function drawMenu(){
 menu.hidden=false;items.replaceChildren();
 tabs.forEach((b,i)=>b.classList.toggle('current',i===mode));
 const list=mode===1?[...pins]:mode===2?all:[...new Set([last,1,0,2])].filter(i=>i!==null);
 for(const i of list){
  const row=document.createElement('div');row.className='entry';
  button(row,samples[i][0],()=>choose(i),icon(i)+samples[i][0]);
  button(row,'Ghim '+samples[i][0],()=>{
    if(pins.has(i))pins.delete(i);
    else{const old=[...pins];pins.clear();pins.add(i);old.forEach(k=>pins.add(k));}
    drawMenu();
  },pins.has(i)?'★':'☆');
  items.append(row);
 }
 if(!list.length)items.innerHTML='<p>Chạm ☆ để ghim ứng dụng.</p>';
 layout();
}
tabs.forEach((b,i)=>b.onclick=()=>{if(i===3){menu.hidden=true;layout();}else{mode=i;drawMenu();}});
function tap(){
 if(!menu.hidden||!rail.hidden){menu.hidden=true;hideRail();layout();}
 else if(current!==null)collapse();
 else openRail();
}
function aim(x,y){
 if(rail.hidden||!drag)return;
 const r=rail.getBoundingClientRect(), box=target.getBoundingClientRect();
 const distance=rail.classList.contains('left')?x-r.left:r.right-x;
 const row=Math.floor((y-r.top)*rail.children.length/r.height);
 if(Math.abs(y-drag.y)>=9)drag.moved=true;
 const inward=(x-(drag.anchor??drag.x))*(rail.classList.contains('left')?1:-1);
 if(inward<10||(distance<=90&&Math.abs(x-drag.lastX)<2&&Math.abs(y-drag.lastY)>4)){drag.dragged=null;drag.anchor=x;}
 else if(inward>18&&!drag.dragged)drag.dragged=drag.selected;
 drag.lastX=x;drag.lastY=y;
 const over=drag.selected && x>=box.left && x<=box.right && y>=box.top && y<=box.bottom && (drag.moved||drag.hold);
 if(over){drag.moved=true;if(drag.dragged)drag.selected=drag.dragged;}
 else if(distance>=-5&&distance<=100&&rail.children[row])drag.selected=rail.children[row];
 const ready=over||(distance>=-5&&distance<=100&&rail.children[row]);
 target.classList.toggle('armed',!!over);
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
function down(e){
 if(!e.isPrimary||e.button!==0||drag)return;
 const fromRail=e.currentTarget===rail;
 const owner=fromRail?rail:launcher;
 owner.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,r:topRatio,dir:'',id:e.pointerId,picking:fromRail,moved:fromRail};
 if(fromRail){aim(e.clientX,e.clientY);return;}
 holdTimer=setTimeout(()=>{
  if(!drag||drag.dir)return;
  drag.hold=drag.picking=true;openRail();aim(drag.x,drag.y);
 },220);
}
function move(e){
 if(!drag||e.pointerId!==drag.id)return;
 if(drag.picking){aim(e.clientX,e.clientY);return;}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.dir&&Math.hypot(dx,dy)<6)return;
 if(!drag.dir)drag.dir=Math.abs(dy)>Math.abs(dx)?'y':'x';
 clearTimeout(holdTimer);
 if(drag.dir==='y'){
  topRatio=Math.max(.11,Math.min(.89,drag.r+dy/stage.clientHeight));layout();
 }else if(current===null&&dx<=-24){
  drag.picking=true;openRail();aim(e.clientX,e.clientY);
 }else if(current!==null){
  stage.classList.add('drag');
  const offset=Math.max(0,Math.min(panel.offsetWidth,dx));
  panel.style.transform='translate('+offset+'px,-50%)';launcher.style.right=(panel.offsetWidth-offset)+'px';
 }
}
function release(e){
 if(!drag||e.pointerId!==drag.id)return;
 clearTimeout(holdTimer);
 const d=drag,dx=e.clientX-d.x;
 if(e.pointerType==='touch'&&e.type==='pointerup')finishedTouch=performance.now();
 if(d.picking&&e.type==='pointerup')aim(e.clientX,e.clientY);
 drag=null;stage.classList.remove('drag');panel.style.transform='';
 if(e.type!=='pointerup'){topRatio=d.r;hideRail();layout();return;}
 if(d.picking){
  const active=rail.querySelector('.active');
  if(d.moved&&active)choose(Number(active.dataset.id),target.classList.contains('armed'));
  else if(d.moved)hideRail();
  else if(active)active.classList.remove('active');
  layout();return;
 }
 if(!d.dir)tap();
 else if(d.dir==='x'&&dx<=-24)openRail();
 else if(d.dir==='x'&&dx>=24)collapse();
 else layout();
}
for(const node of [launcher,rail]){
 node.onpointerdown=down;node.onpointermove=move;
 node.onpointerup=node.onpointercancel=node.onlostpointercapture=release;
 node.oncontextmenu=e=>e.preventDefault();
}
launcher.onclick=e=>{if(!e.detail)tap();};
get('reset').onclick=()=>{topRatio=.60;last=null;pins.clear();[0,1,2].forEach(i=>pins.add(i));collapse();};
window.onresize=layout;layout();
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
