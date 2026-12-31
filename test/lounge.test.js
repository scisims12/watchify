const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const page = fs.readFileSync('public/index.html', 'utf8');

test('Lounge ships an eager, standalone mascot image and the last theme stylesheet', () => {
  const hero = page.match(/<img id="lounge-friends"[^>]*>/)[0];
  assert.match(hero, /loading="eager"/);
  const path = hero.match(/src="(\/[^"]+)"/)[1];
  const image = fs.readFileSync('public' + path);
  assert.equal(image.readUInt16BE(0), 0xffd8);
  assert.equal(image.readUInt16BE(image.length - 2), 0xffd9);
  assert.ok(page.indexOf('href="/lounge.css"') > page.indexOf('href="/mobile-cinema.css"'));
  assert.ok(fs.existsSync('public/lounge.css'));
});

test('Room entry uses one instance of every control and keeps the first header in the room', () => {
  const ids = [...page.split('<script')[0].matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['code','name','password','join','create','invite','install-app','chat-sidebar','stage']) {
    assert.ok(ids.includes(id), id);
  }
  assert.ok(page.indexOf('<header') > page.indexOf('<section id="room"'));
  for (const match of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
});

function lounge(invite = '', saved = '') {
  const elements = {}, sent = [], handlers = {}, events = {};
  let connects = 0, disconnects = 0, expire;
  function $(id) {
    return elements[id] ||= {
      value: '', dataset: {}, classList: { add() {}, remove() {}, contains() { return false; } },
      focus() {}, addEventListener(e, fn) { this[e + 'Handler'] = fn; },
      showModal() { this.open = true; },
      close() { this.open = false; this.closeHandler(); }
    };
  }
  $('code').value = invite;
  $('name').value = 'Maya';
  $('password').value = 'example';
  const socket = {
    connected: false,
    on(e, fn) { (handlers[e] ||= []).push(fn); },
    connect() { connects++; },
    disconnect() { this.connected = false; disconnects++; },
    emit(event, data) { sent.push({event, ...data}); }
  };
  const entry = page.slice(page.indexOf('const entryDialog ='), page.indexOf("$('roomcode').onclick"));
  const connection = page.slice(page.indexOf("socket.on('connect', () =>"), page.indexOf("socket.on('not-allowed'"));
  const online = page.slice(page.indexOf("addEventListener('online',"), page.indexOf('// Waiting for a buffering viewer'));
  assert.match(page, /const socket = io\(\{ autoConnect: false \}\)/);
  vm.runInNewContext("let code = '', joined = false;" + entry + connection + online, {
    $, clientId: 'client', rand: () => 'ROOM22', socket, syncClock() {}, showConn() {},
    resumeTokens: new Map(), readResumeToken: c => saved === c ? 'token' : '',
    sessionStorage: {getItem: () => saved, removeItem() {}, setItem() {}},
    localStorage: {setItem() {}}, location: {}, document: {querySelector: () => ({})},
    setTimeout(fn) { expire = fn; }, clearTimeout() { expire = null; },
    addEventListener(e, fn) { events[e] = fn; }
  });
  return { $, sent, events, connects: () => connects, disconnects: () => disconnects,
    timeout: () => expire(), fire(e, data) { for (const fn of handlers[e]) fn(data); } };
}

test('Home, online events and unaccepted invites never open a socket', () => {
  for (const invite of ['', 'abc123']) {
    const h = lounge(invite);
    h.events.online();
    assert.equal(h.connects(), 0);
    if (invite) assert.equal(h.$('lounge-entry').dataset.mode, 'join');
  }
});

test('Create and join wait for the first connection and keep the original payload', () => {
  for (const mode of ['join', 'create']) {
    const h = lounge('abc123');
    h.$('open-' + mode).onclick();
    h.$(mode).onclick();
    h.$(mode).onclick();
    assert.equal(h.connects(), 1);
    assert.equal(h.sent.length, 0);
    h.$('password').value = '';
    h.fire('connect');
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0].event, 'join');
    assert.equal(h.sent[0].password, 'example');
    assert.equal(h.sent[0].create, mode === 'create');
    assert.equal(h.sent[0].user, 'Maya');
    assert.equal(h.sent[0].code, mode === 'create' ? 'ROOM22' : 'ABC123');
    h.fire('joined', {code: h.sent[0].code, resumeToken: 'new'});
    assert.equal(h.disconnects(), 0);
    h.fire('connect');
    assert.equal(h.sent[1].create, false);
  }
});

test('A saved room with a token resumes once per connection', () => {
  const h = lounge('abc123', 'ABC123');
  assert.equal(h.connects(), 1);
  h.fire('connect');
  h.fire('connect');
  assert.deepEqual(h.sent.map(x => x.resumeToken), ['token', 'token']);
  assert.ok(h.sent.every(x => !x.create));
});

test('Cancelled, expired and rejected joins disconnect and allow retry', () => {
  for (const failure of ['cancel', 'timeout', 'join-error']) {
    const h = lounge('abc123');
    h.$('join').onclick();
    if (failure === 'cancel') h.$('lounge-entry').close();
    else if (failure === 'timeout') h.timeout();
    else h.fire(failure, 'Wrong password');
    assert.equal(h.disconnects(), 1);
    h.events.online();
    assert.equal(h.connects(), 1);
    assert.equal(h.$('join').disabled, false);
    h.$('open-join').onclick();
    h.$('join').onclick();
    assert.equal(h.connects(), 2);
  }
});

test('The published stylesheet contains cinema controls and reduced-motion-aware entrances', () => {
  const css = fs.readFileSync('public/lounge.css', 'utf8');
  for (const selector of ['#room #stage', '#room #chatform button', '#room #reactbar', '#room #empty', '#room #invitebtn', 'prefers-reduced-motion:no-preference']) {
    assert.ok(css.includes(selector), selector);
  }
});

test('Tab and install icons use the same orange play mark as the header', () => {
  const icon = fs.readFileSync('public/logo.svg', 'utf8');
  const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
  const iconURL = page.match(/<link rel="icon"[^>]+href="([^"]+)"/)[1];
  assert.equal(manifest.icons[0].src, iconURL);
  assert.ok(iconURL.startsWith('/logo.svg?v='));
  assert.ok(icon.includes(page.match(/<svg class="lounge-mark"[^>]*>(<path [^>]+>)/)[1]));
});
