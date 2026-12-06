import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
test('Account HTTP E2E',async()=>{
const key=process.env.INTERNAL_API_KEY??'local_only_change_me';
const email=`account-${randomUUID()}@example.test`;
async function call(path,method='GET',body){const response=await fetch('http://localhost:9000'+path,{method,headers:{'content-type':'application/json','x-internal-api-key':key},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()};}
const created=await call('/api/users','POST',{email,passwordHash:'test-hash-only'});assert.equal(created.status,201);console.log('PASS Account create user');
const id=created.data.id;const found=await call('/api/users/'+id);assert.equal(found.data.email,email);console.log('PASS Account get user');
const updated=await call('/api/users/'+id,'PATCH',{name:'Student'});assert.equal(updated.data.name,'Student');console.log('PASS Account update user');
const duplicate=await call('/api/users','POST',{email,passwordHash:'test-hash-only'});assert.equal(duplicate.status,409);console.log('PASS Account unique email');
const deleted=await call('/api/users/'+id,'DELETE');assert.equal(deleted.data.deleted,true);console.log('PASS Account delete user');

});
