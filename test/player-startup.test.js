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
