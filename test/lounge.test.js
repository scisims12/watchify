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

test('Invite opens Join and both entry modes submit the expected socket payload', () => {
  const elements = {}, sent = [];
  function $(id) {
    return elements[id] ||= {
      value: '', dataset: {}, classList: { add() {}, remove() {} },
      focus() {}, addEventListener() {}, showModal() { this.open = true; },
      close() { this.open = false; }
    };
  }
  $('code').value = 'abc123';
  $('name').value = 'Maya';
  $('password').value = 'example';
  const entry = page.slice(page.indexOf('const entryDialog ='), page.indexOf("$('roomcode').onclick"));
  vm.runInNewContext('let code = "";' + entry, {
    $, clientId: 'client', readResumeToken: () => '', rand: () => 'ROOM22',
    socket: { connected: true, emit: (event, data) => sent.push({event, ...data}) }
  });
  assert.equal($('lounge-entry').dataset.mode, 'join');
  $('join').onclick();
  assert.equal(sent[0].event, 'join');
  assert.equal(sent[0].code, 'ABC123');
  assert.equal(sent[0].password, 'example');
  assert.equal(sent[0].create, false);
  $('open-create').onclick();
  $('create').onclick();
  assert.equal(sent[1].create, true);
  assert.equal(sent[1].user, 'Maya');
  assert.equal(sent[1].code, 'ROOM22');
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
