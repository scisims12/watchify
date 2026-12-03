const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('mobile cinema room must stay hidden until a successful join',()=>{
  const css=fs.readFileSync('public/mobile-cinema.css','utf8');
  const html=fs.readFileSync('public/index.html','utf8');
  assert.match(html,/<section id="room" class="hidden">/);
  assert.match(css,/#room\.hidden\s*\{\s*display:\s*none\s*!important/);
  assert.match(css,/#room:not\(\.hidden\)\s*\{\s*display:\s*flex\s*!important/);
  assert.doesNotMatch(css,/#room\s*\{\s*display:\s*flex\s*!important/);
});
test('desktop behavior and Home element remain untouched',()=>{
  const html=fs.readFileSync('public/index.html','utf8');
  assert.match(html,/<section id="home">/);
  assert.match(html,/classList\.add\('hidden'\);\s*\$\('room'\)\.classList\.remove\('hidden'\)/);
});
