import example from './contoh.json';
import classroomExample from './contoh-belajar.json';
import rendraExample from './contoh-rendra.json';
import { createStudioScene } from './production-scene.js';
import { createProductionAudio, BUILTIN_SOUNDS } from './production-audio.js';
import { EXPRESSIONS, GESTURES, PROPS, SHOTS, V2_ACTIONS, readScript } from './naskah.js';
import { classroomMarks, createPlayback } from './playback.js';
import './studio.css';

const STORAGE_KEY = 'iklass.studio.script.v1';

export function mountStudio(environment) {
  const productionScene=createStudioScene(environment);
  const marks = classroomMarks(environment.rear, environment.platform);
  const ui = document.createElement('section');
  ui.id = 'studio';
  ui.innerHTML = `
    <div class="studio-panel">
      <header><strong>Studio iKlass</strong><a href="/">Kembali ke kelas</a></header>
      <label for="studio-script">Naskah JSON</label>
      <textarea id="studio-script" spellcheck="false"></textarea>
      <div class="studio-row">
        <button type="button" data-control="apply">Terapkan</button>
        <label class="studio-file">Buka JSON<input type="file" accept=".json,application/json"></label>
        <button type="button" data-control="download">Unduh JSON</button>
        <button type="button" data-control="example">Contoh ujian</button>
        <button type="button" data-control="classroomExample">Contoh pinjam pensil</button>
        <button type="button" data-control="rendraExample">Cerita Rendra</button>
      </div>
      <details><summary>Masukkan aset sendiri (gambar/audio)</summary><label class="studio-file">Pilih gambar atau audio<input data-asset type="file" accept="image/png,image/jpeg,image/webp,audio/*"></label><textarea class="studio-asset-uri" rows="2" readonly placeholder="URI aset akan muncul di sini. Salin ke src pada aba-aba tekstur/audio."></textarea><button data-control="copyAsset" type="button">Salin URI</button></details>
      <details><summary>Pustaka naskah</summary><dl class="studio-library"></dl></details>
      <label for="studio-cues">Lompat ke aba-aba</label>
      <select id="studio-cues"><option value="">Pilih aba-aba</option></select>
      <p class="studio-status" role="status"></p>
    </div>
    <div class="studio-transport">
      <button type="button" data-control="play">Putar</button>
      <button type="button" data-control="rewind">Awal</button>
      <input type="range" min="0" step="0.01" aria-label="Posisi adegan">
      <output></output>
      <button type="button" data-control="editor" aria-expanded="true">Sembunyikan editor</button>
      <button type="button" data-control="audio" aria-pressed="true">Audio aktif</button>
      <button type="button" data-control="record">Mode rekam</button>
    </div>
    <p class="studio-subtitle" hidden></p>
    <button class="studio-stop" type="button" data-control="stop" hidden>Kembali ke editor</button>
  `;
  document.querySelector('#game').append(ui);
  document.body.classList.add('studio-mode');
  const editor = ui.querySelector('#studio-script');
  const assetURI=ui.querySelector('.studio-asset-uri');
  const status = ui.querySelector('.studio-status');
  const slider = ui.querySelector('input[type=range]');
  const play = ui.querySelector('[data-control=play]');
  const subtitle = ui.querySelector('.studio-subtitle');
  const stop = ui.querySelector('.studio-stop');
  const cues = ui.querySelector('#studio-cues');
  const library = ui.querySelector('.studio-library');
  for (const [label, values] of [
    ['Ekspresi', EXPRESSIONS], ['Gestur', GESTURES], ['Properti', Object.keys(PROPS)],
    ['Kamera', SHOTS], ['Aksi produksi v2', V2_ACTIONS], ['Efek suara', BUILTIN_SOUNDS], ['Lokasi', Object.keys(marks)],
  ]) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = values.join(', ');
    library.append(term, detail);
  }
  let script;
  let playback;
  let audio;let audioEnabled=true;
  let playing = false;
  let time = 0;
  let countdown = 0;
  let record = false;

  function refresh() {
    slider.value = time;
    ui.querySelector('output').textContent = `${time.toFixed(1)} / ${script.durasi} dtk`;
    play.textContent = playing ? 'Jeda' : 'Putar';
  }

  function load(source) {
    try {
      const next = readScript(source, marks);
      const replacement = createPlayback({ ...environment, productionScene, script: next, subtitle });
      playback?.dispose(); audio?.dispose();
      audio=createProductionAudio(next);audio.setEnabled(audioEnabled);
      playback = replacement;
      script = next;
      editor.value = source;
      status.textContent = script.judul;
      cues.replaceChildren(new Option('Pilih aba-aba', ''));
      const ordered = [...script.abaAba].sort((a, b) => a.detik - b.detik);
      for (const cue of ordered) {
        const subject = cue.siapa ?? cue.shot ?? cue.benda ?? '';
        cues.add(new Option(`${cue.detik} dtk · ${cue.aksi} ${subject}`.trim(), cue.detik));
      }
      slider.max = script.durasi;
      try {
        localStorage.setItem(STORAGE_KEY, source);
      } catch {
        status.textContent += ' · Penyimpanan browser tidak tersedia';
      }
      playing = false;
      time = 0;
      refresh();
    } catch (error) {
      status.textContent = error.message;
    }
  }

  function rewind() {
    audio?.pause();
    time = 0;
    playback.rewind();
    refresh();
  }

  const actions = {
    apply: () => load(editor.value),
    example: () => load(JSON.stringify(example, null, 2)),
    classroomExample: () => load(JSON.stringify(classroomExample, null, 2)),
    rendraExample: () => load(JSON.stringify(rendraExample, null, 2)),
    async copyAsset(){if(!assetURI.value)return;try{await navigator.clipboard.writeText(assetURI.value);status.textContent='URI aset disalin. Tempel sebagai nilai src.';}catch{assetURI.focus();assetURI.select();status.textContent='Salin URI aset secara manual.';}},
    audio(){audioEnabled=!audioEnabled;audio?.setEnabled(audioEnabled);if(audioEnabled)audio?.unlock();const btn=ui.querySelector('[data-control=audio]');btn.textContent=audioEnabled?'Audio aktif':'Audio mati';btn.setAttribute('aria-pressed',String(audioEnabled));},
    download() {
      try {
        readScript(editor.value, marks);
        const url = URL.createObjectURL(new Blob([editor.value], { type: 'application/json' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'naskah-iklass.json';
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (error) {
        status.textContent = error.message;
      }
    },
    play() {
      if (time >= script.durasi) rewind();
      playing = !playing;
      if(playing)audio?.unlock();else audio?.pause();
      refresh();
    },
    rewind() {
      playing = false;
      rewind();
    },
    editor() {
      const hidden = ui.classList.toggle('studio-editor-hidden');
      const button = ui.querySelector('[data-control=editor]');
      button.setAttribute('aria-expanded', String(!hidden));
      button.textContent = hidden ? 'Tampilkan editor' : 'Sembunyikan editor';
    },
    stop: () => endRecording(),
    record() {
      rewind();
      audio?.unlock();
      stop.hidden = true;
      record = true;
      playing = true;
      countdown = 3;
      ui.classList.add('studio-recording');
      document.body.requestFullscreen?.().catch(() => {});
      refresh();
    },
  };
  function endRecording() {
    record = false;
    audio?.pause();
    stop.hidden = true;
    playing = false;
    ui.classList.remove('studio-recording');
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    refresh();
  }
  ui.addEventListener('click', event => {
    const action = event.target.closest('[data-control]')?.dataset.control;
    if (action) actions[action]();
  });
  ui.querySelector('[data-asset]').addEventListener('change',event=>{const file=event.target.files[0];if(!file)return;if(file.size>5_500_000||!(/^(image\/(png|jpeg|webp)|audio\/[a-z0-9.+-]+)$/i.test(file.type))){status.textContent='Pilih PNG/JPG/WebP atau audio maksimal 5,5 MB.';return;}const reader=new FileReader();reader.onload=()=>{assetURI.value=String(reader.result);status.textContent='Aset siap. Salin URI ke src pada naskah.';};reader.onerror=()=>{status.textContent='Aset gagal dibaca.';};reader.readAsDataURL(file);event.target.value='';});
  ui.querySelector('input[type=file]:not([data-asset])').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      editor.value = await file.text();
      load(editor.value);
    } catch (error) {
      status.textContent = error.message;
    }
    event.target.value = '';
  });
  function seek(value) {
    playing = false;
    audio?.pause();
    time = Number(value);
    playback.seek(time);
    refresh();
  }
  slider.addEventListener('input', () => seek(slider.value));
  cues.addEventListener('change', () => {
    if (cues.value !== '') seek(cues.value);
  });
  addEventListener('keydown', event => {
    if (record && event.key === 'Escape') endRecording();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){playing=false;audio?.pause();refresh();}});
  document.addEventListener('fullscreenchange', () => {
    if (record && !document.fullscreenElement) endRecording();
  });

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) load(saved);
  } catch {
    // The editor also works with browser storage disabled.
  }
  if (!playback) actions.example();
  return {
    render:()=>productionScene.render(),
    update(dt) {
      if (!playing) return;
      if (record && countdown > 0) {
        subtitle.hidden = false;
        subtitle.textContent = String(Math.ceil(countdown));
        countdown -= dt;
        return;
      }
      time = Math.min(script.durasi, time + dt);
      playback.seek(time);
      audio?.sync(time,true);
      if(audio?.warning)status.textContent=script.judul+' · '+audio.warning;
      if (time >= script.durasi) {
        playing = false; audio?.pause();
        if (record) stop.hidden = false;
      }
      refresh();
    },
  };
}
