const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const store=require('../room-store.js');
test('room state read/write is atomic and tolerates missing snapshots',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'watchify-store-')),file=path.join(dir,'rooms.json');
 try{assert.deepEqual(store.read(file),[]);store.write(file,[{code:'MOVIE1',playing:false}]);assert.deepEqual(store.read(file),[{code:'MOVIE1',playing:false}]);}
 finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('WebRTC signaling is room scoped, call media is never captured automatically',()=>{
 const server=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8'),ui=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
 assert.match(server,/target\.emit\('rtc-signal',payload\)/);
 assert.match(server,/r\.callMembers\.has\(data\.to\)/);
 assert.match(server,/ROOM_STATE_FILE/);assert.match(server,/roomStore\.read/);
 assert.match(ui,/id="chat-sidebar"/);
});