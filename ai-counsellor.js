/**
 * ai-counsellor.js - AI career counsellor page.
 * Depends on: auth.js, app.js, features.js, nav.js
 *
 * Talks to POST /api/counsellor/turn on the backend. If the backend or AI key
 * is unavailable, the page switches to a clearly labelled demo mode that asks
 * scripted questions and does NOT produce a career report.
 */

const COUNSELLOR_TARGET_ANSWERS = 8;   // answers that count as 100% progress
const COUNSELLOR_HISTORY_LIMIT = 40;   // most recent messages sent to the server

const DEMO_QUESTIONS = [
    'Which school subjects do you enjoy most, and what do you like about them?',
    'Do you prefer working with people, with ideas, with machines, or with creative work?',
    'Would you rather have a government job, a private-sector job, or are you not sure yet?',
    'How many years of study are you comfortable with after Class 12?',
    'What kind of work would you like to be doing in ten years, even if the idea is still vague?',
    'Are you planning to pursue higher education, such as a degree or postgraduate study?'
];

document.addEventListener('DOMContentLoaded', async () => {
    const user = Nav.init({
        requireAuth: true,
        title: 'AI Career Counsellor',
        subtitle: 'A short guided conversation about your interests'
    });
    if (!user) return;

    const $ = id => document.getElementById(id);
    const esc = UI.escapeHtml;
    const CHAT_KEY = `cp_counsellor_${user.id}`;
    const REPORTS_KEY = `cp_reports_${user.id}`;

    let state = loadChat();
    let mode = 'checking';          // 'live' | 'demo'
    let busy = false;
    let errorText = '';
    let shownReport = null;          // report currently displayed in the side panel

    // ---------- Storage ----------
    function loadChat() {
        try {
            const saved = JSON.parse(localStorage.getItem(CHAT_KEY));
            if (saved && Array.isArray(saved.history)) {
                return { history: saved.history, suggestions: [], report: saved.report || null, stage: saved.stage || 'asking' };
            }
        } catch { /* corrupt data: start fresh */ }
        return { history: [], suggestions: [], report: null, stage: 'asking' };
    }

    function saveChat() {
        localStorage.setItem(CHAT_KEY, JSON.stringify({
            history: state.history,
            report: state.report,
            stage: state.stage
        }));
    }

    function loadSavedReports() {
        try { return JSON.parse(localStorage.getItem(REPORTS_KEY)) || []; } catch { return []; }
    }

    function writeSavedReports(list) {
        localStorage.setItem(REPORTS_KEY, JSON.stringify(list));
    }

    // ---------- Mode detection ----------
    function showBanner(text) {
        const el = $('demoBanner');
        el.textContent = text;
        el.classList.remove('hidden');
    }

    async function detectMode() {
        try {
            const res = await fetch('/api/health');
            const data = await res.json();
            if (data.ok && data.aiConfigured) {
                mode = 'live';
                $('modeBadge').textContent = 'Live AI';
                $('modeBadge').classList.add('live');
                return;
            }
            mode = 'demo';
            showBanner(data.ok
                ? 'The AI key is not set on the server, so demo mode is on. Demo mode asks scripted questions only and cannot create a career report.'
                : 'The backend is not responding, so demo mode is on. Demo mode asks scripted questions only and cannot create a career report.');
        } catch {
            mode = 'demo';
            showBanner('The backend is not reachable. Start it with "npm run dev" in the backend folder, then reload this page. Demo mode is on until then.');
        }
        $('modeBadge').textContent = 'Demo mode';
    }

    // ---------- Requests ----------
    async function callLiveAI() {
        const res = await fetch('/api/counsellor/turn', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messages: state.history
                    .slice(-COUNSELLOR_HISTORY_LIMIT)
                    .map(({ role, content }) => ({ role, content })),
                profile: {
                    qualification: user.qualification || '',
                    stream: user.stream || '',
                    interests: user.interests || []
                }
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'The counsellor is unavailable right now.');
        return data;
    }

    function demoTurn() {
        const asked = state.history.filter(m => m.role === 'assistant').length;
        if (asked < DEMO_QUESTIONS.length) {
            return { reply: DEMO_QUESTIONS[asked], suggestions: [], stage: 'asking', report: null };
        }
        return {
            reply: 'Demo mode has finished its scripted questions. A career report needs the AI service, which is not connected in demo mode. Your answers were not analysed and no report was made.',
            suggestions: [],
            stage: 'asking',
            report: null
        };
    }

    async function requestTurn() {
        busy = true;
        errorText = '';
        render();
        try {
            const data = mode === 'live'
                ? await callLiveAI()
                : await new Promise(r => setTimeout(() => r(demoTurn()), 700));

            state.history.push({ role: 'assistant', content: String(data.reply || '') });
            state.suggestions = Array.isArray(data.suggestions) ? data.suggestions.slice(0, 4) : [];
            state.stage = data.stage === 'report' ? 'report' : 'asking';

            if (state.stage === 'report' && data.report) {
                state.report = { ...data.report, createdAt: new Date().toISOString() };
                shownReport = state.report;
            }
            saveChat();
        } catch (err) {
            errorText = err instanceof TypeError
                ? 'Could not reach the server. Check that the backend is running, then try again.'
                : err.message;
        } finally {
            busy = false;
            render();
        }
    }

    // ---------- Actions ----------
    function sendText(text) {
        if (busy || !text.trim()) return;
        state.history.push({ role: 'user', content: text.trim() });
        state.suggestions = [];
        saveChat();
        requestTurn();
    }

    function startAssessment() {
        state.history.push({ role: 'user', content: 'Please start the assessment with your first question.', hidden: true });
        saveChat();
        requestTurn();
    }

    function regenerate() {
        if (busy) return;
        const last = state.history[state.history.length - 1];
        if (!last || last.role !== 'assistant') return;
        state.history.pop();
        if (state.stage === 'report') {
            state.stage = 'asking';
            state.report = null;
            shownReport = null;
        }
        saveChat();
        requestTurn();
    }

    function clearConversation() {
        if (busy) return;
        if (!window.confirm('Clear this conversation? Saved reports are kept.')) return;
        state = { history: [], suggestions: [], report: null, stage: 'asking' };
        shownReport = null;
        saveChat();
        render();
        startAssessment();
    }

    function saveCurrentReport() {
        if (!shownReport) return;
        const list = loadSavedReports();
        if (list.some(r => r.createdAt === shownReport.createdAt)) {
            UI.toast('This report is already saved.', 'info');
            return;
        }
        const careers = (shownReport.recommendations || []).map(r => r.career).filter(Boolean);
        list.unshift({
            id: String(Date.now()),
            title: careers.length ? careers.slice(0, 3).join(', ') : 'Career report',
            createdAt: shownReport.createdAt,
            report: shownReport
        });
        writeSavedReports(list);
        UI.toast('Report saved.', 'success');
        renderSaved();
    }

    // ---------- Rendering ----------
    function reportHTML(r) {
        const list = items => (items && items.length)
            ? `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`
            : '<p class="muted">Not provided.</p>';

        const recs = (r.recommendations || []).map(rec => `
            <div class="rec">
                <h3>${esc(rec.career)}</h3>
                <p>${esc(rec.why)}</p>
                <h4>Qualifications</h4>${list(rec.qualifications)}
                <h4>Key subjects</h4>${list(rec.key_subjects)}
                <h4>Entrance exams</h4>${list(rec.entrance_exams)}
                <h4>College pathways</h4>${list(rec.college_pathways)}
                <h4>Skills to build</h4>${list(rec.skills_to_build)}
            </div>`).join('');

        return `
            <div class="report">
                <h2>Career suitability report</h2>
                <h4>Interest summary</h4><p>${esc(r.interest_summary)}</p>
                <h4>Suggested categories</h4>${list(r.career_categories)}
                <h3>Recommended careers</h3>${recs || '<p class="muted">No recommendations.</p>'}
                <h4>Alternative options</h4>${list(r.alternatives)}
                <h4>Next steps</h4>${list(r.next_steps)}
                <p class="note">
                    These suggestions are exploratory. They are not a diagnosis of aptitude or a guarantee of success,
                    and you are free to choose any career. ${esc(r.verify_note || '')}
                </p>
            </div>`;
    }

    function renderChat() {
        const log = $('chatLog');
        const visible = state.history.filter(m => !m.hidden);
        const bubbles = visible.map(m => `
            <div class="msg ${m.role}"><div class="msg-text">${esc(m.content)}</div></div>`).join('');
        const typing = busy ? '<div class="typing" aria-label="Counsellor is typing"><span></span><span></span><span></span></div>' : '';
        const error = errorText ? `<div class="msg error">${esc(errorText)}</div>` : '';

        log.innerHTML = (visible.length === 0 && !busy && !errorText)
            ? '<p class="empty">Starting your conversation...</p>'
            : bubbles + typing + error;
        log.scrollTop = log.scrollHeight;
    }

    function renderProgress() {
        const answers = state.history.filter(m => m.role === 'user' && !m.hidden).length;
        let pct = Math.min(100, Math.round((answers / COUNSELLOR_TARGET_ANSWERS) * 100));
        if (state.stage === 'report') pct = 100;
        $('progressFill').style.width = `${pct}%`;
        $('progressLabel').textContent = `Assessment progress: ${pct}%`;
    }

    function renderSuggestions() {
        const box = $('suggestions');
        box.innerHTML = state.suggestions.map(s =>
            `<button class="suggestion" type="button" ${busy ? 'disabled' : ''}>${esc(s)}</button>`).join('');
        box.querySelectorAll('.suggestion').forEach((btn, i) => {
            btn.addEventListener('click', () => sendText(state.suggestions[i]));
        });
    }

    function renderReport() {
        const area = $('reportArea');
        if (shownReport) {
            area.innerHTML = reportHTML(shownReport);
            $('reportHint').classList.add('hidden');
        } else {
            area.innerHTML = '';
            $('reportHint').classList.remove('hidden');
        }
        $('saveReportBtn').disabled = !shownReport;
        $('pdfBtn').disabled = !shownReport;
    }

    function renderSaved() {
        const list = loadSavedReports();
        const box = $('savedList');
        if (!list.length) {
            box.innerHTML = '<p class="empty">No saved reports yet.</p>';
            return;
        }
        box.innerHTML = list.map(item => `
            <div class="saved-item">
                <div>
                    <div><strong>${esc(item.title)}</strong></div>
                    <div class="meta">${esc(new Date(item.createdAt).toLocaleDateString('en-IN'))}</div>
                </div>
                <div class="actions">
                    <button type="button" data-view="${esc(item.id)}">View</button>
                    <button type="button" class="danger" data-delete="${esc(item.id)}">Delete</button>
                </div>
            </div>`).join('');
    }

    function setControls() {
        const canType = mode !== 'checking' && !busy && state.history.length > 0;
        $('chatInput').disabled = !canType;
        $('sendBtn').disabled = !canType;
        const last = state.history[state.history.length - 1];
        $('regenBtn').disabled = busy || !last || last.role !== 'assistant';
        $('clearBtn').disabled = busy;
    }

    function render() {
        renderChat();
        renderSuggestions();
        renderProgress();
        renderReport();
        setControls();
    }

    // ---------- Events ----------
    $('chatForm').addEventListener('submit', e => {
        e.preventDefault();
        const input = $('chatInput');
        const text = input.value;
        if (!text.trim()) return;
        input.value = '';
        sendText(text);
    });

    $('regenBtn').addEventListener('click', regenerate);
    $('clearBtn').addEventListener('click', clearConversation);
    $('saveReportBtn').addEventListener('click', saveCurrentReport);
    $('pdfBtn').addEventListener('click', () => window.print());

    $('savedList').addEventListener('click', e => {
        const viewId = e.target.dataset.view;
        const deleteId = e.target.dataset.delete;
        if (viewId) {
            const item = loadSavedReports().find(r => r.id === viewId);
            if (item) {
                shownReport = item.report;
                renderReport();
                $('reportArea').scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
        if (deleteId && window.confirm('Delete this saved report?')) {
            writeSavedReports(loadSavedReports().filter(r => r.id !== deleteId));
            renderSaved();
            UI.toast('Saved report deleted.', 'info');
        }
    });

    // ---------- Start ----------
    if (state.report) shownReport = state.report;
    renderSaved();
    render();

    await detectMode();
    $('chatInput').placeholder = mode === 'live'
        ? 'Type your answer...'
        : 'Type your answer (demo mode)...';

    if (state.history.length === 0) {
        startAssessment();
    } else {
        render();
    }
});
