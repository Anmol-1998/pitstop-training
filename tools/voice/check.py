"""Listens to each recording with Whisper and scores how much of the script it heard. usage: check.py jobs.json audiodir modeldir"""
import json,sys,os,re,glob,subprocess,difflib,numpy as np,sherpa_onnx as so
jobs={j['id']+j['type']:j for j in json.load(open(sys.argv[1]))};d,m=sys.argv[2],sys.argv[3]
g=lambda p:glob.glob(m+'/**/'+p,recursive=True)[0]
R=so.OfflineRecognizer.from_whisper(encoder=g('*encoder.int8.onnx'),decoder=g('*decoder.int8.onnx'),tokens=g('*tokens.txt'),num_threads=os.cpu_count(),tail_paddings=300)
def hear(x):
    s=R.create_stream();s.accept_waveform(16000,x);R.decode_stream(s);return s.result.text
W=lambda t:re.findall(r'[a-z]+',t.lower())
for f in sorted(glob.glob(d+'/*.mp3')+glob.glob(d+'/*.m4a')):
    i=os.path.basename(f)[:-4];ex=f.endswith('mp3');j=jobs[i+('ex' if ex else 'vid')]
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
    if ex: segs=list(zip([tuple(t) for t in json.load(open(f'{d}/{i}.ex.json'))['t']],j['s']))
    else:
        segs=[];c=j['cues'];k=0
        while k<len(c):
            e=k
            while e+1<len(c) and c[e+1][1]-c[k][0]<25:e+=1
            segs.append(((c[k][0],(c[e+1][0] if e+1<len(c) else j['dur'])-.05),' '.join(q[2] for q in c[k:e+1])));k=e+1
    out=[]
    for n,((a,z),t) in enumerate(segs):
        h=hear(x[int(max(0,a-.1)*16000):int((z+.1)*16000)]);A,B=W(t),W(h)
        r=sum(b.size for b in difflib.SequenceMatcher(None,A,B,autojunk=False).get_matching_blocks())/max(1,len(A));out.append([n,round(r,2),h])
    json.dump(out,open(f'{d}/{i}.heard.json','w'));print(i,min(o[1] for o in out),round(sum(o[1] for o in out)/len(out),2),flush=True)
