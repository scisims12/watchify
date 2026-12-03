const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('turn config and protected friend requests are available',()=>{
 const server=fs.readFileSync('server.js','utf8');
 assert.match(server,/app.get\('\/rtc-config'/);
 assert.match(server,/TURN_CREDENTIAL/);
 assert.match(server,/friendRequests\.delete\(key\)/);
 assert.match(server,/Date\.now\(\)>request\.expires/);
});
test('saved history can request paused room-wide resume',()=>{
 const src=fs.readFileSync('public/feature-suite.js','utf8');
 assert.match(src,/pendingResume=/);
 assert.match(src,/socket.emit\('control',\{playing:false,time:t,seq:s.seq\}\)/);
});
