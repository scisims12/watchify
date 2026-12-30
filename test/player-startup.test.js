const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(process.env.WATCHIFY_HTML || path.join(__dirname, '../public/index.html'), 'utf8');

function harness(brokenCompanion = false) {
  const elements = new Map(), errors = [], calls = [];
  const element = () => ({ classList: { toggle() {}, add() {}, remove() {} }, replaceChildren() {} });
  const player = { custom: true, ready: Promise.resolve(), time: () => 0, playing: () => false,
    seek: t => calls.push(t), play() {}, pause() {}, destroy() { calls.push('destroy'); } };
  const context = vm.createContext({
    clockMeasuredAt: 0, socket: { emitted: [], emit(e, data) { this.emitted.push([e, data]); } },
    console: { warn() {} }, cur: null, custom: false, curKey: '', curSeq: 0, applying: false,
    subtitleInfo: null, bufSince: 0, bufSent: 0, lastT: null, glowBlocked: false, lastPl: null, speedI: 2,
    ui: element(), $: id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    closePlayerMore() {}, wake() {}, mount: () => player,
    companion: { setPlayer() { if (brokenCompanion) throw Error('Optional API unavailable'); return false; } },
    updateSubtitles() {}, applyAudio() {}, toast: text => errors.push(text),
    setTimeout: () => 1, clearTimeout() {}
  });
  // Exercise the real setup function, not a stub: both providers use this path.
  vm.runInContext(html.slice(html.indexOf('function setupUI(v)'), html.indexOf("$('baudio').onclick")), context);
  vm.runInContext(html.slice(html.indexOf('let applyRevision'), html.indexOf("socket.on('state', apply);")), context);
  return { context, player, errors, calls };
}

for (const provider of ['youtube', 'html5']) {
  for (const broken of [false, true]) {
    test(provider + ' loads through actual UI setup even with optional feature failure=' + broken, async () => {
      const h = harness(broken);
      const video = provider === 'youtube'
        ? { provider, id: 'dQw4w9WgXcQ' }
        : { provider, driveId: 'abcdefghijk', url: '/drive/abcdefghijk?room=MOVIE1&token=test' };
      await h.context.apply({ video, seq: 1, time: 12, playing: false });
      assert.deepEqual(h.errors, []);
      assert.equal(h.context.cur, h.player);
      assert.deepEqual(h.calls, [12]);
    });
  }
}

