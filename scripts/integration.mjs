import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../transaction/package.json',import.meta.url));
const {Kafka}=require('kafkajs');
import {randomUUID} from 'node:crypto';
const key=process.env.INTERNAL_API_KEY??'local_only_change_me';
const ports={9000:Number(process.env.ACCOUNT_PORT??9000),9001:Number(process.env.AUTH_PORT??9001),9002:Number(process.env.TRANSACTION_PORT??9002)};
async function request(port,path,body,method='GET',headers={}) {
 const response=await fetch(`http://localhost:${ports[port]}${path}`,{method,headers:{'content-type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await response.json();return {status:response.status,data};
}
async function wait(id) {for(let n=0;n<60;n++){const {data}=await request(9002,`/api/transaction/${id}`,undefined,'GET',{'x-internal-api-key':key});if(data.status!=='PENDING')return data;await new Promise(r=>setTimeout(r,500));}throw new Error(`Operation ${id} remained PENDING`);}
async function main(){
 const suffix=randomUUID();
 const aliceEmail=`alice-${suffix}@example.test`;const bobEmail=`bob-${suffix}@example.test`;
 const alice=await request(9001,'/api/auth/register',{email:aliceEmail,password:'StrongTestPass123!'},'POST');
 const bob=await request(9001,'/api/auth/register',{email:bobEmail,password:'StrongTestPass123!'},'POST');
 assert.equal(alice.status,201);assert.equal(bob.status,201);console.log('PASS registration');
 const login=await request(9001,'/api/auth/login',{email:aliceEmail,password:'StrongTestPass123!'},'POST');assert.equal(login.status,201);assert.ok(login.data.accessToken);console.log('PASS login');
 const refresh=await request(9001,'/api/auth/refresh',{refreshToken:login.data.refreshToken},'POST');assert.equal(refresh.status,201);console.log('PASS refresh');
 const me=await request(9001,'/api/auth/me',undefined,'GET',{authorization:`Bearer ${refresh.data.accessToken}`});assert.equal(me.data.id,alice.data.userId);console.log('PASS protected user');
 async function operation(userId,type,amount,recipientId,operationId=randomUUID()){const payload={userId,type,amount,operationId,...(recipientId?{recipientId}:{})};const response=await request(9002,'/api/transaction',payload,'POST',{'x-internal-api-key':key});assert.equal(response.status,201,JSON.stringify(response));return {payload,result:await wait(operationId)};}
 const deposit=await operation(alice.data.userId,'DEPOSIT','500');assert.equal(deposit.result.status,'COMPLETED');console.log('PASS deposit');
 if(process.env.SKIP_KAFKA_DUPLICATE!=='1'){
 const kafka=new Kafka({clientId:'integration-test',brokers:['localhost:29092']});
 const producer=kafka.producer();await producer.connect();
 const duplicate={eventId:randomUUID(),occurredAt:new Date().toISOString(),version:1,data:{transactionId:deposit.payload.operationId,userId:deposit.payload.userId,recipientId:null,amount:'500',type:'DEPOSIT'}};
 await producer.send({topic:'TransactionSaved',messages:[{key:deposit.payload.operationId,value:JSON.stringify(duplicate)}]});
 await new Promise(resolve=>setTimeout(resolve,1500));
 await producer.disconnect();console.log('PASS duplicate Kafka delivery submitted');
 }
 const withdrawal=await operation(alice.data.userId,'WITHDRAWL','150');assert.equal(withdrawal.result.status,'COMPLETED');console.log('PASS withdrawal');
 const transfer=await operation(alice.data.userId,'TRANSFER','120',bob.data.userId);assert.equal(transfer.result.status,'COMPLETED');console.log('PASS transfer');
 const failure=await operation(alice.data.userId,'WITHDRAWL','500');assert.equal(failure.result.status,'FAILED');console.log('PASS insufficient funds');
 const repeat=await request(9002,'/api/transaction',deposit.payload,'POST',{'x-internal-api-key':key});assert.equal(repeat.data.status,'COMPLETED');console.log('PASS idempotent retry');
 const conflict=await request(9002,'/api/transaction',{...deposit.payload,amount:'501'},'POST',{'x-internal-api-key':key});assert.equal(conflict.status,409);console.log('PASS operationId conflict');
 const credits=await Promise.all(Array.from({length:8},()=>operation(alice.data.userId,'DEPOSIT','10')));assert.ok(credits.every(x=>x.result.status==='COMPLETED'));console.log('PASS concurrent deposits');
 const transfers=await Promise.all(Array.from({length:5},()=>operation(alice.data.userId,'TRANSFER','20',bob.data.userId)));assert.ok(transfers.every(x=>x.result.status==='COMPLETED'));console.log('PASS concurrent transfers');
 const finalAlice=await request(9000,`/api/users/${alice.data.userId}`,undefined,'GET',{'x-internal-api-key':key});const finalBob=await request(9000,`/api/users/${bob.data.userId}`,undefined,'GET',{'x-internal-api-key':key});
 assert.equal(finalAlice.data.balance,'210');assert.equal(finalBob.data.balance,'220');console.log('PASS final balances: Alice 210, Bob 220');
 const list=await request(9002,`/api/transaction?userId=${alice.data.userId}&status=COMPLETED&type=DEPOSIT&limit=5&offset=0`,undefined,'GET',{'x-internal-api-key':key});assert.equal(list.status,200);assert.ok(Array.isArray(list.data));assert.ok(list.data.length<=5);assert.ok(list.data.every(x=>x.type==='DEPOSIT'&&x.status==='COMPLETED'));console.log('PASS filtering and pagination');
}
test('financial saga integration',main);
