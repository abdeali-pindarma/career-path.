/**
 * colleges.js - Find Your College list page.
 * Depends on: auth.js, app.js, features.js, nav.js, college-data.js, favourites.js
 *
 * Every number on this page comes from the import summary. Nothing is hard-coded.
 */

const COLLEGES_PAGE_SIZE = 24;
const COLLEGES_COMPARE_MAX = 3;
const MATCH_LIMIT = 12;

document.addEventListener('DOMContentLoaded', async() => {
            const user = Nav.init({
                requireAuth: true,
                title: 'Find Your College',
                subtitle: 'Search colleges from the imported dataset'
            });
            if (!user) return;

            const $ = id => document.getElementById(id);
            const esc = UI.escapeHtml;
            const money = n => (n == null ? null : `₹${n.toLocaleString('en-IN')}`);

            let records = [];
            let summary = null;
            let mode = 'all'; // 'all' | 'match'
            let shown = COLLEGES_PAGE_SIZE;
            let compareSet = [];
            let matchResult = null;

            // ---------- Loading ----------
            async function load() {
                $('collegeGrid').innerHTML = '<p class="empty">Loading colleges...</p>';
                try {
                    const res = await fetch('colleges.json');
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const rows = await res.json();
                    const imported = CollegeData.importRecords(rows);
                    records = imported.records;
                    summary = imported.summary;
                    return true;
                } catch (err) {
                    console.error('College load failed:', err);
                    $('collegeGrid').innerHTML = `
                <div class="card empty-state">
                    <h2>Colleges could not be loaded</h2>
                    <p class="muted">Check that the backend is running and that colleges.json exists.</p>
                </div>`;
                    return false;
                }
            }

            // ---------- Status ----------
            function renderStatus() {
                const s = summary;
                const notInFile = s.fieldsMissing
                    .map(k => CollegeData.LABELS[k] || k)
                    .join(', ');
                $('dbStatus').innerHTML = `
            <div class="status-row">
                <div><strong>${s.imported.toLocaleString('en-IN')}</strong> records</div>
                <div><strong>${s.institutions.toLocaleString('en-IN')}</strong> institutions (by name and state, approximate)</div>
                <div><strong>${Object.keys(s.states).length}</strong> states and UTs</div>
                <div><strong>${s.ambiguousRecords}</strong> records flagged for checking</div>
            </div>
            <p class="muted small">
                One college that teaches several streams appears once per stream. Records that share a name, state and
                stream but have different values are kept and flagged. Fees are shown as stated in the dataset; the file
                does not say whether they are annual or total. ${s.exactDuplicates ? `${s.exactDuplicates} exact duplicate rows were removed.` : ''}
            </p>
            ${notInFile ? `<p class="muted small"><strong>Not in this dataset:</strong> ${esc(notInFile)}. Those fields show "Information not available".</p>` : ''}`;
    }

    function populateFilters() {
        // Option value is the normalised state key, so spelling variants match together.
        const states = Object.entries(summary.states).sort((a, b) => a[1].label.localeCompare(b[1].label));
        $('stateFilter').innerHTML = '<option value="">All states and UTs</option>' +
            states.map(([key, s]) => `<option value="${esc(key)}">${esc(s.label)} (${s.count.toLocaleString('en-IN')})</option>`).join('');

        const streams = Object.keys(summary.streams).sort();
        $('streamFilter').innerHTML = '<option value="">All streams</option>' +
            streams.map(s => `<option value="${esc(s)}">${esc(s)} (${summary.streams[s].toLocaleString('en-IN')})</option>`).join('');
    }

    // ---------- Filtering ----------
    function baseList() {
        if (mode === 'match') {
            return matchResult ? matchResult.matches.map(m => ({ rec: m.record, reasons: m.reasons })) : [];
        }
        return records.map(r => ({ rec: r, reasons: [] }));
    }

    function applyFilters(list) {
        const q = $('searchInput').value.trim().toLowerCase();
        const minRating = Number($('ratingFilter').value);
        const savedOnly = $('favOnly').checked;
        const state = $('stateFilter').value;
        const stream = $('streamFilter').value;

        return list.filter(({ rec }) => {
            if (q && !(rec.name.toLowerCase().includes(q) || rec.state.toLowerCase().includes(q) || rec.stream.toLowerCase().includes(q))) return false;
            if (minRating && (rec.scores.rating == null || rec.scores.rating < minRating)) return false;
            if (savedOnly && !Favourites.has('colleges', rec.id)) return false;
            // In match mode the profile decides state and stream, so these filters are ignored there.
            if (mode === 'all') {
                if (state && rec.stateKey !== state) return false;
                if (stream && rec.stream !== stream) return false;
            }
            return true;
        });
    }

    function sortList(list) {
        const key = $('sortSelect').value;
        const val = (r, k) => (r.scores[k] == null ? -1 : r.scores[k]);
        const sorters = {
            rating: (a, b) => val(b.rec, 'rating') - val(a.rec, 'rating'),
            placement: (a, b) => val(b.rec, 'placement') - val(a.rec, 'placement'),
            academic: (a, b) => val(b.rec, 'academic') - val(a.rec, 'academic'),
            name: (a, b) => a.rec.name.localeCompare(b.rec.name),
            ugfee: (a, b) => (a.rec.ugFee ?? Infinity) - (b.rec.ugFee ?? Infinity)
        };
        // Match mode keeps the match ranking unless the student chooses another sort.
        if (mode === 'match' && key === 'rating') return list;
        return [...list].sort(sorters[key] || sorters.rating);
    }

    // ---------- Rendering ----------
    function scoreBar(label, value) {
        if (value == null) {
            return `<div class="score-bar na"><div class="label-row"><span>${esc(label)}</span><span class="na">Information not available</span></div></div>`;
        }
        const pct = Math.round((value / 10) * 100);
        return `
            <div class="score-bar">
                <div class="label-row"><span>${esc(label)}</span><strong>${value.toFixed(1)}</strong></div>
                <div class="track"><div class="fill" style="width:${pct}%"></div></div>
            </div>`;
    }

    function cardHTML({ rec, reasons }) {
        const saved = Favourites.has('colleges', rec.id);
        const checked = compareSet.includes(rec.id);
        const disabled = !checked && compareSet.length >= COLLEGES_COMPARE_MAX;
        const fee = v => v == null ? '<span class="na">Information not available</span>' : esc(money(v));

        return `
            <article class="career-card college-card">
                <div class="card-top">
                    <span class="cat">${esc(rec.stream)}</span>
                    <button class="fav-btn ${saved ? 'on' : ''}" type="button" data-fav="${esc(rec.id)}"
                        aria-pressed="${saved}" aria-label="${saved ? 'Remove' : 'Save'} ${esc(rec.name)}">${saved ? '★' : '☆'}</button>
                </div>
                <h3>${esc(rec.name)}</h3>
                <p class="loc">${esc(rec.state)}</p>
                <div class="fee-row">
                    <div><span>UG fee</span>${fee(rec.ugFee)}</div>
                    <div><span>PG fee</span>${fee(rec.pgFee)}</div>
                </div>
                ${scoreBar('Overall rating (out of 10)', rec.scores.rating)}
                ${reasons.length ? `<ul class="reasons">${reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
                ${rec.ambiguous ? '<p class="flag">Another record has the same name, state and stream with different values. Check the official source.</p>' : ''}
                <label class="compare-toggle">
                    <input type="checkbox" data-compare="${esc(rec.id)}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
                    Compare
                </label>
                <a class="btn btn-ghost btn-sm" href="college-details.html?id=${encodeURIComponent(rec.id)}">View details</a>
            </article>`;
    }

    function render() {
        renderMatchNote();

        let list = sortList(applyFilters(baseList()));
        const total = list.length;
        const visible = list.slice(0, shown);

        $('resultCount').textContent = mode === 'match'
            ? `Showing ${visible.length} of ${total} matching colleges`
            : `Showing ${visible.length} of ${total} colleges`;

        if (!visible.length) {
            $('collegeGrid').innerHTML = `
                <div class="card empty-state">
                    <h2>No colleges match these filters</h2>
                    <p class="muted">Try a broader search or reset the filters.</p>
                </div>`;
        } else {
            $('collegeGrid').innerHTML = visible.map(cardHTML).join('');
        }

        $('loadMoreBtn').classList.toggle('hidden', total <= shown);
        if (total > shown) $('loadMoreBtn').textContent = `Show more (${total - shown} left)`;
        updateCompareBar();
    }

    function renderMatchNote() {
        const note = $('matchNote');

        if (mode !== 'match') {
            note.textContent = 'Stream and state filters apply to all colleges.';
            $('stateFilter').disabled = false;
            $('streamFilter').disabled = false;
            return;
        }

        $('stateFilter').disabled = true;
        $('streamFilter').disabled = true;

        if (!matchResult) return;
        const parts = [];
        if (matchResult.streamUsed) parts.push(`your ${user.stream} stream`);
        if (matchResult.stateUsed) parts.push(`your state (${user.state})`);
        if (matchResult.stateNotFound) {
            parts.push(`your state text "${user.state}" did not match any state in the dataset, so state was not used`);
        }
        note.textContent = parts.length
            ? `Matched on ${parts.join(' and ')}. Ranked by state, then rating. These are not admission predictions. Eligibility and admission rules are not in the dataset.`
            : 'Add your stream and state in your profile to get matches. Showing all colleges ranked by rating.';
    }

    function updateCompareBar() {
        const btn = $('compareOpenBtn');
        btn.textContent = `Compare selected (${compareSet.length})`;
        btn.disabled = compareSet.length < 2;
        if (compareSet.length < 2) $('comparePanel').classList.add('hidden');
    }

    function renderCompare() {
        const items = compareSet.map(id => records.find(r => r.id === id)).filter(Boolean);
        if (items.length < 2) return;

        const na = '<span class="na">Information not available</span>';
        const cell = v => (v == null || v === '') ? na : esc(v);
        const row = (label, fn) => `<tr><th scope="row">${label}</th>${items.map(r => `<td>${fn(r)}</td>`).join('')}</tr>`;
        const scoreRow = k => row(CollegeData.SCORE_LABELS[k], r => r.scores[k] == null ? na : `${r.scores[k].toFixed(1)} / 10`);

        const extraRows = Object.keys(CollegeData.LABELS).map(k =>
            row(CollegeData.LABELS[k], r => cell(r.extra[k])));

        $('compareTable').innerHTML = `
            <table class="compare-table">
                <thead><tr><th></th>${items.map(r => `<th scope="col">${esc(r.name)}</th>`).join('')}</tr></thead>
                <tbody>
                    ${row('Stream (course area)', r => esc(r.stream))}
                    ${row('State', r => esc(r.state))}
                    ${row('UG fee (as stated)', r => r.ugFee == null ? na : esc(money(r.ugFee)))}
                    ${row('PG fee (as stated)', r => r.pgFee == null ? na : esc(money(r.pgFee)))}
                    ${Object.keys(CollegeData.SCORE_LABELS).map(scoreRow).join('')}
                    ${extraRows.join('')}
                    ${row('Data check', r => r.ambiguous ? '<span class="flag">Shares name, state and stream with another record</span>' : 'No issues flagged')}
                </tbody>
            </table>`;
        $('comparePanel').classList.remove('hidden');
        $('comparePanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // ---------- Profile matching ----------
    function runMatch() {
        matchResult = CollegeData.matchForProfile(records, {
            stream: user.stream,
            state: user.state
        });
    }

    // ---------- Events ----------
    function setMode(next) {
        mode = next;
        shown = COLLEGES_PAGE_SIZE;
        $('modeAll').classList.toggle('active', next === 'all');
        $('modeAll').setAttribute('aria-selected', String(next === 'all'));
        $('modeMatch').classList.toggle('active', next === 'match');
        $('modeMatch').setAttribute('aria-selected', String(next === 'match'));
        if (next === 'match' && !matchResult) runMatch();
        render();
    }

    function bindEvents() {
        $('modeAll').addEventListener('click', () => setMode('all'));
        $('modeMatch').addEventListener('click', () => setMode('match'));

        ['searchInput'].forEach(id => $(id).addEventListener('input', () => { shown = COLLEGES_PAGE_SIZE; render(); }));
        ['stateFilter', 'streamFilter', 'ratingFilter', 'sortSelect', 'favOnly'].forEach(id =>
            $(id).addEventListener('change', () => { shown = COLLEGES_PAGE_SIZE; render(); }));

        $('resetFilters').addEventListener('click', () => {
            $('searchInput').value = '';
            $('stateFilter').value = '';
            $('streamFilter').value = '';
            $('ratingFilter').value = '0';
            $('sortSelect').value = 'rating';
            $('favOnly').checked = false;
            shown = COLLEGES_PAGE_SIZE;
            render();
        });

        $('loadMoreBtn').addEventListener('click', () => { shown += COLLEGES_PAGE_SIZE; render(); });

        $('collegeGrid').addEventListener('click', e => {
            const favId = e.target.closest('[data-fav]')?.dataset.fav;
            if (!favId) return;
            const nowSaved = Favourites.toggle('colleges', favId);
            const rec = records.find(r => r.id === favId);
            UI.toast(nowSaved ? `Saved: ${rec.name}` : `Removed: ${rec.name}`, nowSaved ? 'success' : 'info');
            render();
        });

        $('collegeGrid').addEventListener('change', e => {
            const id = e.target.dataset.compare;
            if (!id) return;
            if (e.target.checked) {
                if (compareSet.length >= COLLEGES_COMPARE_MAX) {
                    e.target.checked = false;
                    UI.toast(`You can compare up to ${COLLEGES_COMPARE_MAX} colleges at a time.`, 'info');
                    return;
                }
                compareSet.push(id);
            } else {
                compareSet = compareSet.filter(x => x !== id);
            }
            render();
            if (compareSet.length >= 2) renderCompare();
        });

        $('compareOpenBtn').addEventListener('click', renderCompare);
        $('compareCloseBtn').addEventListener('click', () => $('comparePanel').classList.add('hidden'));
    }

    // ---------- Start ----------
    const ok = await load();
    if (!ok) return;

    renderStatus();
    populateFilters();
    bindEvents();
    render();
});