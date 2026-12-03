const{test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('desktop controller parses and loads after the mobile scripts',()=>{
 const html=read('public/index.html'),code=read('public/desktop-clean.js');
 assert.doesNotThrow(()=>new vm.Script(code));
 assert.ok(html.indexOf('/desktop-clean.js')>html.indexOf('/mobile-cinema.js'));
 assert.ok(html.includes('/desktop-clean.css'));
});
test('desktop source and tools menus reuse existing controls and restore on mobile',()=>{
 const code=read('public/desktop-clean.js');
 for(const id of ['pick','drivepick','queuebtn','open-mini-player','auto-mini-player','enable-chat-alerts','features-toggle','endparty'])
   assert.ok(code.includes("'"+id+"'"),id);
 assert.match(code,/sourceButtons\.forEach\(btn=>sourcePopup\.append\(btn\)\)/);
 assert.match(code,/source\.insertBefore\(btn,videoFile\)/);
 assert.match(code,/optionItems\.forEach\(node=>toolsPopup\.append\(node\)\)/);
 assert.match(code,/tools\.insertBefore\(auto,mini\)/);
 assert.match(code,/menu\.append\(endProxy\)/);
 assert.match(code,/endProxy\.onclick=\(\)=>endParty\.click\(\)/);
});
test('menu is desktop-only and mobile original layout retains controls',()=>{
 const code=read('public/desktop-clean.css');
 assert.match(code,/@media\(min-width:861px\)/);
 assert.match(code,/#room > header #menubtn\{\s*display:inline-grid!important/);
 assert.match(code,/\.desktop-control-pop\.hidden\{display:none!important\}/);
});
