"""Writes content/voice/times.js. usage: times.py jobs.json audiodir times.js"""
import json,sys,os
def h(t):
    v=0;b=t.encode('utf-16-le')
    for i in range(0,len(b),2):v=(v*31+b[i]+256*b[i+1])&0xffffffff
    return v-(1<<32) if v>>31 else v
o={}
for j in json.load(open(sys.argv[1])):
    p=f"{sys.argv[2]}/{j['id']}.ex.json"
    if j['type']=='ex' and os.path.exists(p):o[j['id']]={'h':h('|'.join(j['s'])),'t':[[round(a,2),round(b,2)] for a,b in json.load(open(p))['t']]}
open(sys.argv[3],'w').write('/* When each scene starts and ends in its recording, and a checksum of the words that were read. */\nwindow.PIT_VOICE='+json.dumps(o,separators=(',',':'))+';\n');print(len(o))
