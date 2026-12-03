import {initializeApp,cert} from 'firebase-admin/app';
import {getFirestore,FieldValue} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
const raw=process.env.FIREBASE_SERVICE_ACCOUNT;
if(!raw)throw Error('Missing Firebase credentials');
initializeApp({credential:cert(JSON.parse(raw))});
const db=getFirestore(), messaging=getMessaging();
const snap=await db.collection('vanerkollSubscriptions').get();
let sent=0,skipped=0,errors=0;
for(const d of snap.docs){
 const sub=d.data(), marker=db.collection('vanerkollGreetings20261203').doc(d.id);
 if(typeof sub.token!=='string'||!sub.token)continue;
 // Reserve once before sending to avoid duplicate greetings on reruns.
 const claimed=await db.runTransaction(async tx=>{const m=await tx.get(marker);const s=await tx.get(d.ref);if(m.exists||!s.exists||s.data().token!==sub.token)return false;tx.create(marker,{createdAt:FieldValue.serverTimestamp()});return true});
 if(!claimed){skipped++;continue}
 try{
  await messaging.send({token:sub.token,notification:{title:'Hej pappa! ☀️❤️',body:'Nu har du din alldeles egna Vänern-app! Hoppas du får mycket glädje av den. Kram från Mikael!'},webpush:{headers:{TTL:'3600'},notification:{icon:'https://miksve74.github.io/vanerkoll/icon.svg',tag:'vanerkoll-greeting-20261203'},fcmOptions:{link:'https://miksve74.github.io/vanerkoll/'}}});
  sent++;
 }catch(e){errors++;console.error('Greeting failed:',e?.code||'unknown')}
}
console.log('Greeting sent:',sent,'skipped:',skipped,'errors:',errors);
if(errors)process.exitCode=1;
