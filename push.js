/* Per-installation alarms. Canonical values: centimetres RH00. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const low=$('push-low'),high=$('push-high'),save=$('push-save'),test=$('push-test'),stop=$('push-stop'),status=$('push-status'),badge=$('push-badge');
let offset=Number($('ref').value),auth,db,messaging,reg,cfg,doc=null,busy=false,available=false;
const valid=v=>v===null||(Number.isInteger(v)&&v>=4200&&v<=4700);
const identifier=()=>crypto.randomUUID();
const say=s=>{status.textContent=s};
function fromField(el,o=offset){if(el.value.trim()==='')return null;let x=el.valueAsNumber;if(!Number.isFinite(x))return NaN;return Math.round(o===-4380?x-o:x*100-o)}
function toField(el,v){el.value=v===null||!Number.isFinite(v)?'':offset===-4380?String(v+offset):((v+offset)/100).toFixed(2);el.step=offset===-4380?'1':'0.01';}
function units(){const label=offset===-4380?'(cm över sjökort)':offset===30?'(m RH2000)':'(m RH00)';$('push-unit-low').textContent=label;$('push-unit-high').textContent=label;}
function controls(){save.disabled=busy||!available;test.disabled=busy||!doc||!available;stop.disabled=busy||!doc;save.textContent=doc?'Spara larmgränser':'Aktivera larm';badge.textContent=doc?'Larm aktiverat':'Inte aktiverat';badge.classList.toggle('on',!!doc);}
function error(e){console.warn('Vänerkoll push:',e?.code||e?.name||'fel');say('Kunde inte slutföra åtgärden. Kontrollera internet och notisbehörighet, och försök igen.');}
function script(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
function ref(){return db.collection('vanerkollSubscriptions').doc(auth.currentUser.uid)}
async function token(){return messaging.getToken({vapidKey:cfg.vapidKey,serviceWorkerRegistration:reg})}
async function authReady(){if(auth.currentUser)return;await auth.signInAnonymously()}
function restoreFields(){toField(low,doc?.low??null);toField(high,doc?.high??null)}
$('ref').addEventListener('change',()=>{let a=fromField(low,offset),b=fromField(high,offset);offset=Number($('ref').value);units();toField(low,a);toField(high,b)});
save.onclick=async()=>{
 if(busy||!available)return;
 const a=fromField(low),b=fromField(high);if(!valid(a)||!valid(b)||(a===null&&b===null)||(a!==null&&b!==null&&a>=b)){say('Ange minst en giltig gräns. Den undre måste vara lägre än den övre.');return}
 if(Notification.permission==='denied'){say('Notiser är blockerade. Tillåt dem i enhetens inställningar.');return}
 busy=true;controls();
 try{
  // Permission request must happen directly within a user gesture on iOS.
  if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){say('Du behöver tillåta notiser för att aktivera larm.');return}
  await authReady();const t=await token();if(!t)throw Error('Missing token');
  const next={token:t,low:a,high:b,offset,revision:identifier(),testId:doc?.testId||'',updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
  await ref().set(next);doc={...next};say('Larm sparat. Nästa automatiska kontroll sker efter SMHI:s nästa dygnsmätning. Du kan begära en testnotis.');
 }catch(e){error(e)}finally{busy=false;controls()}
};
test.onclick=async()=>{if(busy||!doc)return;busy=true;controls();try{const id=identifier();await ref().update({testId:id,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});doc.testId=id;say('Testnotis begärd. Skickas vid nästa automatiska kontroll (normalt inom ett dygn).')}catch(e){error(e)}finally{busy=false;controls()}};
stop.onclick=async()=>{if(busy||!doc)return;busy=true;controls();try{await ref().delete();doc=null;try{await messaging.deleteToken()}catch(e){}restoreFields();say('Larm avstängt för denna installation.')}catch(e){error(e)}finally{busy=false;controls()}};
async function init(){
 units();controls();
 try{
  const res=await fetch('./push-config.json',{cache:'no-store'});cfg=res.ok?await res.json():null;
  if(!cfg?.enabled){say('Larmfunktionen är förberedd men notistjänsten är ännu inte ansluten.');return}
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches){say('Lägg först till Vänerkoll på hemskärmen och öppna appen därifrån för att aktivera notiser.');return}
  if(!('serviceWorker'in navigator)||!('Notification'in window)||!('PushManager'in window)){say('Den här webbläsaren stöder inte pushnotiser.');return}
  const cdn='https://www.gstatic.com/firebasejs/10.13.2/';
  await script(cdn+'firebase-app-compat.js');await Promise.all(['auth','firestore','messaging'].map(x=>script(cdn+'firebase-'+x+'-compat.js')));
  firebase.initializeApp(cfg.firebase);
  if(!(await firebase.messaging.isSupported())){say('Pushnotiser stöds inte i denna webbläsare.');return}
  auth=firebase.auth();db=firebase.firestore();messaging=firebase.messaging();
  reg=await navigator.serviceWorker.register('./firebase-messaging-sw.js',{scope:'./'});await navigator.serviceWorker.ready;
  await new Promise((ok,no)=>{let unsub=auth.onAuthStateChanged(()=>{unsub();ok()},no)});
  if(auth.currentUser){
   const snap=await ref().get();if(snap.exists){doc=snap.data();restoreFields();if(Notification.permission==='granted'){const t=await token();if(t!==doc.token){await ref().update({token:t,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});doc.token=t}}}
  }
  messaging.onMessage(payload=>{say((payload.notification?.title||'Vänerkoll')+' – '+(payload.notification?.body||''));if(Notification.permission==='granted')reg.showNotification(payload.notification?.title||'Vänerkoll',{body:payload.notification?.body||'',icon:'./icon.svg',tag:'vanerkoll'}).catch(()=>{})});
  available=true;say(doc?(Notification.permission==='granted'?'Dina larm är aktiverade.':'Larm sparat, men notisbehörigheten är avstängd.'):'Välj dina gränser och aktivera notiser.');
 }catch(e){error(e)}finally{controls()}
}
init();
})();
