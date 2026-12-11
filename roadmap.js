/**
 * roadmap.js - My Career Roadmap page.
 * Depends on: auth.js, app.js, features.js, nav.js, career-validator.js,
 *             exam-data.js, roadmap-builder.js
 *
 * Progress is saved per student in this browser:
 *   cp_roadmaps_<userId> = { [careerId]: { pathwayId, done: [milestoneId], updated } }
 */

document.addEventListener('DOMContentLoaded', async() => {
            const user = Nav.init({
                requireAuth: true,
                title: 'My Career Roadmap',
                subtitle: 'Pathways you can choose between, with milestones to tick off'
            });
            if (!user) return;

            const $ = id => document.getElementById(id);
            const esc = UI.escapeHtml;
            const STORE_KEY = `cp_roadmaps_${user.id}`;

            let careers = [];
            let examIdsByName = new Map();
            let current = null; // { career, roadmap, pathwayId }

            // ---------- Data ----------
            async function load() {
                try {
                    const [careerRes, examRes] = await Promise.all([
                        fetch('careers.json'),
                        fetch('exams.json')
                    ]);
                    if (!careerRes.ok) throw new Error(`careers HTTP ${careerRes.status}`);
                    const result = CareerValidator.validate(await careerRes.json());
                    careers = result.records;
                    if (result.problems.length) console.warn('Career data problems:', result.problems);

                    if (examRes.ok) {
                        const exams = ExamData.importExams(await examRes.json()).records;
                        exams.forEach(e => examIdsByName.set(RoadmapBuilder.norm(e.name), e.id));
                    }
                    return true;
                } catch (err) {
                    console.error('Roadmap load failed:', err);
                    $('roadmapArea').innerHTML = `
                <div class="card empty-state">
                    <h2>Careers could not be loaded</h2>
                    <p class="muted">Check that the backend is running and that careers.json exists.</p>
                </div>`;
                    return false;
                }
            }

            // Match a free-text exam name to an exam page, ignoring text in brackets,
            // e.g. "JEE Main (for B.Tech)" -> "jee main".
            function examIdFor(text) {
                const base = RoadmapBuilder.norm(String(text).split(/\s[\(\-–]/)[0]);
                return examIdsByName.get(base) || examIdsByName.get(RoadmapBuilder.norm(text)) || null;
            }

            // ---------- Saved progress ----------
            function readStore() {
                try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
            }

            function writeStore(s) { localStorage.setItem(STORE_KEY, JSON.stringify(s)); }

            function readProgress(careerId) {
                const s = readStore();
                return s[careerId] || { pathwayId: null, done: [] };
            }

            function saveProgress(careerId, patch) {
                const s = readStore();
                s[careerId] = Object.assign({ pathwayId: null, done: [] }, s[careerId], patch, { updated: new Date().toISOString() });
                writeStore(s);
            }

            // ---------- Picker ----------
            function populatePicker(filter = '') {
                const select = $('careerSelect');
                const f = filter.trim().toLowerCase();
                const list = careers
                    .filter(c => !f || c.name.toLowerCase().includes(f) || c.category.toLowerCase().includes(f))
                    .sort((a, b) => a.name.localeCompare(b.name));
                const keep = select.value;
                select.innerHTML = '<option value="">Select a career</option>' +
                    list.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
                if (list.some(c => c.id === keep)) select.value = keep;
            }

            function renderSaved() {
                const store = readStore();
                const ids = Object.keys(store).filter(id => careers.some(c => c.id === id));
                $('savedCard').classList.toggle('hidden', ids.length === 0);
                $('savedList').innerHTML = ids.map(id => {
                    const career = careers.find(c => c.id === id);
                    const roadmap = RoadmapBuilder.buildRoadmap(career, { profile: user, examIdsByName: null });
                    const total = roadmap.pathways.reduce((n, p) => n + RoadmapBuilder.milestoneIds(p).length, 0);
                    const done = (store[id].done || []).length;
                    const pct = total ? Math.round((done / total) * 100) : 0;
                    return `
                <div class="saved-row">
                    <div>
                        <strong>${esc(career.name)}</strong>
                        <div class="meta">${done} of ${total} milestones across all pathways</div>
                    </div>
                    <div class="progress"><div class="progress-fill" style="width:${pct}%"></div></div>
                    <button class="btn btn-ghost btn-sm" type="button" data-open="${esc(id)}">Open</button>
                </div>`;
                }).join('');
            }

            // ---------- Roadmap rendering ----------
            function openCareer(careerId) {
                const career = careers.find(c => c.id === careerId);
                if (!career) return;
                const roadmap = RoadmapBuilder.buildRoadmap(career, { profile: user, examIdsByName: null });
                // Re-run with exam links, since examIdFor handles bracketed text.
                roadmap.pathways.forEach(p => p.stages.forEach(s => s.items.forEach(i => {
                    if (s.id === 'exams') i.examId = examIdFor(i.text);
                })));

                const progress = readProgress(careerId);
                const validPaths = roadmap.pathways.map(p => p.id);
                const pathwayId = validPaths.includes(progress.pathwayId) ? progress.pathwayId : validPaths[0];
                current = { career, roadmap, pathwayId };

                const url = new URL(location.href);
                url.searchParams.set('career', careerId);
                history.replaceState(null, '', url);

                render();
            }

            function activePathway() {
                return current.roadmap.pathways.find(p => p.id === current.pathwayId);
            }

            function render() {
                const { career, roadmap } = current;
                const pathway = activePathway();
                const progress = readProgress(career.id);
                const done = new Set(progress.done || []);
                const ids = RoadmapBuilder.milestoneIds(pathway);
                const doneCount = ids.filter(id => done.has(id)).length;
                const pct = ids.length ? Math.round((doneCount / ids.length) * 100) : 0;

                const tabs = roadmap.pathways.map(p => `
            <button type="button" class="${p.id === pathway.id ? 'active' : ''}" data-pathway="${esc(p.id)}"
                aria-pressed="${p.id === pathway.id}">${esc(p.title)}</button>`).join('');

                const notes = roadmap.notes.length ?
                    `<ul class="notes-list">${roadmap.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`
            : '<p class="muted">No notes for this career.</p>';

        const stages = pathway.stages.map((s, idx) => {
            const stageDone = s.items.length && s.items.every(i => done.has(i.id));
            const isCurrent = roadmap.currentStageId === s.id;
            const items = s.items.map(i => {
                const checked = done.has(i.id);
                const link = i.examId
                    ? ` <a class="exam-link" href="exam-details.html?id=${encodeURIComponent(i.examId)}">Exam details</a>`
                    : '';
                return `
                    <li class="${checked ? 'done' : ''}">
                        <input type="checkbox" id="m-${esc(i.id)}" data-milestone="${esc(i.id)}" ${checked ? 'checked' : ''}>
                        <label for="m-${esc(i.id)}">${esc(i.text)}${link}</label>
                    </li>`;
            }).join('');
            return `
                <li class="timeline-stage ${stageDone ? 'complete' : ''} ${isCurrent ? 'current' : ''}">
                    <span class="dot" aria-hidden="true">${stageDone ? '✓' : idx + 1}</span>
                    <h3>${esc(s.title)}${isCurrent ? '<span class="stage-tag">You are here</span>' : ''}</h3>
                    <ul class="milestones">${items}</ul>
                </li>`;
        }).join('');

        $('roadmapArea').innerHTML = `
            <section class="card">
                <div class="roadmap-head">
                    <div>
                        <span class="cat">${esc(career.category)}</span>
                        <h2>${esc(career.name)}</h2>
                        <p class="muted">${esc(career.description)}</p>
                    </div>
                    <a class="btn btn-ghost btn-sm" href="career-details.html?id=${encodeURIComponent(career.id)}">Career details</a>
                </div>

                <div class="pathway-tabs" role="group" aria-label="Pathways">${tabs}</div>

                <p class="muted small" style="margin:0">${esc(pathway.summary)}</p>
                <div class="progress-row">
                    <span>${doneCount} of ${ids.length} milestones done</span>
                    <div class="progress"><div class="progress-fill" style="width:${pct}%"></div></div>
                    <strong>${pct}%</strong>
                </div>
            </section>

            <section class="card">
                <h2>Your path</h2>
                <ol class="timeline">${stages}</ol>
            </section>

            <section class="card">
                <h2>Notes for this career</h2>
                ${notes}
                <p class="muted small" style="margin-top:0.8rem">
                    Pathways are options, not a required route. Milestones come from the career profile. Dates, fees and
                    eligibility change, so confirm them on official websites before acting.
                </p>
            </section>

            <div class="roadmap-actions">
                <button class="btn btn-ghost" type="button" id="printBtn">Print / save as PDF</button>
                <button class="btn btn-ghost" type="button" id="resetBtn">Reset this roadmap</button>
            </div>`;

        renderSaved();
    }

    // ---------- Events ----------
    function bindEvents() {
        $('careerSelect').addEventListener('change', e => {
            if (e.target.value) openCareer(e.target.value);
        });
        $('careerSearch').addEventListener('input', e => populatePicker(e.target.value));

        $('savedList').addEventListener('click', e => {
            const id = e.target.dataset.open;
            if (id) {
                $('careerSelect').value = id;
                openCareer(id);
                $('roadmapArea').scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });

        $('roadmapArea').addEventListener('click', e => {
            const pathwayBtn = e.target.closest('[data-pathway]');
            if (pathwayBtn) {
                current.pathwayId = pathwayBtn.dataset.pathway;
                saveProgress(current.career.id, { pathwayId: current.pathwayId });
                render();
                return;
            }
            if (e.target.id === 'printBtn') { window.print(); return; }
            if (e.target.id === 'resetBtn') {
                if (!window.confirm('Clear all ticked milestones for this career?')) return;
                saveProgress(current.career.id, { done: [] });
                UI.toast('Roadmap reset.', 'info');
                render();
            }
        });

        $('roadmapArea').addEventListener('change', e => {
            const id = e.target.dataset.milestone;
            if (!id) return;
            const progress = readProgress(current.career.id);
            const set = new Set(progress.done || []);
            if (e.target.checked) set.add(id); else set.delete(id);
            saveProgress(current.career.id, { done: [...set] });
            render();
        });
    }

    // ---------- Start ----------
    if (!(await load())) return;
    populatePicker();
    bindEvents();

    const fromUrl = new URLSearchParams(location.search).get('career');
    if (fromUrl && careers.some(c => c.id === fromUrl)) {
        $('careerSelect').value = fromUrl;
        openCareer(fromUrl);
    } else {
        renderSaved();
    }
});