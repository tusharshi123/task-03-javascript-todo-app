/**
 * TaskFlow – Smart To-Do List Application
 * Demonstrates centralized JavaScript state management, complete CRUD operations,
 * dynamic DOM manipulation, delegated event handling, Array filtering, and
 * resilient LocalStorage persistence.
 */

(function () {
  'use strict';

  // ==========================================================================
  // Configuration Constants
  // ==========================================================================

  const STORAGE_KEY = 'taskflow.tasks.v1';
  const MAX_TITLE_LENGTH = 160;
  const VALID_FILTERS = ['all', 'active', 'completed'];

  // ==========================================================================
  // Centralized Application State (Single Source of Truth)
  // ==========================================================================

  /**
   * @typedef {Object} TaskItem
   * @property {string} id
   * @property {string} title
   * @property {boolean} completed
   * @property {string} createdAt
   * @property {string} updatedAt
   */

  const appState = {
    /** @type {TaskItem[]} */
    tasks: [],
    /** @type {'all' | 'active' | 'completed'} */
    filter: 'all',
    /** @type {string | null} */
    editingTaskId: null,
    editDraft: '',
    editError: '',
    confirmingClearCompleted: false,
    storageAvailable: true,
    storageErrorMessage: '',
  };

  // ==========================================================================
  // DOM Element References (Populated during initialization)
  // ==========================================================================

  /** @type {Record<string, HTMLElement | null>} */
  const elements = {
    storageNotice: null,
    storageNoticeText: null,
    taskForm: null,
    taskInput: null,
    charCounter: null,
    taskError: null,
    filterGroup: null,
    filterButtons: null,
    taskList: null,
    emptyState: null,
    emptyStateTitle: null,
    emptyStateDescription: null,
    emptyResetFilterBtn: null,
    totalCount: null,
    activeCount: null,
    completedCount: null,
    progressBar: null,
    progressFill: null,
    progressPercentage: null,
    remainingCount: null,
    clearCompletedBtn: null,
    clearConfirmBox: null,
    clearConfirmText: null,
    confirmClearBtn: null,
    cancelClearBtn: null,
    statusRegion: null,
  };

  let statusTimeoutId = null;

  // ==========================================================================
  // Utility & Validation Helpers
  // ==========================================================================

  /**
   * Generates a unique, stable task identifier.
   * Uses crypto.randomUUID when available with a timestamp-random fallback.
   * @returns {string}
   */
  function generateTaskId() {
    if (typeof window.crypto !== 'undefined' && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'task-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  /**
   * Validates and normalizes a raw task title string.
   * Rejects empty or whitespace-only values and enforces MAX_TITLE_LENGTH.
   * @param {string} rawTitle
   * @returns {{ valid: boolean, value: string, error: string }}
   */
  function validateTitle(rawTitle) {
    const trimmed = typeof rawTitle === 'string' ? rawTitle.trim() : '';

    if (trimmed.length === 0) {
      return {
        valid: false,
        value: '',
        error: 'Please enter a task title. Empty or whitespace-only tasks are not allowed.',
      };
    }

    if (trimmed.length > MAX_TITLE_LENGTH) {
      return {
        valid: false,
        value: trimmed,
        error: 'Task titles cannot exceed ' + MAX_TITLE_LENGTH + ' characters.',
      };
    }

    return {
      valid: true,
      value: trimmed,
      error: '',
    };
  }

  /**
   * Validates that an object loaded from LocalStorage matches the expected TaskItem shape.
   * @param {unknown} candidate
   * @returns {candidate is TaskItem}
   */
  function isValidTaskRecord(candidate) {
    if (!candidate || typeof candidate !== 'object') {
      return false;
    }

    const record = /** @type {Record<string, unknown>} */ (candidate);
    return (
      typeof record.id === 'string' &&
      record.id.trim().length > 0 &&
      typeof record.title === 'string' &&
      record.title.trim().length > 0 &&
      record.title.trim().length <= MAX_TITLE_LENGTH &&
      typeof record.completed === 'boolean' &&
      typeof record.createdAt === 'string' &&
      typeof record.updatedAt === 'string'
    );
  }

  /**
   * Formats an ISO date string into a concise, readable timestamp.
   * @param {string} isoString
   * @returns {string}
   */
  function formatShortTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  }

  // ==========================================================================
  // LocalStorage Persistence Layer (JSON Serialization & Error Handling)
  // ==========================================================================

  /**
   * Tests whether window.localStorage is accessible and writable.
   * @returns {boolean}
   */
  function checkStorageAvailability() {
    try {
      const testKey = 'taskflow.storage.probe';
      window.localStorage.setItem(testKey, 'ok');
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Updates the storage warning banner when LocalStorage cannot be used.
   * @param {boolean} available
   * @param {string} [reason]
   */
  function setStorageStatus(available, reason) {
    appState.storageAvailable = available;
    appState.storageErrorMessage = reason || '';

    if (!elements.storageNotice || !elements.storageNoticeText) {
      return;
    }

    if (available) {
      elements.storageNotice.hidden = true;
    } else {
      elements.storageNoticeText.textContent =
        reason ||
        'Browser storage is unavailable. Your tasks will remain active during this session but cannot be permanently saved.';
      elements.storageNotice.hidden = false;
    }
  }

  /**
   * Loads and validates tasks from LocalStorage using JSON.parse().
   * Handles missing keys, corrupt JSON, and unexpected data structures safely.
   */
  function loadTasks() {
    const storageWorks = checkStorageAvailability();
    if (!storageWorks) {
      setStorageStatus(
        false,
        'Browser storage is unavailable or blocked. Changes made in this session will remain in memory only.'
      );
      appState.tasks = [];
      return;
    }

    setStorageStatus(true);

    try {
      const rawData = window.localStorage.getItem(STORAGE_KEY);

      // Missing key on first visit or after clearing browser data: start cleanly with empty array.
      if (rawData === null || rawData === '') {
        appState.tasks = [];
        return;
      }

      const parsed = JSON.parse(rawData);

      if (!Array.isArray(parsed)) {
        appState.tasks = [];
        showStatus(
          'Stored task data had an unexpected format and could not be loaded. Starting with a clean list.',
          'error'
        );
        return;
      }

      const seenIds = new Set();
      const validatedTasks = [];

      for (let i = 0; i < parsed.length; i += 1) {
        const item = parsed[i];
        if (isValidTaskRecord(item) && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          validatedTasks.push({
            id: item.id,
            title: item.title.trim(),
            completed: item.completed,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          });
        }
      }

      appState.tasks = validatedTasks;

      if (validatedTasks.length < parsed.length) {
        showStatus('Some corrupted entries in browser storage were skipped.', 'error');
      }
    } catch {
      appState.tasks = [];
      showStatus(
        'Saved task data was corrupted and could not be parsed. Starting with an empty list.',
        'error'
      );
    }
  }

  /**
   * Serializes the centralized task array with JSON.stringify() and saves it to LocalStorage.
   * Falls back cleanly to in-memory state if storage fails or quota is exceeded.
   */
  function saveTasks() {
    if (!checkStorageAvailability()) {
      setStorageStatus(
        false,
        'Browser storage is unavailable. Your changes are kept in memory for this session only.'
      );
      return false;
    }

    try {
      const serialized = JSON.stringify(appState.tasks);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      setStorageStatus(true);
      return true;
    } catch (error) {
      const isQuotaError =
        error instanceof DOMException &&
        (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');

      setStorageStatus(
        false,
        isQuotaError
          ? 'Browser storage quota was exceeded. New changes are stored in memory only.'
          : 'Unable to write to browser storage. Changes cannot be permanently saved.'
      );
      return false;
    }
  }

  // ==========================================================================
  // CRUD Operations (State Mutations -> Persist -> Render)
  // ==========================================================================

  /**
   * CREATE: Validates input, adds a new task to state, persists, and refreshes UI.
   * @param {string} rawTitle
   * @returns {boolean}
   */
  function createTask(rawTitle) {
    const validation = validateTitle(rawTitle);

    if (!validation.valid) {
      showFormError(validation.error);
      if (elements.taskInput) {
        elements.taskInput.focus();
      }
      return false;
    }

    clearFormError();
    appState.confirmingClearCompleted = false;

    const now = new Date().toISOString();
    /** @type {TaskItem} */
    const newTask = {
      id: generateTaskId(),
      title: validation.value,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };

    // Update centralized state array first (newest tasks appear first).
    appState.tasks = [newTask, ...appState.tasks];

    // Persist and synchronize the DOM.
    saveTasks();
    renderTasks();
    updateTaskCounters();

    if (elements.taskInput instanceof HTMLInputElement) {
      elements.taskInput.value = '';
      updateCharCounter('');
      elements.taskInput.focus();
    }

    const filterNote =
      appState.filter === 'completed'
        ? ' Switch to All or Active to view it.'
        : '';
    showStatus('Task "' + newTask.title + '" added.' + filterNote, 'success');
    return true;
  }

  /**
   * UPDATE (Title): Validates edited title, updates state while keeping ID intact, persists, and renders.
   * @param {string} taskId
   * @param {string} rawNewTitle
   * @returns {boolean}
   */
  function updateTask(taskId, rawNewTitle) {
    const validation = validateTitle(rawNewTitle);

    if (!validation.valid) {
      appState.editError = validation.error;
      appState.editDraft = rawNewTitle;
      renderTasks();
      focusEditInput(taskId);
      return false;
    }

    const existingTask = appState.tasks.find(function (task) {
      return task.id === taskId;
    });

    if (!existingTask) {
      cancelEditingTask();
      return false;
    }

    const now = new Date().toISOString();
    appState.tasks = appState.tasks.map(function (task) {
      if (task.id !== taskId) {
        return task;
      }
      return {
        id: task.id,
        title: validation.value,
        completed: task.completed,
        createdAt: task.createdAt,
        updatedAt: now,
      };
    });

    appState.editingTaskId = null;
    appState.editDraft = '';
    appState.editError = '';

    saveTasks();
    renderTasks();
    updateTaskCounters();

    focusTaskButton(taskId, 'edit');
    showStatus('Task updated to "' + validation.value + '".', 'success');
    return true;
  }

  /**
   * UPDATE (Completion): Toggles a task's completed boolean in state, persists, and updates UI.
   * @param {string} taskId
   */
  function toggleTaskCompletion(taskId) {
    const targetTask = appState.tasks.find(function (task) {
      return task.id === taskId;
    });

    if (!targetTask) {
      return;
    }

    const nextCompleted = !targetTask.completed;
    const now = new Date().toISOString();

    appState.tasks = appState.tasks.map(function (task) {
      if (task.id !== taskId) {
        return task;
      }
      return {
        id: task.id,
        title: task.title,
        completed: nextCompleted,
        createdAt: task.createdAt,
        updatedAt: now,
      };
    });

    appState.confirmingClearCompleted = false;

    saveTasks();
    renderTasks();
    updateTaskCounters();

    // Preserve keyboard focus if the toggled item remains visible under the current filter.
    const stillVisible = getFilteredTasks().some(function (task) {
      return task.id === taskId;
    });
    if (stillVisible) {
      focusTaskCheckbox(taskId);
    } else if (elements.taskInput) {
      elements.taskInput.focus();
    }

    showStatus(
      nextCompleted
        ? 'Marked "' + targetTask.title + '" as completed.'
        : 'Marked "' + targetTask.title + '" as active.',
      'success'
    );
  }

  /**
   * DELETE: Removes a single task by ID, persists, renders, and preserves accessible focus.
   * @param {string} taskId
   */
  function deleteTask(taskId) {
    const filteredBeforeDelete = getFilteredTasks();
    const visibleIndex = filteredBeforeDelete.findIndex(function (task) {
      return task.id === taskId;
    });

    const targetTask = appState.tasks.find(function (task) {
      return task.id === taskId;
    });

    if (!targetTask) {
      return;
    }

    // Determine where keyboard focus should land after the element is removed.
    let nextFocusTaskId = null;
    if (visibleIndex !== -1) {
      if (filteredBeforeDelete[visibleIndex + 1]) {
        nextFocusTaskId = filteredBeforeDelete[visibleIndex + 1].id;
      } else if (filteredBeforeDelete[visibleIndex - 1]) {
        nextFocusTaskId = filteredBeforeDelete[visibleIndex - 1].id;
      }
    }

    appState.tasks = appState.tasks.filter(function (task) {
      return task.id !== taskId;
    });

    if (appState.editingTaskId === taskId) {
      appState.editingTaskId = null;
      appState.editDraft = '';
      appState.editError = '';
    }

    appState.confirmingClearCompleted = false;

    saveTasks();
    renderTasks();
    updateTaskCounters();

    if (nextFocusTaskId) {
      focusTaskCheckbox(nextFocusTaskId);
    } else if (elements.taskInput) {
      elements.taskInput.focus();
    }

    showStatus('Deleted task "' + targetTask.title + '".', 'neutral');
  }

  /**
   * BULK DELETE: Removes all completed tasks while preserving active tasks.
   */
  function clearCompletedTasks() {
    const completedCount = appState.tasks.filter(function (task) {
      return task.completed;
    }).length;

    if (completedCount === 0) {
      appState.confirmingClearCompleted = false;
      updateTaskCounters();
      return;
    }

    appState.tasks = appState.tasks.filter(function (task) {
      return !task.completed;
    });

    // Exit edit mode if the edited task was among the cleared completed tasks.
    if (
      appState.editingTaskId &&
      !appState.tasks.some(function (task) {
        return task.id === appState.editingTaskId;
      })
    ) {
      appState.editingTaskId = null;
      appState.editDraft = '';
      appState.editError = '';
    }

    appState.confirmingClearCompleted = false;

    saveTasks();
    renderTasks();
    updateTaskCounters();

    if (elements.taskInput) {
      elements.taskInput.focus();
    }

    const label = completedCount === 1 ? '1 completed task' : completedCount + ' completed tasks';
    showStatus('Cleared ' + label + '.', 'success');
  }

  // ==========================================================================
  // Edit Mode & Confirmation Helpers
  // ==========================================================================

  /**
   * Enters inline edit mode for a specific task.
   * @param {string} taskId
   */
  function startEditingTask(taskId) {
    const task = appState.tasks.find(function (item) {
      return item.id === taskId;
    });

    if (!task) {
      return;
    }

    appState.editingTaskId = task.id;
    appState.editDraft = task.title;
    appState.editError = '';
    appState.confirmingClearCompleted = false;

    renderTasks();
    updateTaskCounters();
    focusEditInput(task.id);
  }

  /**
   * Cancels inline edit mode without altering the saved task title.
   * @param {string} [restoreTaskId]
   */
  function cancelEditingTask(restoreTaskId) {
    const targetId = restoreTaskId || appState.editingTaskId;
    appState.editingTaskId = null;
    appState.editDraft = '';
    appState.editError = '';

    renderTasks();

    if (targetId) {
      focusTaskButton(targetId, 'edit');
    }
    showStatus('Task edit canceled.', 'neutral');
  }

  // ==========================================================================
  // Filtering & Statistics Calculations
  // ==========================================================================

  /**
   * Returns tasks matching the active filter without mutating appState.tasks.
   * Uses Array.prototype.filter().
   * @returns {TaskItem[]}
   */
  function getFilteredTasks() {
    if (appState.filter === 'active') {
      return appState.tasks.filter(function (task) {
        return !task.completed;
      });
    }

    if (appState.filter === 'completed') {
      return appState.tasks.filter(function (task) {
        return task.completed;
      });
    }

    return appState.tasks.slice();
  }

  /**
   * Updates the active filter in application state and re-renders the task list.
   * @param {'all' | 'active' | 'completed'} filterName
   */
  function setFilter(filterName) {
    if (!VALID_FILTERS.includes(filterName)) {
      return;
    }

    appState.filter = filterName;
    appState.confirmingClearCompleted = false;

    // If an edited task is hidden by the new filter, exit edit mode cleanly.
    if (appState.editingTaskId) {
      const stillVisible = getFilteredTasks().some(function (task) {
        return task.id === appState.editingTaskId;
      });
      if (!stillVisible) {
        appState.editingTaskId = null;
        appState.editDraft = '';
        appState.editError = '';
      }
    }

    updateFilterButtons();
    renderTasks();
    updateTaskCounters();
  }

  /**
   * Syncs filter button visual highlight and aria-pressed accessibility state.
   */
  function updateFilterButtons() {
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(function (button) {
      const buttonFilter = button.getAttribute('data-filter');
      const isSelected = buttonFilter === appState.filter;
      button.classList.toggle('is-active', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
    });
  }

  /**
   * Recalculates and updates all live task counters, completion progress bar,
   * remaining text, and Clear Completed controls from the full task array.
   */
  function updateTaskCounters() {
    const total = appState.tasks.length;
    const completed = appState.tasks.filter(function (task) {
      return task.completed;
    }).length;
    const active = total - completed;
    const hasCompleted = appState.tasks.some(function (task) {
      return task.completed;
    });

    if (elements.totalCount) {
      elements.totalCount.textContent = String(total);
    }
    if (elements.activeCount) {
      elements.activeCount.textContent = String(active);
    }
    if (elements.completedCount) {
      elements.completedCount.textContent = String(completed);
    }

    // Safe percentage calculation avoiding division by zero when total === 0.
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
    if (elements.progressPercentage) {
      elements.progressPercentage.textContent = percentage + '%';
    }
    if (elements.progressBar) {
      elements.progressBar.setAttribute('aria-valuenow', String(percentage));
    }
    if (elements.progressFill) {
      elements.progressFill.style.transform = 'scaleX(' + percentage / 100 + ')';
    }

    if (elements.remainingCount) {
      elements.remainingCount.textContent =
        active === 1 ? '1 task remaining' : active + ' tasks remaining';
    }

    if (elements.clearCompletedBtn instanceof HTMLButtonElement) {
      elements.clearCompletedBtn.disabled = !hasCompleted;
      elements.clearCompletedBtn.hidden = appState.confirmingClearCompleted && hasCompleted;
    }

    if (elements.clearConfirmBox && elements.clearConfirmText) {
      const showConfirm = appState.confirmingClearCompleted && hasCompleted;
      elements.clearConfirmBox.hidden = !showConfirm;
      if (showConfirm) {
        elements.clearConfirmText.textContent =
          completed === 1
            ? 'Remove 1 completed task?'
            : 'Remove ' + completed + ' completed tasks?';
      }
    }
  }

  // ==========================================================================
  // Dynamic DOM Generation (Safe DOM APIs, Zero innerHTML for User Data)
  // ==========================================================================

  /**
   * Builds a single task <li> element dynamically using DOM APIs and textContent.
   * @param {TaskItem} task
   * @returns {HTMLLIElement}
   */
  function renderTaskItem(task) {
    const listItem = document.createElement('li');
    listItem.className = 'task-item';
    listItem.dataset.taskId = task.id;

    if (task.completed) {
      listItem.classList.add('is-completed');
    }

    if (appState.editingTaskId === task.id) {
      listItem.classList.add('is-editing');
      listItem.appendChild(buildEditView(task));
      return listItem;
    }

    const row = document.createElement('div');
    row.className = 'task-row';

    const mainSection = document.createElement('div');
    mainSection.className = 'task-main';

    const checkboxWrap = document.createElement('label');
    checkboxWrap.className = 'task-checkbox-wrap';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-checkbox';
    checkbox.checked = task.completed;
    checkbox.dataset.taskId = task.id;
    checkbox.setAttribute(
      'aria-label',
      task.completed
        ? 'Mark "' + task.title + '" as active'
        : 'Mark "' + task.title + '" as completed'
    );

    checkboxWrap.appendChild(checkbox);

    const contentWrap = document.createElement('div');
    contentWrap.className = 'task-content';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'task-title';
    // Always use textContent for user-entered strings to prevent HTML/XSS injection.
    titleSpan.textContent = task.title;

    const metaRow = document.createElement('div');
    metaRow.className = 'task-meta';

    const statusText = document.createElement('span');
    statusText.className = 'task-status-text';
    statusText.textContent = task.completed ? 'Completed' : 'Active';

    const separator = document.createElement('span');
    separator.setAttribute('aria-hidden', 'true');
    separator.textContent = '·';

    const dateText = document.createElement('span');
    const formattedDate = formatShortTime(task.updatedAt || task.createdAt);
    dateText.textContent =
      task.updatedAt && task.updatedAt !== task.createdAt
        ? 'Edited ' + formattedDate
        : 'Added ' + formattedDate;

    metaRow.append(statusText, separator, dateText);
    contentWrap.append(titleSpan, metaRow);
    mainSection.append(checkboxWrap, contentWrap);

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'task-actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'task-action-btn is-edit';
    editButton.dataset.action = 'edit';
    editButton.dataset.taskId = task.id;
    editButton.setAttribute('aria-label', 'Edit task "' + task.title + '"');
    editButton.textContent = 'Edit';

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'task-action-btn is-delete';
    deleteButton.dataset.action = 'delete';
    deleteButton.dataset.taskId = task.id;
    deleteButton.setAttribute('aria-label', 'Delete task "' + task.title + '"');
    deleteButton.textContent = 'Delete';

    actionsWrap.append(editButton, deleteButton);
    row.append(mainSection, actionsWrap);
    listItem.appendChild(row);

    return listItem;
  }

  /**
   * Builds the accessible inline edit interface for a task row.
   * @param {TaskItem} task
   * @returns {HTMLDivElement}
   */
  function buildEditView(task) {
    const editContainer = document.createElement('div');
    editContainer.className = 'task-edit-form';

    const editRow = document.createElement('div');
    editRow.className = 'task-edit-row';

    const inputId = 'edit-input-' + task.id;
    const errorId = 'edit-error-' + task.id;

    const editLabel = document.createElement('label');
    editLabel.className = 'sr-only';
    editLabel.setAttribute('for', inputId);
    editLabel.textContent = 'Edit title for task "' + task.title + '"';

    const editInput = document.createElement('input');
    editInput.type = 'text';
    editInput.id = inputId;
    editInput.className = 'task-edit-input';
    editInput.value = appState.editDraft;
    editInput.maxLength = MAX_TITLE_LENGTH;
    editInput.dataset.taskId = task.id;
    editInput.setAttribute('aria-describedby', errorId);
    editInput.setAttribute('aria-invalid', String(Boolean(appState.editError)));

    const editActions = document.createElement('div');
    editActions.className = 'task-edit-actions';

    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.className = 'btn btn-primary btn-sm';
    saveButton.dataset.action = 'save';
    saveButton.dataset.taskId = task.id;
    saveButton.textContent = 'Save';

    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'btn btn-secondary btn-sm';
    cancelButton.dataset.action = 'cancel';
    cancelButton.dataset.taskId = task.id;
    cancelButton.textContent = 'Cancel';

    editActions.append(saveButton, cancelButton);
    editRow.append(editLabel, editInput, editActions);

    const errorParagraph = document.createElement('p');
    errorParagraph.id = errorId;
    errorParagraph.className = 'task-edit-error';
    errorParagraph.setAttribute('role', 'alert');
    if (appState.editError) {
      errorParagraph.textContent = appState.editError;
    } else {
      errorParagraph.hidden = true;
    }

    editContainer.append(editRow, errorParagraph);
    return editContainer;
  }

  /**
   * Renders the filtered task list into #task-list and updates empty state visibility.
   */
  function renderTasks() {
    if (!elements.taskList) {
      return;
    }

    const filteredTasks = getFilteredTasks();
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < filteredTasks.length; i += 1) {
      fragment.appendChild(renderTaskItem(filteredTasks[i]));
    }

    elements.taskList.replaceChildren(fragment);
    updateEmptyState(filteredTasks.length);
  }

  /**
   * Displays an informative empty state when no tasks exist or match the active filter.
   * @param {number} visibleCount
   */
  function updateEmptyState(visibleCount) {
    if (
      !elements.emptyState ||
      !elements.emptyStateTitle ||
      !elements.emptyStateDescription ||
      !elements.emptyResetFilterBtn
    ) {
      return;
    }

    if (visibleCount > 0) {
      elements.emptyState.hidden = true;
      return;
    }

    elements.emptyState.hidden = false;

    if (appState.tasks.length === 0) {
      elements.emptyStateTitle.textContent = 'No tasks yet';
      elements.emptyStateDescription.textContent =
        'Enter a task above and press Enter or click Add Task to get started.';
      elements.emptyResetFilterBtn.hidden = true;
      return;
    }

    if (appState.filter === 'active') {
      elements.emptyStateTitle.textContent = 'No active tasks';
      elements.emptyStateDescription.textContent =
        'All of your current tasks are marked completed.';
      elements.emptyResetFilterBtn.hidden = false;
      return;
    }

    if (appState.filter === 'completed') {
      elements.emptyStateTitle.textContent = 'No completed tasks yet';
      elements.emptyStateDescription.textContent =
        'Check off an active task when you finish it to see it here.';
      elements.emptyResetFilterBtn.hidden = false;
    }
  }

  // ==========================================================================
  // UI Feedback & Focus Management Helpers
  // ==========================================================================

  /**
   * Displays a validation error below the task creation input.
   * @param {string} message
   */
  function showFormError(message) {
    if (elements.taskError) {
      elements.taskError.textContent = message;
      elements.taskError.hidden = false;
    }
    if (elements.taskInput) {
      elements.taskInput.setAttribute('aria-invalid', 'true');
    }
  }

  /**
   * Clears the task creation validation error.
   */
  function clearFormError() {
    if (elements.taskError) {
      elements.taskError.textContent = '';
      elements.taskError.hidden = true;
    }
    if (elements.taskInput) {
      elements.taskInput.setAttribute('aria-invalid', 'false');
    }
  }

  /**
   * Updates the character counter next to the creation input label.
   * @param {string} value
   */
  function updateCharCounter(value) {
    if (!elements.charCounter) {
      return;
    }
    const length = value.length;
    elements.charCounter.textContent = length + ' / ' + MAX_TITLE_LENGTH;
    elements.charCounter.classList.toggle('is-near-limit', length >= MAX_TITLE_LENGTH - 20);
  }

  /**
   * Announces meaningful status updates inside the polite ARIA live region.
   * @param {string} message
   * @param {'neutral' | 'success' | 'error'} [type]
   */
  function showStatus(message, type) {
    if (!elements.statusRegion) {
      return;
    }

    if (statusTimeoutId !== null) {
      window.clearTimeout(statusTimeoutId);
    }

    elements.statusRegion.classList.remove('is-success', 'is-error');
    if (type === 'success') {
      elements.statusRegion.classList.add('is-success');
    } else if (type === 'error') {
      elements.statusRegion.classList.add('is-error');
    }

    elements.statusRegion.textContent = message;

    statusTimeoutId = window.setTimeout(function () {
      if (elements.statusRegion) {
        elements.statusRegion.textContent = '';
        elements.statusRegion.classList.remove('is-success', 'is-error');
      }
      statusTimeoutId = null;
    }, 5000);
  }

  /**
   * Moves focus to a task's inline edit input and places the caret at the end.
   * @param {string} taskId
   */
  function focusEditInput(taskId) {
    if (!elements.taskList) {
      return;
    }
    const editInput = elements.taskList.querySelector(
      '.task-edit-input[data-task-id="' + CSS.escape(taskId) + '"]'
    );
    if (editInput instanceof HTMLInputElement) {
      editInput.focus();
      const length = editInput.value.length;
      editInput.setSelectionRange(length, length);
    }
  }

  /**
   * Moves focus to a specific task action button (e.g., Edit) after completing or canceling an edit.
   * @param {string} taskId
   * @param {string} action
   */
  function focusTaskButton(taskId, action) {
    if (!elements.taskList) {
      return;
    }
    const button = elements.taskList.querySelector(
      '[data-action="' + CSS.escape(action) + '"][data-task-id="' + CSS.escape(taskId) + '"]'
    );
    if (button instanceof HTMLElement) {
      button.focus();
    }
  }

  /**
   * Moves focus to a task's completion checkbox after deletion or completion updates.
   * @param {string} taskId
   */
  function focusTaskCheckbox(taskId) {
    if (!elements.taskList) {
      return;
    }
    const checkbox = elements.taskList.querySelector(
      'input[type="checkbox"][data-task-id="' + CSS.escape(taskId) + '"]'
    );
    if (checkbox instanceof HTMLElement) {
      checkbox.focus();
    }
  }

  // ==========================================================================
  // Event Handling & Event Delegation
  // ==========================================================================

  /**
   * Delegated click handler on the stable #task-list container.
   * Handles Edit, Delete, Save, and Cancel actions without per-item listeners.
   * @param {MouseEvent} event
   */
  function handleTaskListClick(event) {
    if (!elements.taskList || !(event.target instanceof Element)) {
      return;
    }

    const actionButton = event.target.closest('[data-action]');
    if (!actionButton || !elements.taskList.contains(actionButton)) {
      return;
    }

    const action = actionButton.getAttribute('data-action');
    const taskId = actionButton.getAttribute('data-task-id');

    if (!taskId) {
      return;
    }

    if (action === 'edit') {
      startEditingTask(taskId);
    } else if (action === 'delete') {
      deleteTask(taskId);
    } else if (action === 'save') {
      const editInput = elements.taskList.querySelector(
        '.task-edit-input[data-task-id="' + CSS.escape(taskId) + '"]'
      );
      const draftValue = editInput instanceof HTMLInputElement ? editInput.value : appState.editDraft;
      updateTask(taskId, draftValue);
    } else if (action === 'cancel') {
      cancelEditingTask(taskId);
    }
  }

  /**
   * Delegated change handler on #task-list for task completion checkboxes.
   * @param {Event} event
   */
  function handleTaskListChange(event) {
    if (!elements.taskList || !(event.target instanceof Element)) {
      return;
    }

    const checkbox = event.target.closest('input[type="checkbox"][data-task-id]');
    if (!checkbox || !elements.taskList.contains(checkbox)) {
      return;
    }

    const taskId = checkbox.getAttribute('data-task-id');
    if (taskId) {
      toggleTaskCompletion(taskId);
    }
  }

  /**
   * Delegated keydown handler on #task-list so Enter saves and Escape cancels edits.
   * @param {KeyboardEvent} event
   */
  function handleTaskListKeydown(event) {
    if (!elements.taskList || !(event.target instanceof Element)) {
      return;
    }

    const editInput = event.target.closest('.task-edit-input');
    if (!editInput || !elements.taskList.contains(editInput) || !(editInput instanceof HTMLInputElement)) {
      return;
    }

    const taskId = editInput.getAttribute('data-task-id');
    if (!taskId) {
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      updateTask(taskId, editInput.value);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelEditingTask(taskId);
    }
  }

  /**
   * Delegated input handler on #task-list to keep edit draft synced and clear inline errors.
   * @param {Event} event
   */
  function handleTaskListInput(event) {
    if (!elements.taskList || !(event.target instanceof Element)) {
      return;
    }

    const editInput = event.target.closest('.task-edit-input');
    if (!editInput || !elements.taskList.contains(editInput) || !(editInput instanceof HTMLInputElement)) {
      return;
    }

    appState.editDraft = editInput.value;
    if (appState.editError) {
      appState.editError = '';
      editInput.setAttribute('aria-invalid', 'false');
      const errorEl = elements.taskList.querySelector(
        '#edit-error-' + CSS.escape(editInput.getAttribute('data-task-id') || '')
      );
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.setAttribute('hidden', '');
      }
    }
  }

  /**
   * Registers listeners for static controls and delegated listeners for the task list.
   */
  function initializeEventListeners() {
    if (elements.taskForm) {
      elements.taskForm.addEventListener('submit', function (event) {
        event.preventDefault();
        const rawValue =
          elements.taskInput instanceof HTMLInputElement ? elements.taskInput.value : '';
        createTask(rawValue);
      });
    }

    if (elements.taskInput instanceof HTMLInputElement) {
      elements.taskInput.addEventListener('input', function (event) {
        const target = /** @type {HTMLInputElement} */ (event.target);
        updateCharCounter(target.value);
        if (target.value.trim().length > 0) {
          clearFormError();
        }
      });
    }

    if (elements.filterGroup) {
      elements.filterGroup.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) {
          return;
        }
        const filterButton = event.target.closest('.filter-btn[data-filter]');
        if (!filterButton || !elements.filterGroup.contains(filterButton)) {
          return;
        }
        const selectedFilter = filterButton.getAttribute('data-filter');
        if (selectedFilter === 'all' || selectedFilter === 'active' || selectedFilter === 'completed') {
          setFilter(selectedFilter);
        }
      });
    }

    if (elements.emptyResetFilterBtn) {
      elements.emptyResetFilterBtn.addEventListener('click', function () {
        setFilter('all');
        if (elements.filterGroup) {
          const allBtn = elements.filterGroup.querySelector('#filter-all');
          if (allBtn instanceof HTMLElement) {
            allBtn.focus();
          }
        }
      });
    }

    // Delegated listeners attached once to the stable parent task list container.
    if (elements.taskList) {
      elements.taskList.addEventListener('click', handleTaskListClick);
      elements.taskList.addEventListener('change', handleTaskListChange);
      elements.taskList.addEventListener('keydown', handleTaskListKeydown);
      elements.taskList.addEventListener('input', handleTaskListInput);
    }

    if (elements.clearCompletedBtn) {
      elements.clearCompletedBtn.addEventListener('click', function () {
        const hasCompleted = appState.tasks.some(function (task) {
          return task.completed;
        });
        if (!hasCompleted) {
          return;
        }
        appState.confirmingClearCompleted = true;
        updateTaskCounters();
        if (elements.confirmClearBtn) {
          elements.confirmClearBtn.focus();
        }
      });
    }

    if (elements.confirmClearBtn) {
      elements.confirmClearBtn.addEventListener('click', function () {
        clearCompletedTasks();
      });
    }

    if (elements.cancelClearBtn) {
      elements.cancelClearBtn.addEventListener('click', function () {
        appState.confirmingClearCompleted = false;
        updateTaskCounters();
        if (elements.clearCompletedBtn) {
          elements.clearCompletedBtn.focus();
        }
      });
    }
  }

  // ==========================================================================
  // Application Bootstrap
  // ==========================================================================

  /**
   * Caches static DOM references, loads persisted tasks, binds listeners, and renders UI.
   */
  function initializeApp() {
    elements.storageNotice = document.getElementById('storage-notice');
    elements.storageNoticeText = document.getElementById('storage-notice-text');
    elements.taskForm = document.getElementById('task-form');
    elements.taskInput = document.getElementById('task-input');
    elements.charCounter = document.getElementById('char-counter');
    elements.taskError = document.getElementById('task-error');
    elements.filterGroup = document.querySelector('.filter-group');
    elements.taskList = document.getElementById('task-list');
    elements.emptyState = document.getElementById('empty-state');
    elements.emptyStateTitle = document.getElementById('empty-state-title');
    elements.emptyStateDescription = document.getElementById('empty-state-description');
    elements.emptyResetFilterBtn = document.getElementById('empty-reset-filter-btn');
    elements.totalCount = document.getElementById('total-count');
    elements.activeCount = document.getElementById('active-count');
    elements.completedCount = document.getElementById('completed-count');
    elements.progressBar = document.getElementById('progress-bar');
    elements.progressFill = document.getElementById('progress-fill');
    elements.progressPercentage = document.getElementById('progress-percentage');
    elements.remainingCount = document.getElementById('remaining-count');
    elements.clearCompletedBtn = document.getElementById('clear-completed-btn');
    elements.clearConfirmBox = document.getElementById('clear-confirm-box');
    elements.clearConfirmText = document.getElementById('clear-confirm-text');
    elements.confirmClearBtn = document.getElementById('confirm-clear-btn');
    elements.cancelClearBtn = document.getElementById('cancel-clear-btn');
    elements.statusRegion = document.getElementById('status-region');

    loadTasks();
    initializeEventListeners();
    updateFilterButtons();
    renderTasks();
    updateTaskCounters();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
  } else {
    initializeApp();
  }
})();
