const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('chat polish javascript parses and keeps existing socket handlers',()=>{
 const s=fs.readFileSync('public/feature-suite.js','utf8');
 assert.doesNotThrow(()=>new vm.Script(s));
 for(const event of ["chat-edit","chat-delete","chat-react","chat-updated","chat-read"])
   assert.ok(s.includes("'"+event+"'"),event);
 assert.match(s,/const reply=meta\?\.querySelector\('button'\)/);
 assert.match(s,/meta\.append\(more\)/);
 assert.match(s,/aria-expanded/);
});
test('chat bubbles are compact and actions are hidden by default',()=>{
 const css=fs.readFileSync('public/feature-suite.css','utf8');
 assert.match(css,/#msgs \.m:not\(\.sys\)\{/);
 assert.match(css,/width:fit-content/);
 assert.match(css,/max-width:min\(83%, 370px\)/);
 assert.match(css,/#msgs \.m \.chat-actions\{\s*display:none/);
 assert.match(css,/#msgs \.m \.chat-actions\.is-open\{display:flex\}/);
});
