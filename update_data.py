"""Download SMHI hydroobs station 20059; source centimetres RH00."""
import csv, datetime as dt, json, pathlib, re, time, urllib.request, urllib.error
BASE = "https://opendata-download-hydroobs.smhi.se/api/version/latest/parameter/3/station/20059"
CACHE = pathlib.Path(".cache/archive.json")
OUT = pathlib.Path("site/data.json")
def get(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent":"Vanerkoll/0.1 (public SMHI data viewer)"}), timeout=90) as r:
                return r.read().decode("utf-8-sig")
        except (urllib.error.URLError, TimeoutError) as e:
            if isinstance(e, urllib.error.HTTPError) and e.code in (400,404,406): raise
            if attempt == 2: raise
            time.sleep(3*(attempt+1))
def day(s):
    if isinstance(s,(int,float)):
        return dt.datetime.fromtimestamp(s/1000,dt.timezone.utc).astimezone(dt.timezone(dt.timedelta(hours=1))).date().isoformat()
    return dt.date.fromisoformat(str(s)[:10]).isoformat()
def item(d,v,q):
    try:
        v=float(str(v).replace(",","."))
        if not 4200 <= v <= 4700: return None
        return [day(d),round(v,2),str(q or "O")[:1]]
    except (ValueError,TypeError,OverflowError): return None
def download(period):
    url=BASE+"/period/"+period+"/data"
    try:
        j=json.loads(get(url+".json"))
        rows=[item(r["date"],r["value"],r.get("quality","O")) for r in j["value"]]
        rows=[r for r in rows if r]
        if rows:return rows
    except (urllib.error.HTTPError,ValueError,KeyError,TypeError) as e:
        print("JSON fallback",period,e)
    raw=get(url+".csv")
    rows=[]
    for r in csv.reader(raw.splitlines(),delimiter=";"):
        if not r or not re.fullmatch(r"\d{4}-\d{2}-\d{2}",r[0].strip()):continue
        # The CSV date is UTC; convert midnight-adjacent observations to fixed Swedish standard time.
        date=r[0].strip()
        idx=1
        if len(r)>2 and re.fullmatch(r"\d{2}:\d{2}(?::\d{2})?",r[1].strip()):
            date=(dt.datetime.fromisoformat(date+"T"+r[1].strip())+dt.timedelta(hours=1)).date().isoformat()
            idx=2
        if len(r)<=idx:continue
        row=item(date,r[idx],r[idx+1] if len(r)>idx+1 else "O")
        if row:rows.append(row)
    if not rows:raise RuntimeError("No valid observations in "+period+"; CSV header: "+raw[:800])
    return rows
def merge(target,rows):
    priority={"G":3,"Y":2,"O":1}
    for r in rows:
        old=target.get(r[0])
        if old is None or priority.get(r[2],0)>=priority.get(old[2],0):target[r[0]]=r
def main():
    metadata=json.loads(get(BASE+".json"))
    periods=[p["key"] for p in metadata.get("period",[])]
    print("Available periods",periods)
    archive="corrected-archive"
    if CACHE.exists():
        history=json.loads(CACHE.read_text())
    else:
        history=download(archive)
        if len(history)<25000 or min(r[0] for r in history)>"1939-01-01":
            raise RuntimeError("Unexpected archive coverage: "+str(len(history)))
        CACHE.parent.mkdir(exist_ok=True)
        CACHE.write_text(json.dumps(history,separators=(",",":")))
    combined={}
    merge(combined,history)
    recent=[p for p in periods if p!=archive and ("month" in p or "day" in p or "hour" in p or "year" in p)]
    # Try longer recent periods first; latest-day then supplies the newest observations.
    recent.sort(key=lambda p:0 if "year" in p or "month" in p else 1 if "day" in p else 2)
    if not recent:recent=["latest-day"]
    for p in recent:
        try:
            data=download(p)
            print(p,len(data),min(r[0] for r in data),max(r[0] for r in data))
            merge(combined,data)
        except Exception as e:
            print("Recent period unavailable:",p,e)
    values=sorted(combined.values())
    if len(values)<25000:raise RuntimeError("Insufficient data")
    gap=sum(max(0,(dt.date.fromisoformat(b[0])-dt.date.fromisoformat(a[0])).days-1) for a,b in zip(values,values[1:]))
    print("Coverage",values[0],values[-1],len(values),"missing days",gap)
    if (dt.date.today()-dt.date.fromisoformat(values[-1][0])).days>7:
        raise RuntimeError("Latest observation older than 7 days; refusing stale deployment")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"reference":"RH00","source":"SMHI hydroobs 3/20059","values":values,"missingDays":gap},separators=(",",":")),encoding="utf-8")
if __name__=="__main__":main()
