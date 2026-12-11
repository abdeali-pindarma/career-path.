/**
 * coming-soon.js - information page for features that are not built yet.
 * Depends on: auth.js, app.js, features.js, nav.js
 */

document.addEventListener('DOMContentLoaded', () => {
    const esc = UI.escapeHtml;
    const id = new URLSearchParams(location.search).get('feature');
    const feature = FEATURES[id];

    if (!feature) {
        const user = Nav.init({ requireAuth: true, title: 'Page not found' });
        if (!user) return;
        document.getElementById('pageMain').innerHTML = `
            <div class="soon-card">
                <div class="big-icon" aria-hidden="true">🔍</div>
                <h2>This page does not exist</h2>
                <p class="summary">The link may be out of date. Choose a section from the sidebar.</p>
                <a class="btn btn-primary" href="dashboard.html">Back to dashboard</a>
            </div>`;
        return;
    }

    const user = Nav.init({
        requireAuth: true,
        title: feature.title,
        subtitle: 'Coming soon'
    });
    if (!user) return;

    const isPlanned = feature.status === 'planned';
    const pill = isPlanned
        ? '<span class="pill">Coming soon</span>'
        : '<span class="pill live">Available</span>';

    document.getElementById('pageMain').innerHTML = `
        <div class="soon-card">
            <div class="big-icon" aria-hidden="true">${feature.icon}</div>
            <div style="margin-top:0.6rem">${pill}</div>
            <h2>${esc(feature.title)}</h2>
            <p class="summary">${esc(feature.summary)}</p>

            <h3 style="text-align:left;max-width:460px;margin:0 auto 0.6rem">What this section will do</h3>
            <ul class="soon-list">
                ${feature.highlights.map(h => `<li>${esc(h)}</li>`).join('')}
            </ul>

            <p class="muted" style="font-size:0.9rem;margin-bottom:1.6rem">
                This feature is not built yet, so nothing here is saved or calculated.
            </p>

            <div class="cta-row">
                <a class="btn btn-primary" href="dashboard.html">Back to dashboard</a>
                <a class="btn btn-ghost" href="dashboard.html?edit=1">Complete your profile</a>
            </div>
        </div>`;
});
