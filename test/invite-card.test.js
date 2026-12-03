const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('invitation card assets load after Watchify player and preserve existing invite controls', () => {
  const html=fs.readFileSync('public/index.html','utf8');
  assert.ok(html.includes('/invite-card.css'));
  assert.ok(html.indexOf('/invite-card.js')>html.indexOf('/desktop-clean.js'));
  for(const id of ['invitebtn','invitemodal','inviteqr','copy','shareinvite','open-invite-card',
    'invite-card-title','invite-card-time','invite-card-canvas',
    'invite-card-download','invite-card-share','invite-card-whatsapp',
    'invite-card-schedule','invite-card-status'])
    assert.ok(html.includes('id="'+id+'"'),id);
});
test('invitation card JavaScript parses and keeps image generation browser-only', () => {
  const source=fs.readFileSync('public/invite-card.js','utf8');
  assert.doesNotThrow(()=>new vm.Script(source));
  assert.match(source,/canvas\.toDataURL\('image\/png'\)/);
  assert.match(source,/canvas\.toBlob\(/);
  assert.match(source,/navigator\.canShare/);
  assert.match(source,/https:\/\/wa\.me\/\?text=/);
  assert.match(source,/socket\.emit\('set-schedule',pendingSchedule\)/);
  assert.match(source,/socket\.on\('room-info'/);
  assert.ok(!source.includes('innerHTML'));
});
test('invitation card data excludes room passwords', () => {
  const source=fs.readFileSync('public/invite-card.js','utf8');
  assert.doesNotMatch(source,/get\('password'\)|get\('lockpassword'\)/);
  assert.match(source,/encodeURIComponent\(code\)/);
  assert.match(source,/within the next 14 days/);
});
