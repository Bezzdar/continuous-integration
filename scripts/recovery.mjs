import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
test('Kafka and service recovery',async()=>{
const key=process.env.INTERNAL_API_KEY??'local_only_change_me';
function compose(...args){execFileSync('docker',['compose',...args],{stdio:'inherit'});}
async function request(port,path,body,method='GET',keyHeader=false){const response=await fetch(`http://localhost:${port}${path}`,{method,headers:{'content-type':'application/json',...(keyHeader?{'x-internal-api-key':key}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()};}
async function wait(id){for(let i=0;i<120;i++){try{const result=await request(9002,`/api/transaction/${id}`,undefined,'GET',true);if(result.data.status==='COMPLETED')return result.data;}catch{}await new Promise(r=>setTimeout(r,500));}throw new Error(`Operation ${id} did not recover`);}
async function post(userId){const operationId=randomUUID();const response=await request(9002,'/api/transaction',{userId,operationId,type:'DEPOSIT',amount:'10'},'POST',true);assert.equal(response.status,201);return operationId;}
let kafkaStopped=false,accountStopped=false;
try {
 const email=`recovery-${randomUUID()}@example.test`;
 const registration=await request(9001,'/api/auth/register',{email,password:'StrongTestPass123!'},'POST');assert.equal(registration.status,201);const userId=registration.data.userId;
 compose('stop','kafka');kafkaStopped=true;
 const kafkaId=await post(userId);
 const pending=await request(9002,`/api/transaction/${kafkaId}`,undefined,'GET',true);assert.equal(pending.data.status,'PENDING');console.log('PASS outbox holds operation during Kafka outage');
 compose('start','kafka');kafkaStopped=false;await wait(kafkaId);console.log('PASS operation recovers after Kafka restart');
 compose('stop','account');accountStopped=true;
 const accountId=await post(userId);const pendingAccount=await request(9002,`/api/transaction/${accountId}`,undefined,'GET',true);assert.equal(pendingAccount.data.status,'PENDING');
 compose('start','account');accountStopped=false;await wait(accountId);console.log('PASS operation recovers after Account restart');
 compose('stop','kafka');kafkaStopped=true;
 const transactionId=await post(userId);
 compose('restart','transaction');
 compose('start','kafka');kafkaStopped=false;await wait(transactionId);console.log('PASS Transaction publishes stored outbox after restart');
 const user=await request(9000,`/api/users/${userId}`,undefined,'GET',true);assert.equal(user.data.balance,'30');console.log('PASS final balance after recovery');
} finally {if(kafkaStopped) compose('start','kafka');if(accountStopped) compose('start','account');}

});
