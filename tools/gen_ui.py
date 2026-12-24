# Generate UI parts with PixelLab generate-ui-v2 (auth injected by proxy)
import json, sys, time, base64, urllib.request, concurrent.futures as cf
API="https://api.pixellab.ai/v2"; H={"Authorization":"Bearer dummy","Content-Type":"application/json"}
PAL="black, dark gunmetal grey, amber yellow accents"
JOBS={
 "panel":   ("pixel art game UI window frame, dark industrial sci-fi facility style, black gunmetal metal border with a thin yellow and black hazard stripe band along the top edge, small rivets in the corners, plain dark empty center, flat front view", 192,128),
 "button":  ("pixel art game UI button, dark gunmetal rectangle with thin amber yellow outline and small corner notches, industrial sci-fi facility, no text, flat front view", 96,32),
 "button_hover": ("pixel art game UI button pressed/highlighted state, dark gunmetal rectangle with bright amber yellow glowing outline and small corner notches, industrial sci-fi, no text, flat", 96,32),
 "bar":     ("pixel art empty horizontal gauge bar frame, thin dark metal frame with small end caps, industrial sci-fi, empty dark interior, flat", 128,16),
 "icon_instinct":   ("pixel art game icon, red beast claw slash marks, bold, dark outline, transparent background", 32,32),
 "icon_insight":    ("pixel art game icon, pale yellow-white eye inside a gear shaped frame, bold, dark outline, transparent background", 32,32),
 "icon_attachment": ("pixel art game icon, purple heart with a small cracked smiling mask face, bold, dark outline, transparent background", 32,32),
 "icon_repression": ("pixel art game icon, cyan iron shackle with chain link, bold, dark outline, transparent background", 32,32),
}
def run(name):
    prompt,w,h=JOBS[name]
    body={"description":prompt,"image_size":{"width":w,"height":h},"no_background":True}
    if name.startswith(("panel","button","bar")): body["color_palette"]=PAL
    r=json.load(urllib.request.urlopen(urllib.request.Request(API+"/generate-ui-v2",json.dumps(body).encode(),H)))
    jid=r.get("background_job_id")
    for _ in range(60):
        time.sleep(6)
        j=json.load(urllib.request.urlopen(urllib.request.Request(API+f"/background-jobs/{jid}",headers=H)))
        if j.get("status")=="completed":
            lr=j["last_response"]; imgs=lr.get("images") or [lr.get("image")]
            for i,im in enumerate(imgs):
                if im and im.get("base64"): open(f"{name}_{i}.png","wb").write(base64.b64decode(im["base64"]))
                elif im and im.get("url"): urllib.request.urlretrieve(im["url"],f"{name}_{i}.png")
            return name, j.get("usage"), len(imgs)
        if j.get("status") not in ("processing","pending","queued"): return name, j.get("status"), str(j)[:300]
    return name,"timeout",None
names=sys.argv[1:] or list(JOBS)
with cf.ThreadPoolExecutor(8) as ex:
    for res in ex.map(run,names): print(res)
