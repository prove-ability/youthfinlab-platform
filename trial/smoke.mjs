import assert from 'node:assert/strict';
const base = process.argv[2];
const admin = process.argv[3]==='admin';
const login = admin?'/handler/sign-in':'/login';
for(const path of admin?['/protected']:['/','/invest','/ranking','/analysis','/news']){
  const res=await fetch(base+path,{redirect:'manual'});
  assert.ok([302,303,307,308].includes(res.status),path+' '+res.status);
  const url=new URL(res.headers.get('location'),base);
  assert.equal(url.origin,base);
  assert.equal(url.pathname,login);
}
const response=await fetch(base+login);
assert.equal(response.status,200);
const html=await response.text();
assert.match(html,admin?/<html/:/로그인하기/);
assert.doesNotMatch(html,/NEXT_HTTP_ERROR_FALLBACK|data-dgst="\d+"/);
if(!admin){
  const manifest=await fetch(base+'/manifest.webmanifest');
  assert.match(manifest.headers.get('content-type'),/application\/manifest/);
  const {icons}=await manifest.json();
  assert.ok(icons.length);
  for(const icon of icons){
    const url=new URL(icon.src,base);
    assert.equal(url.origin,base);
    assert.equal((await fetch(url)).status,200);
  }
}
console.log('Worker route checks passed',process.argv[3]);
