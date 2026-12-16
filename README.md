# TaskFlow – Smart To-Do List

**Assignment:** Task 03 – JavaScript Logic & State Management  
**Repository:** `task-03-javascript-todo-app`  
**Developer:** Tushar Shinde  
**Tutorial Reference:** [YouTube Reference](https://youtu.be/La5cL2jNoVw?si=oGA4iZLPdBObbrkr) *(Unavailable in the automated build environment; all assignment specifications were implemented directly from the Task 03 requirements.)*

---

## Project Description

TaskFlow is a modern, accessible, client-side To-Do List web application built from scratch using pure **HTML5**, **CSS3**, and **Vanilla JavaScript**. It demonstrates how to structure a clean single-source-of-truth state model, perform complete CRUD (Create, Read, Update, Delete) operations, render dynamic lists safely with native DOM APIs, handle user interactions efficiently through event delegation, and persist task data in `window.localStorage`.

---

## Assignment Objective

Build an independent, framework-free task management application that showcases:

- Core JavaScript fundamentals (`const`/`let`, functions, `map()`, `filter()`, `find()`, `some()`, `JSON`)
- Dynamic DOM manipulation without `innerHTML` injection
- Delegated event handling on a stable parent container
- Centralized state management separated from presentation logic
- Persistent browser storage with error recovery
- Responsive, mobile-first design with light and dark themes
- Accessible semantic HTML5 and keyboard navigation (WCAG 2.2 AA principles)

---

## Technologies Used

- **HTML5** – Semantic landmarks (`header`, `main`, `section`, `footer`), native `<form>`, `<input type="checkbox">`, `<button>`, and ARIA live regions
- **CSS3** – Custom properties (`:root` and `[data-theme="dark"]`), Flexbox, CSS Grid, responsive breakpoints, and `prefers-reduced-motion` support
- **Vanilla JavaScript (ES6+)** – Modular functions inside scoped IIFEs, centralized `appState`, DOM APIs, and event delegation
- **Browser LocalStorage & JSON** – Client-side persistence using `JSON.stringify()` and `JSON.parse()`

No frontend frameworks, CSS libraries, jQuery, backend servers, or external state libraries are used.

---

## Key Features

- **Full CRUD Task Management:** Add tasks, mark tasks active or completed, edit task titles inline with validation, and delete individual tasks.
- **Task Overview & Live Progress:** Live counters for Total, Active, Completed, and Remaining tasks, plus a completion progress bar (`tabular-nums` alignment, safe zero-task handling).
- **Dynamic Filtering:** Switch seamlessly between **All**, **Active**, and **Completed** views without modifying the underlying task array.
- **Bulk Clear with Confirmation:** Remove all completed tasks at once using an accessible inline confirmation prompt while preserving active tasks.
- **Resilient LocalStorage Persistence:** Automatically saves and restores tasks across reloads, while gracefully handling corrupt JSON or blocked browser storage.
- **Light & Dark Theme Support:** Automatic OS theme detection (`prefers-color-scheme`) plus a persistent manual theme toggle stored separately from tasks.
- **Accessibility & Security:** Keyboard-operable controls, visible focus rings, screen-reader status announcements, safe focus restoration, and XSS-safe `textContent` rendering.

---

## How the Architecture Works

### 1. Centralized JavaScript State Management

All task data lives in a single JavaScript object (`appState`) inside `assets/js/app.js` instead of reading data back from the DOM:

```js
const appState = {
  tasks: [],          // Array of { id, title, completed, createdAt, updatedAt }
  filter: 'all',      // 'all' | 'active' | 'completed'
  editingTaskId: null,
  editDraft: '',
  editError: '',
  confirmingClearCompleted: false,
  storageAvailable: true,
  storageErrorMessage: '',
};
```

Every mutation follows a predictable 4-step pipeline:
1. **Update `appState`** (never mutate the DOM directly as the data store).
2. **Persist to `localStorage`** via `saveTasks()`.
3. **Render the filtered list** via `renderTasks()`.
4. **Recalculate counters & empty states** via `updateTaskCounters()`.

### 2. Complete CRUD Operations

- **Create (`createTask`)**: Trims input, rejects empty or whitespace-only titles, enforces a documented 160-character limit, generates a unique ID (`crypto.randomUUID()` with fallback), adds the task to `appState.tasks`, saves, re-renders, clears the input, and restores focus.
- **Read (`loadTasks`, `renderTasks`)**: Reads stored JSON from `localStorage` on startup, validates each object's structure, populates `appState.tasks`, and builds DOM nodes dynamically.
- **Update (`updateTask`, `toggleTaskCompletion`)**: Allows inline editing of task titles (with Save, Cancel, `Enter`, and `Escape` support) while keeping each task's `id` and `createdAt` unchanged, and toggles `completed` via checkboxes.
- **Delete (`deleteTask`, `clearCompletedTasks`)**: Removes an individual task by ID or removes all completed tasks using `Array.prototype.filter()`, while shifting keyboard focus safely so focus is never lost.

### 3. Dynamic DOM Manipulation

`renderTaskItem()` and `buildEditView()` construct every list row using:
- `document.getElementById()` and `document.querySelector()`
- `document.createElement()`
- `append()` and `appendChild()`
- `textContent` (preventing HTML/script injection for user-entered titles)
- `classList`, `dataset`, `setAttribute()`, and `replaceChildren()`

### 4. Event Delegation

Instead of attaching separate listeners to every task row, `assets/js/app.js` registers delegated listeners on the single stable `#task-list` element:
- `click` uses `event.target.closest('[data-action]')` and `taskList.contains(...)` to route `edit`, `delete`, `save`, and `cancel` clicks.
- `change` uses `event.target.closest('input[type="checkbox"][data-task-id]')` to toggle completion.
- `keydown` and `input` handle `Enter`, `Escape`, and live validation inside inline edit inputs.

### 5. LocalStorage Implementation

- **Task storage key:** `taskflow.tasks.v1`
- **Theme storage key:** `taskflow.theme.v1` (kept separate so theme toggles never affect task data)
- Uses `JSON.stringify()` on writes and `JSON.parse()` on reads inside `try/catch` blocks.
- Validates parsed records before accepting them into state, recovers cleanly if JSON is corrupted, never re-seeds fake tasks if the user deletes everything, and displays `#storage-notice` while staying operational in memory if storage is blocked or full.

### 6. Task Filtering

`getFilteredTasks()` uses `Array.prototype.filter()` to return:
- **All:** copy of all tasks
- **Active:** tasks where `!task.completed`
- **Completed:** tasks where `task.completed`

The original `appState.tasks` array is never mutated during filtering, and overview counters always reflect the full task collection.

---

## Folder Structure

```text
task-03-javascript-todo-app/
├── assets/
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── app.js
│       └── theme.js
├── tests/
│   └── manual-test-checklist.md
├── .gitignore
├── favicon.svg
├── index.html
└── README.md
```

---

## Local Setup Instructions

Because TaskFlow uses plain HTML5, CSS3, and Vanilla JavaScript with relative paths, no build step is required.

1. Clone or download the project folder `task-03-javascript-todo-app`.
2. Serve the root directory using any simple static HTTP server:
   - **Python:** `python3 -m http.server 8000`
   - **Node (`serve`):** `npx serve .`
   - **VS Code:** Open `index.html` with the **Live Server** extension.
3. Open the local URL (for example, `http://localhost:8000/`) in your browser.

---

## Testing Instructions & Actual Test Results

Follow the 28-scenario checklist in [`tests/manual-test-checklist.md`](tests/manual-test-checklist.md).

### Actual Verification Summary

All **28 scenarios** in `tests/manual-test-checklist.md` were executed in **Playwright Chromium (v155)** against both the local server (`http://localhost:3000/`) and the static `dist/` server (`http://127.0.0.1:4173/`):

- **CRUD & Validation:** Passed (valid create, `Enter` submit, empty/whitespace rejection, inline edit Save/Cancel/`Enter`/`Escape`, empty edit rejection, completion toggle, individual delete, bulk Clear Completed with confirmation).
- **Filtering & Counters:** Passed (`All`, `Active`, `Completed` filters; accurate Total, Active, Completed, Remaining, and Progress % calculations including 0-task state).
- **Persistence & Recovery:** Passed (tasks, edits, completion flags, deletions, and empty state persisted across reloads; corrupted JSON recovered cleanly; blocked `localStorage` displayed warning banner and worked in memory).
- **Security, Responsiveness & Accessibility:** Passed (HTML/script strings rendered safely via `textContent` with zero XSS execution; zero horizontal overflow at `320px`, `375px`, `425px`, `768px`, `1024px`, and `1440px` even with 160-character unspaced titles; keyboard navigation and theme toggle verified; **0 console errors and 0 page errors**).

---

## GitHub Submission Instructions

1. Initialize a new repository for `task-03-javascript-todo-app` (independent of Task 01 or Task 02):
   ```bash
   git init
   git add .
   git commit -m "feat: build state-driven JavaScript todo app with CRUD and localStorage"
   ```
2. Create an empty GitHub repository named `task-03-javascript-todo-app`, link it as `origin`, and push:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<your-username>/task-03-javascript-todo-app.git
   git push -u origin main
   ```
   *(Or upload `index.html`, `favicon.svg`, `assets/`, `tests/`, `README.md`, and `.gitignore` directly via GitHub's web interface **Add file -> Upload files**.)*

---

## Static Deployment Instructions

TaskFlow can be hosted on any static hosting platform with zero backend configuration:

- **GitHub Pages:** Push to GitHub, open **Settings -> Pages**, choose the `main` branch and `/ (root)` directory, and save.
- **Netlify / Vercel / Cloudflare Pages:** Connect the repository or drag-and-drop the project folder; set the publish directory to `.` (root) with no build command required.

---

## Known Limitations

- **Browser-Local Storage Only:** Tasks are stored in the current browser's `localStorage` (`taskflow.tasks.v1`). They are not synchronized across different devices, browsers, or browser profiles, and clearing site data removes stored tasks.
- **Single-User Client Scope:** There is no user authentication, cloud backup, or collaborative sharing by design.
- **Title Length Limit:** Task titles are capped at 160 characters to keep task lists readable and prevent oversized storage payloads.
