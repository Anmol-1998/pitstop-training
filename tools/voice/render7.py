"""Reads everything aloud in voice 7 and listens to each piece, so nothing is swallowed.
usage: render7.py jobs.json out shard shards modeldir sttdir
Voice: Kyutai Pocket TTS (weights CC BY 4.0) following reference.wav, which is itself a computer voice (Supertonic), not a person."""
import json,sys,os,re,glob,subprocess,time,difflib,numpy as np,soundfile as sf,sherpa_onnx as s
from math import gcd
from scipy.signal import resample_poly
from num2words import num2words
from lex7 import say
jobs=json.load(open(sys.argv[1]));out,n,m,md,sd=sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]+'/',sys.argv[6];os.makedirs(out,exist_ok=True);cpu=os.cpu_count()
w=lambda j:sum(map(len,j['s'])) if j['type']=='ex' else sum(len(c[2]) for c in j['cues'])
load=[0]*m;mine=[]
for j in sorted(jobs,key=w,reverse=True):
    k=load.index(min(load));load[k]+=w(j)
    if k==n:mine.append(j)
f=lambda x:md+x
T=s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(num_threads=cpu,pocket=s.OfflineTtsPocketModelConfig(lm_flow=f('lm_flow.onnx'),lm_main=f('lm_main.onnx'),encoder=f('encoder.onnx'),decoder=f('decoder.onnx'),text_conditioner=f('text_conditioner.onnx'),vocab_json=f('vocab.json'),token_scores_json=f('token_scores.json')))))
g=lambda p:glob.glob(sd+'/**/'+p,recursive=True)[0]
R=s.OfflineRecognizer.from_whisper(encoder=g('*encoder.int8.onnx'),decoder=g('*decoder.int8.onnx'),tokens=g('*tokens.txt'),num_threads=cpu,tail_paddings=300)
ref,rs=sf.read('reference.wav',dtype='float32');SR=24000
def norm(t):
    t=re.sub(r'(\d),(\d{3})',r'\1\2',t.lower().replace('&','and').replace('%',' percent'))
    t=re.sub(r'\d+',lambda q:' '+num2words(int(q[0])).replace('-',' ').replace(',','')+' ',t);t=re.sub(r"[^a-z ]",'',t.replace('-',' '))
    for a,b in (('oh','zero'),('okay','ok'),('isation','ization'),('ising','izing'),('ised','ized'),('ise ','ize '),('our','or'),('metres','meters'),('centre','center'),('dollars',''),('dollar',''),('and',''),('point',''),('dot','')):t=t.replace(a,b)
    return t.replace(' ','')
