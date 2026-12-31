import example from './contoh.json';
import classroomExample from './contoh-belajar.json';
import { EXPRESSIONS, GESTURES, PROPS, SHOTS, readScript } from './naskah.js';
import { classroomMarks, createPlayback } from './playback.js';
import './studio.css';

const STORAGE_KEY = 'iklass.studio.script.v1';

export function mountStudio(environment) {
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
      </div>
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
      <button type="button" data-control="record">Mode rekam</button>
    </div>
    <p class="studio-subtitle" hidden></p>
    <button class="studio-stop" type="button" data-control="stop" hidden>Kembali ke editor</button>
  `;
  document.querySelector('#game').append(ui);
  document.body.classList.add('studio-mode');
  const editor = ui.querySelector('textarea');
  const status = ui.querySelector('.studio-status');
  const slider = ui.querySelector('input[type=range]');
  const play = ui.querySelector('[data-control=play]');
  const subtitle = ui.querySelector('.studio-subtitle');
  const stop = ui.querySelector('.studio-stop');
  const cues = ui.querySelector('#studio-cues');
  const library = ui.querySelector('.studio-library');
  for (const [label, values] of [
    ['Ekspresi', EXPRESSIONS], ['Gestur', GESTURES], ['Properti', Object.keys(PROPS)],
    ['Kamera', SHOTS], ['Lokasi', Object.keys(marks)],
  ]) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = values.join(', ');
    library.append(term, detail);
  }
  let script;
  let playback;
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
      const replacement = createPlayback({ ...environment, script: next, subtitle });
      playback?.dispose();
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
    time = 0;
    playback.rewind();
    refresh();
  }

  const actions = {
    apply: () => load(editor.value),
    example: () => load(JSON.stringify(example, null, 2)),
    classroomExample: () => load(JSON.stringify(classroomExample, null, 2)),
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
  ui.querySelector('input[type=file]').addEventListener('change', async event => {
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
      if (time >= script.durasi) {
        playing = false;
        if (record) stop.hidden = false;
      }
      refresh();
    },
  };
}
