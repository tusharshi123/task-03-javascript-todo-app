/**
 * TaskFlow – Theme Management Module
 * Handles light/dark theme detection, toggling, and LocalStorage persistence
 * independently of task state and CRUD operations.
 */

(function () {
  'use strict';

  const THEME_STORAGE_KEY = 'taskflow.theme.v1';
  const VALID_THEMES = ['light', 'dark'];

  /**
   * Reads a previously saved theme preference from LocalStorage.
   * Returns null if unavailable or invalid.
   * @returns {'light' | 'dark' | null}
   */
  function getStoredTheme() {
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme && VALID_THEMES.includes(savedTheme)) {
        return /** @type {'light' | 'dark'} */ (savedTheme);
      }
    } catch {
      // Ignore storage read errors when browser storage is restricted.
    }
    return null;
  }

  /**
   * Persists the user's explicit theme preference in LocalStorage.
   * @param {'light' | 'dark'} theme
   */
  function saveTheme(theme) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Continue operating in memory when browser storage is unavailable.
    }
  }

  /**
   * Detects the operating system or browser color scheme preference.
   * @returns {'light' | 'dark'}
   */
  function getSystemTheme() {
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  }

  /**
   * Applies the active theme to the root element and syncs button accessibility state.
   * @param {'light' | 'dark'} theme
   */
  function applyTheme(theme) {
    const resolvedTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolvedTheme);

    const toggleButton = document.getElementById('theme-toggle');
    const toggleLabel = document.getElementById('theme-toggle-label');

    if (toggleButton) {
      const isDark = resolvedTheme === 'dark';
      toggleButton.setAttribute('aria-pressed', String(isDark));
      toggleButton.setAttribute(
        'aria-label',
        isDark ? 'Switch to light theme' : 'Switch to dark theme'
      );
    }

    if (toggleLabel) {
      toggleLabel.textContent = resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode';
    }
  }

  /**
   * Initializes theme state immediately and wires interactive controls once DOM is ready.
   */
  function initializeTheme() {
    const initialTheme = getStoredTheme() || getSystemTheme();
    applyTheme(initialTheme);

    const toggleButton = document.getElementById('theme-toggle');
    if (toggleButton) {
      toggleButton.addEventListener('click', function () {
        const currentTheme =
          document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme);
        saveTheme(nextTheme);
      });
    }

    // Respect live OS theme changes when the user has not chosen a manual override.
    if (typeof window.matchMedia === 'function') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleSystemThemeChange = function (event) {
        if (!getStoredTheme()) {
          applyTheme(event.matches ? 'dark' : 'light');
        }
      };

      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleSystemThemeChange);
      }
    }
  }

  // Apply initial attribute early to prevent flash of the wrong theme.
  applyTheme(getStoredTheme() || getSystemTheme());

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeTheme);
  } else {
    initializeTheme();
  }
})();