test('core player has a fallback when the optional companion script does not load', () => {
  const context = vm.createContext({ io: () => ({}), toast() {} });
  const start = html.indexOf('const socket = io();');
  const end = html.indexOf("const stage = $('stage');", start);
  vm.runInContext(html.slice(start, end) + '\nthis.fallback = companion;', context);
  assert.equal(context.fallback.setPlayer(), false);
  assert.doesNotThrow(() => context.fallback.reset());
});
test('state extrapolation scales elapsed time by playback speed', async () => { const h = harness(); h.context.Date = { now: () => 3000 }; h.context.clockOffset = 0; h.context.clockMeasuredAt = 1000; await h.context.apply({ video: { provider: 'youtube', id: 'dQw4w9WgXcQ' }, seq: 1, time: 10, serverAt: 1000, playing: true, rate: 2 }); assert.deepEqual(h.errors, []); assert.deepEqual(h.calls, [14]); });
test('Drive prebuffer uses a fresh target and sets speed before play', async () => { let now = 1000, position = 0, rate = 1; const h = harness(); h.context.Date = { now: () => now }; Object.assign(h.player, { drive: true, time: () => position, seek: t => { position = t; h.calls.push(t); }, prebuffer: async () => { now = 4000; }, rate: r => { rate = r; }, play: () => { h.calls.push(rate); } }); await h.context.apply({ video: { provider: 'html5', driveId: 'abcdefghijk', url: '/drive/abcdefghijk?room=MOVIE1&token=test' }, seq: 1, time: 10, serverAt: 1000, playing: true, rate: 2 }); assert.deepEqual(h.errors, []); assert.deepEqual(h.calls, [10, 16, 2]); });
test('periodic correction includes host and respects activity guards', () => { const start = html.indexOf('// Periodic read-only'); const end = html.indexOf("$('resync').onclick", start); assert.ok(start >= 0 && end > start); let tick, delay; const calls = []; const c = { joined: true, socket: { connected: true, emit: (...args) => calls.push(args) }, cur: {}, applying: false, dragging: false, document: { hidden: false }, setInterval: (fn, ms) => { tick = fn; delay = ms; } }; vm.runInNewContext(html.slice(start, end), c); assert.equal(delay, 3000); tick(); assert.equal(calls.length, 1); assert.equal(calls[0][0], 'resync'); assert.equal(calls[0][1].periodic, true); c.dragging = true; tick(); c.dragging = false; c.document.hidden = true; tick(); assert.equal(calls.length, 1); });
test('clock recalibrates periodically and on network or visibility changes', () => { const start = html.indexOf('setInterval(() => { if (joined && socket.connected && !document.hidden) syncClock(); }'); const end = html.indexOf('function updatePermissions()', start); assert.ok(start >= 0 && end > start); let tick, delay, visible, network, calls = 0; const c = { joined: true, socket: { connected: true }, document: { hidden: false, addEventListener: (_, fn) => { visible = fn; } }, navigator: { connection: { addEventListener: (_, fn) => { network = fn; } } }, syncClock: () => calls++, setInterval: (fn, ms) => { tick = fn; delay = ms; } }; vm.runInNewContext(html.slice(start, end), c); assert.equal(delay, 20000); tick(); visible(); network(); assert.equal(calls, 3); c.document.hidden = true; tick(); visible(); network(); assert.equal(calls, 3); });
test('adaptive HTML5 drift bands are bounded and seek only for large drift', () => { const start = html.indexOf('function driftCorrection'); const end = html.indexOf('function mountHtml5', start); assert.ok(start >= 0 && end > start); const f = vm.runInNewContext(html.slice(start, end) + '; driftCorrection'); assert.equal(f(0.15, 1).rate, 1); assert.equal(f(0.3, 1).rate, 1.02); assert.equal(f(-1, 1).rate, 0.95); assert.equal(f(2, 2).rate, 2.2); assert.equal(f(3, 1).seek, false); assert.equal(f(3.01, 1).seek, true); assert.equal(f(NaN, 1).rate, 1); assert.equal(f(2, 4).rate, 4); });
test('periodic HTML5 snapshots use soft correction', async () => { const h = harness(); const calls = []; h.context.Date = { now: () => 1000 }; h.context.clockOffset = 0; Object.assign(h.player, { playing: () => true, softSync: (target, rate) => calls.push([target, rate]) }); await h.context.apply({ video: { provider: 'html5', url: 'https://example.com/test.mp4' }, seq: 1, time: 10, serverAt: 1000, playing: true, rate: 1.25, periodic: true }); assert.deepEqual(h.errors, []); assert.deepEqual(calls, [[10, 1.25]]); });
test('countdown catches up late starts and cancels stale work', () => { const handlers = {}, intervals = [], calls = []; let now = 10000; const node = { classList: { add() {}, remove() {} }, firstElementChild: { textContent: '' } }; const context = vm.createContext({ socket: { on: (e, fn) => { handlers[e] = fn; } }, $: () => node, cur: { pause() {}, seek() {} }, clockOffset: 0, Date: { now: () => now }, setInterval: fn => { const t = { fn, cleared: false }; intervals.push(t); return t; }, clearInterval: t => { if (t) t.cleared = true; }, clearTimeout() {}, apply: s => calls.push(s) }); const start = html.indexOf("socket.on('countdown'"); const end = html.indexOf('// ---- custom player UI', start); assert.ok(start >= 0 && end > start); vm.runInContext('let applyRevision = 0, applyTimer, applying, countTimer;\n' + html.slice(start, end), context); handlers.countdown({ startAt: 9000, time: 10, rate: 2 }); assert.equal(calls.length, 1); assert.equal(calls[0].time, 12); assert.equal(calls[0].serverAt, 10000); assert.equal(intervals[0].cleared, true); handlers.countdown({ startAt: 12000, time: 10, rate: 1 }); vm.runInContext('applyRevision++', context); intervals[1].fn(); assert.equal(intervals[1].cleared, true); assert.equal(calls.length, 1); });
test('reload only resumes the active room with a token', () => { const start = html.indexOf("try { const saved = sessionStorage.getItem('wp-active-room')"); const end = html.indexOf('\n', start); assert.ok(start >= 0 && end > start); function check(saved, token, value) { let shown = 0; const c = vm.createContext({ code: '', sessionStorage: { getItem: () => saved }, $: () => ({ value }), readResumeToken: () => token, showEntry: () => shown++ }); vm.runInContext(html.slice(start, end), c); return [c.code, shown]; } assert.deepEqual(check('ABCDE', 'token', 'abcde'), ['ABCDE', 0]); assert.deepEqual(check('ABCDE', '', 'ABCDE'), ['', 1]); assert.deepEqual(check('ABCDE', 'token', 'OTHER'), ['', 1]); });
test('rejoins once when connection precedes or follows handler setup', () => { const start = html.indexOf('let connectHandled = false;'); const end = html.indexOf('\n', start); assert.ok(start >= 0 && end > start); function check(early) { let timer; const handlers = {}, calls = []; const socket = { connected: early, on: (e, fn) => { handlers[e] = fn; }, emit: (e, p) => calls.push([e, p]) }; const c = { code: 'ABCDE', joined: true, clientId: 'id', socket, $: () => ({ value: 'User' }), readResumeToken: () => 'token', syncClock: () => calls.push(['clock']), setTimeout: fn => { timer = fn; } }; vm.runInNewContext(html.slice(start, end), c); timer(); socket.connected = true; handlers.connect(); assert.equal(calls.length, 2); assert.equal(calls[0][1].resumeToken, 'token'); handlers.disconnect(); handlers.connect(); assert.equal(calls.length, 4); c.code = ''; handlers.disconnect(); handlers.connect(); assert.equal(calls.length, 4); } check(true); check(false); });
test('YouTube correction uses only supported speeds and seeks when needed', () => { const start = html.indexOf('function youtubeCorrection'); const end = html.indexOf('function mountHtml5', start); assert.ok(start >= 0 && end > start); const f = vm.runInNewContext(html.slice(start, end) + '; youtubeCorrection'); const rates = [0.5, 0.75, 1, 1.25, 1.5, 2]; assert.equal(f(0.1, 1, rates).rate, 1); assert.equal(f(0.8, 1, rates).rate, 1.25); assert.equal(f(-0.8, 1, rates).rate, 0.75); assert.equal(f(4, 1, rates).seek, true); assert.equal(f(2, 2, rates).seek, true); assert.equal(f(0.8, 2, rates).rate, 2); assert.equal(f(2, 1, []).seek, true); });
test('YouTube sync uses supported rates and rate-aware seek detection', async () => { let now = 0, time = 0, rate = 1, handlers, poll; const seeks = [], locals = []; class Player { constructor(_, opts) { handlers = opts.events; } getCurrentTime() { return time; } getPlayerState() { return 1; } getPlaybackRate() { return rate; } getAvailablePlaybackRates() { return [0.75, 1, 1.25, 2]; } setPlaybackRate(v) { rate = v; } seekTo(v) { seeks.push(v); } } const YT = { Player }; const c = vm.createContext({ YT, window: { YT }, document: { createElement: () => ({ style: {}, append() {}, remove() {} }) }, stage: { clientWidth: 100, clientHeight: 100 }, addMedia() {}, ResizeObserver: class { observe() {} disconnect() {} }, Date: { now: () => now }, setTimeout: () => 1, clearTimeout() {}, setInterval: fn => { poll = fn; return 1; }, clearInterval() {}, onLocal: (...args) => locals.push(args), onEnded() {} }); const helper = html.slice(html.indexOf('function youtubeCorrection'), html.indexOf('function mountHtml5')); const mount = html.slice(html.indexOf('function mountYouTube'), html.indexOf('function mountVimeo')); vm.runInContext(helper + mount, c); const player = c.mountYouTube('id'); handlers.onReady(); await player.ready; player.softSync(0.8, 1); assert.equal(rate, 1.25); now = 500; time = 0.625; poll(); now = 10500; time = 13.125; poll(); assert.equal(locals.length, 0); player.softSync(time + 4, 1); assert.deepEqual(seeks, [17.125]); assert.equal(rate, 1); });
test('Drive audio recovery requests fresh state only after a real stall and respects pause', () => { let sound, pauses = 0; const emits = []; const el = { paused: false, currentTime: 12, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); } }; class AudioMock { constructor() { sound = this; } play() { return Promise.resolve(); } pause() { pauses++; } } let c; c = vm.createContext({ el, Audio: AudioMock, url: '/drive/id?room=x', fixEnabled: true, intendedPlay: true, holdingVideo: false, wantsPlayback: false, audioStalled: false, audioSeq: 0, audioOffset: 0, compatibleAudio: null, currentVolume: 1, currentMuted: false, currentRate: 1, selectedTrack: 0, joined: true, socket: { connected: true, emit: x => emits.push(x) }, stopAudio: () => { c.audioSeq++; }, internalChange: fn => fn(), $: () => ({}), autoplayMsg() {}, toast() {} }); const start = html.indexOf('function restartAudio()'); const end = html.indexOf('function setAudioFix', start); vm.runInContext(html.slice(start, end), c); c.restartAudio(); sound.onplaying(); assert.deepEqual(emits, []); assert.equal(el.paused, false); sound.onwaiting(); assert.equal(el.paused, true); sound.onplaying(); assert.deepEqual(emits, ['resync']); assert.equal(el.paused, false); sound.onwaiting(); c.intendedPlay = false; sound.onplaying(); assert.equal(el.paused, true); assert.equal(pauses, 1); assert.deepEqual(emits, ['resync']); });
test('Drive reload recovery requests room state and avoids work after destruction', () => { function run(destroyed) { const timers = [], events = {}, emits = []; let restarts = 0; const el = { currentTime: 12, duration: 100, ended: false, error: null, play: () => Promise.resolve(), load() {}, addEventListener: (n, fn) => { events[n] = fn; }, removeEventListener() {} }; const c = vm.createContext({ el, canFix: true, destroyed: false, recovering: false, intendedPlay: true, recoveryAttempts: 0, lastPosition: 12, lastProgress: 0, recoveryTimer: null, recoveryDeadline: null, fixEnabled: true, joined: true, socket: { connected: true, emit: x => emits.push(x) }, restartAudio: () => { restarts++; }, autoplayMsg() {}, Date: { now: () => 1000 }, setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {} }); const start = html.indexOf('function recover()'); const end = html.indexOf('const recoveryWatch', start); vm.runInContext(html.slice(start, end), c); assert.equal(c.recover(), true); timers.find(t => t.ms === 1000).fn(); events.loadedmetadata(); c.destroyed = destroyed; timers.find(t => t.ms === 1200).fn(); return { emits, restarts }; } assert.deepEqual(run(false), { emits: ['resync'], restarts: 1 }); assert.deepEqual(run(true), { emits: [], restarts: 0 }); });
test('sync health reports estimates only with a fresh clock and marks waiting or paused', async () => { const h = harness(); h.context.Date = { now: () => 10000 }; h.context.clockOffset = 0; h.context.clockMeasuredAt = 9000; Object.assign(h.player, { time: () => 10.4, playing: () => true, softSync: () => {} }); const s = { video: { provider: 'html5', url: 'https://example.com/test.mp4' }, seq: 1, time: 10, serverAt: 10000, playing: true, rate: 1, periodic: true }; await h.context.apply(s); let report = h.context.socket.emitted.at(-1)[1]; assert.equal(report.status, 'drift'); assert.ok(Math.abs(report.drift - 0.4) < 0.001); h.context.clockMeasuredAt = 0; await h.context.apply(s); assert.equal(h.context.socket.emitted.at(-1)[1].status, 'unknown'); h.player.playing = () => false; await h.context.apply(s); assert.equal(h.context.socket.emitted.at(-1)[1].status, 'waiting'); await h.context.apply({ ...s, playing: false }); assert.equal(h.context.socket.emitted.at(-1)[1].status, 'paused'); assert.deepEqual(h.errors, []); });
test('uncalibrated clock uses receipt time rather than wall-clock skew', async () => { const h = harness(); h.context.Date = { now: () => 3000 }; h.context.clockOffset = 999999; await h.context.apply({ video: { provider: 'youtube', id: 'dQw4w9WgXcQ' }, seq: 1, time: 10, serverAt: 1000, playing: true, rate: 2 }); assert.deepEqual(h.calls, [10]); assert.deepEqual(h.errors, []); });

