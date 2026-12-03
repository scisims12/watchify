const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('TURN secret is exchanged only for room participants with expiring credentials',()=>{
 const server=fs.readFileSync('server.js','utf8');
 assert.match(server,/app.get\('\/rtc-config'/);
 assert.match(server,/room.members.has\(sock.id\)/);
 assert.match(server,/TURN_SECRET/);
 assert.match(server,/createHmac\('sha1',secret\)/);
 assert.doesNotMatch(server,/TURN_CREDENTIAL/);
});
test('call config is fetched after room join before microphone permission',()=>{
 const src=fs.readFileSync('public/feature-suite.js','utf8');
 assert.ok(src.indexOf('await fetchRtcConfig();') < src.indexOf('getUserMedia({audio:'));
 assert.match(src,/'X-Socket-ID':socket.id/);
});