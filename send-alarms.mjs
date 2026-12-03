import {readFile} from 'node:fs/promises';
import {initializeApp,cert} from 'firebase-admin/app';
import {getFirestore,FieldValue} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {plan,formatLevel} from './alarm-logic.mjs';
const credentials=process.env.FIREBASE_SERVICE_ACCOUNT;
if(!credentials){console.log('Push not configured; no messages sent');process.exit(0)}
const config=JSON.parse(await readFile('site/push-config.json','utf8'));
if(!config.enabled){console.log('Push disabled; no messages sent');process.exit(0)}
const account=JSON.parse(credentials);
if(account.project_id!==config.firebase.projectId)throw Error('Firebase project mismatch');
const data=JSON.parse(await readFile('site/data.json','utf8'));
if(data.reference!=='RH00'||!data.values?.length)throw Error('Invalid water data');
const [date,value]=data.values.at(-1), age=(Date.now()-Date.parse(date+'T00:00:00Z'))/86400000;
if(!Number.isFinite(value)||value<4200||value>4700||age>3||age<0){console.log('No fresh observation; alerts skipped');process.exit(0)}
initializeApp({credential:cert(account)});const db=getFirestore(),messaging=getMessaging();
const snap=await db.collection('vanerkollSubscriptions').get();
let count=0,errors=0;
for(const d of snap.docs){
 const sub=d.data(),state=db.collection('vanerkollDelivery').doc(d.id);
 try{
  const s=await state.get(), prev=s.exists?s.data():null;
  const {kind,next}=plan(value,date,sub,prev);
  if(!kind&&prev&&prev.date===next.date&&prev.revision===next.revision&&prev.testId===next.testId)continue;
  if(kind){
   const v=formatLevel(value,sub.offset),prefix='Vänern: '+v+' ('+date+'). ';
   const title=kind==='low'?'Vänerkoll – lågt vattenstånd':kind==='high'?'Vänerkoll – högt vattenstånd':kind==='normal'?'Vänerkoll – inom dina gränser':'Vänerkoll – testnotis';
   const body=prefix+(kind==='low'?'Under din gräns '+formatLevel(sub.low,sub.offset)+'.':kind==='high'?'Över din gräns '+formatLevel(sub.high,sub.offset)+'.':kind==='normal'?'Vattenståndet är tillbaka inom ditt intervall.':'Dina notiser fungerar.');
   // Recheck the subscription before delivery in case the user disabled/changed it.
   const latest=await d.ref.get();
   if(!latest.exists||latest.data().revision!==sub.revision||latest.data().token!==sub.token||latest.data().testId!==sub.testId)continue;
   await messaging.send({token:sub.token,notification:{title,body},webpush:{headers:{TTL:'86400'},notification:{icon:'https://miksve74.github.io/vanerkoll/icon.svg',tag:'vanerkoll-water'},fcmOptions:{link:'https://miksve74.github.io/vanerkoll/'}}});
   count++;
  }
  await state.set({...next,checkedAt:FieldValue.serverTimestamp()});
 }catch(e){
  const code=e?.code||'unknown';if(['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(code)){
   await db.runTransaction(async tx=>{const x=await tx.get(d.ref);if(x.exists&&x.data().token===sub.token&&x.data().revision===sub.revision){tx.delete(d.ref);tx.delete(state)}}); 
  }else{errors++;console.error('Delivery failed:',code)}
 }
}
console.log('Push notifications sent:',count,'errors:',errors);
if(errors)process.exitCode=1;
