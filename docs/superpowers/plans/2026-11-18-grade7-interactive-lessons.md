# Grade VII Interactive Lessons Implementation Plan

> **For agentic workers:** Implement inline in this session. Follow the approved design: course catalog, short lesson, one relevant interactive activity and immediate feedback for each Grade VII course.

**Goal:** Turn the classroom books into a touch-friendly Grade VII learning hub with a substantive introductory unit, worked examples, and an applied activity for each catalog subject; clearly mark optional subjects.

**Architecture:** Keep lesson content in a data module and render it through a reusable learning experience module. The 3D classroom continues to own world movement and book interaction; the learning module owns course navigation, activities, feedback, and completion state.

**Tech Stack:** Vanilla JavaScript, HTML, CSS, Three.js classroom, localStorage.

**Spec:** Approved in conversation on 2026-11-18.

## Global Constraints

- Keep course content aligned with `docs/kurikulum/materi-inti-smp.md` and its official curriculum references.
- Label optional arts tracks, Coding and AI, and local content as optional/configurable.
- Do not merge religious teachings; the Grade VII faith lesson must remain a values reflection pending a specific learner religion/faith selection.
- Support mouse/keyboard and touch controls.
- Keep content local and lightweight; no server, account, or external learning service.

---

### Task 1: Define Grade VII lesson content

**Files:**
- Create: `src/data/grade7_lessons.js`

- [x] Define course records for religion/faith, Pancasila, Bahasa Indonesia, Mathematics, IPA, IPS, English, Informatics, PJOK, Arts/Prakarya, optional Coding and AI, and configurable local content.
- [x] Give each record a multi-paragraph explanation, worked example, and applied activity with feedback.
- [x] Use exercise types that fit each subject: choice, classification, sequence, matching, and creative composition.
- [x] Mark required, optional, and school-configurable catalog entries.

### Task 2: Build reusable course catalog and lesson activities

**Files:**
- Create: `src/learning/learning.js`

- [x] Render the catalog from lesson data and restore the catalog from a selected lesson.
- [x] Render lesson concept blocks and the appropriate activity type with accessible controls.
- [x] Give immediate correct/incorrect or completion feedback and allow retry.
- [x] Store completed lesson IDs locally and show completion state in the catalog.
- [x] Expose `openCatalog()` and close callbacks for the game controller.

### Task 3: Add learning hub markup and responsive styles

**Files:**
- Modify: `index.html`
- Modify: `src/style.css`

- [x] Replace the fixed article reader with catalog, lesson, activity, feedback, and back-navigation regions.
- [x] Keep the existing modal visual direction and make the course grid and activity buttons work on narrow/touch screens.
- [x] Add visible focus states, button states, and readable feedback without blocking the mobile joystick during gameplay.

### Task 4: Connect classroom books to the Grade VII catalog

**Files:**
- Modify: `src/main.js`
- Modify: `README.md`

- [x] Replace the hard-coded Ekosistem reader entry point with `openCatalog()`.
- [x] Pause movement while the learning hub is open and restore the appropriate desktop pointer lock or mobile state when it closes.
- [x] Update controls and documentation to describe opening a book, choosing a subject, completing an activity, and resuming exploration.

### Task 5: Build the application

- [x] Run `npm run build` and address compilation errors.
