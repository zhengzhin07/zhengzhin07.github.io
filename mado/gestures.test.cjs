// Run with node gestures.test.cjs. Stub the jinsb bridge, not the gesture logic.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(__dirname + '/tweak.js', 'utf8');
function simulate(left = false) {
  const noop = () => {};
  const context = {
    device: {system:'26', width:390, height:844}, hook:noop, after:noop, every:noop,
    onSwitch:noop, onPrefs:noop, pref:noop, log:noop,
    cls: name => name==='UIStepper' ? {} : null
  };
  // Expose the private controller in this test VM only.
  vm.runInNewContext(source.replace('  loadState();', `
    railOpen=true; railTop=400; railIds=['notes','clock']; railSide=${left};
    setGlow=()=>{};
    highlight=(i,over=false)=>{selection=i;armed=over;};
    chooseApp=(id,external)=>{globalThis.result=[id,external];};
    closeRail=()=>{railOpen=false;};
    globalThis.api={startTracking,trackPoint,endTracking,rememberTab,forgetTab,
      expand(){expanded=true;offsets[0]=[8,12];offsets[1]=[3,6];},
      state(){return {expanded,offsets,railOpen};}};
  `), context);
  return context;
}
for (const left of [false,true]) {
  const edge=left?'left':'right', x=d=>left?d:390-d;
  test(edge+' • horizontal hold and slide picks the first icon',()=>{
    const c=simulate(left);
    c.api.startTracking(x(20),417,'hold');
    c.api.trackPoint(x(40),417);
    c.api.endTracking(false);
    assert.deepEqual(Array.from(c.result||[]),['notes',false]);
  });
  test(edge+' • slow diagonal drop preserves the grabbed icon',()=>{
    const c=simulate(left);
    c.api.startTracking(x(20),417,'rail');
    for(let d=21;d<=100;d++)c.api.trackPoint(x(d),417+(d-20)/2);
    c.api.trackPoint(195,422);
    c.api.endTracking(false);
    assert.deepEqual(Array.from(c.result||[]),['notes',true]);
  });
  test(edge+' • vertical change then drop uses the new icon',()=>{
    const c=simulate(left);
    c.api.startTracking(x(20),417,'rail');
    c.api.trackPoint(x(25),451);
    c.api.trackPoint(195,422);
    c.api.endTracking(false);
    assert.deepEqual(Array.from(c.result||[]),['clock',true]);
  });
}
test('stationary hold leaves the picker open, cancellation never launches',()=>{
  const c=simulate();
  c.api.startTracking(370,417,'hold');
  c.api.trackPoint(368,418);
  c.api.endTracking(false);
  assert.equal(c.api.state().railOpen,true);
  c.api.startTracking(370,417,'rail');
  c.api.trackPoint(195,422);
  c.api.endTracking(true);
  assert.equal(c.api.state().railOpen,false);
  assert.equal(c.result,undefined);
});
test('only removing the last tab resets expanded mode and both positions',()=>{
  const {api}=simulate();
  api.rememberTab('notes'); api.rememberTab('clock'); api.expand();
  api.forgetTab('clock');
  assert.equal(api.state().expanded,true);
  api.forgetTab('notes');
  assert.equal(api.state().expanded,false);
  assert.deepEqual(JSON.parse(JSON.stringify(api.state().offsets)),[[0,0],[0,0]]);
});
