/**
 * landing.js - public landing page.
 * Depends on: auth.js, app.js, features.js, nav.js
 */

document.addEventListener('DOMContentLoaded', () => {
    Nav.initPublic();

    const esc = UI.escapeHtml;

    // Add a card for each feature so the list stays in sync with features.js.
    const grid = document.getElementById('featureGrid');
    grid.insertAdjacentHTML('beforeend', Object.values(FEATURES).map(f => {
        const live = f.status === 'live';
        return `
        <div class="feature-card">
            <div class="icon" aria-hidden="true">${f.icon}</div>
            <h3>${esc(f.title)}</h3>
            <p>${esc(f.summary)}</p>
            <span class="pill${live ? ' live' : ''}">${live ? 'Available now' : 'Coming soon'}</span>
        </div>`;
    }).join(''));

    // Signed-in visitors go to the dashboard instead of sign-up.
    if (Auth.currentUser()) {
        const dashboardHref = 'dashboard.html';
        document.getElementById('signInLink').textContent = 'Dashboard';
        document.getElementById('signInLink').href = dashboardHref;
        ['primaryCta', 'heroCta', 'bottomCta'].forEach(id => {
            const el = document.getElementById(id);
            el.textContent = 'Go to dashboard';
            el.href = dashboardHref;
        });
    }
});
