const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function harness(timers = {}) {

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
      return require(n);
    },
    __dirname: path.join(__dirname, '..'), Buffer, URL, URLSearchParams, AbortSignal, console,
    process: { env: {}, on() {} }, setInterval: noopTimer, setTimeout: timers.setTimeout || noopTimer, clearTimeout() {},
    fetch: async () => ({ ok: true, json: async () => ({ id: 'abcdefghijk', mimeType: 'video/mp4', name: 'movie' }) })
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8') +
    '\nthis.api = { io, rooms, destroyRoom, googleSessions, currentTime };', context);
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
test('authoritative timeline follows the playback rate and stays fixed while paused', () => { const h = harness(); assert.equal(h.currentTime({ time: 5, at: 1000, playing: true, rate: 2 }, 2500), 8); assert.equal(h.currentTime({ time: 5, at: 1000, playing: false, rate: 2 }, 2500), 5); });
test('rate changes rebase the playing timeline without a jump', () => { const h = harness(), host = create(h), room = h.rooms.MOVIE1; room.time = 10; room.at = Date.now() - 2000; room.playing = true; room.rate = 1; const oldAt = room.at; host.send('set-playback-rate', 2); assert.equal(room.rate, 2); assert.equal(room.time, 10 + (room.at - oldAt) / 1000); assert.equal(h.currentTime(room, room.at + 1000), room.time + 2); });
test('rate changes while paused preserve position', () => { const h = harness(), host = create(h), room = h.rooms.MOVIE1; room.time = 42; room.at = Date.now() - 2000; room.playing = false; host.send('set-playback-rate', 0.5); assert.equal(room.rate, 0.5); assert.equal(room.time, 42); assert.equal(h.currentTime(room, room.at + 1000), 42); });
test('a single slow viewer is released after five seconds', () => { const timers = []; const h = harness({ setTimeout: (fn, delay) => { const t = { fn, delay, unref() {} }; timers.push(t); return t; } }); const host = create(h), room = h.rooms.MOVIE1; room.video = { provider: 'youtube', id: 'dQw4w9WgXcQ' }; room.playing = true; host.send('buffering', true); assert.equal(room.autoPaused, true); assert.equal(room.playing, false); const timer = timers.find(t => t.delay === 5000); assert.ok(timer); timer.fn(); assert.equal(room.buffering.size, 0); assert.equal(room.autoPaused, false); assert.equal(room.playing, true); });
test('overlapping stalls share the first five-second deadline', () => { const timers = []; const h = harness({ setTimeout: (fn, delay) => { const t = { fn, delay, unref() {} }; timers.push(t); return t; } }); const host = create(h), guest = h.connect(); guest.send('join', { code: 'MOVIE1', clientId: 'b'.repeat(32), create: false, user: 'Guest' }); const room = h.rooms.MOVIE1; room.video = { provider: 'youtube', id: 'dQw4w9WgXcQ' }; room.playing = true; timers.length = 0; let now = Date.now(); h.context.Date = { now: () => now }; host.send('buffering', true); now += 4000; guest.send('buffering', true); assert.deepEqual(timers.map(t => t.delay), [5000, 1000]); now += 1000; timers[0].fn(); assert.equal(room.playing, false); timers[1].fn(); assert.equal(room.playing, true); });
test('together buffering waits for readiness and only the host can change policy', () => { const timers = []; const h = harness({ setTimeout: (fn, delay) => { const t = { fn, delay, unref() {} }; timers.push(t); return t; } }); const host = create(h), guest = h.connect(); guest.send('join', { code: 'MOVIE1', clientId: 'b'.repeat(32), create: false, user: 'Guest' }); const room = h.rooms.MOVIE1; room.video = { provider: 'youtube', id: 'dQw4w9WgXcQ' }; room.playing = true; timers.length = 0; guest.send('set-buffer-mode', 'together'); assert.equal(room.bufferMode || 'smart', 'smart'); host.send('set-buffer-mode', 'together'); assert.equal(room.bufferMode, 'together'); guest.send('buffering', true); assert.equal(room.playing, false); assert.equal(room.buffering.size, 1); assert.equal(timers.length, 0); guest.send('buffering', false); assert.equal(room.playing, true); assert.equal(room.buffering.size, 0); });
test('switching policies updates an active wait', () => { const timers = []; const h = harness({ setTimeout: (fn, delay) => { const t = { fn, delay, unref() {} }; timers.push(t); return t; } }); const host = create(h), room = h.rooms.MOVIE1; room.video = { provider: 'youtube', id: 'dQw4w9WgXcQ' }; room.playing = true; timers.length = 0; host.send('set-buffer-mode', 'together'); host.send('buffering', true); assert.equal(room.playing, false); host.send('set-buffer-mode', 'uninterrupted'); assert.equal(room.playing, true); assert.equal(room.buffering.size, 0); host.send('buffering', true); assert.equal(room.playing, true); host.send('set-buffer-mode', 'together'); host.send('buffering', true); assert.equal(room.playing, false); host.send('set-buffer-mode', 'smart'); const timer = timers.find(t => t.delay === 5000); assert.ok(timer); timer.fn(); assert.equal(room.playing, true); assert.equal(room.buffering.size, 0); });
test('smart timeout prevents a new viewer from immediately re-pausing the room', () => { const timers = []; const h = harness({ setTimeout: (fn, delay) => { const t = { fn, delay, unref() {} }; timers.push(t); return t; } }); const host = create(h), guest = h.connect(); guest.send('join', { code: 'MOVIE1', clientId: 'b'.repeat(32), create: false, user: 'Guest' }); const room = h.rooms.MOVIE1; room.video = { provider: 'youtube', id: 'dQw4w9WgXcQ' }; room.playing = true; timers.length = 0; let now = Date.now(); h.context.Date = { now: () => now }; host.send('buffering', true); assert.equal(room.playing, false); now += 5000; timers[0].fn(); assert.equal(room.playing, true); guest.send('buffering', true); assert.equal(room.playing, true); assert.equal(room.buffering.size, 0); assert.equal(timers.length, 1); now += 30001; guest.send('buffering', true); assert.equal(room.playing, false); assert.equal(timers.length, 2); });
test('sync health is validated, rate-limited and sent only to the host', () => { const h = harness(), host = create(h), guest = h.connect(), other = h.connect(), outsider = h.connect(), id = 'b'.repeat(32); guest.send('join', { code: 'MOVIE1', clientId: id, create: false, user: 'Guest' }); other.send('join', { code: 'MOVIE1', clientId: 'c'.repeat(32), create: false, user: 'Other' }); const seq = h.rooms.MOVIE1.seq; outsider.send('sync-health', { seq, status: 'drift', drift: 0 }); guest.send('sync-health', { seq: seq + 1, status: 'drift', drift: 0 }); guest.send('sync-health', { seq, status: 'drift', drift: Infinity }); assert.equal(host.last('sync-health'), undefined); guest.send('sync-health', { seq, status: 'drift', drift: 0.2, id: 'forged' }); assert.equal(host.last('sync-health').id, id); assert.equal(host.last('sync-health').drift, 0.2); assert.equal(other.last('sync-health'), undefined); guest.send('sync-health', { seq, status: 'unknown' }); assert.equal(host.output.filter(x => x[0] === 'sync-health').length, 1); guest.data.healthAt = 0; guest.send('sync-health', { seq, status: 'unknown' }); assert.equal(host.last('sync-health').status, 'unknown'); });
test('finish with empty queue freezes the timeline and ignores stale ends', () => { const h = harness(), host = create(h), room = h.rooms.MOVIE1, events = []; h.io.to = () => ({ emit: (name, value) => events.push([name, value]) }); room.video = { provider: 'html5', url: 'https://example.com/test.mp4' }; room.seq = 7; room.time = 9.8; room.at = Date.now(); room.playing = false; room.autoPaused = true; room.buffering.set('slow', null); host.send('video-ended', { seq: 7, time: 10 }); assert.equal(room.time, 10); assert.equal(room.playing, false); assert.equal(room.autoPaused, false); assert.equal(room.buffering.size, 0); assert.equal(events.find(x => x[0] === 'state')[1].playing, false); assert.equal(events.filter(x => x[0] === 'recap').length, 1); host.send('video-ended', { seq: 7, time: 10 }); assert.equal(events.filter(x => x[0] === 'recap').length, 1); room.time = 1; room.at = Date.now(); room.playing = true; host.send('video-ended', { seq: 7, time: 10 }); assert.equal(room.playing, true); host.send('video-ended', { seq: 6, time: 1 }); assert.equal(room.playing, true); });
test('timeline does not run backward before a future anchor', () => { const h = harness(); const r = { time: 12, at: 2000, playing: true, rate: 2 }; assert.equal(h.currentTime(r, 1000), 12); assert.equal(h.currentTime(r, 2000), 12); assert.equal(h.currentTime(r, 2500), 13); });

