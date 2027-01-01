// Web preview. Supply one simulated MilkyWay window to the real layout script.
const get=id=>document.getElementById(id);
const pane=get('pane'), stage=get('stage'), hint=get('hint'), tab=get('tab');
let gesture=null, timer=0, change;
class View {
  constructor(f) {this.f=f;this.children=[];}
  respondsToSelector_(s){return typeof this[s.replaceAll(':','_')]==='function';}
  call(s){return this[s]();}
  frame(){return this.f.slice();}
  setFrame_(f){this.f=Array.from(f);}
  isEqual_(o){return this===o;}
  isKindOfClass_(t){return this instanceof t;}
  autoresizesSubviews(){return true;}
  setAutoresizesSubviews_(){} setNeedsLayout(){} setText_(){} setTextColor_(){}
  setTextAlignment_(){} setUserInteractionEnabled_(){} setBackgroundColor_(){} setFont_(){}
  gestureRecognizers(){return [{state:()=>gesture?2:0}];}
  addSubview_(v){v.parent=this;this.children.push(v);}
  removeFromSuperview(){this.parent.children=this.parent.children.filter(x=>x!==this);}
  subviews(){return this.children;}
  superview(){return this.parent;}
  bringSubviewToFront_(){}
}
const host=new View();
host.bounds=()=>[0,0,stage.clientWidth,stage.clientHeight];
host.safeAreaInsets=()=>[10,0,10,0];
class MW extends View {
  constructor(){
    super();
    this.bar=new View([0,0,194,36]);
    this.button=new View([0,0,44,36]);
    this.button.sendActionsForControlEvents_=()=>{
      if(this.open){
        this.old=this.frame();this.open=false;
        this.button.f=[0,0,100,24];
        this.f=[...this.f.slice(0,2),100,24];
      }else{
        this.open=true;this.button.f=[0,0,44,36];
        this.setFrame_(this.old);
      }
    };
    this.reset();
  }
  reset(){
    this.open=true;this.button.f=[0,0,44,36];
    this.setFrame_([Math.max(12,Math.round(stage.clientWidth*.11)),Math.round((stage.clientHeight-174)/2)+8,194,174]);
  }
  titleBar(){return this.bar;}
  titleLabel(){return {respondsToSelector_:()=>true,call:()=>'Ghi chú'};}
  minButton(){return this.button;}
  isOpen(){return this.open;}
  setFrame_(f){
    super.setFrame_(f);
    const [x,y,w,h]=f;
    pane.classList.toggle('mini',!this.open);
    pane.classList.toggle('left',!this.open && x<stage.clientWidth/2);
    tab.querySelector('span').textContent=x<stage.clientWidth/2?'›':'‹';
    hint.textContent=this.open?'Kéo thanh Ghi chú ra mép hoặc bấm nút vàng để thử.':'Chạm chữ G hoặc kéo thẻ vào giữa để mở lại.';
    Object.assign(pane.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  }
}
const w=new MW();host.addSubview_(w);
const factory={alloc:()=>({initWithFrame_:f=>new View(f)})};
const mwType=new View();mwType.sharedInstance=()=>host;mwType.contentHolder=()=>host;
const types={MWWindowView:MW,MWPassthroughWindow:mwType,UIView:factory,UILabel:factory,UIFont:{boldSystemFontOfSize_:Number},UIColor:{colorWithRed_green_blue_alpha_:()=>null}};
function cls(k){return types[k];}
function pref(){return null;}
function every(t,fn){timer=setInterval(fn,t*1000);return ()=>clearInterval(timer);}
function onPrefs(){}
function onSwitch(f){change=f;}
function whenGone(){}
function log(t){if(t.includes('· Tạm dừng')||t.includes('Không áp dụng'))console.error(t);}
function toggle(){w.button.sendActionsForControlEvents_(64);}
get('min').onclick=toggle;
get('reset').onclick=()=>{change(false);w.reset();change(true);};
function start(e){
  if(gesture || e.target.closest('#min')|| !e.isPrimary) return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,f:w.frame(),moved:false};
  pane.classList.add('drag');e.currentTarget.setPointerCapture(e.pointerId);
}
let blockTap=false;
function end(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  if(e.type==='pointercancel') w.setFrame_(gesture.f);
  blockTap=gesture.moved;gesture=null;pane.classList.remove('drag');
}
for(const area of [get('bar'),tab]){
  area.onpointerdown=start;
  area.onpointermove=e=>{
    if(!gesture||e.pointerId!==gesture.id)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(Math.hypot(dx,dy)<5&&!gesture.moved)return;
    gesture.moved=true;const [x,y,width,height]=gesture.f;
    w.setFrame_([x+dx,y+dy,width,height]);
  };
  area.onpointerup=end;area.onpointercancel=end;area.onlostpointercapture=end;
}
tab.onclick=e=>{if(!blockTap||!e.detail)toggle();blockTap=false;};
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
