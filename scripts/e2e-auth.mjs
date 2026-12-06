import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
test('Auth HTTP and JWT E2E',async()=>{
const email=`auth-${randomUUID()}@example.test`;
async function call(path,method='GET',body,token){const response=await fetch('http://localhost:9001/api/auth'+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()};}
const registered=await call('/register','POST',{email,password:'StrongTestPass123!'});assert.equal(registered.status,201);console.log('PASS Auth registration');
const login=await call('/login','POST',{email,password:'StrongTestPass123!'});assert.equal(login.status,201);console.log('PASS Auth login');
const wrongKind=await call('/refresh','POST',{refreshToken:login.data.accessToken});assert.equal(wrongKind.status,401);console.log('PASS Auth rejects access token as refresh');
const refreshed=await call('/refresh','POST',{refreshToken:login.data.refreshToken});assert.equal(refreshed.status,201);console.log('PASS Auth refresh');
const reused=await call('/refresh','POST',{refreshToken:login.data.refreshToken});assert.equal(reused.status,401);console.log('PASS Auth refresh token reuse rejected');
const me=await call('/me','GET',undefined,refreshed.data.accessToken);assert.equal(me.data.email,email);console.log('PASS Auth protected route');

});
