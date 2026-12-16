# TaskFlow – Functional & Accessibility Test Checklist

Project: TaskFlow – Smart To-Do List (`task-03-javascript-todo-app`)  
Developer: Tushar Shinde  
Verified With: Automated Headless Chromium (Playwright Chromium 155) against local server (`http://localhost:3000/`) and static `dist/` HTTP server (`http://127.0.0.1:4173/`)

| # | Test Scenario | Expected Outcome | Observed Result | Status |
| --- | --- | --- | --- | --- |
| 1 | Add a valid task | Task appears in list, state & LocalStorage update, counters increment, input clears and refocuses | Trimmed `"Complete TaskFlow assignment"` rendered, input cleared and refocused | Passed |
| 2 | Reject empty input | Validation error shown, no task added, input remains focused | `#task-error` displayed, task count remained unchanged | Passed |
| 3 | Reject whitespace-only input | Validation error shown, no task added, input remains focused | `#task-error` displayed, whitespace-only input rejected | Passed |
| 4 | Add a task using Enter key | Submitting via Enter creates task identically to clicking Add Task | Task added immediately on pressing `Enter` | Passed |
| 5 | Display existing tasks | Tasks loaded from `taskflow.tasks.v1` render accurately on startup | All stored tasks rendered accurately | Passed |
| 6 | Edit a task | Inline edit opens, Save updates title, preserves ID, persists to LocalStorage | Title updated in place; `Enter` and `Save` validated; empty edits rejected | Passed |
| 7 | Cancel an edit | Edit mode exits without modifying saved task title, focus returns to Edit button | `Cancel` and `Escape` reverted changes without mutating state | Passed |
| 8 | Mark a task completed | Checkbox toggles `completed: true`, row reflects completed state, counters update | `.is-completed` applied and counters updated | Passed |
| 9 | Mark a completed task active again | Unchecking sets `completed: false`, counters & progress update | Returned to active state and counters recalculated | Passed |
| 10 | Delete an individual task | Only selected task is removed from state, LocalStorage, and DOM; focus stays safe | Selected task deleted cleanly without affecting other tasks | Passed |
| 11 | Filter All tasks | Displays every task regardless of completion state | All 2 tasks displayed | Passed |
| 12 | Filter Active tasks | Displays only tasks with `completed === false` | Only active task displayed | Passed |
| 13 | Filter Completed tasks | Displays only tasks with `completed === true` | Only completed task displayed | Passed |
| 14 | Clear completed tasks | Confirmation step removes only completed tasks and disables Clear button | Confirmation prompt cleared completed tasks and disabled button | Passed |
| 15 | Verify active tasks are preserved | Active tasks remain intact after clearing completed tasks | Active task remained in state and DOM | Passed |
| 16 | Verify task counters | Total, Active, Completed, Remaining, and Progress % reflect full task array | Reported `Total: 2`, `Active: 1`, `Completed: 1`, `1 task remaining`, `50%` even while filtered | Passed |
| 17 | Reload browser and verify tasks persist | Added tasks remain after full page reload | Tasks restored from `taskflow.tasks.v1` on reload | Passed |
| 18 | Verify edited tasks persist | Edited task titles remain updated after full page reload | Edited title persisted across reload | Passed |
| 19 | Verify completion status persists | Completed/active flags remain accurate after full page reload | Completed status persisted across reload | Passed |
| 20 | Verify deleted tasks remain deleted | Deleted tasks do not reappear after full page reload | Deleted task stayed removed after reload | Passed |
| 21 | Delete all tasks and verify empty after reload | Empty state persists across reload; no sample tasks are repopulated | Empty state rendered after reload with 0 tasks | Passed |
| 22 | Test special characters in task titles | Strings like `<script>` and `<img>` render safely as plain text | Rendered verbatim via `textContent` with zero script execution | Passed |
| 23 | Test long task titles | Long strings wrap cleanly without horizontal overflow | 160-character unspaced title wrapped cleanly (`scrollWidth <= innerWidth`) | Passed |
| 24 | Test invalid LocalStorage data | Corrupt JSON or non-array data recovers gracefully to an empty list without crashing | Recovered to 0 tasks and displayed clear status notice | Passed |
| 25 | Test unavailable LocalStorage | Warning banner appears and app stays operational in memory | `#storage-notice` displayed; tasks remained operational in memory | Passed |
| 26 | Test mobile layouts | Clean layout with zero horizontal overflow across 320px, 375px, 425px, 768px, 1024px, 1440px | Zero horizontal overflow at all 6 test widths | Passed |
| 27 | Test keyboard navigation | Tab, Shift+Tab, Space, Enter, and Escape operate all controls with visible focus rings | Theme toggle, tab traversal, `Enter` save, and `Escape` cancel verified | Passed |
| 28 | Check browser console errors | Zero uncaught exceptions or console errors during all flows | 0 console errors and 0 page errors | Passed |
