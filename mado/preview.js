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
];
const pins=new Set([0,1,2]);
let current=null,last=null,mode=2,drag=null,holdTimer,exitTimer,ignoreClick=false,topRatio=.5;
function button(host,label,cb,html){
 const b=document.createElement('button');b.setAttribute('aria-label',label);b.innerHTML=html;b.onclick=cb;host.append(b);return b;
}
function icon(i){
 const [,bg,paths]=samples[i];
 return '<svg class="appicon" viewBox="0 0 40 40" aria-hidden="true"><rect fill="'+bg+'" width="40" height="40"/>'+paths+'</svg>';
}
function layout(){
 const pw=panel.offsetWidth, sw=stage.clientWidth, sh=stage.clientHeight;
 const y=Math.max(49,Math.min(sh-45,sh*topRatio));
 launcher.style.top=y+'px';
 launcher.style.right=(current===null?0:pw+6)+'px';
 launcher.querySelector('span').textContent=current===null?'‹':'›';
 get('guide').hidden=current!==null || !rail.hidden || !menu.hidden;
 if(!rail.hidden){
  rail.style.right=(current===null?48:Math.max(8,pw-rail.offsetWidth))+'px';
  const half=rail.offsetHeight/2+6;
  rail.style.top=Math.max(half,Math.min(sh-half,y))+'px';
 }
 hint.textContent=!menu.hidden?'Chạm ☆ để ghim app lên đầu dải.':!rail.hidden?'Chọn một icon để mở ứng dụng mẫu.':current===null?'Kéo nút bên phải sang trái để thử.':'Giữ tay nắm để đổi app. Vuốt ra cạnh để cất.';
}
function choose(i){
 rail.hidden=menu.hidden=true;current=last=i;clearTimeout(exitTimer);
 panel.classList.remove('exit','show');panel.innerHTML=samples[i][3];
 panel.setAttribute('aria-hidden','false');
 void panel.offsetWidth;panel.classList.add('show');layout();
}
function collapse(){
 menu.hidden=rail.hidden=true;
 if(current!==null){
  current=null;panel.setAttribute('aria-hidden','true');
  panel.classList.add('exit');panel.classList.remove('show');
  exitTimer=setTimeout(()=>panel.classList.remove('exit'),260);
 }
 layout();
}
function openRail(){
 menu.hidden=true;rail.hidden=false;rail.replaceChildren();
 const ids=new Set([...pins,last,0,1,2,3]);
 for(const i of ids){
  if(i===null)continue;
  const b=button(rail,samples[i][0],()=>choose(i),icon(i));
  if(current===i)b.classList.add('live');
 }
 button(rail,'Thêm ứng dụng',()=>{rail.hidden=true;mode=2;drawMenu();},'•••');layout();
}
function drawMenu(){
 menu.hidden=false;items.replaceChildren();
 tabs.forEach((b,i)=>b.classList.toggle('current',i===mode));
 const list=mode===1?[...pins]:mode===2?[0,3,2,1]:[...new Set([last,1,0,2])].filter(i=>i!==null);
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
 if(!menu.hidden || !rail.hidden){menu.hidden=rail.hidden=true;layout();}
 else if(current!==null)collapse();
 else openRail();
}
launcher.onpointerdown=e=>{
 if(!e.isPrimary)return;
 launcher.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,r:topRatio,dir:''};ignoreClick=false;
 holdTimer=setTimeout(()=>{if(drag&&!drag.dir){ignoreClick=true;drag=null;openRail();}},310);
};
launcher.onpointermove=e=>{
 if(!drag)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.dir && Math.hypot(dx,dy)<6)return;
 if(!drag.dir)drag.dir=Math.abs(dy)>Math.abs(dx)?'y':'x';
 clearTimeout(holdTimer);ignoreClick=true;
 stage.classList.add('drag');
 if(drag.dir==='y'){topRatio=Math.max(.14,Math.min(.86,drag.r+dy/stage.clientHeight));layout();}
 else if(current!==null && rail.hidden && menu.hidden){
  const move=Math.max(0,Math.min(panel.offsetWidth+6,dx));
  panel.style.transform='translate('+move+'px,-50%)';launcher.style.right=(panel.offsetWidth+6-move)+'px';
 }
};
function release(e){
 clearTimeout(holdTimer);if(!drag)return;
 const d=drag;drag=null;const dx=e.clientX-d.x;
 stage.classList.remove('drag');panel.style.transform='';
 if(e.type!=='pointerup'){topRatio=d.r;layout();return;}
 if(d.dir==='x' && dx<=-24)openRail();
 else if(d.dir==='x' && dx>=24){if(!rail.hidden || !menu.hidden)tap();else collapse();}
 else layout();
}
launcher.onpointerup=launcher.onpointercancel=launcher.onlostpointercapture=release;
launcher.oncontextmenu=e=>e.preventDefault();
launcher.onclick=e=>{if(!ignoreClick||!e.detail)tap();ignoreClick=false;};
get('reset').onclick=()=>{topRatio=.5;last=null;pins.clear();[0,1,2].forEach(i=>pins.add(i));collapse();};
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
