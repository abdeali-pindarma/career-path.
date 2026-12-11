/**
 * careers.js - Explore Careers list page.
 * Depends on: auth.js, app.js, features.js, nav.js, career-validator.js, favourites.js
 */

const CAREERS_TARGET = 1500;
const COMPARE_MAX = 3;

document.addEventListener('DOMContentLoaded', async() => {
            const user = Nav.init({
                requireAuth: true,
                title: 'Explore Careers',
                subtitle: 'Search, filter and compare career profiles'
            });
            if (!user) return;

            const $ = id => document.getElementById(id);
            const esc = UI.escapeHtml;
            const norm = CareerValidator.normalise;

            let careers = [];
            let compareSet = []; // ids selected for comparison

            // ---------- Loading ----------
            async function loadCareers() {
                $('careerGrid').innerHTML = '<p class="empty">Loading careers...</p>';
                try {
                    const res = await fetch('careers.json');
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    return await res.json();
                } catch (err) {
                    $('careerGrid').innerHTML = `
                <div class="card empty-state">
                    <h2>Careers could not be loaded</h2>
                    <p class="muted">Check that the backend is running and that careers.json exists.</p>
                </div>`;
                    console.error('Career load failed:', err);
                    return null;
                }
            }

            // ---------- Filtering ----------
            function matchesFilters(c) {
                const q = norm($('searchInput').value);
                const interest = norm($('interestInput').value);
                const category = $('categoryFilter').value;
                const stream = $('streamFilter').value;
                const entry = $('entryFilter').value;
                const savedOnly = $('favOnly').checked;

                if (q) {
                    const haystack = norm([c.name, c.industry, c.description, c.category, ...(c.interests || [])].join(' '));
                    if (!q.split(' ').every(word => haystack.includes(word))) return false;
                }
                if (interest) {
                    const tags = (c.interests || []).map(norm);
                    if (!tags.some(t => t.includes(interest))) return false;
                }
                if (category && c.category !== category) return false;
                if (stream && !(c.streams.includes(stream) || c.streams.includes('Any stream'))) return false;
                if (entry && c.entry_level !== entry) return false;
                if (savedOnly && !Favourites.has('careers', c.id)) return false;
                return true;
            }

            function sortCareers(list) {
                const mode = $('sortSelect').value;
                const levelRank = { 'Class 10': 0, 'Class 12': 1, 'Graduation': 2, 'Postgraduate': 3 };
                return [...list].sort((a, b) => {
                    if (mode === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
                    if (mode === 'entry') return (levelRank[a.entry_level] - levelRank[b.entry_level]) || a.name.localeCompare(b.name);
                    return a.name.localeCompare(b.name);
                });
            }

            // ---------- Rendering ----------
            function renderStatus(result) {
                const complete = result.complete;
                $('dbStatus').innerHTML = `
            <div class="status-row">
                <div><strong>${result.valid}</strong> career profiles available</div>
                <div><strong>${complete}</strong> complete</div>
                <div><strong>${result.drafts}</strong> still in draft</div>
                <div>Target: <strong>${CAREERS_TARGET.toLocaleString('en-IN')}</strong></div>
            </div>
            <p class="muted small">
                Profiles are being added in batches and checked against official sources before they are marked reviewed.
                Draft profiles show a notice. Official links marked as text only must be checked on the official website.
            </p>`;
            }

            function renderCategories(result) {
                const select = $('categoryFilter');
                const current = select.value;
                const cats = Object.keys(result.categories).sort();
                select.innerHTML = '<option value="">All categories</option>' +
                    cats.map(c => `<option value="${esc(c)}">${esc(c)} (${result.categories[c]})</option>`).join('');
                select.value = cats.includes(current) ? current : '';
            }

            function cardHTML(c) {
                const saved = Favourites.has('careers', c.id);
                const checked = compareSet.includes(c.id);
                const disabled = !checked && compareSet.length >= COMPARE_MAX;
                const draft = c.review_status !== 'reviewed' ?
                    '<span class="pill draft">Draft</span>' : '<span class="pill live">Reviewed</span>';
                return `
            <article class="career-card">
                <div class="card-top">
                    <span class="cat">${esc(c.category)}</span>
                    <button class="fav-btn ${saved ? 'on' : ''}" type="button" data-fav="${esc(c.id)}"
                        aria-pressed="${saved}" aria-label="${saved ? 'Remove' : 'Save'} ${esc(c.name)} ${saved ? 'from' : 'to'} saved">
                        ${saved ? '★' : '☆'}
                    </button>
                </div>
                <h3>${esc(c.name)}</h3>
                <p class="muted clamp">${esc(c.description)}</p>
                <div class="meta-row">
                    <span class="pill">${esc(c.entry_level)}</span>
                    ${draft}
                </div>
                <label class="compare-toggle">
                    <input type="checkbox" data-compare="${esc(c.id)}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
                    Compare
                </label>
                <a class="btn btn-ghost btn-sm" href="career-details.html?id=${encodeURIComponent(c.id)}">View details</a>
            </article>`;
            }

            function renderResults() {
                const visible = sortCareers(careers.filter(matchesFilters));
                $('resultCount').textContent = `Showing ${visible.length} of ${careers.length} profiles`;

                if (!visible.length) {
                    $('careerGrid').innerHTML = `
                <div class="card empty-state">
                    <h2>No careers match these filters</h2>
                    <p class="muted">Try a broader keyword, or reset the filters.</p>
                    ${Favourites.list('careers').length === 0 && $('favOnly').checked
                        ? '<p class="muted">You have not saved any careers yet. Tap the star on a career to save it.</p>' : ''}
                </div>`;
                } else {
                    $('careerGrid').innerHTML = visible.map(cardHTML).join('');
                }
                updateCompareBar();
            }

            function updateCompareBar() {
                const btn = $('compareOpenBtn');
                btn.textContent = `Compare selected (${compareSet.length})`;
                btn.disabled = compareSet.length < 2;
                if (compareSet.length < 2) $('comparePanel').classList.add('hidden');
            }

            function renderCompare() {
                const items = compareSet.map(id => careers.find(c => c.id === id)).filter(Boolean);
                if (items.length < 2) return;

                const row = (label, fn) => `
            <tr><th scope="row">${label}</th>${items.map(c => `<td>${fn(c)}</td>`).join('')}</tr>`;
        const list = arr => (arr && arr.length)
            ? `<ul>${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<span class="muted">Information not available</span>';

        $('compareTable').innerHTML = `
            <table class="compare-table">
                <thead>
                    <tr><th></th>${items.map(c => `<th scope="col">${esc(c.name)}</th>`).join('')}</tr>
                </thead>
                <tbody>
                    ${row('Category', c => esc(c.category))}
                    ${row('Qualification to start', c => esc(c.entry_level))}
                    ${row('Streams', c => esc(c.streams.join(', ')))}
                    ${row('Required qualifications', c => list(c.required_qualifications))}
                    ${row('Key school subjects', c => list(c.school_subjects))}
                    ${row('Undergraduate options', c => list(c.ug_options))}
                    ${row('Postgraduate options', c => list(c.pg_options))}
                    ${row('Entrance exams', c => list(c.entrance_exams))}
                    ${row('Skills', c => list(c.skills))}
                    ${row('Government jobs', c => list(c.government_jobs))}
                    ${row('Higher education', c => list(c.higher_education))}
                </tbody>
            </table>`;
        $('comparePanel').classList.remove('hidden');
        $('comparePanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // ---------- Events ----------
    function bindEvents() {
        ['searchInput', 'interestInput'].forEach(id =>
            $(id).addEventListener('input', renderResults));
        ['categoryFilter', 'streamFilter', 'entryFilter', 'sortSelect', 'favOnly'].forEach(id =>
            $(id).addEventListener('change', renderResults));

        $('resetFilters').addEventListener('click', () => {
            $('searchInput').value = '';
            $('interestInput').value = '';
            $('categoryFilter').value = '';
            $('streamFilter').value = '';
            $('entryFilter').value = '';
            $('sortSelect').value = 'name';
            $('favOnly').checked = false;
            renderResults();
        });

        $('careerGrid').addEventListener('click', e => {
            const favId = e.target.closest('[data-fav]')?.dataset.fav;
            if (favId) {
                const nowSaved = Favourites.toggle('careers', favId);
                const c = careers.find(x => x.id === favId);
                UI.toast(nowSaved ? `Saved: ${c.name}` : `Removed: ${c.name}`, nowSaved ? 'success' : 'info');
                renderResults();
            }
        });

        $('careerGrid').addEventListener('change', e => {
            const id = e.target.dataset.compare;
            if (!id) return;
            if (e.target.checked) {
                if (compareSet.length >= COMPARE_MAX) {
                    e.target.checked = false;
                    UI.toast(`You can compare up to ${COMPARE_MAX} careers at a time.`, 'info');
                    return;
                }
                compareSet.push(id);
            } else {
                compareSet = compareSet.filter(x => x !== id);
            }
            renderResults();
            if (compareSet.length >= 2) renderCompare();
        });

        $('compareOpenBtn').addEventListener('click', renderCompare);
        $('compareCloseBtn').addEventListener('click', () => $('comparePanel').classList.add('hidden'));
    }

    // ---------- Start ----------
    const loaded = await loadCareers();
    if (!loaded) return;

    const result = CareerValidator.validate(loaded);
    careers = result.records;

    if (result.problems.length) {
        console.warn('Career data problems:', result.problems);
        UI.toast(`${result.problems.length} career record(s) have data problems and are hidden. See the console.`, 'error');
    }

    renderStatus(result);
    renderCategories(result);
    bindEvents();
    renderResults();
});