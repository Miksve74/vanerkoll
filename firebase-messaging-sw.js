/* Explicit registration in push.js keeps the worker within /vanerkoll/. */
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');
importScripts('./push-sw-config.js');
if(self.VANERKOLL_CONFIG?.enabled){
 firebase.initializeApp(self.VANERKOLL_CONFIG.firebase);
 firebase.messaging(); // FCM displays notification payloads in the background.
}
