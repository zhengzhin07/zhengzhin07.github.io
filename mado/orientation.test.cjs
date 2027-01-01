// Geometry tests use synthetic UIKit coordinate spaces and exercise readGeometry and box.
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {readFileSync} = require("node:fs");
const source = readFileSync(__dirname + "/tweak.js", "utf8");
const noop = () => {};
const fixedSize = [393, 852];

function pointInSpace(direction, x, y) {
  switch (direction) {
    case 2: return [393-x, 852-y];
    case 3: return [y, 393-x];
    case 4: return [852-y, x];
    default: return [x, y];
  }
}

function pointInFixed(direction, x, y) {
  switch (direction) {
    case 2: return [393-x, 852-y];
    case 3: return [393-y, x];
    case 4: return [y, 852-x];
    default: return [x, y];
  }
}

function object(methods) {
  return {...methods, respondsToSelector_:selector=>selector in methods, call:selector=>methods[selector]()};
}

function simulate(options={}) {
  const config={scene:1, display:1, reported:1, foreground:1, active:1,
    fixedOrigin:[0,0], origin:[0,0], available:true, mode:"Tự động", ...options};
  const boundsFor=(direction,[x,y])=>[x,y,...(direction>2?fixedSize.slice().reverse():fixedSize)];
  const makeSpace=(which,offset)=>object({
    bounds:()=>boundsFor(config[which],offset),
    ...(config.available?{"convertPoint:fromCoordinateSpace:":noop}:{}),
    convertPoint_fromCoordinateSpace_:([x,y])=>{
      if(config.rotating && which==="scene")return [x*.71+y*.71,y*.71-x*.71];
      const rotated=pointInSpace(config[which],x-config.fixedOrigin[0],y-config.fixedOrigin[1]);
      return [rotated[0]+offset[0],rotated[1]+offset[1]];
    }
  });
  const fixed=()=>object({bounds:()=>boundsFor(1,config.fixedOrigin)});
  const screen=object({
    "coordinateSpace":()=>makeSpace("display",[0,0]),
    fixedCoordinateSpace:fixed,
    bounds:()=>boundsFor(config.display,[0,0])
  });
  const scene=object({
    "coordinateSpace":()=>makeSpace("scene",config.origin),
    "effectiveGeometry":()=>object({interfaceOrientation:()=>config.reported}),
    screen:()=>screen,
    isEqual_:other=>other===scene
  });
  const frontScene=object({settings:()=>object({interfaceOrientation:()=>config.foreground})});
  const front=object({bundleIdentifier:()=>"test.app",mainScene:()=>frontScene});
  const uiApp=object({
    "_accessibilityFrontMostApplication":()=>front,
    "activeInterfaceOrientation":()=>config.active
  });
  const context={
    device:{width:393,height:852,system:"26"},pref:()=>config.mode,
    cls:name=>name==="UIStepper"?{}:name==="UIApplication"?{sharedApplication:()=>uiApp}:null,
    hook:noop,log:noop,after:noop,every:noop,onPrefs:noop,onSwitch:noop,
    scene
  };
  vm.runInNewContext(source.replace("  loadState();", `
    globalThis.api={
      apply:()=>readGeometry(scene), box, fromFixed,
      hosted(){sessions.set("test.app",{});},
      snapshot(){return {orientation,quarter,edgeL,edgeR,screen:screen.slice()};}
    };
  `),context);
  return {...context.api,config};
}

function windowModel() {
  return {
    transform:[1,0,0,1,0,0],
    setFrame_([x,y,w,h]){this.size=[w,h];this.center=[x+w/2,y+h/2];},
    setBounds_([,,w,h]){this.size=[w,h];},
    setCenter_(center){this.center=Array.from(center);},
    setTransform_(transform){this.transform=Array.from(transform);},
    localToScene(x,y){
      const [w,h]=this.size;
      const [a,b,c,d]=this.transform;
      return [this.center[0]+a*(x-w/2)+c*(y-h/2),this.center[1]+b*(x-w/2)+d*(y-h/2)];
    }
  };
}
const plain=value=>JSON.parse(JSON.stringify(value));

