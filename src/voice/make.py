# Records Biscuit's lines (lines.js) as sound files and writes lines.json: caption text -> [file, seconds per caption].
# Each answer is spoken in one breath, so that it flows, and the clearest of a few takes is kept.
# Needs: pip install sherpa-onnx imageio-ffmpeg, and two models from github.com/k2-fsa/sherpa-onnx/releases:
#   sherpa-onnx-supertonic-3-tts-int8-2026-05-11 (the voice, stock voice 6) and sherpa-onnx-whisper-tiny.en (listens to the takes).
# Use: python make.py <supertonic folder> <whisper folder>
import sys,json,re,subprocess,hashlib,pathlib,difflib,numpy as np,sherpa_onnx as S,imageio_ffmpeg
from concurrent.futures import ThreadPoolExecutor
D=pathlib.Path(__file__).parent;M,E=[a.rstrip('/')+'/' for a in sys.argv[1:3]];FF=imageio_ffmpeg.get_ffmpeg_exe()
m=lambda n:M+n+'.int8.onnx'
def voice():return S.OfflineTts(S.OfflineTtsConfig(model=S.OfflineTtsModelConfig(supertonic=S.OfflineTtsSupertonicModelConfig(duration_predictor=m('duration_predictor'),text_encoder=m('text_encoder'),vector_estimator=m('vector_estimator'),vocoder=m('vocoder'),tts_json=M+'tts.json',unicode_indexer=M+'unicode_indexer.bin',voice_style=M+'voice.bin'),num_threads=2)))
def ear():return S.OfflineRecognizer.from_whisper(encoder=E+'tiny.en-encoder.int8.onnx',decoder=E+'tiny.en-decoder.int8.onnx',tokens=E+'tiny.en-tokens.txt',num_threads=1)
SAY={'FISH!':'Fish!','CHOO!':'choo!','WHOA':'Whoa','A brrr!':'A burr!','and brrr!':'and burr!','Ha ha! That':'<laugh> That','Oh man. I love':'<laugh> Oh man. I love',"I'm kidding!":"<laugh> I'm kidding!",'Aw, @.':'<sigh> Aww.','Aw, you':'Aww, you','Aw. Bye':'Aww. Bye','Oh. Hey':'Oh! Hey'}
def spoken(t):
    for a,b in SAY.items():t=t.replace(a,b)
    t=re.sub(r",? @(?=[.!?])",'',t.replace("who's @?","who's this?"))
    assert '@' not in t,t
    return t
words=lambda t:re.sub('<.*?>|[^a-z ]','',t.lower()).split()
def take(t,text):
    g=S.GenerationConfig();g.sid=6;g.num_steps=16;g.speed=1.05;g.extra['lang']='en';a=t.generate(text,g);x=np.array(a.samples,'f4');sr=a.sample_rate
    e=np.where(np.abs(x)>.01)[0];return x[max(0,e[0]-int(.03*sr)):e[-1]+int(.12*sr)],sr
def clear(r,x,sr,text):
    s=r.create_stream();s.accept_waveform(sr,x);r.decode_stream(s);return difflib.SequenceMatcher(None,words(text),words(s.result.text)).ratio()
def split(x,sr,caps):
    # captions change in the pauses: near where each should end by its length, take the longest quiet stretch
    h=sr//100;q=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0,len(x)-h,h)])<.012*np.abs(x).max()/.5;T=len(x)/sr;L=np.cumsum([len(re.sub('<.*?>','laugh',spoken(c)))+4 for c in caps]);cuts=[0.]
    runs=[];i=0
    while i<len(q):
        if q[i]:
            j=i
            while j<len(q) and q[j]:j+=1
            if j-i>=6:runs.append((i/100,j/100))
            i=j
        else:i+=1
    for k in range(len(caps)-1):
        w=T*L[k]/L[-1];c=[(min(b-a,.6)-abs(b-w)*.45,b-.04) for a,b in runs if b>cuts[-1]+.4 and abs(b-w)<1.3];cuts.append(max(c)[1] if c else max(w,cuts[-1]+.5))
    cuts.append(T);return [round(b-a,2) for a,b in zip(cuts,cuts[1:])]
def work(part):
    t,r=voice(),ear();o=[]
    for caps in part:
        key=' '.join(caps);text=' '.join(spoken(c) for c in caps);best=(-1,)
        for _ in range(4):
            x,sr=take(t,text);c=clear(r,x,sr,text)-(.5 if len(x)/sr<.05*len(text) else 0)   # a take that swallowed words is too short
            if c>best[0]:best=(c,x,sr)
            if c>.93:break
        c,x,sr=best;x=x/np.abs(x).max()*.85;n=hashlib.sha1(key.encode()).hexdigest()[:8]
        subprocess.run([FF,'-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-b:a','80k',D/f'{n}.mp3'],input=x.astype('<f4').tobytes(),check=True)
        secs=split(x,sr,caps);secs[-1]=round(secs[-1]+.5,2);o.append((key,[n]+secs,c))
    return o
todo=json.loads(subprocess.check_output(['node',D/'lines.js']))
# lines already recorded are kept: delete a sound file to have it recorded again
old=json.loads((D/'lines.json').read_text()) if (D/'lines.json').exists() else {}
kept=[(k,old[k],1) for k in map(' '.join,todo) if k in old and (D/f'{old[k][0]}.mp3').exists()];have={k for k,*_ in kept};todo=[c for c in todo if ' '.join(c) not in have]
for f in D.glob('*.mp3'):
    if f.stem not in {v[0] for _,v,_ in kept}:f.unlink()
with ThreadPoolExecutor(2) as P:got=[y for z in P.map(work,[todo[::2],todo[1::2]]) for y in z]
new=len(got);got=sorted(got+kept);(D/'lines.json').write_text(json.dumps({k:v for k,v,_ in got},ensure_ascii=False,separators=(',',':'))+'\n')
print(len(got),'recordings,',new,'new,',round(sum(sum(v[1:]) for _,v,_ in got)),'seconds, clarity %.2f'%np.mean([c for *_,c in got]))
for k,v,c in got:
    if c<.8 or len(v)>4:print('%.2f'%c,v[1:],k)
