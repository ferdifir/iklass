const PROGRESS_KEY = 'ruang-kelas-grade7-complete-v1';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function readCompleted() {
  try {
    const value = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '[]');
    return new Set(Array.isArray(value) ? value : []);
  } catch {
    return new Set();
  }
}

export function createLearningExperience({ modal, onOpen, onClose }) {
  const title = modal.querySelector('#learning-title');
  const subtitle = modal.querySelector('#learning-subtitle');
  const catalog = modal.querySelector('#course-catalog');
  const lessonView = modal.querySelector('#lesson-view');
  const introPage = modal.querySelector('#lesson-intro');
  const concepts = modal.querySelector('#lesson-concepts');
  const examplePage = modal.querySelector('#lesson-example');
  const summaryPage = modal.querySelector('#lesson-summary-page');
  const activityPage = modal.querySelector('#activity-page');
  const activityHost = modal.querySelector('#lesson-activity');
  const feedback = modal.querySelector('#activity-feedback');
  const status = modal.querySelector('#lesson-status');
  const pageCount = modal.querySelector('#lesson-page-count');
  const previousPage = modal.querySelector('#lesson-previous');
  const nextPage = modal.querySelector('#lesson-next');
  const bookPages = [introPage, concepts, examplePage, summaryPage, activityPage];
  const completed = readCompleted();
  let lessons = [];
  let catalogRequest = 0;
  let currentLesson = null;
  let currentPage = 0;

  function saveProgress() {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify([...completed])); } catch { /* Continue without persistence if storage is unavailable. */ }
  }

  function showFeedback(message, success) {
    feedback.hidden = false;
    feedback.className = `activity-feedback ${success ? 'is-success' : 'is-retry'}`;
    feedback.textContent = message;
  }

  function markComplete() {
    completed.add(currentLesson.id);
    saveProgress();
    status.textContent = 'Selesai · kemajuan tersimpan di perangkat ini';
    showFeedback(currentLesson.activity.success, true);
  }

  function resetFeedback() {
    feedback.hidden = true;
    feedback.className = 'activity-feedback';
    feedback.textContent = '';
  }

  function renderCatalog() {
    currentLesson = null;
    lessonView.hidden = true;
    catalog.hidden = false;
    title.textContent = 'Pilih mata pelajaran';
    subtitle.textContent = 'Pelajari satu unit, ikuti contoh, lalu terapkan idenya. Kemajuan tersimpan di perangkat ini.';
    catalog.replaceChildren();

    const summary = element('div', 'catalog-summary');
    summary.append(element('span', 'catalog-count', `${lessons.length} PELAJARAN`));
    summary.append(element('span', 'catalog-note', `${completed.size} selesai`));
    catalog.append(summary);

    const grid = element('div', 'course-grid');
    for (const [index, lesson] of lessons.entries()) {
      const button = element('button', `course-card accent-${lesson.accent}`);
      button.type = 'button';
      button.setAttribute('aria-label', `${lesson.subject}. ${lesson.status}. ${completed.has(lesson.id) ? 'Selesai' : 'Belum dimulai'}.`);
      const top = element('span', 'course-card-top');
      top.append(element('span', 'course-index', String(index + 1).padStart(2, '0')));
      top.append(element('span', `course-status${completed.has(lesson.id) ? ' is-done' : ''}`, completed.has(lesson.id) ? 'Selesai' : lesson.status));
      const courseTitle = element('strong', 'course-title', lesson.subject);
      const courseSummary = element('span', 'course-summary', lesson.summary);
      const action = element('span', 'course-action', completed.has(lesson.id) ? 'Buka pelajaran lagi ↗' : 'Buka pelajaran ↗');
      button.append(top, courseTitle, courseSummary, action);
      button.addEventListener('click', () => openLesson(lesson));
      grid.append(button);
    }
    catalog.append(grid);
  }

  function appendParagraphs(parent, text, className) {
    for (const paragraph of text.split('\n\n')) parent.append(element('p', className, paragraph));
  }

  function setLessonPage(index) {
    currentPage = Math.max(0, Math.min(index, bookPages.length - 1));
    bookPages.forEach((page, pageIndex) => { page.hidden = pageIndex !== currentPage; });
    pageCount.textContent = `${currentPage + 1} / ${bookPages.length}`;
    previousPage.disabled = currentPage === 0;
    nextPage.disabled = currentPage === bookPages.length - 1;
    bookPages[currentPage].scrollTop = 0;
  }

  function renderConcepts(lesson) {
    const paragraphs = lesson.lesson.explanation.split('\n\n');
    introPage.replaceChildren();
    introPage.append(element('p', 'lesson-kicker', `BUKU PELAJARAN · KELAS VII · ${lesson.status.toUpperCase()}`));
    introPage.append(element('h2', 'lesson-heading', lesson.title));
    introPage.append(element('p', 'lesson-objective', `Tujuan belajar · ${lesson.objective}`));
    introPage.append(element('h3', 'content-label', 'Pengantar'));
    appendParagraphs(introPage, paragraphs[0], 'lesson-paragraph');
    introPage.append(element('h3', 'content-label', 'Isi bab ini'));
    const contents = element('ol', 'chapter-contents');
    for (const [label, target] of [['Materi inti', 1], ['Contoh terbahas', 2], ['Rangkuman', 3], ['Latihan penerapan', 4]]) {
      const item = element('li');
      const link = element('button', 'chapter-link', label);
      link.type = 'button';
      link.addEventListener('click', () => setLessonPage(target));
      item.append(link);
      contents.append(item);
    }
    introPage.append(contents);

    concepts.replaceChildren();
    concepts.append(element('p', 'lesson-kicker', 'MATERI INTI'));
    concepts.append(element('h2', 'lesson-heading', 'Pahami konsep'));
    const explanation = element('div', 'lesson-explanation');
    appendParagraphs(explanation, paragraphs.slice(1).join('\n\n'), 'lesson-paragraph');
    concepts.append(explanation);
    concepts.append(element('h3', 'content-label key-label', 'Konsep kunci'));
    const conceptGrid = element('div', 'concept-grid');
    for (const [index, concept] of lesson.concepts.entries()) {
      const card = element('article', 'concept-card');
      card.append(element('span', 'concept-number', `0${index + 1}`));
      card.append(element('h3', '', concept.label));
      card.append(element('p', '', concept.text));
      conceptGrid.append(card);
    }
    concepts.append(conceptGrid);

    examplePage.replaceChildren();
    examplePage.append(element('p', 'lesson-kicker', 'CONTOH TERBAHAS'));
    examplePage.append(element('h2', 'lesson-heading', lesson.lesson.exampleLabel));
    const exampleText = element('div', 'example-text');
    appendParagraphs(exampleText, lesson.lesson.example, 'lesson-paragraph');
    examplePage.append(exampleText);
    examplePage.append(element('p', 'reader-note', 'Coba jelaskan kembali alasan di balik tiap langkah sebelum membuka latihan.'));

    summaryPage.replaceChildren();
    summaryPage.append(element('p', 'lesson-kicker', 'RANGKUMAN BAB'));
    summaryPage.append(element('h2', 'lesson-heading', 'Hal penting dari materi ini'));
    const summaryList = element('div', 'chapter-summary');
    for (const concept of lesson.concepts) {
      const item = element('article', 'summary-point');
      item.append(element('h3', '', concept.label));
      item.append(element('p', '', concept.text));
      summaryList.append(item);
    }
    summaryPage.append(summaryList);
    summaryPage.append(element('p', 'reader-note', 'Coba ceritakan kembali materi dengan kata-katamu sendiri sebelum mengerjakan latihan.'));
  }

  function renderChoice(activity) {
    activityHost.append(element('p', 'activity-question', activity.prompt));
    const options = element('div', 'answer-options');
    for (const option of activity.options) {
      const button = element('button', 'answer-option', option.label);
      button.type = 'button';
      button.addEventListener('click', () => {
        options.querySelectorAll('.answer-option').forEach((item) => item.classList.remove('is-correct', 'is-wrong'));
        if (activity.anyAnswer || option.id === activity.answer) {
          button.classList.add('is-correct');
          markComplete();
        } else {
          button.classList.add('is-wrong');
          showFeedback(activity.retry, false);
        }
      });
      options.append(button);
    }
    activityHost.append(options);
  }

  function renderClassification(activity) {
    activityHost.append(element('p', 'activity-question', activity.prompt));
    const selections = new Map();
    const list = element('div', 'classification-list');
    for (const item of activity.items) {
      const row = element('div', 'classification-row');
      row.append(element('strong', 'classification-item', item.label));
      const categoryButtons = element('div', 'category-options');
      for (const category of activity.categories) {
        const button = element('button', 'category-button', category);
        button.type = 'button';
        button.addEventListener('click', () => {
          selections.set(item.id, category);
          categoryButtons.querySelectorAll('.category-button').forEach((candidate) => candidate.classList.toggle('is-selected', candidate === button));
          resetFeedback();
          if (selections.size !== activity.items.length) return;
          const allCorrect = activity.items.every((entry) => selections.get(entry.id) === entry.answer);
          if (allCorrect) markComplete();
          else showFeedback(activity.retry, false);
        });
        categoryButtons.append(button);
      }
      row.append(categoryButtons);
      list.append(row);
    }
    activityHost.append(list);
  }

  function renderSequence(activity) {
    activityHost.append(element('p', 'activity-question', activity.prompt));
    const chosen = [];
    const pool = [...activity.items].sort(() => Math.random() - 0.5);
    const selectedList = element('ol', 'sequence-selected');
    const available = element('div', 'sequence-options');
    const check = element('button', 'primary-action', 'Periksa urutan');
    check.type = 'button';
    check.disabled = true;

    function update() {
      selectedList.replaceChildren();
      chosen.forEach((item, index) => {
        const row = element('li', 'sequence-step');
        row.append(element('span', 'step-number', String(index + 1)));
        row.append(element('span', 'step-label', item.label));
        selectedList.append(row);
      });
      available.replaceChildren();
      for (const item of pool.filter((entry) => !chosen.includes(entry))) {
        const button = element('button', 'sequence-option', item.label);
        button.type = 'button';
        button.addEventListener('click', () => { chosen.push(item); resetFeedback(); update(); });
        available.append(button);
      }
      check.disabled = chosen.length !== activity.items.length;
    }

    const reset = element('button', 'tool-button sequence-reset', 'Ulangi');
    reset.type = 'button';
    reset.addEventListener('click', () => { chosen.length = 0; resetFeedback(); update(); });
    check.addEventListener('click', () => {
      const correct = chosen.every((item, index) => item.id === activity.items[index].id);
      if (correct) markComplete();
      else showFeedback(activity.retry, false);
    });
    activityHost.append(selectedList, available, element('div', 'activity-actions'));
    const actions = activityHost.querySelector('.activity-actions');
    actions.append(reset, check);
    update();
  }

  function renderMatching(activity) {
    activityHost.append(element('p', 'activity-question', activity.prompt));
    const rows = element('div', 'matching-list');
    const selections = new Map();
    for (const pair of activity.pairs) {
      const row = element('label', 'matching-row');
      row.append(element('strong', 'matching-term', pair.term));
      const select = element('select', 'matching-select');
      select.setAttribute('aria-label', `Arti kata ${pair.term}`);
      select.append(new Option('Pilih arti', ''));
      for (const choice of activity.choices) select.append(new Option(choice, choice));
      select.addEventListener('change', () => { selections.set(pair.id, select.value); resetFeedback(); });
      row.append(select);
      rows.append(row);
    }
    const check = element('button', 'primary-action', 'Periksa pasangan');
    check.type = 'button';
    check.addEventListener('click', () => {
      const allAnswered = activity.pairs.every((pair) => selections.has(pair.id) && selections.get(pair.id));
      const allCorrect = allAnswered && activity.pairs.every((pair) => selections.get(pair.id) === pair.answer);
      if (allCorrect) markComplete();
      else showFeedback(allAnswered ? activity.retry : 'Lengkapi semua pasangan lebih dulu.', false);
    });
    activityHost.append(rows, check);
  }

  function renderComposition(activity) {
    activityHost.append(element('p', 'activity-question', activity.prompt));
    let shape = activity.shapes[0];
    let color = activity.colors[0];
    const preview = element('div', 'motif-preview');
    const previewSymbols = element('div', 'motif-symbols');
    for (let index = 0; index < 5; index++) previewSymbols.append(element('span', 'motif-symbol', shape.symbol));
    previewSymbols.style.color = color.value;
    preview.append(previewSymbols);

    const shapeLabel = element('span', 'control-label', 'Pilih bentuk');
    const shapeOptions = element('div', 'motif-options');
    for (const item of activity.shapes) {
      const button = element('button', 'motif-option', `${item.symbol} ${item.label}`);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(item.id === shape.id));
      button.addEventListener('click', () => {
        shape = item;
        shapeOptions.querySelectorAll('.motif-option').forEach((entry) => entry.setAttribute('aria-pressed', String(entry === button)));
        previewSymbols.textContent = '';
        for (let index = 0; index < 5; index++) previewSymbols.append(element('span', 'motif-symbol', shape.symbol));
      });
      shapeOptions.append(button);
    }
    const colorLabel = element('span', 'control-label', 'Pilih warna');
    const colorOptions = element('div', 'motif-options');
    for (const item of activity.colors) {
      const button = element('button', 'motif-color', item.label);
      button.type = 'button';
      button.style.setProperty('--swatch', item.value);
      button.setAttribute('aria-pressed', String(item.id === color.id));
      button.addEventListener('click', () => {
        color = item;
        previewSymbols.style.color = color.value;
        colorOptions.querySelectorAll('.motif-color').forEach((entry) => entry.setAttribute('aria-pressed', String(entry === button)));
      });
      colorOptions.append(button);
    }
    const finish = element('button', 'primary-action', 'Simpan motif');
    finish.type = 'button';
    finish.addEventListener('click', markComplete);
    activityHost.append(shapeLabel, shapeOptions, colorLabel, colorOptions, preview, finish);
  }

  function openLesson(lesson) {
    currentLesson = lesson;
    catalog.hidden = true;
    lessonView.hidden = false;
    title.textContent = lesson.subject;
    subtitle.textContent = 'KELAS VII · BACA MATERI, PELAJARI CONTOH, LALU BERLATIH';
    renderConcepts(lesson);
    activityHost.replaceChildren();
    resetFeedback();
    status.textContent = completed.has(lesson.id) ? 'Pernah diselesaikan · boleh dipelajari lagi' : 'Latihan tanpa nilai';

    const renderers = {
      choice: renderChoice,
      classify: renderClassification,
      sequence: renderSequence,
      matching: renderMatching,
      compose: renderComposition,
    };
    (renderers[lesson.activity.type] || renderChoice)(lesson.activity);
    setLessonPage(0);
  }

  function openCatalog() {
    modal.hidden = false;
    currentLesson = null;
    lessonView.hidden = true;
    catalog.hidden = false;
    onOpen?.();
    loadCatalog();
  }

  async function loadCatalog() {
    const request = ++catalogRequest;
    catalog.replaceChildren(element('p', 'learning-subtitle', 'Memuat daftar pelajaran…'));
    try {
      const response = await fetch('/api/lessons', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Materi tidak dapat dimuat.');
      if (!Array.isArray(result)) throw new Error('Format katalog materi tidak valid.');
      if (request !== catalogRequest) return;
      lessons = result;
      renderCatalog();
      if (!lessons.length) catalog.append(element('p', 'learning-subtitle', 'Belum ada materi di katalog.'));
    } catch (error) {
      if (request !== catalogRequest) return;
      catalog.replaceChildren(element('p', 'learning-subtitle', error.message || 'Materi tidak dapat dimuat.'));
      const retry = element('button', 'tool-button', 'Coba lagi');
      retry.type = 'button';
      retry.addEventListener('click', loadCatalog);
      catalog.append(retry);
    }
  }

  function close() {
    modal.hidden = true;
    onClose?.();
  }

  modal.querySelector('#close-reader').addEventListener('click', close);
  modal.querySelector('#back-to-courses').addEventListener('click', renderCatalog);
  previousPage.addEventListener('click', () => setLessonPage(currentPage - 1));
  nextPage.addEventListener('click', () => setLessonPage(currentPage + 1));
  return { openCatalog, close };
}