test("portrait, upside down and both landscapes align window bounds and touch coordinates",()=>{
  for(const display of [1,2,3,4]){
    for(const scene of [1,2,3,4]){
      const modes=["","Dọc","Dọc ngược","Ngang · tai thỏ trái","Ngang · tai thỏ phải"];
      const a=simulate({scene,display,mode:modes[display],origin:[17,9],fixedOrigin:[3,5]});
      assert.equal(a.apply(),true);
      assert.equal(a.snapshot().orientation,display);
      const win=windowModel();
      const frame=[52,35,141,243];
      a.box(win,frame);
      for(const [x,y] of [[0,0],[141,0],[0,243],[141,243],[72,48]]){
        const [sceneX,sceneY]=win.localToScene(x,y);
        const [fx,fy]=pointInFixed(scene,sceneX-17,sceneY-9);
        assert.deepEqual(plain(a.fromFixed([fx+3,fy+5])),[52+x,35+y],`scene ${scene}, display ${display}`);
      }
    }
  }
});

test("an already landscape scene stays upright despite stale portrait metadata",()=>{
  for(const direction of [3,4]){
    const a=simulate({scene:direction});
    assert.equal(a.apply(),true);
    const state=plain(a.snapshot());
    assert.deepEqual(state.screen,[852,393]);
    assert.equal(state.orientation,direction);
    assert.equal(state.quarter,0);
    assert.equal(state.edgeL,direction===3?48:0);
    assert.equal(state.edgeR,direction===4?48:0);
  }
});

test("an app locked sideways uses a relative rotation when UIKit stays portrait",()=>{
  const a=simulate({foreground:3,active:3});
  a.apply();
  const win=windowModel();
  a.box(win,[0,0,852,393]);
  assert.deepEqual(win.size,[852,393]);
  assert.deepEqual(win.center,[196.5,426]);
  assert.deepEqual(win.transform,[0,1,-1,0,0,0]);
  a.hosted();
  a.config.foreground=1;
  a.config.active=1;
  assert.equal(a.apply(),false);
  assert.equal(a.snapshot().orientation,3);
});

test("flipping the game reverses cutout insets and returning upright clears the old transform",()=>{
  const a=simulate({display:3,scene:1});
  const win=windowModel();
  a.apply();
  a.box(win,[53,40,320,250]);
  assert.deepEqual(win.transform,[0,1,-1,0,0,0]);
  a.config.display=4;
  a.apply();
  a.box(win,[53,40,320,250]);
  assert.deepEqual(win.transform,[0,-1,1,0,0,0]);
  assert.equal(a.snapshot().edgeL,0);
  assert.equal(a.snapshot().edgeR,48);
  a.config.display=1;
  a.apply();
  a.box(win,[53,40,320,250]);
  assert.deepEqual(win.transform,[1,0,0,1,0,0]);
  assert.deepEqual(win.center,[213,165]);
});

test("an in-progress rotation keeps the last complete layout",()=>{
  const a=simulate({scene:3,display:3});
  a.apply();
  const before=plain(a.snapshot());
  a.config.scene=4;
  a.config.display=4;
  a.config.rotating=true;
  assert.equal(a.apply(),null);
  assert.deepEqual(plain(a.snapshot()),before);
  a.config.rotating=false;
  assert.equal(a.apply(),true);
  assert.equal(a.snapshot().orientation,4);
});

test("geometry still works when the bridge does not expose point conversion",()=>{
  const a=simulate({available:false,scene:4,display:4,reported:4,foreground:4});
  assert.equal(a.apply(),true);
  assert.equal(a.snapshot().orientation,4);
  assert.equal(a.snapshot().quarter,0);
});

test("landscape coordinate bounds prevent a sideways window without point conversion",()=>{
  const a=simulate({available:false,scene:4,display:4,active:4});
  assert.equal(a.apply(),true);
  assert.equal(a.snapshot().orientation,4);
  assert.equal(a.snapshot().quarter,0);
});
