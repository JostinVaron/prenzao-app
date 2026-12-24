import sherpa_onnx as s,soundfile as sf,numpy as np,time
from voces import sup,kok; from guion import G

txt=" ".join(x for _,x in G)
def f0(x,sr):
    import numpy as np; r=[]; n=int(.04*sr)
    for i in range(0,len(x)-n,n):
        w=x[i:i+n]*np.hanning(n)
        if np.sqrt((w**2).mean())<.02: continue
        a=np.correlate(w,w,'full')[n-1:]; lo,hi=int(sr/320),int(sr/65); p=lo+a[lo:hi].argmax()
        if a[p]>.45*a[0]: r.append(sr/p)
    return np.array(r)
W=s.OfflineRecognizer.from_whisper(encoder='sherpa-onnx-whisper-small/small-encoder.int8.onnx',decoder='sherpa-onnx-whisper-small/small-decoder.int8.onnx',tokens='sherpa-onnx-whisper-small/small-tokens.txt',language='es',task='transcribe',num_threads=2)
def asr(x,sr):
    st=W.create_stream(); st.accept_waveform(sr,x); W.decode_stream(st); return st.result.text
