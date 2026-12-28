"""Reads the narration aloud with one deep, calm voice (Kokoro, am_onyx). usage: render.py jobs.json out shard shards"""
import json,sys,os,subprocess,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
from lex import say
jobs=json.load(open(sys.argv[1]));out=sys.argv[2];n,m=int(sys.argv[3]),int(sys.argv[4]);os.makedirs(out,exist_ok=True)
w=lambda j:sum(len(x) for x in j['s']) if j['type']=='ex' else sum(len(c[2]) for c in j['cues'])
load=[0]*m;mine=[]
for j in sorted(jobs,key=w,reverse=True):
    k=load.index(min(load));load[k]+=w(j)
    if k==n:mine.append(j)
K=Kokoro('kokoro-v1.0.onnx','voices-v1.0.bin');SR=24000
def talk(t,speed):
    x,r=K.create(say(t),voice='am_onyx',speed=speed,lang='en-us');assert r==SR
    a=np.where(np.abs(x)>.004)[0];x=x[max(0,a[0]-480):a[-1]+1200]
    k=240;x[:k]*=np.linspace(0,1,k);x[-k:]*=np.linspace(1,0,k);return x.astype(np.float32)
F='bass=g=2.5:f=120:w=0.7,volume=%.2fdB,alimiter=limit=0.85:level=false'
def save(x,path,codec):
    v=x[np.abs(x)>.01];g=-19.5-20*np.log10(np.sqrt((v**2).mean()));sf.write('t%d.wav'%n,x,SR)
    subprocess.run(['ffmpeg','-y','-v','error','-i','t%d.wav'%n,'-af',F%g,'-ac','1','-ar','24000',*codec,path],check=True)
for j in mine:
    if j['type']=='ex':
        parts,t,times=[],0.0,[]
        for s in j['s']:
            gap=np.zeros(int((.25 if t==0 else .75)*SR),np.float32);x=talk(s,.93);parts+=[gap,x];t+=len(gap)/SR;times.append([round(t,3),round(t+len(x)/SR,3)]);t+=len(x)/SR
        parts.append(np.zeros(int(.4*SR),np.float32));save(np.concatenate(parts),f"{out}/{j['id']}.mp3",['-c:a','libmp3lame','-b:a','40k'])
        json.dump({'id':j['id'],'t':times},open(f"{out}/{j['id']}.ex.json",'w'))
    else:
        y=np.zeros(int(j['dur']*SR)+1,np.float32);c=j['cues'];fast=0
        for i,(a,z,t) in enumerate(c):
            room=(c[i+1][0] if i+1<len(c) else j['dur'])-a-.08;sp=.95;x=talk(t,sp)
            for _ in range(3):
                if len(x)/SR<=room:break
                sp=min(1.4,sp*len(x)/SR/room*1.02);x=talk(t,sp)
            fast=max(fast,sp);p=int(a*SR);e=min(len(y),p+len(x));y[p:e]+=x[:e-p]
            if len(x)/SR>room+.05:print('OVER',j['id'],i,round(len(x)/SR-room,2))
        save(y,f"{out}/{j['id']}.m4a",['-c:a','aac','-b:a','64k']);print(j['id'],'fastest',round(fast,2))
    print('done',j['type'],j['id'],flush=True)
