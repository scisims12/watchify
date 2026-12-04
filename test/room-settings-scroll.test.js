const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('public/index.html','utf8');
test('room settings has one inner scroll region and a non-scrolling header',()=>{
  assert.match(source,/\.settings-panel\{[^}]*display:flex;flex-direction:column;overflow:hidden;/);
  assert.match(source,/\.settings-head\{[^}]*flex:0 0 auto;/);
  assert.match(source,/\.settings-content\{[^}]*flex:1 1 auto;[^}]*min-height:0;[^}]*overflow-y:auto;/s);
  assert.match(source,/<div class="settings-content" tabindex="0" role="region" aria-label="Room settings options">/);
});
test('scrollbar uses a thin transparent track and violet thumb',()=>{
  assert.match(source,/scrollbar-width:thin/);
  assert.match(source,/scrollbar-color:rgba\(163,120,229,\.62\) transparent/);
  assert.match(source,/#settingsmodal \.settings-content::-webkit-scrollbar\{width:6px\}/);
  assert.match(source,/#settingsmodal \.settings-content::-webkit-scrollbar-track\{background:transparent\}/);
});
test('mobile bottom content maintains safe-area spacing without scrolling the outer modal',()=>{
  assert.match(source,/\.settings-panel\{max-height:90dvh;border-radius:28px 28px 0 0;padding:0\}/);
  assert.match(source,/\.settings-content\{padding:\.85rem \.85rem max\(1\.3rem,env\(safe-area-inset-bottom\)\)\}/);
});
