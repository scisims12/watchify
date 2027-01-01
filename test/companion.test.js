const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function harness(saved = {}, {mobile=false, mediaAction=true} = {}) {
  const visibility = new Set();
  const store = new Map(Object.entries(saved)), actions = {}, notices = [], toasts = [], timers = new Map();
  let timerId = 0, pipCalls = 0, playCalls = 0, room = 'MOVIE1', opened = 0;
  function element() {
    return { children: [], textContent: '', attributes: {}, append(...els) { for (const e of els) { e.parent = this; this.children.push(e); } },
      remove() { if (this.parent) this.parent.children = this.parent.children.filter(e => e !== this); },
      setAttribute(k, v) { this.attributes[k] = v; }, addEventListener() {}, removeEventListener() {} };
  }
  const overlay = element(), autoToggle = element(), notifyButton = element();
  const el = { paused: false, autoPictureInPicture: false, addEventListener() {}, removeEventListener() {},
    async requestPictureInPicture() { pipCalls++; context.document.pictureInPictureElement = el; },
    play() { playCalls++; } };
  const reg = { active: true, showNotification: async (title, data) => notices.push({ title, ...data }),
    getNotifications: async () => [] };
  let permissionRequests = 0;
  class Notification { static permission = 'granted'; static async requestPermission() { permissionRequests++; return this.permission; } }
  const context = vm.createContext({
    console, URL, Notification, isSecureContext: true,
    localStorage: { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) },
    navigator: { userAgentData:{ mobile }, mediaSession: { setActionHandler(k,v) {
        if (!mediaAction) throw Error('Unsupported action');
        actions[k]=v;
      } },
      serviceWorker: { register: async () => reg, addEventListener() {} } },
    document: { hidden: false, hasFocus: () => true, pictureInPictureEnabled: true, createElement: element,
      addEventListener(k,fn) { if(k==='visibilitychange') visibility.add(fn); },
      removeEventListener(k,fn) { if(k==='visibilitychange') visibility.delete(fn); },
      async exitPictureInPicture() { this.pictureInPictureElement = null; } },
    location: { origin: 'https://watchify.test', pathname: '/' }, addEventListener() {}, focus() {},
    setTimeout: fn => { timers.set(++timerId, fn); return timerId; }, clearTimeout: id => timers.delete(id)
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/companion.js'), 'utf8'), context);
  const api = context.WatchifyCompanion.create({ getPlayer: () => ({ el }), getRoom: () => room,
    toast: s => toasts.push(s), openChat: () => opened++, overlay, autoToggle, notifyButton });
  api.setPlayer({ el });
  return { api, context, el, actions, store, notices, toasts, overlay, autoToggle, notifyButton, reg, timers,
    async hide(hidden = true) {
      context.document.hidden = hidden;
      await Promise.all([...visibility].map(fn => fn()));
    },
    setRoom(v) { room = v; }, pipCalls: () => pipCalls, playCalls: () => playCalls,
    opened: () => opened, requests: () => permissionRequests };
}

test('automatic mini-player defaults on, enters once and never toggles an existing window off', async () => {
  const h = harness();
  assert.equal(h.autoToggle.checked, true);
  await h.actions.enterpictureinpicture();
  await h.actions.enterpictureinpicture();
  assert.equal(h.pipCalls(), 1);
  assert.equal(h.context.document.pictureInPictureElement, h.el);
  assert.equal(h.playCalls(), 0);
});

test('auto mini-player respects paused video, inactive room and saved opt-out', async () => {
  const h = harness({ 'wp-auto-pip': '0' });
  await h.actions.enterpictureinpicture(); assert.equal(h.pipCalls(), 0);
  h.autoToggle.checked = true; h.autoToggle.onchange();
  assert.equal(h.store.get('wp-auto-pip'), '1');
  h.el.paused = true; await h.actions.enterpictureinpicture();
  h.el.paused = false; h.setRoom(''); await h.actions.enterpictureinpicture();
  assert.equal(h.pipCalls(), 0);
});

test('manual mini-player supports Safari presentation mode and exits without pausing', async () => {
  const h = harness();
  h.context.document.pictureInPictureEnabled = false;
  h.el.webkitSupportsPresentationMode = mode => mode === 'picture-in-picture';
  h.el.webkitSetPresentationMode = mode => h.el.webkitPresentationMode = mode;
  await h.api.miniPlayer(); assert.equal(h.el.webkitPresentationMode, 'picture-in-picture');
  await h.api.miniPlayer(); assert.equal(h.el.webkitPresentationMode, 'inline');
  assert.equal(h.playCalls(), 0);
});

test('failed PiP requests give feedback without rejecting or changing playback', async () => {
  const h = harness();
  h.el.requestPictureInPicture = async () => { throw Error('Denied'); };
  await h.api.miniPlayer();
  assert.match(h.toasts[0], /could not open/);
  assert.equal(h.playCalls(), 0);
});

test('incoming chat previews are text-only, capped, clickable and exclude own/system messages', async () => {
  const h = harness();
  await h.api.alertMessage({ system: true, msg: 'system' });
  await h.api.alertMessage({ mine: true, msg: 'mine' });
  assert.equal(h.overlay.children.length, 0);
  for (let i = 0; i < 5; i++) await h.api.alertMessage({ name: '<b>Friend</b>', msg: '<img onerror=bad>' });
  assert.equal(h.overlay.children.length, 3);
  assert.equal(h.timers.size, 3);
  const card = h.overlay.children[0];
  assert.equal(card.children[1].textContent, '<img onerror=bad>');
  card.onclick(); assert.equal(h.opened(), 1);
  assert.equal(h.overlay.children.length, 2);
  assert.equal(h.requests(), 0);
});

test('background system alerts require opt-in and use the room link', async () => {
  const h = harness();
  h.context.document.hidden = true;
  await h.api.alertMessage({ name: 'Friend', msg: 'Hello' });
  assert.equal(h.notices.length, 0);
  await h.notifyButton.onclick();
  await h.api.alertMessage({ name: 'Friend', msg: 'Hello' });
  assert.equal(h.requests(), 1);
  assert.equal(h.notices.length, 1);
  assert.equal(h.notices[0].data.url, 'https://watchify.test/#MOVIE1');
  assert.equal(h.notices[0].tag, 'watchify-chat-MOVIE1');
  h.context.document.hidden = false;
  await h.api.alertMessage({ name: 'Friend', msg: 'Visible' });
  assert.equal(h.notices.length, 1);
});

test('denied notifications preserve fullscreen previews and do not retry permission automatically', async () => {
  const h = harness();
  h.context.Notification.permission = 'denied';
  await h.notifyButton.onclick();
  h.context.document.hidden = true;
  await h.api.alertMessage({ name: 'Friend', msg: 'Hello' });
  assert.equal(h.overlay.children.length, 1);
  assert.equal(h.notices.length, 0);
  assert.equal(h.requests(), 1);
});

test('ending a room cancels a notification awaiting worker registration', async () => {
  const h = harness({ 'wp-chat-alerts': '1' });
  let release;
  h.context.navigator.serviceWorker.register = () => new Promise(resolve => { release = resolve; });
  h.context.document.hidden = true;
  const pending = h.api.alertMessage({ name: 'Friend', msg: 'Hello' });
  h.setRoom(''); h.api.reset();
  release(h.reg); await pending;
  assert.equal(h.notices.length, 0);
  assert.equal(h.overlay.children.length, 0);
});

test('notification click focuses the matching room without reloading and rejects external URLs', async () => {
  const handlers = {}, calls = [];
  const context = vm.createContext({ URL, self: {
    location: { origin: 'https://watchify.test' }, addEventListener: (e, fn) => handlers[e] = fn,
    clients: { matchAll: async () => [{ url: 'https://watchify.test/#MOVIE1',
      focus: async () => calls.push('focus'), postMessage: data => calls.push(data.type) }],
      openWindow: async () => calls.push('open') }
  } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/notifications-sw.js'), 'utf8'), context);
  for (const url of ['https://watchify.test/#MOVIE1', 'https://evil.test/#MOVIE1']) {
    let pending;
    handlers.notificationclick({ notification: { close() {}, data: { url } }, waitUntil: p => pending = p });
    await pending;
  }
  assert.deepEqual(calls, ['focus', 'watchify-open-chat']);
});


test('mobile Home and desktop tab fallback restore only an automatically opened video', async () => {
  for (const browser of [{mobile:true}, {mediaAction:false}]) {
    const h = harness({},browser);
    await h.hide();
    assert.equal(h.context.document.pictureInPictureElement,h.el);
    await h.hide(false);
    assert.equal(h.context.document.pictureInPictureElement,null);
    await h.api.miniPlayer();
    await h.hide();
    await h.hide(false);
    assert.equal(h.context.document.pictureInPictureElement,h.el);
    assert.equal(h.pipCalls(),2);
    assert.equal(h.playCalls(),0);
  }
});

test('desktop native action takes precedence over page visibility', async () => {
  const h = harness();
  await h.hide();
  assert.equal(h.pipCalls(),0);
  await h.actions.enterpictureinpicture();
  assert.equal(h.pipCalls(),1);
});

test('background requests respect opt-out, pause, ended media, other PiP and disposal', async () => {
  const h = harness({'wp-auto-pip':'0'},{mobile:true});
  await h.hide();
  h.autoToggle.checked=true; h.autoToggle.onchange();
  h.el.paused=true; await h.hide();
  h.el.paused=false; h.el.ended=true; await h.hide();
  h.el.ended=false; h.context.document.pictureInPictureElement={}; await h.hide();
  h.context.document.pictureInPictureElement=null;
  h.api.dispose(); await h.hide();
  assert.equal(h.pipCalls(),0);
  assert.equal(h.el.autoPictureInPicture,false);
  assert.equal(h.playCalls(),0);
});

test('a rapid return during a background request does not leave a floating window', async () => {
  const h = harness({},{mobile:true});
  let resolve, requests=0;
  h.el.requestPictureInPicture=async () => {
    requests++;
    await new Promise(done => { resolve=done; });
    h.context.document.pictureInPictureElement=h.el;
  };
  const pending=h.hide();
  await h.actions.enterpictureinpicture();
  await h.hide(false);
  resolve();
  await pending;
  assert.equal(requests,1);
  assert.equal(h.context.document.pictureInPictureElement,null);
});

test('denied automatic PiP stays silent and the outer button remains usable', async () => {
  const h = harness({},{mobile:true});
  const request=h.el.requestPictureInPicture;
  h.el.requestPictureInPicture=async () => { throw Error('NotAllowedError'); };
  await h.hide();
  await h.hide(false);
  assert.deepEqual(h.toasts,[]);
  h.el.requestPictureInPicture=request;
  await h.api.miniPlayer();
  assert.equal(h.pipCalls(),1);
  assert.equal(h.playCalls(),0);
});

test('mobile alerts hide message text by default and keep an explicit preview choice', async () => {
  for (const [preference, expected] of [[undefined,'New message in your watch party'],['0','Hello'],['1','New message in your watch party']]) {
    const h = harness({'wp-hide-alert-text':preference});
    h.context.matchMedia = query => ({matches:query === '(max-width:860px)'});
    h.context.document.hidden = true;
    await h.api.alertMessage({name:'Guest',msg:'Hello'});
    assert.equal(h.requests(),0);
    assert.equal(h.notices.length,0);
    await h.notifyButton.onclick();
    await h.api.alertMessage({name:'Guest',msg:'Hello'});
    assert.equal(h.notices[0].body,expected);
    assert.equal(h.notifyButton.attributes['aria-pressed'],'true');
    await h.notifyButton.onclick();
    assert.equal(h.notifyButton.attributes['aria-pressed'],'false');
  }
});

test('mobile alert privacy does not change the desktop default', async () => {
  const h = harness({'wp-chat-alerts':'1'});
  h.context.document.hidden = true;
  h.context.matchMedia = () => ({matches:false});
  await h.api.alertMessage({name:'Guest',msg:'Hello'});
  assert.equal(h.notices[0].body,'Hello');
});
