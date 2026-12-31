export const BUILTIN_SOUNDS=['bel-sekolah','langkah-kaki','balik-halaman','angin','kursi-geser','pintu','detak-jam'];
const clipLengths={'bel-sekolah':3.5,'langkah-kaki':3,'balik-halaman':.8,'angin':5,'kursi-geser':1.2,pintu:.7,'detak-jam':2};
function synthesize(context, name) {
  const rate=context.sampleRate, duration=clipLengths[name], buffer=context.createBuffer(1,Math.ceil(rate*duration),rate), out=buffer.getChannelData(0);
  let seed=123454321, filtered=0;
  for(let i=0;i<out.length;i++) {
    const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;filtered=.95*filtered+.05*noise;let v=0;
    if(name==='bel-sekolah') {const p=t%0.72;v=(Math.sin(2*Math.PI*760*p)+.5*Math.sin(2*Math.PI*1213*p)+.22*Math.sin(2*Math.PI*1820*p))*Math.exp(-p*7)*.35;}
    if(name==='langkah-kaki'){const p=t%.58;v=(.65*Math.sin(2*Math.PI*65*p)+.48*filtered+.12*noise)*Math.exp(-p*23)*(.6+t*.12);}
    if(name==='balik-halaman')v=(noise*.25+filtered*.55)*Math.sin(Math.PI*t/duration)**2*(.55+.45*Math.sin(t*70)**2);
    if(name==='angin')v=filtered*(.5+.35*Math.sin(t*2.1))*.9*Math.sin(Math.PI*t/duration);
    if(name==='kursi-geser')v=(filtered*1.2+noise*.06)*Math.sin(Math.PI*t/duration)**2*(.4+.6*Math.sin(t*20)**2);
    if(name==='pintu')v=(filtered*.8+Math.sin(t*2*Math.PI*79)*.18)*Math.exp(-t*7);
    if(name==='detak-jam')v=(Math.sin(2*Math.PI*800*(t%1))*.2+noise*.23)*Math.exp(-(t%1)*65);
    out[i]=Math.max(-1,Math.min(1,v));
  }
  return buffer;
}
export function createProductionAudio(script) {
  const cues=script.cues.filter(c=>c.aksi==='audio'||(['dialog','narasi'].includes(c.aksi)&&c.suara));
  const live=new Map(), buffers=new Map();let context, lastTime=-1, enabled=true, running=false, currentSpeech=null;
  let warning='';
  const duration=c=>c.durasi;
  function unlock(){try{context??=new (window.AudioContext||window.webkitAudioContext)();context.resume().catch(()=>{});}catch{} }
  function stop(c){const item=live.get(c);if(!item)return;try{item.source?.stop();item.source?.disconnect();item.gain?.disconnect();item.media?.pause();}catch{}live.delete(c);}
  function cancelSpeech(){if(currentSpeech){window.speechSynthesis?.cancel();currentSpeech=null;}}
  function pause(){running=false;for(const c of live.keys())stop(c);cancelSpeech();lastTime=-1;}
  function start(c,t){
    const offset=Math.max(0,t-c.detik),settings=c.aksi==='audio'?c:c.suara||{};
    const file=settings.src;
    if(file){const media=new Audio(file);media.preload='auto';media.loop=!!settings.loop;media.volume=settings.volume??.75;
      const setOffset=()=>{if(!live.has(c))return;const d=media.duration;if(Number.isFinite(d)&&d>0)media.currentTime=settings.loop?offset%d:Math.min(offset,Math.max(0,d-.02));media.play().catch(()=>{warning='Audio tidak dapat diputar; cek izin dan sumber berkas.';});};
      live.set(c,{media});if(media.readyState>=1)setOffset();else media.addEventListener('loadedmetadata',setOffset,{once:true});media.addEventListener('error',()=>{warning='Berkas audio tidak dapat dibuka.';},{once:true});return;
    }
    if(c.aksi==='audio'){
      if(!context)return;const name=c.efek;if(!buffers.has(name))buffers.set(name,synthesize(context,name));const buffer=buffers.get(name);if(!buffer)return;
      if(!settings.loop&&offset>=buffer.duration)return;const source=context.createBufferSource();source.buffer=buffer;source.loop=!!settings.loop;const gain=context.createGain();gain.gain.value=settings.volume??.6;source.connect(gain).connect(context.destination);source.start(0,settings.loop?offset%buffer.duration:offset);live.set(c,{source,gain});return;
    }
    // Web Speech cannot seek in the middle of an utterance; start only at its cue boundary.
    if(offset>.35)return;
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){warning='TTS browser tidak tersedia. Subtitle tetap tampil.';return;}
    const speaker=script.pemeran[c.siapa]?.suara??{};const voice={...speaker,...settings};
    cancelSpeech();const utterance=new SpeechSynthesisUtterance(c.teks);utterance.lang=voice.lang||'id-ID';utterance.volume=voice.volume??(voice.gaya==='bisik'?.28:1);utterance.pitch=voice.pitch??(voice.gaya==='bisik'?.75:1);utterance.rate=voice.rate??1;
    const voices=speechSynthesis.getVoices();const selected=voices.find(v=>v.name===voice.nama)||voices.find(v=>v.lang.toLowerCase().startsWith(utterance.lang.toLowerCase()));if(selected)utterance.voice=selected;
    else if(!voices.some(v=>v.lang.startsWith('id')))warning='Suara Indonesia bergantung pada TTS perangkat. Untuk produksi konsisten, gunakan berkas suara.';
    utterance.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))warning='TTS gagal: '+e.error;};currentSpeech=c;speechSynthesis.speak(utterance);
  }
  function sync(t,playing){if(!enabled||!playing){if(running)pause();return;}if(!running||t<lastTime||t-lastTime>.6){pause();running=true;}for(const [c,item]of live){if(t>=c.detik+duration(c)||t<c.detik){stop(c);continue;}if(item.media?.readyState>=1&&Number.isFinite(item.media.duration)){const offset=t-c.detik;const expected=c.loop?offset%item.media.duration:offset;if(expected<item.media.duration&&Math.abs(item.media.currentTime-expected)>.45)item.media.currentTime=expected;}}
    if(currentSpeech&&(t>=currentSpeech.detik+duration(currentSpeech)||t<currentSpeech.detik))cancelSpeech();
    for(const c of cues){if(t<c.detik||t>=c.detik+duration(c)||live.has(c))continue;const crossing=lastTime<c.detik||lastTime<0;if(c.aksi==='audio'||c.suara?.src){if(crossing)start(c,t);}else if(crossing)start(c,t);}
    lastTime=t;
  }
  return {unlock,sync,pause,setEnabled(value){enabled=value;if(!value)pause();},get warning(){return warning;},dispose(){pause();context?.close().catch(()=>{});}};
}
