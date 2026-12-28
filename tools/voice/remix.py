"""Slows each film where the new voice needs more time, adds the voice, and rewrites the captions to match. usage: remix.py outdir"""
import json,subprocess,sys,os,re,glob
d=sys.argv[1];G='/home/claude/pitstop-training/gpt-quest/';J={j['id']:j for j in json.load(open('jobs.json')) if j['type']=='vid'};only=sys.argv[2:]
ts=lambda t:'%02d:%02d:%06.3f'%(t//3600,t%3600//60,t%60)
new={}
for i,j in sorted(J.items()):
    c=j['cues'];q=json.load(open(f'{d}/{i}.vid.json'))['cues'];assert len(c)==len(q),i
    src=f'/home/claude/nv/film/{i}.mp4'
    vtt='WEBVTT\n\n'+'\n\n'.join(f"{k+1}\n{ts(b)} --> {ts(e)}\n{x[2]}" for k,(x,(b,e,_)) in enumerate(zip(c,q)))+'\n';new[i]=vtt
    if only and i not in only:continue
    old=[0]+[x[0] for x in c]+[j['dur']];nw=[0]+[x[0] for x in q]+[q[-1][2]]
    # piecewise time map: old[k]..old[k+1] -> nw[k]..nw[k+1]
    f='';lab=''
    seg=[(a,b,x,y) for a,b,x,y in zip(old,old[1:],nw,nw[1:]) if b-a>.02]
    ex=''.join(f"if(lt(T,{b:.3f}),{x:.3f}+(T-{a:.3f})*{(y-x)/(b-a):.5f}," for a,b,x,y in seg[:-1]);a,b,x,y=seg[-1];ex+=f"{x:.3f}+(T-{a:.3f})*{(y-x)/(b-a):.5f}"+')'*(len(seg)-1)
    o=f'film7/{i}.mp4';os.makedirs('film7',exist_ok=True)
    subprocess.run(['ffmpeg','-y','-v','error','-i',src,'-i',f'{d}/{i}.m4a','-filter_complex',f"[0:v]setpts='({ex})/TB',fps=30,format=yuv420p[v]",'-map','[v]','-map','1:a','-c:v','libx264','-crf','23','-preset','medium','-tune','animation','-g','150','-c:a','copy','-t',f'{q[-1][2]:.3f}','-movflags','+faststart','-map_metadata','-1',o],check=True,stdin=subprocess.DEVNULL)
    r=subprocess.run(['ffprobe','-v','error','-show_entries','stream=duration','-of','csv=p=0',o],capture_output=True,text=True).stdout.split();print(i,r,round(j['dur'],1),'->',round(q[-1][2],1),os.path.getsize(o)//1024,'KB',flush=True)
json.dump(new,open('vtt.json','w'),ensure_ascii=False)
