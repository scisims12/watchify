const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('v2 static assets and SEO are wired to the existing page',()=>{const h=read('public/index.html');assert.match(h,/href="\/v2.css"/);assert.match(h,/src="\/v2.js"/);assert.match(h,/name="description"/);assert.equal(JSON.parse(read('public/manifest.webmanifest')).start_url,'/');});
test('v2 media capability route replaces unprotected static uploads',()=>{const s=read('server.js');assert.match(s,/app.get\('\/uploads\/:filename'/);assert.doesNotMatch(s,/app.use\('\/uploads', express.static/);assert.match(s,/timingSafeEqual\(Buffer.from\(token\), Buffer.from\(room.mediaToken\)\)/);});
