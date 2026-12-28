"""Reads single lines again and puts them back in place. usage: patch7.py dir id:line ..."""
import sys,json,re,subprocess,numpy as np,types
d=sys.argv[1];want=[a.rsplit(':',1) for a in sys.argv[2:]]
src=open('render7.py').read();src=src[:src.index('LOW=.97')]
sys.argv=['x','jobs.json','/tmp/pp','0','999','sherpa-onnx-pocket-tts-2026-01-26','../stt/m'];M={};exec(src,M)
SR=24000;LOW=.97;J={j['id']:j for j in json.load(open('jobs.json'))}
F='highpass=f=55,equalizer=f=140:t=q:w=0.9:g=2.5,equalizer=f=350:t=q:w=1:g=-1,equalizer=f=6500:t=q:w=1:g=-1.5,acompressor=threshold=-20dB:ratio=1.8:attack=15:release=200'
def dec(p,f=None):
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,*(['-af',f] if f else []),'-ac','1','-ar','24000','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
rms=lambda x:np.sqrt((x[abs(x)>.01]**2).mean())
ALT={'And the fix rate goes from point six to':'And the fix rate goes from sixty, to sixty-four percent, on fifty sentences. Do you believe it?'}
def fresh(t):
    for a,b in ALT.items():
        if t.startswith(a):t=b
    let=len(re.sub('[^a-z]','',M['say'](t).lower()));best=None
    for v in range(4):
        # other punctuation gives other takes
        q=t if v==0 else re.sub(r':',[',',' is','.'][v%3] if False else ',',t) if v%2 else t.replace('. ',', ',1)
        o=[]
        for k in range(14*0+3):
            c=M['s'].GenerationConfig();c.reference_audio=M['ref'];c.reference_sample_rate=M['rs'];c.num_steps=8+v%3;c.extra={'temperature':['0.6','0.5','0.7'][k],'seed':str(100+v*7+k),'max_reference_audio_len':'14'}
            g=M['T'].generate('Okay. '+M['say'](q),c);x=M['cut'](np.array(g.samples,np.float32),SR)
            if x is None:continue
            a=np.where(abs(x)>.004)[0];x=x[max(0,a[0]-360):a[-1]+1400];h=M['ear'](x,SR);r=len(x)/SR/let;s=M['sim'](M['norm'](M['say'](t)),M['norm'](h)[:int(let*1.05)+2])-(.3 if r>.082+ .5/let else 0)
            if best is None or s>best[0]:best=(s,x,h,r)
            if s>.97:break
        if best and best[0]>.97:break
    print(round(best[0],3),round(best[3],3),t[:70],'|',best[2][:90],flush=True)
    x=best[1].copy();x[:220]*=np.linspace(0,1,220);x[-220:]*=np.linspace(1,0,220);M['sf'].write('/tmp/pp.wav',x,SR);return dec('/tmp/pp.wav',f'asetrate={int(SR*LOW)},aresample=24000,'+F)
by={}
for i,n in want:by.setdefault(i,[]).append(int(n))
for i,ns in by.items():
    j=J[i];ex=j['type']=='ex';p=f"{d}/{i}.{'mp3' if ex else 'm4a'}";y=dec(p).copy()
    if ex:
        t=json.load(open(f'{d}/{i}.ex.json'));L=[(si,ci,a+(z-a)*u,a+(z-a)*w,cf) for si,(a,z,m) in enumerate(t['t']) for ci,(cf,u,w) in enumerate(m)];C=[c for sc in j['s'] for c in M_ch(sc)] if False else None
    H=json.load(open(f'{d}/{i}.heard.json'))
    if ex:segs=[[a,b] for _,_,a,b,_ in L]
    else:V=json.load(open(f'{d}/{i}.vid.json'));segs=[[b,e] for b,e,_ in V['cues']]
    assert len(segs)==len(H),i
    for n in sorted(ns):
        a,b=segs[n];x=fresh(H[n][2]);A,B=int(a*SR),int(b*SR);x=np.clip(x*rms(y[A:B])/rms(x),-.85,.85).astype(np.float32)
        if ex:B0=B
        else:
            nxt=V['cues'][n][2];c=j['cues'];slot=((c[n+1][0] if n+1<len(c) else j['dur'])-c[n][0]);B0=int(nxt*SR);x2=np.concatenate([x,np.zeros(int(max(.45,slot-len(x)/SR)*SR),np.float32)])
        z=x if ex else x2;y=np.concatenate([y[:A],z,y[B0:]]);dl=(len(z)-(B0-A))/SR
        segs[n]=[a,a+len(x)/SR]
        for k in range(n+1,len(segs)):segs[k]=[segs[k][0]+dl,segs[k][1]+dl]
        if not ex:
            for k in range(n,len(segs)):V['cues'][k]=[round(segs[k][0],3),round(segs[k][1],3),round(V['cues'][k][2]+dl,3)]
        H[n][3]='(read again)';H[n][0]=1
    M['sf'].write('/tmp/pq.wav',y,SR)
    subprocess.run(['ffmpeg','-y','-v','error','-i','/tmp/pq.wav',*(['-c:a','libmp3lame','-b:a','40k'] if ex else ['-c:a','aac','-b:a','64k']),p],check=True)
    if ex:
        new=[]
        for si in range(len(t['t'])):
            q=[(k,L[k][4]) for k in range(len(L)) if L[k][0]==si];a=segs[q[0][0]][0];z=segs[q[-1][0]][1];new.append([round(a,3),round(z,3),[[cf,round((segs[k][0]-a)/(z-a),3),round((segs[k][1]-a)/(z-a),3)] for k,cf in q]])
        t['t']=new;json.dump(t,open(f'{d}/{i}.ex.json','w'))
    else:json.dump(V,open(f'{d}/{i}.vid.json','w'))
    json.dump(H,open(f'{d}/{i}.heard.json','w'))
