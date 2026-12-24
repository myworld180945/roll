import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/stock.js';
Object.assign(process.env,{APP_PASSWORD:'test-password',SESSION_SECRET:'test-session-secret',DB_ACCESS_TOKEN:'test-token',SUPABASE_URL:'https://example.invalid',SUPABASE_KEY:'test-key'});
async function call(body,cookie='',origin='https://stock.example'){
  const headers={},res={setHeader(k,v){headers[k]=v},status(n){this.code=n;return this},json(v){this.body=v;return this}};
  await handler({method:'POST',headers:{host:'stock.example',origin,cookie},body},res);
  return {status:res.code,body:res.body,headers};
}
test('rejects unauthenticated and cross-origin requests',async()=>{
  assert.equal((await call({action:'list'})).status,401);
  assert.equal((await call({action:'login',password:'test-password'},'','https://evil.example')).status,403);
  assert.equal((await call({action:'login',password:'wrong'})).status,401);
});
test('signed session accesses RPC and rejects tampering',async()=>{
  const login=await call({action:'login',password:'test-password'});
  assert.equal(login.status,200);
  const cookie=login.headers['Set-Cookie'].split(';')[0];
  assert.match(login.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict/);
  const original=globalThis.fetch;
  globalThis.fetch=async(_url,opts)=>{assert.equal(JSON.parse(opts.body).p_action,'list');return {ok:true,json:async()=>[]}};
  try{assert.deepEqual((await call({action:'list'},cookie)).body.result,[]);
    assert.equal((await call({action:'list'},cookie+'x')).status,401);
  }finally{globalThis.fetch=original}
});
