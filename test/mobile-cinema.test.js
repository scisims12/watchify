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
 assert.match(js,/extras\.append\(menuQueue,menu,tools,/);
 assert.match(js,/sourceAnchor\.after\(source\)/);
 assert.match(js,/toolsAnchor\.after\(tools\)/);
 assert.match(js,/window\.setChatCollapsed\?\.\(true\)/);
});

test('phone styles are gated at the existing breakpoint and load after the room theme',()=>{
 const html=read('public/index.html');
 const css=read('public/phone.css');
 assert.ok(html.indexOf('href="/phone.css" media="(max-width:860px)"')>html.indexOf('href="/room-refresh.css"'));
 assert.match(css,/#home \.lounge-actions\s*\{[^}]*grid-template-columns:1fr/);
 assert.match(css,/#room #empty \.src\s*\{display:flex!important/);
 assert.match(css,/#room\.mobile-cinema\.phone-chat>main\s*\{display:none/);
 for(const [,path] of css.matchAll(/url\(['"]?(\/[^'")]+)['"]?\)/g))assert.ok(fs.existsSync('public'+path),path);
});

test('mobile layout reuses live room state, keeps the player mounted and restores header controls',()=>{
 const js=read('public/mobile-cinema.js');
 assert.match(js,/label\.after\(get\('roomcode'\)\)/);
 assert.match(js,/get\('roomtitle'\)\.after\(get\('roomcode'\),get\('sync-status'\)\)/);
 assert.match(js,/bar\.prepend\(get\('reactbar'\)\)/);
 assert.match(js,/get\('chatform'\)\.before\(quick\)/);
 assert.doesNotMatch(js,/createElement\(['"](?:video|iframe)['"]|watchify\.example|5YLEVS|1 watching/);
});

test('phone menu keeps secondary controls in tools and restores the desktop menu',()=>{
 const js=read('public/mobile-cinema.js');
 assert.match(js,/trigger\.onclick = \(\) => openSheet\(phoneMenu\)/);
 assert.match(js,/trigger\.onclick = desktopMenu/);
 const phoneMenu=js.split('phoneMenu.append(')[1].split('people.append(')[0];
 assert.deepEqual([...phoneMenu.matchAll(/option\('[^']+','([^']+)'/g)].map(m=>m[1]),
   ['Room members','Player tools','Invite friends']);
 assert.match(phoneMenu,/\bexit,/);
 assert.match(js,/option\('exit','Leave room',showLeave\)/);
 assert.match(js,/options\.append\(theatre,option\('upload','Choose a video'/);
 assert.doesNotMatch(js,/option\('mini','Mini-player'/);
 assert.match(js,/iconButton\('mini','Mini-player',\(\)=>get\('open-mini-player'\)\.click\(\)/);
 assert.match(js,/bar\.append\(mini,playerTools\)/);
});

test('room refresh leaves phone reactions beside the player on resize',()=>{
 const js=read('public/room-refresh.js');
 const layout=js.slice(js.indexOf('const layout='),js.indexOf("mq.addEventListener('change',layout)"));
 const react={};
 const mq={matches:true};
 let parent,bar=null;
 const run=vm.runInNewContext(layout+'\nlayout',{
   mq,react,room:{querySelector:s=>s==='.phone-bar'?bar:null},
   tools:{prepend:node=>{assert.equal(node,react);parent='tools'}},
   anchor:{after:node=>{assert.equal(node,react);parent='chat'}}
 });
 run();
 assert.equal(parent,'tools');
 mq.matches=false;
 parent=bar='phone';
 run();
 assert.equal(parent,'phone');
 mq.matches=true;
 run();
 assert.equal(parent,'tools');
 mq.matches=false;
 bar=null;
 run();
 assert.equal(parent,'chat');
});

test('phone taps reveal and dismiss controls without pausing the room',()=>{
 const html=read('public/index.html');
 const shield={}, classes=new Set(['playing','idle']);
 let toggles=0;
 const script=html.slice(html.indexOf('function inlinePhonePlayer()'),html.indexOf("['mousemove', 'touchstart'"))+
   html.slice(html.indexOf('let clickT = null;'),html.indexOf("$('bigplay').onclick = toggle"));
 const context={
   $:id=>id==='shield'?shield:{classList:{contains:()=>true}},
   ui:{classList:{contains:name=>classes.has(name),add:name=>classes.add(name)}},
   wake:()=>classes.delete('idle'),fsEl:()=>null,fauxFs:false,
   setTimeout:fn=>{fn();return 1},toggle:()=>toggles++
 };
 shield.addEventListener=(type,fn)=>{if(type==='pointerdown')shield.down=fn};
 vm.runInNewContext(script,context);
 const tap=()=>{shield.down({pointerType:'touch'});shield.onclick()};
 tap();
 assert.equal(classes.has('idle'),false);
 tap();
 assert.equal(classes.has('idle'),true);
 tap();
 classes.delete('playing');
 tap();
 assert.equal(classes.has('idle'),false);
 assert.equal(toggles,0);
 context.$=id=>id==='shield'?shield:{classList:{contains:()=>false}};
 tap();
 assert.equal(toggles,1);
});