test('direct play and seek echo a shared future anchor to the sender and late viewers', () => {
  const h = harness(), host = create(h), room = h.rooms.MOVIE1;
  const events = [];
  let now = 100000;
  h.context.Date = { now: () => now };
  h.io.to = code => ({ emit(name, value) { if (name === 'state') events.push({code, ...value}); } });
  host.send('video', { provider: 'html5', url: 'https://example.org/demo.mp4' });
  host.send('control', { id: 1, seq: room.seq, playing: true, time: 10 });
  const play = events.at(-1);
  assert.equal(play.code, 'MOVIE1');
  assert.equal(play.startAt, 100250);
  now += 100;
  host.send('set-playback-rate', 1.5);
  assert.equal(events.at(-1).startAt, play.startAt);
  const guest = h.connect();
  guest.send('join', { code: 'MOVIE1', clientId: 'b'.repeat(32), create: false });
  assert.equal(guest.last('state').startAt, play.startAt);
  now = play.startAt + 8000;
  guest.send('resync');
  assert.equal(guest.last('state').time, 22);
  host.send('control', { id: 2, seq: room.seq, playing: true, time: 40, action: 'seek' });
  assert.equal(events.at(-1).startAt, now + 250);
  assert.equal(events.at(-1).time, 40);
  assert.equal(events.at(-1).action, 'seek');
});

