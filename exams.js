/**
 * exams.js - Exams & Opportunities list page.
 * Depends on: auth.js, app.js, features.js, nav.js, exam-data.js, favourites.js
 */

const DIFFICULTY_RANK = { 'Moderate': 1, 'High': 2, 'Very High': 3, 'Extreme': 4 };

document.addEventListener('DOMContentLoaded', async() => {
            const user = Nav.init({
                requireAuth: true,
                title: 'Exams & Opportunities',
                subtitle: 'Entrance, recruitment and certification exams'
            });
            if (!user) return;

            const $ = id => document.getElementById(id);
            const esc = UI.escapeHtml;
            let records = [];
            let summary = null;

            // ---------- Loading ----------
            async function load() {
                try {
                    const res = await fetch('exams.json');
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const imported = ExamData.importExams(await res.json());
                    records = imported.records;
                    summary = imported.summary;
                    return true;
                } catch (err) {
                    console.error('Exam load failed:', err);
                    $('examGrid').innerHTML = `
                <div class="card empty-state">
                    <h2>Exams could not be loaded</h2>
                    <p class="muted">Check that the backend is running and that exams.json exists.</p>
                </div>`;
                    return false;
                }
            }

            // ---------- Status ----------
            function renderStatus() {
                $('dbStatus').innerHTML = `
            <div class="status-row">
                <div><strong>${summary.imported}</strong> entries</div>
                <div><strong>${summary.indiaCount}</strong> based in India</div>
                <div><strong>${summary.outsideIndiaCount}</strong> outside India or global</div>
                <div><strong>${summary.ambiguousRecords}</strong> flagged for checking</div>
            </div>
            <p class="dataset-note">
                The dataset gives a name, a description and a difficulty rating for every entry. Eligibility, syllabus,
                exam pattern, dates and official websites are not in the file. Those show "Information not available"
                until verified. Difficulty is a dataset rating, not an official measure. The file does not say which
                exams are current, so check each official source before planning around an exam.
            </p>`;
            }

            function populateFilters() {
                const sections = Object.keys(summary.bySection).sort();
                $('sectionFilter').innerHTML = '<option value="">All sections</option>' +
                    sections.map(s => `<option value="${esc(s)}">${esc(s)} (${summary.bySection[s]})</option>`).join('');

                const kinds = Object.keys(summary.byKind).sort();
                $('kindFilter').innerHTML = '<option value="">All types</option>' +
                    kinds.map(k => `<option value="${esc(k)}">${esc(ExamData.KIND_LABELS[k] || k)} (${summary.byKind[k]})</option>`).join('');
            }

            // ---------- Filtering ----------
            function applyFilters() {
                const q = $('searchInput').value.trim().toLowerCase();
                const scope = $('scopeFilter').value;
                const section = $('sectionFilter').value;
                const kind = $('kindFilter').value;
                const difficulty = $('difficultyFilter').value;
                const savedOnly = $('favOnly').checked;

                const list = records.filter(r => {
                    if (q) {
                        const hay = [r.name, r.description, r.focus, r.section, ...r.subjects, ...r.skills].join(' ').toLowerCase();
                        if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
                    }
                    if (scope === 'india' && !r.india) return false;
                    if (scope === 'outside' && r.india) return false;
                    if (section && r.sectionKey !== section) return false;
                    if (kind && r.kind !== kind) return false;
                    if (difficulty && r.difficulty !== difficulty) return false;
                    if (savedOnly && !Favourites.has('exams', r.id)) return false;
                    return true;
                });

                const sort = $('sortSelect').value;
                return list.sort((a, b) => {
                    if (sort === 'section') return a.section.localeCompare(b.section) || a.name.localeCompare(b.name);
                    if (sort === 'difficulty') {
                        return (DIFFICULTY_RANK[b.difficulty] || 0) - (DIFFICULTY_RANK[a.difficulty] || 0) || a.name.localeCompare(b.name);
                    }
                    return a.name.localeCompare(b.name);
                });
            }

            // ---------- Rendering ----------
            function cardHTML(r) {
                const saved = Favourites.has('exams', r.id);
                const scopeLabel = r.india ? 'India' : (r.region || 'Outside India');
                return `
            <article class="career-card">
                <div class="card-top">
                    <span class="cat">${esc(r.section)}</span>
                    <button class="fav-btn ${saved ? 'on' : ''}" type="button" data-fav="${esc(r.id)}"
                        aria-pressed="${saved}" aria-label="${saved ? 'Remove' : 'Save'} ${esc(r.name)}">${saved ? '★' : '☆'}</button>
                </div>
                <h3>${esc(r.name)}</h3>
                <p class="muted clamp">${esc(r.description || 'Information not available')}</p>
                <div class="meta-row">
                    <span class="kind-chip">${esc(ExamData.KIND_LABELS[r.kind] || r.kind)}</span>
                    <span class="kind-chip">${esc(scopeLabel)}</span>
                    ${r.difficulty ? `<span class="pill">${esc(r.difficulty)}</span>` : ''}
                </div>
                ${r.ambiguous ? '<p class="flag">Another entry has the same name with different details. Check the official source.</p>' : ''}
                <a class="btn btn-ghost btn-sm" href="exam-details.html?id=${encodeURIComponent(r.id)}">View details</a>
            </article>`;
    }

    function render() {
        const list = applyFilters();
        $('resultCount').textContent = `Showing ${list.length} of ${records.length} entries`;
        $('examGrid').innerHTML = list.length
            ? list.map(cardHTML).join('')
            : `<div class="card empty-state">
                   <h2>No exams match these filters</h2>
                   <p class="muted">Try a broader search or reset the filters.</p>
               </div>`;
    }

    // ---------- Events ----------
    function bindEvents() {
        $('searchInput').addEventListener('input', render);
        ['scopeFilter', 'sectionFilter', 'kindFilter', 'difficultyFilter', 'sortSelect', 'favOnly']
            .forEach(id => $(id).addEventListener('change', render));

        $('resetFilters').addEventListener('click', () => {
            $('searchInput').value = '';
            $('scopeFilter').value = '';
            $('sectionFilter').value = '';
            $('kindFilter').value = '';
            $('difficultyFilter').value = '';
            $('sortSelect').value = 'name';
            $('favOnly').checked = false;
            render();
        });

        $('examGrid').addEventListener('click', e => {
            const favId = e.target.closest('[data-fav]')?.dataset.fav;
            if (!favId) return;
            const nowSaved = Favourites.toggle('exams', favId);
            const r = records.find(x => x.id === favId);
            UI.toast(nowSaved ? `Saved: ${r.name}` : `Removed: ${r.name}`, nowSaved ? 'success' : 'info');
            render();
        });
    }

    // ---------- Start ----------
    if (!(await load())) return;
    renderStatus();
    populateFilters();
    bindEvents();
    render();
});