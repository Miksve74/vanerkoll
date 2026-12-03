# Vänerkoll pushnotiser (0.5)

Push är avstängt som standard. Den befintliga appen fungerar utan Firebase. För att aktivera krävs ett separat Firebase-projekt (Spark) och följande engångskonfiguration:

1. Skapa ett projekt i Firebase Console, registrera en webbapp (ingen Firebase Hosting behövs). Spara webbappens publika config som JSON (apiKey, authDomain, projectId, messagingSenderId, appId).
2. Authentication → Sign-in method → Anonymous → Enable. Lägg till miksve74.github.io under Authorized domains.
3. Firestore Database → Create database i Standard edition, välj EU-region, starta i Production mode. Publicera exakt firestore.rules från detta repo. Använd inte testläge eller öppna regler.
4. Project settings → Cloud Messaging → Web Push certificates → Generate key pair. Kopiera endast den publika VAPID-nyckeln. Kontrollera att FCM HTTP v1 är aktiverat.
5. Project settings → Service accounts: skapa en service account credential för servern, helst dedikerad med Firestore read/write och Firebase Cloud Messaging send-behörighet. Lägg JSON direkt som GitHub Actions repository secret FIREBASE_SERVICE_ACCOUNT. Lägg aldrig nyckeln i en commit eller chatt.
6. GitHub → Settings → Secrets and variables → Actions → Variables: FIREBASE_WEB_CONFIG (JSON), FIREBASE_VAPID_KEY (publik nyckel). Först efter att ovan är klart, sätt PUSH_BACKEND_READY till true. Secrets får aldrig kopieras till variables.
7. Kör workflow Uppdatera och publicera Vänerkoll manuellt. På iPhone (iOS 16.4+) lägg till Vänerkoll på hemskärmen, öppna från ikonen, välj gränser och aktivera. Begär testnotis, kör workflow igen och kontrollera att notisen verkligen levereras på låst mobil. Kontrollera loggar och att en andra körning inte upprepar samma notis.
8. Dagliga körningar kl 09:35 UTC (10:35 CET, 11:35 CEST). Testnotis skickas vid nästa kontroll. Gränser är strikt under/över, likhet ligger inom intervallet. Initialt utanför intervall larmar vid första kontroll. Notis vid återgång till normalintervallet. Avstängning raderar registrering; privat leveransstatus är serverstyrd.

Larm använder samma RH00-kanoniska värden som appen och skickar visning i valt höjdsystem vid sparandet. Ingen e-post eller telefon krävs. Firebase anonymous UID, push-token och gränser lagras i Firestore. Endast ägaren får läsa/ändra sin prenumeration; servern håller leveransstatus. Inga tokens ska visas i loggar eller publiceras. Spark har kvoter; vid större spridning behövs ytterligare missbruksskydd (App Check, kvotövervakning och per-enhet rate limits). Detta är inte ett säkerhets-/översvämningsvarningssystem. 
