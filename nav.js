/**
 * nav.js - shared app shell used by every signed-in page.
 *
 * Renders the sidebar and header, guards pages that need a signed-in user,
 * handles the mobile menu, and provides fade transitions between pages.
 *
 * Depends on: auth.js, app.js, features.js
 *
 * Usage on a signed-in page:
 *   const user = Nav.init({ requireAuth: true, title: 'Dashboard', subtitle: '...' });
 *   if (!user) return;   // redirected to sign-in
 *
 * Required markup: <aside id="sidebar"> and <div id="headerMount">.
 */

const Nav = (() => {
    const esc = UI.escapeHtml;

    // Sidebar structure. Items with `feature` link to the feature's page
    // (currently the coming-soon screen). Items with `page` link to a real page.
    const SECTIONS = [
        {
            title: 'Overview',
            items: [
                { label: 'Dashboard', icon: '🏠', page: 'dashboard' }
            ]
        },
        {
            title: 'Guidance',
            items: [
                { label: 'AI Counsellor', icon: '🤖', feature: 'counsellor' },
                { label: 'Explore Careers', icon: '💼', feature: 'careers' },
                { label: 'My Roadmap', icon: '🗺️', feature: 'roadmap' }
            ]
        },
        {
            title: 'Explore',
            items: [
                { label: 'Find Your College', icon: '🏫', feature: 'colleges' },
                { label: 'Exams & Opportunities', icon: '📝', feature: 'exams' },
                { label: 'Saved Items', icon: '🔖', feature: 'saved' }
            ]
        },
        {
            title: 'Account',
            items: [
                { label: 'Edit Profile', icon: '👤', page: 'dashboard', edit: true },
                { label: 'Help & Feedback', icon: '❓', feature: 'help' }
            ]
        }
    ];

    function currentFile() {
        return location.pathname.split('/').pop() || 'index.html';
    }

    function hrefFor(item) {
        if (item.feature) return featureHref(item.feature);
        if (item.edit) return 'dashboard.html?edit=1';
        return 'dashboard.html';
    }

    function isActive(item) {
        const file = currentFile();
        const params = new URLSearchParams(location.search);
        if (item.feature) {
            const target = featureHref(item.feature);
            if (target.startsWith('coming-soon')) {
                return file === 'coming-soon.html' && params.get('feature') === item.feature;
            }
            return file === target;
        }
        if (item.edit) return file === 'dashboard.html' && params.get('edit') === '1';
        return file === 'dashboard.html' && !params.get('edit');
    }

    function initials(name) {
        return name.split(/\s+/).filter(Boolean).slice(0, 2)
            .map(p => p[0].toUpperCase()).join('') || '?';
    }

    function renderSidebar(user) {
        const groups = SECTIONS.map(section => {
            const links = section.items.map(item => {
                const active = isActive(item);
                const planned = item.feature && FEATURES[item.feature]?.status === 'planned';
                return `
                    <a class="nav-link${active ? ' active' : ''}" href="${hrefFor(item)}"
                       ${active ? 'aria-current="page"' : ''}>
                        <span class="nav-icon" aria-hidden="true">${item.icon}</span>
                        <span>${esc(item.label)}</span>
                        ${planned ? '<span class="nav-tag">Soon</span>' : ''}
                    </a>`;
            }).join('');
            return `<div class="nav-group"><div class="nav-group-title">${esc(section.title)}</div>${links}</div>`;
        }).join('');

        return `
            <a class="sidebar-brand" href="dashboard.html">Career<span>Path</span> AI</a>
            <nav aria-label="Main navigation">${groups}</nav>
            <div class="sidebar-footer">
                <div class="user-chip">
                    <div class="avatar" aria-hidden="true">${esc(initials(user.name))}</div>
                    <div class="user-meta">
                        <div class="name">${esc(user.name)}</div>
                        <div class="mail">${esc(user.email)}</div>
                    </div>
                </div>
                <button class="sidebar-signout" data-action="signout">Sign out</button>
            </div>`;
    }

    function renderHeader(title, subtitle) {
        return `
            <header class="app-header">
                <div class="header-left">
                    <button class="icon-btn menu-btn" data-action="menu" aria-label="Open navigation menu">☰</button>
                    <div class="header-title">
                        <h1>${esc(title)}</h1>
                        ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
                    </div>
                </div>
                <div class="header-actions">
                    <button class="icon-btn" id="themeToggle" aria-label="Toggle dark mode" title="Toggle dark mode">🌙</button>
                </div>
            </header>`;
    }

    function setMobileMenu(open) {
        document.getElementById('sidebar')?.classList.toggle('open', open);
        document.getElementById('navScrim')?.classList.toggle('open', open);
    }

    function bindShellEvents() {
        document.addEventListener('click', e => {
            const actionEl = e.target.closest('[data-action]');
            if (!actionEl) return;
            switch (actionEl.dataset.action) {
                case 'menu':
                    setMobileMenu(!document.getElementById('sidebar').classList.contains('open'));
                    break;
                case 'signout':
                    Auth.logout();
                    window.location.href = 'index.html';
                    break;
            }
        });

        // Close the mobile menu when a link is chosen or the scrim is tapped.
        document.getElementById('sidebar').addEventListener('click', e => {
            if (e.target.closest('a')) setMobileMenu(false);
        });
        document.getElementById('navScrim').addEventListener('click', () => setMobileMenu(false));
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') setMobileMenu(false);
        });
    }

    function addScrim() {
        if (document.getElementById('navScrim')) return;
        const scrim = document.createElement('div');
        scrim.id = 'navScrim';
        scrim.className = 'scrim';
        document.body.appendChild(scrim);
    }

    /** Fade-out before following internal links; fade-in on load. */
    function enablePageTransitions() {
        document.body.classList.add('page-enter');

        document.addEventListener('click', e => {
            const link = e.target.closest('a[href]');
            if (!link || link.target || link.hasAttribute('download')) return;
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

            const url = new URL(link.href, location.href);
            if (url.origin !== location.origin) return;
            // Same page with only a hash change: let the browser handle it.
            if (url.pathname === location.pathname && url.search === location.search) return;

            e.preventDefault();
            document.body.classList.remove('page-enter');
            document.body.classList.add('page-exit');
            setTimeout(() => { window.location.href = url.href; }, 180);
        });

        // Clear the exit state when returning with the back button.
        window.addEventListener('pageshow', () => {
            document.body.classList.remove('page-exit');
            document.body.classList.add('page-enter');
        });
    }

    /**
     * Mount the signed-in shell. Returns the current user, or null if the page
     * required sign-in and the visitor was redirected.
     */
    function init({ requireAuth = true, title = '', subtitle = '' } = {}) {
        const user = Auth.currentUser();
        if (requireAuth && !user) {
            window.location.replace('index.html');
            return null;
        }

        document.body.classList.add('app-page');
        const sidebar = document.getElementById('sidebar');
        const header = document.getElementById('headerMount');
        if (user) sidebar.innerHTML = renderSidebar(user);
        if (header) header.innerHTML = renderHeader(title, subtitle);

        addScrim();
        bindShellEvents();
        UI.initThemeToggle();
        enablePageTransitions();
        return user;
    }

    /** Public pages (landing, sign-in): transitions and theme only. */
    function initPublic() {
        UI.initThemeToggle();
        enablePageTransitions();
    }

    return { init, initPublic, enablePageTransitions };
})();
