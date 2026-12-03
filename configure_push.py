"""Generate public browser configuration; never put service-account data in site/."""
import os,json,pathlib
raw=os.getenv("FIREBASE_WEB_CONFIG","").strip()
vapid=os.getenv("FIREBASE_VAPID_KEY","").strip()
enabled=bool(raw and vapid and os.getenv("PUSH_BACKEND_READY","")=="true")
obj={"enabled":False}
if enabled:
    config=json.loads(raw)
    keys=("apiKey","authDomain","projectId","messagingSenderId","appId")
    if not all(isinstance(config.get(k),str) and config[k] for k in keys):
        raise ValueError("Missing public Firebase web configuration")
    if len(vapid)!=87:
        raise ValueError("Invalid public VAPID key length")
    obj={"enabled":True,"firebase":{k:config[k] for k in keys},"vapidKey":vapid}
site=pathlib.Path("site")
site.mkdir(exist_ok=True)
encoded=json.dumps(obj,ensure_ascii=True,separators=(",",":"))
(site/"push-config.json").write_text(encoded)
(site/"push-sw-config.js").write_text("self.VANERKOLL_CONFIG="+encoded+";")
