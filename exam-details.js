/**
 * exam-details.js - one exam, with what the dataset has and what it does not.
 * Depends on: auth.js, app.js, features.js, nav.js, exam-data.js, favourites.js
 */

// General preparation steps. These are not specific to any exam.
// Exam-specific dates, syllabus and rules must come from the official notice.
const GENERAL_PLAN_STEPS = [
    { id: 'eligibility', text: 'Check your eligibility in the official notice, not only here' },
    { id: 'syllabus', text: 'Download the official syllabus and exam pattern and read them through' },
    { id: 'timetable', text: 'Set a weekly study timetable that covers every subject' },
    { id: 'papers', text: 'Solve previous-year or sample papers under timed conditions' },
    { id: 'mocks', text: 'Take mock tests regularly and review every wrong answer' },
    { id: 'revise', text: 'Revise weak topics in the last few weeks' },
    { id: 'dates', text: 'Track the official application and exam dates, and prepare documents' }
];

document.addEventListener('DOMContentLoaded', async() => {
            const id = new URLSearchParams(location.search).get('id');
            const user = Nav.init({
                requireAuth: true,
                title: 'Exam details',
                subtitle: 'Exams & Opportunities'
            });
            if (!user) return;

            const main = document.getElementById('pageMain');
            const esc = UI.escapeHtml;
            const NA = '<span class="na">Information not available</span>';
            const PLAN_KEY = `cp_exam_plan_${user.id}`;

            function notFound(message) {
                main.innerHTML = `
            <div class="card empty-state">
                <h2>Exam not found</h2>
                <p class="muted">${esc(message)}</p>
                <a class="btn btn-primary" href="exams.html">Back to Exams & Opportunities</a>
            </div>`;
            }

            if (!id) return notFound('No exam was selected.');

            let raw;
            try {
                const res = await fetch('exams.json');
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                raw = await res.json();
            } catch (err) {
                console.error('Exam load failed:', err);
                return notFound('Exam data could not be loaded. Check that the backend is running.');
            }

            const { records } = ExamData.importExams(raw);
            const exam = records.find(r => r.id === id);
            if (!exam) return notFound('The link may be out of date, or this exam is not in the dataset.');

            document.title = `CareerPath AI - ${exam.name}`;
            const header = document.getElementById('headerMount');
            header.querySelector('.header-title h1').textContent = exam.name;
            header.querySelector('.header-title p').textContent = exam.section;

            const list = items => (items && items.length) ?
                `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`
        : NA;

    // Counts from the file, labelled as the file labels them.
    const countRows = Object.keys(exam.counts).map(k =>
        `<dt>Number of ${esc(k)}</dt><dd>${exam.counts[k]} <span class="muted small">(as stated)</span></dd>`).join('');

    const detailRows = ExamData.detailRows(exam).map(row =>
        `<dt>${esc(row.label)}</dt><dd>${row.value ? esc(row.value) : NA}</dd>`).join('');

    // Plan state
    const readPlan = () => { try { return JSON.parse(localStorage.getItem(PLAN_KEY)) || {}; } catch { return {}; } };
    const writePlan = p => localStorage.setItem(PLAN_KEY, JSON.stringify(p));

    // Other entries in the same section
    const related = records
        .filter(r => r.sectionKey === exam.sectionKey && r.id !== exam.id)
        .slice(0, 12);

    main.innerHTML = `
        <div class="exam-detail">
            <section class="card wide">
                <div class="hero-top">
                    <div>
                        <span class="cat">${esc(exam.section)}</span>
                        <h2 style="font-size:1.5rem;margin:0.3rem 0">${esc(exam.name)}</h2>
                        <div class="meta-row">
                            <span class="kind-chip">${esc(ExamData.KIND_LABELS[exam.kind] || exam.kind)}</span>
                            <span class="kind-chip">${esc(exam.india ? 'India' : (exam.region || 'Outside India'))}</span>
                        </div>
                    </div>
                    <button class="btn btn-primary" id="favBtn" type="button"></button>
                </div>
                <p class="lead" style="margin-top:1rem">${esc(exam.description || 'Information not available')}</p>
                ${exam.ambiguous
                    ? '<p class="flag">Another entry has the same name with different details. The details shown may not match the official source. Check the official website.</p>'
                    : ''}
            </section>

            <section class="card">
                <h2>What the dataset says</h2>
                <dl class="kv">
                    <dt>Focus</dt><dd>${exam.focus ? esc(exam.focus) : NA}</dd>
                    <dt>Difficulty</dt><dd>${exam.difficulty ? `${esc(exam.difficulty)} <span class="muted small">(dataset rating, not official)</span>` : NA}</dd>
                    ${countRows}
                </dl>
            </section>

            <section class="card">
                <h2>Subjects and skills</h2>
                <h3 style="font-size:1rem">Subjects</h3>
                ${list(exam.subjects)}
                <h3 style="font-size:1rem;margin-top:0.9rem">Skills</h3>
                ${list(exam.skills)}
            </section>

            <section class="card wide">
                <h2>Official details</h2>
                <dl class="kv">${detailRows}</dl>
                <p class="flag" style="margin-top:0.9rem">
                    The dataset does not include these details. Do not rely on this page for eligibility, dates or
                    fees. Find the official notice for this exam. The status of the exam (current, changed or
                    discontinued) is not stated in the dataset either.
                </p>
            </section>

            <section class="card wide">
                <h2>General preparation checklist</h2>
                <p class="muted small">These steps apply to most exams. They are not exam-specific. Your progress is saved in this browser.</p>
                <p class="plan-progress" id="planProgress"></p>
                <ul class="plan-list" id="planList">
                    ${GENERAL_PLAN_STEPS.map(s => `
                        <li data-step="${esc(s.id)}">
                            <input type="checkbox" id="step-${esc(s.id)}" aria-label="${esc(s.text)}">
                            <label for="step-${esc(s.id)}"><span>${esc(s.text)}</span></label>
                        </li>`).join('')}
                </ul>
            </section>

            <section class="card wide">
                <h2>Related entries in this section</h2>
                ${related.length
                    ? `<div class="related-chips">${related.map(r => `<a href="exam-details.html?id=${encodeURIComponent(r.id)}">${esc(r.name)}</a>`).join('')}</div>`
                    : '<p class="muted">Information not available</p>'}
            </section>

            <div class="wide">
                <a class="btn btn-ghost" href="exams.html">Back to Exams & Opportunities</a>
            </div>
        </div>`;

    // Favourite
    const favBtn = document.getElementById('favBtn');
    function paintFav() {
        const saved = Favourites.has('exams', exam.id);
        favBtn.textContent = saved ? '★ Saved' : '☆ Save exam';
        favBtn.setAttribute('aria-pressed', String(saved));
    }
    favBtn.addEventListener('click', () => {
        const nowSaved = Favourites.toggle('exams', exam.id);
        paintFav();
        UI.toast(nowSaved ? 'Saved to your favourites.' : 'Removed from your favourites.', nowSaved ? 'success' : 'info');
    });
    paintFav();

    // Plan checklist
    const planList = document.getElementById('planList');
    function paintPlan() {
        const done = (readPlan()[exam.id] || []);
        planList.querySelectorAll('li').forEach(li => {
            const stepId = li.dataset.step;
            const box = li.querySelector('input');
            box.checked = done.includes(stepId);
            li.classList.toggle('done', box.checked);
        });
        document.getElementById('planProgress').textContent =
            `${done.length} of ${GENERAL_PLAN_STEPS.length} steps done`;
    }
    planList.addEventListener('change', e => {
        const stepId = e.target.closest('li')?.dataset.step;
        if (!stepId) return;
        const plan = readPlan();
        const current = new Set(plan[exam.id] || []);
        if (e.target.checked) current.add(stepId); else current.delete(stepId);
        plan[exam.id] = [...current];
        writePlan(plan);
        paintPlan();
    });
    paintPlan();
});