test('first click during player startup sends a command and retries once after a lost packet', async () => {
  const h = harness(), calls = [];
  const { context: c } = h;
  c.joined = true;
  c.canControl = () => true;
  c.socket.connected = true;
  c.socket.timeout = () => ({ emit: (event, data, ack) => calls.push({ event, data, ack }) });
  c.custom = true;
  vm.runInContext(html.slice(html.indexOf('let nextCommand'), html.indexOf('// A video finished')) +
    html.slice(html.indexOf('function toggle()'), html.indexOf('const fsEl =')), c);
  const loading = c.apply({ video: { provider: 'html5', url: '/a.mp4' }, time: 0, playing: false, seq: 1, revision: 1 });
  assert.equal(c.applying, true);
  c.toggle();
  assert.equal(calls[0].event, 'control');
  assert.equal(calls[0].data.playing, true);
  assert.equal(calls[0].data.retry, false);
  calls[0].ack(Error('lost'));
  assert.equal(calls[1].data.id, calls[0].data.id);
  assert.equal(calls[1].data.retry, true);
  calls[1].ack(Error('lost again'));
  assert.equal(calls.length, 2);
  assert.equal(c.socket.emitted.at(-1)[0], 'resync');
  await loading;
  assert.equal(c.applying, false);
});

test('scheduled playback waits for its anchor and a newer pause cancels the pending start', async () => {
  const {context: c, player} = harness();
  let now = 5000, starts = 0, timer, delay;
  c.clockMeasuredAt = now;
  c.clockOffset = 0;
  c.Date = { now: () => now };
  c.setTimeout = (fn, ms) => { timer = fn; delay = ms; return 1; };
  player.play = () => { starts++; };
  const state = { video: { provider: 'html5', url: '/a.mp4' }, seq: 1, revision: 1,
    time: 0, playing: true, serverAt: now, startAt: now + 250, rate: 1 };
  const first = c.apply(state);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(delay, 250);
  assert.equal(starts, 0);
  await c.apply({ ...state, playing: false, revision: 2 });
  await first;
  await c.apply(state);
  assert.equal(starts, 0);
  const next = c.apply({ ...state, revision: 3 });
  await new Promise(resolve => setImmediate(resolve));
  now += 250;
  timer();
  await next;
  assert.equal(starts, 1);
});