def ear(x,sr):
    d=gcd(16000,sr);y=np.concatenate([np.zeros(3200),resample_poly(x,16000//d,sr//d),np.zeros(3200)]).astype(np.float32);q=R.create_stream();q.accept_waveform(16000,y);R.decode_stream(q);return q.result.text
def sim(a,b):return difflib.SequenceMatcher(None,a,b,autojunk=False).ratio()
log=[]
def take(t):
    sp=say(t);A=norm(sp);best=None;words=len(sp.split())
    for k in range(9):
        c=s.GenerationConfig();c.reference_audio=ref;c.reference_sample_rate=rs;c.num_steps=8;c.extra={'temperature':'0.6' if k<5 else '0.45','seed':str(k+1),'max_reference_audio_len':'14'}
        o=T.generate(sp,c);x=np.array(o.samples,np.float32);sr=o.sample_rate;a=np.where(abs(x)>.004)[0]
        if len(a)<2000:continue
        x=x[max(0,a[0]-360):a[-1]+1400];h=ear(x,sr);B=norm(h);q=sim(A,B);e=min(12,len(A));first=sim(A[:e],B[:e]);last=sim(A[-e:],B[-e:]);rate=len(x)/sr/words
        sc=q-.12*max(0,.72-first)-.12*max(0,.72-last)-(.3 if rate>.95+1.2/words or rate<.17 else 0)
        if best is None or sc>best[0]:best=(sc,x,h,sr,k)
        if sc>=(.955 if len(A)>40 else .9):break
        if k>=5 and best[0]>.9:break
    sc,x,h,sr,k=best;log.append([round(sc,3),k+1,t,h]);x=x.copy();z=220;x[:z]*=np.linspace(0,1,z);x[-z:]*=np.linspace(1,0,z);return x
def chunks(t):
    S=re.findall(r'[^.?!…]+[.?!…]+["”’]?\s*|[^.?!…]+$',t);o=[]
    for p in S:
        if o and (len((o[-1]+p).split())<=26 or len(p.split())<=3 or len(o[-1].split())<=3):o[-1]+=p
        else:o.append(p)
    return [c.strip() for c in o]
LOW=.97
F='highpass=f=55,equalizer=f=140:t=q:w=0.9:g=2.5,equalizer=f=350:t=q:w=1:g=-1,equalizer=f=6500:t=q:w=1:g=-1.5,acompressor=threshold=-20dB:ratio=1.8:attack=15:release=200,volume=%.2fdB,alimiter=limit=0.85:level=false'
def save(x,p,codec):
    v=x[abs(x)>.01];gdb=-19-20*np.log10(np.sqrt((v**2).mean()));w='t%d.wav'%n;sf.write(w,x,SR)
    subprocess.run(['ffmpeg','-y','-v','error','-i',w,'-af',f'asetrate={int(SR*LOW)},aresample=24000,'+F%gdb,'-ac','1','-ar','24000',*codec,p],check=True)
Z=lambda t:np.zeros(int(t*SR),np.float32)
for j in mine:
    t0=time.time();log.clear();parts=[Z(.25)];t=.25
    def add(x):
        global t
        parts.append(x);t+=len(x)/SR
    if j['type']=='ex':
        times=[]
        for i,sc in enumerate(j['s']):
            if i:add(Z(.8))
            C=chunks(sc);a=t;marks=[];nch=0;tot=len(sc)
            for q,c in enumerate(C):
                if q:add(Z(.62 if C[q-1].endswith('?') else .4))
                b=t;add(take(c));nch+=len(c)+1;marks.append([min(1,nch/tot),t,b])
            L=t-a;times.append([round(a/LOW,3),round(t/LOW,3),[[round(cf,3),round((bs-a)/L,3),round((te-a)/L,3)] for cf,te,bs in marks]])
        add(Z(.4));save(np.concatenate(parts),f"{out}/{j['id']}.mp3",['-c:a','libmp3lame','-b:a','40k']);json.dump({'id':j['id'],'t':times},open(f"{out}/{j['id']}.ex.json",'w'))
    else:
        # the film waits for the voice: "cues" says when each line now begins and ends
        cue=[];c=j['cues'];parts=[];t=0
        for i,(a,z,tx) in enumerate(c):
            nxt=c[i+1][0] if i+1<len(c) else j['dur']
            if not i:add(Z(a*LOW))
            b=t;x=take(tx);add(x);e=t;slot=(nxt-a)*LOW;need=max(slot,len(x)/SR+(.45 if i+1<len(c) else 1.2));add(Z(need-len(x)/SR));cue.append([round(b/LOW,3),round(e/LOW,3),round(t/LOW,3)])
        save(np.concatenate(parts),f"{out}/{j['id']}.m4a",['-c:a','aac','-b:a','64k']);json.dump({'id':j['id'],'cues':cue},open(f"{out}/{j['id']}.vid.json",'w'))
    json.dump(log,open(f"{out}/{j['id']}.heard.json",'w'));q=[l[0] for l in log];print(j['type'],j['id'],'worst',min(q),'mean',round(sum(q)/len(q),3),'takes',round(sum(l[1] for l in log)/len(log),1),round(t),'s audio in',round(time.time()-t0),'s',flush=True)
