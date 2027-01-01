// Browser-only interaction demo. Does not execute device code or launch apps.
const get=id=>document.getElementById(id);
const stage=get('stage'), launcher=get('launcher'), menu=get('switcher'), hint=get('hint');
const items=get('items'),tabs=[...document.querySelectorAll('.tabs button')];
const samples=[
  ['Ghi chú','Hẹn chiều nay','✓   Sạc máy ảnh','○   Mua hai ly matcha','○   Ngắm hoàng hôn'],
  ['Tin nhắn','Hana','Mình đến hồ rồi ☀','Chờ tớ năm phút nha!','Hẹn gặp ở cổng gỗ.'],
  ['Lịch','Thứ Sáu, 1 tháng 1','16:30  •  Hẹn Hana','17:15  •  Chụp ảnh','18:00  •  Về nhà']
];
const windows=new Map(),stars=new Set([0]);
const clamp=(x,max)=>Math.max(0,Math.min(x,max));
let hide=false,front=2,current=0,hold=0,long=false;
function button(host,title,aria,fn,c=''){
 const b=document.createElement('button');b.className=c;b.textContent=title;b.setAttribute('aria-label',aria);b.onclick=fn;host.append(b);return b;
}
function visible(on){
 hide=!on;
 windows.forEach(w=>w.el.hidden=hide);
 launcher.classList.toggle('dim',hide);
 get('count').textContent=windows.size||'';
 hint.textContent=hide?'Chạm nút cạnh để hiện lại các cửa sổ.':windows.size?'Bấm ＋ để mở thêm hoặc kéo thanh trên ra cạnh.':'Chạm nút cạnh để chọn ứng dụng.';
}
function paint(w){
 const width=w.side?46:w.mini?148:w.width, height=w.mini?36:w.height;
 if(w.side)w.x=w.side<0?0:stage.clientWidth-width;
 w.x=clamp(w.x,stage.clientWidth-width);w.y=clamp(w.y,stage.clientHeight-height);
 w.el.classList.toggle('mini',w.mini);w.el.classList.toggle('dock',!!w.side);
 w.title.textContent=w.side?samples[w.id][0][0]:samples[w.id][0];
 w.min.textContent=w.mini?'↗':'−';
 w.min.setAttribute('aria-label',w.mini?'Mở lại':'Thu nhỏ');
 w.star.textContent=stars.has(w.id)?'★':'☆';w.star.setAttribute('aria-pressed',stars.has(w.id));
 Object.assign(w.el.style,{left:w.x+'px',top:w.y+'px',width:width+'px',height:height+'px'});
}
function toggle(w,side=0){
 if(!w.mini){w.old=[w.x,w.y];w.mini=true;w.side=side;}
 else{[w.x,w.y]=w.old;w.side=0;w.mini=false;}
 paint(w);
}
function drag(w,area,resize){
 let start;
 area.onpointerdown=e=>{
  if(!e.isPrimary||(!resize&&e.target.closest('button')))return;
  start=[e.clientX,e.clientY,w.x,w.y,w.width,w.height];area.setPointerCapture(e.pointerId);w.el.classList.add('drag');
 };
 area.onpointermove=e=>{
  if(!start)return;
  const [x,y,a,b,width,height]=start,dx=e.clientX-x,dy=e.clientY-y;
  if(resize){w.width=Math.max(178,Math.min(width+dx,stage.clientWidth-a));w.height=Math.max(125,Math.min(height+dy,stage.clientHeight-b));paint(w);}
  else{w.el.style.left=(a+dx)+'px';w.el.style.top=(b+dy)+'px';}
 };
 function end(e){
  if(!start)return;
  const [x,y,a,b]=start;start=null;w.el.classList.remove('drag');
  if(resize||e.type!=='pointerup'){paint(w);return;}
  const dx=e.clientX-x,dy=e.clientY-y;
  if(w.mini && (Math.hypot(dx,dy)<6 || -w.side*dx>=30)){toggle(w);return;}
  const side=a+dx<-24?-1:a+dx+w.el.offsetWidth>stage.clientWidth+24?1:0;
  if(side&&!w.mini)toggle(w,side);
  else if(side)w.side=side;
  w.x=a+dx;w.y=b+dy;paint(w);
 }
 area.onpointerup=end;area.onpointercancel=end;area.onlostpointercapture=end;
}
function favorite(id){
 if(stars.has(id))stars.delete(id);else stars.add(id);
 if(windows.has(id))paint(windows.get(id));
 if(!menu.hidden)drawMenu();
}
function raise(w){w.el.style.zIndex=++front;if(front>250){front=2;[...windows.values()].sort((a,b)=>+a.el.style.zIndex- +b.el.style.zIndex).forEach(a=>a.el.style.zIndex=++front);}}
function show(id){
 menu.hidden=true;
 if(windows.has(id)){const w=windows.get(id);if(w.mini)toggle(w);raise(w);visible(true);return;}
 const root=document.createElement('div'),bar=document.createElement('div'),content=document.createElement('section');
 const n=windows.size, w={id,el:root,x:Math.round(stage.clientWidth*.09)+n*38,y:Math.round((stage.clientHeight-182)/2)+n*26+5,width:202,height:182,mini:false,side:0};
 root.className='win';bar.className='bar';root.dataset.sample=id;root.onpointerdown=()=>raise(w);
 w.star=button(bar,'☆','Ghim',()=>favorite(id),'star');
 button(bar,'+','Mở thêm',openMenu,'add');
 w.title=document.createElement('strong');bar.append(w.title);
 w.min=button(bar,'−','Thu nhỏ',()=>toggle(w));
 button(bar,'×','Đóng cửa sổ',()=>{windows.delete(id);root.remove();visible(true);});
 for(const [i,str] of samples[id].slice(1).entries()){
  const node=document.createElement(i?'p':'b');node.textContent=str;content.append(node);
 }
 root.append(bar,content);
 const grip=button(root,'◢','Kéo đổi cỡ',null,'resize');
 drag(w,bar,false);drag(w,grip,true);
 stage.append(root);windows.set(id,w);raise(w);paint(w);visible(true);
}
function drawMenu(){
 tabs.forEach((b,i)=>b.classList.toggle('current',current===i));items.replaceChildren();
 const ids=current===1?[...stars]:current===0?[...new Set([...windows.keys(),1,0,2])]:[0,2,1];
 for(const id of ids){
  const row=document.createElement('div');row.className='entry';
  button(row,(windows.has(id)?'●  ':'＋  ')+samples[id][0],samples[id][0],()=>show(id));
  button(row,stars.has(id)?'★':'☆','Ghim '+samples[id][0],()=>favorite(id));items.append(row);
 }
 if(!ids.length)items.innerHTML='<p>Nhấn ☆ để ghim ứng dụng.</p>';
}
function openMenu(){menu.hidden=false;current=0;drawMenu();}
tabs.forEach((b,i)=>b.onclick=()=>{if(i===3)menu.hidden=true;else{current=i;drawMenu();}});
launcher.onpointerdown=()=>{long=false;hold=setTimeout(()=>{long=true;openMenu();},320);};
launcher.onpointerup=launcher.onpointercancel=launcher.onpointerleave=()=>clearTimeout(hold);
launcher.oncontextmenu=e=>e.preventDefault();
launcher.onclick=()=>{if(long){long=false;return;}if(!menu.hidden)menu.hidden=true;else if(!windows.size)openMenu();else visible(hide);};
get('reset').onclick=()=>{windows.forEach(w=>w.el.remove());windows.clear();stars.clear();stars.add(0);show(0);};
window.onresize=()=>windows.forEach(paint);show(0);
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