test('lost ack retries cannot replay a command or override a newer pause', () => {
  const h = harness(), host = create(h), r = h.rooms.MOVIE1;
  host.send('video', { provider: 'html5', url: 'https://example.org/movie.mp4' });
  const play = { seq: r.seq, playing: true, time: 5, id: 1, base: r.revision };
  host.send('control', play);
  const revision = r.revision;
  host.send('control', { ...play, retry: true });
  assert.equal(r.revision, revision);
  host.send('control', { ...play, id: 3, playing: false, time: 8 });
  host.send('control', { ...play, id: 2 });
  host.send('control', { ...play, id: 4, retry: true });
  assert.equal(r.playing, false);
  assert.equal(r.time, 8);
  assert.equal(r.revision, revision + 1);
});

test('disconnect releases a Together hold and resume restores the room timeline', () => {
  const h = harness(), host = create(h), r = h.rooms.MOVIE1;
  host.send('video', { provider: 'html5', url: 'https://example.org/movie.mp4' });
  host.send('set-buffer-mode', 'together');
  host.send('set-playback-rate', 1.25);
  host.send('control', { time: 7, playing: true, seq: r.seq });
  const guest = h.connect(), join = { code: 'MOVIE1', clientId: 'b'.repeat(32), create: false };
  guest.send('join', join);
  guest.send('buffering', { on: true, seq: r.seq - 1 });
  assert.equal(r.playing, true);
  guest.send('buffering', { on: true, seq: r.seq });
  assert.equal(r.autoPaused, true);
  guest.disconnect();
  assert.equal(r.playing, true);
  const back = h.connect();
  back.send('join', { ...join, resumeToken: guest.last('joined').resumeToken });
  assert.equal(back.last('state').rate, 1.25);
  assert.equal(back.last('state').playing, true);
  assert.equal(back.last('state').revision, r.revision);
});
