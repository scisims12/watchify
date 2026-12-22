const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function harness(savedRooms = null) {
  const routes = new Map();
  const app = { use() {}, set() {}, get(p, ...f) { routes.set('GET ' + p, f.at(-1)); }, post(p, ...f) { routes.set('POST ' + p, f.at(-1)); } };
  const express = Object.assign(() => app, { static() {}, json() {} });
  const multer = Object.assign(() => ({ single() {} }), { memoryStorage() {} });
  class IO {
    constructor() { this.sockets = { sockets: new Map() }; }
    on(e, f) { this.connect = f; }
    to() { return { emit() {} }; }
  }
  const noopTimer = () => ({ unref() {} });
  const context = vm.createContext({
    require(n) {
      if (n === 'dotenv') return { config() {} };
      if (n === 'express') return express;
      if (n === 'multer') return multer;
      if (n === 'socket.io') return { Server: IO };
      if (n === 'http') return { createServer: () => ({ listen() {} }) };
      if (n === 'fs') return { mkdirSync() {}, readdirSync: () => [], promises: { unlink: async () => {} } };
      if (n.endsWith('room-store.js')) return { read: () => savedRooms || [], write: () => {} };
      return require(n);
    },
    __dirname: path.join(__dirname, '..'), Buffer, URL, URLSearchParams, AbortSignal, console,
    process: { env: savedRooms ? { ROOM_STATE_FILE: 'mock' } : {}, on() {} }, setInterval: noopTimer, setTimeout: noopTimer, clearTimeout() {},
    fetch: async () => ({ ok: true, json: async () => ({ id: 'abcdefghijk', mimeType: 'video/mp4', name: 'movie' }) })
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8') +
    '\nthis.api = { io, rooms, destroyRoom, googleSessions };', context);
  const api = context.api;
  let count = 0;
  function connect() {
    const handlers = new Map(), output = [];
    const socket = {
      id: 'socket-' + ++count, data: {}, output, connected: true,
      on(e, f) { handlers.set(e, f); }, onAny() {}, use(f) { this.middleware = f; },
      emit(e, data) { output.push([e, data]); }, join() {}, leave() {},
      to() { return { emit() {} }; },
      disconnect() { this.connected = false; handlers.get('disconnect')(); api.io.sockets.sockets.delete(this.id); },
      send(e, data) { let accepted = false; this.middleware([e, data], () => { accepted = true; }); if (accepted) return handlers.get(e)?.(data); },
      last(e) { return output.filter(x => x[0] === e).at(-1)?.[1]; }
    };
    api.io.sockets.sockets.set(socket.id, socket); api.io.connect(socket); return socket;
  }
  return { ...api, connect, routes, context };
}
const hostId = 'a'.repeat(32);
function create(h) {
  const host = h.connect();
  host.send('join', { code: 'MOVIE1', clientId: hostId, create: true, user: 'Host' });
  return host;
}

test('public host ID cannot replace or control the host session', () => {
  const h = harness(), host = create(h), attacker = h.connect();
  attacker.send('join', { code: 'MOVIE1', clientId: hostId, create: false });
  assert.match(attacker.last('join-error'), /verified/);
  attacker.send('end-party');
  assert.ok(h.rooms.MOVIE1);
  assert.equal(host.connected, true);
  assert.equal(h.rooms.MOVIE1.members.size, 1);
});

test('private resume token restores host after disconnect and is room-scoped', () => {
  const h = harness(), host = create(h), token = host.last('joined').resumeToken;
  assert.match(token, /^[a-f0-9]{64}$/);
  host.disconnect();
  const reconnect = h.connect();
  reconnect.send('join', { code: 'MOVIE1', clientId: hostId, create: false, resumeToken: token });
  assert.equal(reconnect.last('joined').resumeToken, token);
  h.destroyRoom(h.rooms.MOVIE1);
  const replacement = create(h);
  assert.notEqual(replacement.last('joined').resumeToken, token);
  const stale = h.connect();
  stale.send('join', { code: 'MOVIE1', clientId: hostId, create: false, resumeToken: token });
  assert.match(stale.last('join-error'), /verified/);
});

test('null, array and scalar event payloads do not crash handlers', () => {
  const h = harness(), host = create(h);
  for (const event of ['control', 'set-lock', 'remote-decision', 'member-action', 'queue-decision',
    'queue-remove', 'queue-play', 'pass-remote', 'note-remove', 'set-schedule', 'video']) {
    for (const payload of [null, [], 7, 'bad']) assert.doesNotThrow(() => host.send(event, payload));
  }
  assert.ok(h.rooms.MOVIE1);
});

test('events after room destruction are harmless and the socket can join again', () => {
  const h = harness(), host = create(h);
  host.send('end-party');
  for (const e of ['resync', 'chat', 'ready', 'control']) assert.doesNotThrow(() => host.send(e, {}));
  host.send('join', { code: 'MOVIE2', clientId: hostId, create: true });
  assert.equal(host.last('joined').code, 'MOVIE2');
});

test('private Drive playback rechecks permissions after its asynchronous lookup', async () => {
  const h = harness(), host = create(h), auth = { accessToken: 'test', expiresAt: Date.now() + 999999, expires: Date.now() + 999999 };
  h.googleSessions.set('b'.repeat(64), auth);
  let resolve;
  h.context.fetch = () => new Promise(r => { resolve = r; });
  const req = { body: { id: 'abcdefghijk' }, headers: { cookie: 'watchify_google=' + 'b'.repeat(64) },
    get(n) { return { 'x-room-code': 'MOVIE1', 'x-socket-id': host.id }[n]; } };
  const res = { status(n) { this.statusCode = n; return this; }, json(d) { this.body = d; return this; } };
  const pending = h.routes.get('POST /google-drive/play')(req, res);
  await Promise.resolve(); await Promise.resolve();
  h.rooms.MOVIE1.mode = 'host'; h.rooms.MOVIE1.hostClientId = 'c'.repeat(32);
  resolve({ ok: true, json: async () => ({ id: 'abcdefghijk', mimeType: 'video/mp4' }) });
  await pending;
  assert.equal(res.statusCode, 409);
  assert.equal(h.rooms.MOVIE1.video, null);
});

function playerHarness() {
  let resolve;
  const calls = [];
  const player = { ready: new Promise(r => { resolve = r; }), time: () => 0, playing: () => false,
    seek: t => calls.push(['seek', t]), play: () => calls.push(['play']), pause() {}, destroy() {} };
  const context = vm.createContext({ applying: false, cur: null, curKey: '', curSeq: 0,
    subtitleInfo: null, bufSince: 0, bufSent: 0, lastT: null, glowBlocked: false, custom: false,
    $: () => ({ classList: { add() {} } }), mount: () => player, setupUI() {}, updateSubtitles() {},
    applyAudio() {}, toast: t => calls.push(['error', t]), setTimeout: () => 1, clearTimeout() {} });
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  vm.runInContext(html.slice(html.indexOf('let applyRevision'), html.indexOf("socket.on('state', apply);")), context);
  return { context, calls, resolve, player };
}

test('only the latest state is applied when a player becomes ready', async () => {
  const h = playerHarness(), video = { provider: 'html5', url: '/movie.mp4' };
  const first = h.context.apply({ video, seq: 1, time: 10, playing: true });
  const second = h.context.apply({ video, seq: 1, time: 30, playing: false });
  h.resolve(); await Promise.all([first, second]);
  assert.deepEqual(h.calls, [['seek', 30]]);
});

test('failed player loads are caught and can be retried with Resync', async () => {
  const h = playerHarness();
  h.player.ready = Promise.reject(new Error('network'));
  await h.context.apply({ video: { url: '/bad' }, seq: 1, time: 0, playing: false });
  assert.equal(h.context.cur, null);
  assert.equal(h.context.curKey, '');
  assert.equal(h.calls[0][0], 'error');
});


test('chat replies and bounded history survive rejoining a room', () => {
  const h = harness(), host = create(h);
  host.send('chat', { text: 'Ready?' });
  const first = host.last('chat');
  assert.equal(first.msg, 'Ready?');
  assert.ok(first.id);
  host.send('chat', { text: 'Yes!', replyTo: first.id });
  assert.equal(host.last('chat').reply.msg, 'Ready?');
  const guest = h.connect();
  guest.send('join', { code: 'MOVIE1', clientId: 'b'.repeat(32), create: false });
  assert.equal(guest.last('chat-history').length, 2);
  assert.equal(guest.last('chat-history')[0].mine, false);
  host.send('clear-chat');
  assert.equal(h.rooms.MOVIE1.chatHistory.length, 0);
});
test('upload route checks room capability before serving a file', () => {
  const h = harness(), host = create(h), room = h.rooms.MOVIE1;
  const filename = 'c'.repeat(32) + '.mp4';
  room.uploads.add(filename);
  const route = h.routes.get('GET /uploads/:filename');
  const request = token => ({ params: {filename}, query: {room:'MOVIE1',token} });
  const response = () => ({ status(n){this.statusCode=n;return this;},json(){},set(){},sendFile(f){this.file=f;} });
  const denied = response(); route(request('a'.repeat(64)),denied); assert.equal(denied.statusCode,403);
  const allowed = response(); route(request(room.mediaToken),allowed); assert.equal(allowed.file,filename);
  host.send('end-party');
  const expired = response(); route(request(room.mediaToken),expired); assert.equal(expired.statusCode,403);
});
test('room password uses a keyed digest and validates guests', () => {
  const h = harness(), host = create(h);
  host.send('set-lock',{locked:true,password:'private-room'});
  assert.notEqual(h.rooms.MOVIE1.password,'private-room');
  const guest=h.connect();
  guest.send('join',{code:'MOVIE1',clientId:'d'.repeat(32),create:false,password:'wrong'});
  assert.match(guest.last('join-error'),/Incorrect/);
  guest.send('join',{code:'MOVIE1',clientId:'d'.repeat(32),create:false,password:'private-room'});
  assert.equal(guest.last('joined').code,'MOVIE1');
});
test('room password hashes use fresh salts', () => {
  const h = harness(), host = create(h), r = h.rooms.MOVIE1;
  host.send('set-lock', {locked:true, password:'private-room'});
  const first = r.password;
  assert.match(first, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
  host.send('set-lock', {locked:true, password:'private-room'});
  assert.notEqual(r.password, first);
});
test('legacy room password migrates after successful verification', () => {
  const h = harness(), host = create(h), r = h.rooms.MOVIE1;
  host.send('set-lock', {locked:true, password:'private-room'});
  const legacy = require('node:crypto').createHmac('sha256', r.authSecret).update('private-room').digest('hex');
  r.password = legacy;
  const guest = h.connect();
  guest.send('join', {code:'MOVIE1', clientId:'d'.repeat(32), create:false, password:'wrong'});
  assert.match(guest.last('join-error'), /Incorrect/);
  assert.equal(r.password, legacy);
  guest.send('join', {code:'MOVIE1', clientId:'d'.repeat(32), create:false, password:'private-room'});
  assert.equal(guest.last('joined').code, 'MOVIE1');
  assert.match(r.password, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
});
test('recovery keeps valid locks and skips malformed hashes', () => {
  const h = harness(), host = create(h), r = h.rooms.MOVIE1;
  host.send('set-lock', {locked:true, password:'private-room'});
  const state = {code:'MOVIE1', hostClientId:r.hostClientId, authSecret:r.authSecret.toString('hex'), updatedAt:Date.now(), locked:true, password:r.password};
  const restored = harness([state, {...state, code:'MOVIE2', password:'bad'}]);
  assert.equal(restored.rooms.MOVIE1.locked, true);
  assert.equal(restored.rooms.MOVIE2, undefined);
  const guest = restored.connect();
  guest.send('join', {code:'MOVIE1', clientId:'d'.repeat(32), create:false, password:'wrong'});
  assert.match(guest.last('join-error'), /Incorrect/);
  guest.send('join', {code:'MOVIE1', clientId:'d'.repeat(32), create:false, password:'private-room'});
  assert.equal(guest.last('joined').code, 'MOVIE1');
});
