const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('advanced panel and client are integrated without changing the existing player',()=>{
 const html=fs.readFileSync('public/index.html','utf8'),js=fs.readFileSync('public/feature-suite.js','utf8');
 for(const id of ['feature-panel','features-toggle','call-audio','call-video','call-leave','feature-quality','player-diagnostics','friend-list','watch-history'])
 assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(js,/RTCPeerConnection/);assert.match(js,/getUserMedia/);assert.match(js,/chat-updated/);
 assert.match(html,/id="stage"/);
});
