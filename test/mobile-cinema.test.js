const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=name=>fs.readFileSync(name,'utf8');
test('mobile cinema script parses and is loaded after existing player',()=>{
 const js=read('public/mobile-cinema.js');
 assert.doesNotThrow(()=>new vm.Script(js));
 const html=read('public/index.html');
 assert.ok(html.indexOf('/mobile-cinema.js')>html.indexOf('/feature-suite.js'));
 assert.ok(html.includes('/mobile-cinema.css'));
});
test('mobile hides crowded controls without removing media button IDs',()=>{
 const html=read('public/index.html');
 const css=read('public/mobile-cinema.css');
 for(const id of ['stage','load','url','pick','drivepick','queuebtn','chat-toggle','menubtn','invitebtn','endparty','open-mini-player','chat-sidebar','features-toggle']){
   assert.ok(html.includes('id="'+id+'"'),id);
 }
 assert.match(css,/#room\s*\.src,\s*#room\s*\.watch-options\s*\{display:none!important\}/);
 assert.match(css,/#room\.chat-collapsed\s*#chat-sidebar\s*\{display:none!important\}/);
 assert.match(css,/#room>header\s*\{\s*display:grid!important/);
});
test('mobile transfers original video and tool controls, without duplicating players',()=>{
 const js=read('public/mobile-cinema.js');
 assert.match(js,/sources\.append\(source,sourceHint\)/);
 assert.match(js,/options\.append\(tools\)/);
 assert.match(js,/sourceAnchor\.after\(source\)/);
 assert.match(js,/toolsAnchor\.after\(tools\)/);
 assert.match(js,/window\.setChatCollapsed\?\.\(true\)/);
});
