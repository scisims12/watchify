const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('mobile room rows do not stretch when chat is collapsed', () => {
 const css=fs.readFileSync('public/v2.css','utf8');
 assert.match(css,/#room\s*\{\s*align-content:start;/);
 assert.match(css,/#room\.chat-collapsed\s*\{\s*grid-template-rows:max-content max-content;/);
});
test('small mobile header is compact and existing player controls remain', () => {
 const css=fs.readFileSync('public/v2.css','utf8'),html=fs.readFileSync('public/index.html','utf8');
 assert.match(css,/#room\s*>\s*header\s*\{\s*display:grid;/);
 assert.match(css,/#room\s*\.src\s*\{\s*display:grid;/);
 for(const name of ['stage','chat-toggle','chat-sidebar','load','pick','drivepick','queuebtn','auto-mini-player','open-mini-player','enable-chat-alerts'])
   assert.ok(html.includes('id="'+name+'"'),name);
});
