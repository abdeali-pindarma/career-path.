/**
 * app.js - shared UI helpers used by every page.
 */

const UI = (() => {
    const THEME_KEY = 'cp_theme';

    function toast(message, type = 'info') {
        const host = document.getElementById('toasts');
        if (!host) return;
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.textContent = message;
        host.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transition = 'opacity 0.3s';
            setTimeout(() => el.remove(), 300);
        }, 3200);
    }

    function applyTheme() {
        const saved = localStorage.getItem(THEME_KEY);
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const dark = saved ? saved === 'dark' : prefersDark;
        document.body.classList.toggle('dark', dark);
        const btn = document.getElementById('themeToggle');
        if (btn) btn.textContent = dark ? '☀️' : '🌙';
    }

    function initThemeToggle() {
        applyTheme();
        const btn = document.getElementById('themeToggle');
        if (!btn) return;
        btn.addEventListener('click', () => {
            const dark = !document.body.classList.contains('dark');
            localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
            applyTheme();
        });
    }

    /** Escape text before inserting it into HTML. */
    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }

    function setFieldError(fieldId, message) {
        const field = document.getElementById(fieldId);
        const err = document.querySelector(`[data-error-for="${fieldId}"]`);
        if (err) err.textContent = message || '';
        if (field) field.style.borderColor = message ? 'var(--danger)' : '';
    }

    function clearErrors(formEl) {
        formEl.querySelectorAll('[data-error-for]').forEach(e => (e.textContent = ''));
        formEl.querySelectorAll('input, select').forEach(i => (i.style.borderColor = ''));
    }

    function setBusy(button, busy, busyText = 'Please wait...') {
        if (!button.dataset.label) button.dataset.label = button.textContent;
        button.disabled = busy;
        button.textContent = busy ? busyText : button.dataset.label;
    }

    return { toast, initThemeToggle, escapeHtml, setFieldError, clearErrors, setBusy };
})();
