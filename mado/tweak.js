// Mado 1.0 • a dock for native MilkyWay windows, using the jinsb source API.
// Only the window frame and the collapsed title bar change. The real minimize
// button, pan recognizer, resize controls and app lifecycle belong to MilkyWay.
(function () {
  'use strict';
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const rect = r => Array.isArray(r) && r.length===4 && r.every(Number.isFinite);
  const diff = (a,b) => !a || a.some((n,i)=>Math.abs(n-b[i])>0.5);
  function read(o,s) { return o && o.respondsToSelector_(s) ? o.call(s) : null; }
  function flag(k,d) { const x=pref(k); return x==null ? d : !!x; }
  function number(k,d,a,b) {
    const x=Number(pref(k) ?? d);
    return Number.isFinite(x) ? clamp(x,a,b) : d;
  }
  function prefs() {
    return {edge:flag('edge',true),left:flag('left',false),pull:number('pull',30,16,72),
      width:number('tab',46,44,68),initial:flag('initial',true),mint:flag('mint',false)};
  }
  let cfg=prefs(), active=true, records=[], cancel=null, rate=0, lastMessage='';
  function note(s) { if (lastMessage!==s) { lastMessage=s; log('Mado 1.0 · '+s); } }
  function room(host) {
    const b=host.bounds();
    if (!rect(b) || b[2]<180 || b[3]<160) return null;
    const [x,y,w,h]=b, s=read(host,'safeAreaInsets');
    const [t,l,d,r]=rect(s)?s:[0,0,0,0];
    const top=y+clamp(t || (h>w?48:8),8,h/4)+4;
    const bottom=y+h-clamp(d || 22,8,h/4)-4;
    return {x,y,w,h,top,bottom,L:x+Math.min(w/5,Math.max(0,l)),R:x+w-Math.min(w/5,Math.max(0,r))};
  }
  function fit(f,a) {
    let [x,y,w,h]=f;
    // Keep the title bar within reach; the app's own resize handle controls scale.
    return [clamp(x,a.L+4,Math.max(a.L+4,a.R-4-w)),
      clamp(y,a.top,Math.max(a.top,a.bottom-h)),w,h];
  }
  function freeY(y,a,ht,others) {
    const lo=a.top,hi=a.bottom-ht, gap=ht+6;
    y=clamp(y,lo,hi);
    const candidates=[y,lo,hi];
    others.forEach(n=>candidates.push(n-gap,n+gap));
    const free=candidates.filter(n=>n>=lo && n<=hi && others.every(z=>Math.abs(z-n)>=gap-.1));
    if (free.length) return free.sort((u,v)=>Math.abs(y-u)-Math.abs(y-v))[0];
    return null;
  }
  function slot(s,a,y) {
    const ht=cfg.initial?64:48;
    for (const side of [s.side,-s.side]) {
      const others=records.filter(q=>q!==s && q.mini && q.dock && q.side===side)
        .map(q=>q.dock[1]);
      const pos=freeY(y,a,ht,others);
      if (pos!==null) {
        s.side=side;
        return [side<0?a.L:a.R-cfg.width,pos,cfg.width,ht];
      }
    }
    return null; // Both edges full: leave this window as a standard minimized bar.
  }
  function setFrame(v,f) { if (diff(v.frame(),f)) v.setFrame_(f); }
  function setBarWidth(s,w,h) {
    // MW's titleBar has flexible right margin AND flexible width. Temporarily
    // leave its children alone while fitting the bar to the parent.
    const b=s.bar, was=b.autoresizesSubviews();
    try { b.setAutoresizesSubviews_(false); setFrame(b,[0,0,w,h]); }
    finally { b.setAutoresizesSubviews_(was); }
  }
  function tint(r,g,b) { return cls('UIColor').colorWithRed_green_blue_alpha_(r/255,g/255,b/255,1); }
  function label(box,text,size,color,frame) {
    const v=cls('UILabel').alloc().initWithFrame_(frame);
    v.setUserInteractionEnabled_(false); v.setTextAlignment_(1);
    v.setText_(text); v.setTextColor_(color);
    v.setFont_(cls('UIFont').boldSystemFontOfSize_(size));
    box.addSubview_(v);
  }
  function badge(s) {
    const [,,w,h]=s.dock;
    const card=cls('UIView').alloc().initWithFrame_([0,0,w,h]);
    card.setUserInteractionEnabled_(false);
    const bg=cfg.mint?tint(13,60,60):tint(43,34,79);
    const accent=cfg.mint?tint(128,255,214):tint(211,193,255);
    card.setBackgroundColor_(bg);
    const stripe=cls('UIView').alloc().initWithFrame_([s.side===1?3:w-6,(h-22)/2,3,22]);
    stripe.setBackgroundColor_(accent);stripe.setUserInteractionEnabled_(false);
    card.addSubview_(stripe);
    if(cfg.initial){
      const name=String(read(s.win.titleLabel(),'text')||'').trim();
      label(card,(Array.from(name)[0]||'✦').toUpperCase(),17,tint(255,255,255),[0,6,w,26]);
    }
    label(card,s.side===1?'‹':'›',26,accent,[0,cfg.initial?27:6,w,32]);
    whenGone(card,'setHidden:',1);
    s.bar.addSubview_(card);
    return card;
  }
  function removeBadge(s) {
    if (s.card) { s.card.removeFromSuperview(); s.card=null; }
  }
  function restore(s,a,opening) {
    removeBadge(s);
    const m=s.mini;
    if (!m) return;
    const w=s.win, f=w.frame();
    if (!opening) {
      const visible=fit([m.frame[0],m.frame[1],m.frame[2],m.frame[3]],a||m.room);
      setFrame(w,visible);
      setBarWidth(s,m.bar[2],m.bar[3]);
      setFrame(s.button,m.button);
      if(m.grip && s.resize) setFrame(s.resize,m.grip);
    } else {
      // MilkyWay has already restored the saved minimize button and title.
      setBarWidth(s,f[2],m.bar[3]);
      if(m.grip && s.resize) {
        const g=m.grip.slice();
        if(g[0]>m.bar[2]/2) g[0]+=f[2]-m.bar[2];
        setFrame(s.resize,g);
      }
    }
    w.setNeedsLayout();
    s.mini=null; s.dock=null; s.dirty=false;
  }
  function dock(s,a,y) {
    const f=slot(s,a,y);
    if(!f) { restore(s,a,false); s.skip=true; return; }
    if(!s.mini) s.mini={room:a,frame:s.win.frame(),bar:s.bar.frame(),button:s.button.frame(),grip:read(s.resize,'frame')};
    const redraw=!s.card || s.dirty || !s.dock || s.dock[2]!==f[2] || s.dock[3]!==f[3] || s.oldSide!==s.side;
    s.dock=f;
    setFrame(s.win,f);
    setBarWidth(s,f[2],f[3]);
    setFrame(s.button,[0,0,f[2],f[3]]);
    if(redraw) {
      removeBadge(s);
      s.card=badge(s); s.oldSide=s.side;
    }
    s.dirty=false;
    s.last=f;
  }
  function busy(s) {
    for(const view of [s.bar,s.resize]) {
      if(!view) continue;
      const gs=read(view,'gestureRecognizers')||[];
      for(const g of gs) {
        const phase=g.state();
        if (phase===1 || phase===2) return true;
      }
    }
    return false;
  }
  function toggle(s) {
    // Ask the existing minimize control to do its normal work. Never create
    // app scenes, close apps, or read the contents of a hosted window.
    s.button.sendActionsForControlEvents_(64);
    return !!s.win.isOpen();
  }
  function opened(s,a) {
    const f=s.win.frame(), saved=s.openFrame || f;
    const origin=s.dock ? [s.side<0?a.L+9:a.R-f[2]-9, saved[1]] : [saved[0],saved[1]];
    restore(s,a,true);
    const target=fit([...origin,f[2],f[3]],a);
    setFrame(s.win,target);
    s.win.superview().bringSubviewToFront_(s.win);
    s.last=s.openFrame=target; s.pending=0; s.skip=false; s.open=true; s.rotated=false; s.moving=0;
  }
  function visit(s,a,now) {
    const w=s.win, f=w.frame(), open=!!w.isOpen();
    if(!rect(f) || f[2]<=0 || f[3]<=0) return;
    if(open && !s.open) { opened(s,a); return; }
    if(!open && s.open) {
      s.open=false; s.pending=now+230; s.skip=false;
      s.side=cfg.left?-1:1;
      s.last=f;
    }
    if(!open && (s.skip || now<s.pending)) return;
    const changed=diff(s.last,f);
    const key=[a.L,a.R,a.top,a.bottom].join('/');
    const movedScreen=s.bounds!==key;
    s.bounds=key;
    if(movedScreen && s.last) s.rotated=true;
    if(!changed && !s.dirty && !movedScreen && !s.moving && (open || s.dock)) return;
    if(changed) { s.last=f; s.moving=now; }
    if(s.moving && (now-s.moving<90 || busy(s))) return;
    s.moving=0;
    if(open) {
      const overshoot=Math.min(32,Math.max(16,f[2]*.12));
      // A resize, initial placement or screen rotation is not a docking gesture.
      const last=s.openFrame;
      const moved=last && Math.abs(f[0]-last[0])>8 && Math.abs(f[2]-last[2])<2 && Math.abs(f[3]-last[3])<2;
      const side=f[0]<a.L-overshoot?-1:f[0]+f[2]>a.R+overshoot?1:0;
      const safe=fit(f,a);
      if (cfg.edge && side && moved && !s.rotated && f[2]<a.R-a.L) {
        if(!toggle(s)) {
          s.open=false; s.side=side; s.pending=now+230; s.last=w.frame();
          return;
        }
      }
      s.openFrame=s.last=safe; s.rotated=false;
      setFrame(w,safe); s.dirty=false;
    } else {
      const pulled=s.dock && s.side*(s.dock[0]-f[0])>=cfg.pull;
      if(pulled && !movedScreen && !s.rotated && toggle(s)) { opened(s,a); return; }
      const y=s.dock?f[1]:(s.openFrame?s.openFrame[1]+Math.min(100,s.openFrame[3]*.26):f[1]);
      s.rotated=false; dock(s,a,y);
    }
  }
  function attach(w) {
    if(!['isOpen','titleBar','minButton','titleLabel'].every(k=>w.respondsToSelector_(k))) return null;
    const bar=w.titleBar(), button=w.minButton();
    if(!bar || !button || !button.respondsToSelector_('sendActionsForControlEvents:')) return null;
    return {win:w,bar,button,resize:read(w,'sizeChanger'),open:true,dirty:true,side:cfg.left?-1:1};
  }
  function clear() {
    for(const s of records) try { restore(s,null,!!s.win.isOpen()); } catch(_) {}
    records=[];
  }
  function schedule(seconds) {
    if(rate===seconds) return;
    if(typeof cancel==='function') cancel();
    rate=seconds; cancel=seconds?every(seconds,tick):null;
  }
  function tick() {
    if(!active) return;
    try {
      const type=cls('MWPassthroughWindow');
      const host=read(type,'sharedInstance');
      if(!host) { if(records.length) clear(); note('Đang chờ cửa sổ MilkyWay'); schedule(.8); return; }
      const holder=read(type,'contentHolder')||host;
      if(read(host,'isHidden')) { schedule(.6); return; }
      const a=room(holder);
      if(!a) return;
      const kind=cls('MWWindowView');
      if(!kind) { schedule(.8); return; }
      const windows=(holder.subviews()||[]).filter(v=>v.isKindOfClass_(kind));
      const old=records; records=[];
      for(const w of windows) {
        const s=old.find(r=>w.isEqual_(r.win)) || attach(w);
        if(s) records.push(s);
      }
      for(const r of old) if(!records.includes(r)) restore(r,a,!!r.win.isOpen());
      const now=Date.now();
      for(const s of records) {
        try { visit(s,a,now); }
        catch(e) { restore(s,a,!!s.win.isOpen()); s.skip=true; note('Không áp dụng được giao diện · '+String(e)); }
      }
      if(!records.length) note('Đang chờ cửa sổ MilkyWay');
      else if(!records.some(s=>s.skip)) note('Sẵn sàng');
      schedule(records.length ? .12 : .8);
    } catch(e) { clear(); note('Tạm dừng · '+String(e)); schedule(1.5); }
  }
  onPrefs(()=>{ cfg=prefs(); for(const s of records) {s.dirty=true;s.skip=false;} if(active) tick(); });
  onSwitch(on=>{ active=!!on; if(!active) { schedule(0); clear(); } else tick(); });
  tick();
})();
