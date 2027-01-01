const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/phone-settings.js','utf8');

test('phone settings mount only on a visible host dialog, and detach on desktop', () => {
  const panel = {isConnected:false};
  const phone = {matches:true};
  let hidden = true, host = true;
  const context = {
    panel, phone, isHost:() => host,
    modal:{classList:{contains:() => hidden}},
    mount:() => { panel.isConnected = true; },
    unmount:() => { panel.isConnected = false; }
  };
  const start = source.indexOf('function syncPanel()');
  const sync = vm.runInNewContext(source.slice(start,source.indexOf("panel.addEventListener('keydown'",start))+'\nsyncPanel',context);
  sync();
  assert.equal(panel.isConnected,false);
  hidden = false;
  sync();
  assert.equal(panel.isConnected,true);
  phone.matches = false;
  sync();
  assert.equal(panel.isConnected,false);
  phone.matches = true;
  host = false;
  sync();
  assert.equal(panel.isConnected,false);
});

function settingsFixture() {
  const initial = {name:'Cinema', limit:0, locked:true, muted:false, title:'', date:'', buffer:'smart', control:'ask'};
  const draft = {buffer:'smart',control:'ask',duration:'10'};
  const fields = {
    saveAll:{}, setName:{value:'Cinema'}, setLimit:{value:''}, setPass:{value:''},
    setLock:{checked:true}, setMute:{checked:false}, movieTitle:{value:''}, movieDate:{value:'',validity:{}}
  };
  const sent = [], errors = [];
  const socket = {connected:true,emit:(...args) => sent.push(args)};
  const start = source.indexOf("field('saveAll').onclick =");
  vm.runInNewContext(source.slice(start,source.indexOf('\n};',start)+3),{
    field:id => fields[id], socket, initial, draft,
    isHost:() => true, serverNow:Date.now, close:() => {}, toast:() => {},
    invalid:(page,id) => errors.push(id)
  });
  return {fields,sent,errors,socket,save:fields.saveAll.onclick};
}

test('editing a room name preserves the active remote and the existing lock', () => {
  const {fields,sent,save} = settingsFixture();
  fields.setName.value = 'Friday';
  save();
  assert.deepEqual(sent,[['set-room-name','Friday']]);
});

test('invalid or disconnected settings do not send partial room changes', () => {
  const {fields,sent,errors,socket,save} = settingsFixture();
  fields.setMute.checked = true;
  fields.setLimit.value = '1';
  save();
  fields.setLimit.value = '8';
  fields.movieDate.value = new Date(Date.now()+15*86400000).toISOString();
  save();
  assert.deepEqual(errors,['setLimit','movieDate']);
  fields.movieDate.value = '';
  socket.connected = false;
  save();
  assert.deepEqual(sent,[]);
  socket.connected = true;
  save();
  assert.deepEqual(sent,[['set-max',8],['set-chat-muted',true]]);
});
