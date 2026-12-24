import sherpa_onnx as s,soundfile as sf,numpy as np,sys,os
from guion import G
def sup():
    d='sherpa-onnx-supertonic-3-tts-int8-2026-05-11/'; m=s.OfflineTtsSupertonicModelConfig(duration_predictor=d+'duration_predictor.int8.onnx',text_encoder=d+'text_encoder.int8.onnx',vector_estimator=d+'vector_estimator.int8.onnx',vocoder=d+'vocoder.int8.onnx',tts_json=d+'tts.json',unicode_indexer=d+'unicode_indexer.bin',voice_style=d+'voice.bin')
    return s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=m,num_threads=2)))
def kok():
    d='kokoro-multi-lang-v1_0/'; m=s.OfflineTtsKokoroModelConfig(model=d+'model.onnx',voices=d+'voices.bin',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',lang='es',length_scale=1.1)
    return s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(kokoro=m,num_threads=2)))
if __name__=='__main__':
    t=sup(); print('super',t.num_speakers,t.sample_rate)
    os.makedirs('p',exist_ok=True)
    gc=s.GenerationConfig(); print([x for x in dir(gc) if x[0]!='_'])
    k=kok(); print('kok',k.num_speakers,k.sample_rate)
