/**
 * CareerPath AI backend.
 *
 *  - Serves the frontend pages from the project root. Only the whitelisted
 *    pages and the css/js/assets folders are exposed, so backend files
 *    (including .env) are never served.
 *  - Proxies AI counsellor turns to OpenAI. The API key is read from the
 *    environment and never sent to the browser.
 *
 * Run:
 *   cd backend
 *   npm install
 *   cp .env.example .env     (then add your OPENAI_API_KEY)
 *   npm run dev              (or: npm start, after exporting the variables)
 *
 * Requires Node.js 18.17 or newer.
 */

const express = require('express');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.OPENAI_API_KEY || '';
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

const MAX_MESSAGES = 60;     // messages accepted per request
const MAX_CHARS = 1500;      // characters per message
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 20;         // AI requests per IP per minute

const PAGES = [
    'landing.html', 'index.html', 'dashboard.html', 'coming-soon.html', 'ai-counsellor.html',
    'careers.html', 'career-details.html',
    'colleges.html', 'college-details.html',
    'exams.html', 'exam-details.html',
    'roadmap.html'
];

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// ---------- Static files (whitelisted) ----------
['css', 'js', 'assets', 'data'].forEach(dir => {
    app.use(`/${dir}`, express.static(path.join(ROOT, dir)));
});
PAGES.forEach(page => {
    app.get(`/${page}`, (req, res) => res.sendFile(path.join(ROOT, page)));
});
app.get('/', (req, res) => res.redirect('/landing.html'));

// ---------- Helpers ----------
function httpError(status, publicMessage) {
    const err = new Error(publicMessage);
    err.status = status;
    err.publicMessage = publicMessage;
    return err;
}

// Simple in-memory rate limit. Fine for a single-server demo; use Redis or a
// gateway limit in production.
const hits = new Map();
setInterval(() => {
    const cutoff = Date.now() - RATE_WINDOW_MS;
    for (const [ip, times] of hits) {
        const kept = times.filter(t => t > cutoff);
        if (kept.length) hits.set(ip, kept); else hits.delete(ip);
    }
}, RATE_WINDOW_MS).unref();

function rateLimit(req, res, next) {
    const now = Date.now();
    const recent = (hits.get(req.ip) || []).filter(t => now - t < RATE_WINDOW_MS);
    if (recent.length >= RATE_MAX) {
        return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    }
    recent.push(now);
    hits.set(req.ip, recent);
    next();
}

function cleanStr(value, max) {
    return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Validate and sanitise the request body. Throws httpError on bad input. */
function validateTurnRequest(body) {
    if (!body || !Array.isArray(body.messages)) {
        throw httpError(400, 'Send a messages array.');
    }
    if (body.messages.length < 1 || body.messages.length > MAX_MESSAGES) {
        throw httpError(400, `Send between 1 and ${MAX_MESSAGES} messages.`);
    }

    const messages = body.messages.map(m => {
        if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') {
            throw httpError(400, 'Each message needs a role and text.');
        }
        const content = m.content.trim();
        if (!content) throw httpError(400, 'Messages cannot be empty.');
        if (content.length > MAX_CHARS) {
            throw httpError(400, `Each message is limited to ${MAX_CHARS} characters.`);
        }
        return { role: m.role, content };
    });

    if (messages[messages.length - 1].role !== 'user') {
        throw httpError(400, 'The last message must come from the student.');
    }

    // Send only what the counsellor needs. Name and location are left out.
    const p = body.profile && typeof body.profile === 'object' ? body.profile : {};
    const profile = {
        qualification: cleanStr(p.qualification, 40),
        stream: cleanStr(p.stream, 40),
        interests: Array.isArray(p.interests)
            ? p.interests.slice(0, 15).map(i => cleanStr(i, 40)).filter(Boolean)
            : []
    };

    return { messages, profile };
}

function buildSystemPrompt(profile) {
    const interests = profile.interests.length ? profile.interests.join(', ') : 'not given';
    return `You are the career counsellor inside CareerPath AI, a platform for students in India.

Student profile from sign-up (may be incomplete):
- Current class or qualification: ${profile.qualification || 'not given'}
- Stream: ${profile.stream || 'not given'}
- Academic interests: ${interests}

How to run the conversation:
- Ask exactly ONE question per turn. Keep it short and in plain language.
- Adapt follow-up questions to what the student has said. Never repeat a question they have already answered.
- Over the conversation, learn about: favourite school subjects; creative and technical interests; problem-solving style; communication and leadership interests; preferred working environment; career ambitions; preferred study duration; government versus private-sector preference; and willingness to study further.
- Put 2 to 4 short suggested replies in "suggestions" when they help the student answer quickly. Otherwise use an empty list.
- After roughly 8 to 10 answers, or sooner if you have enough to be useful, set "stage" to "report" and fill in "report". Until then set "stage" to "asking" and "report" to null.

Report rules:
- Say clearly that the recommendations are exploratory. Do not diagnose aptitude, do not guarantee career success, and remind the student that they are free to choose any career.
- Give 3 to 5 recommendations. Each reason must refer to what the student told you.
- Name only well-established qualifications, subjects and entrance exams. Tell the student to confirm details on the official website.
- Never invent exam dates, cutoffs, fees, seat numbers, vacancies, or admission chances.
- Keep the report in plain language a Class 10 or 12 student can follow.
- If the student asks something off-topic, answer briefly and return to the assessment.
- If the student mentions wanting to harm themselves or describes a crisis, respond with care, encourage them to talk to a trusted adult or a local helpline, and do not continue the assessment.`;
}

const LIST = { type: 'array', items: { type: 'string' } };

const REPORT_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    properties: {
        interest_summary: { type: 'string' },
        career_categories: LIST,
        recommendations: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    career: { type: 'string' },
                    why: { type: 'string' },
                    qualifications: LIST,
                    key_subjects: LIST,
                    entrance_exams: LIST,
                    college_pathways: LIST,
                    skills_to_build: LIST
                },
                required: ['career', 'why', 'qualifications', 'key_subjects', 'entrance_exams', 'college_pathways', 'skills_to_build']
            }
        },
        alternatives: LIST,
        next_steps: LIST,
        verify_note: { type: 'string' }
    },
    required: ['interest_summary', 'career_categories', 'recommendations', 'alternatives', 'next_steps', 'verify_note']
};

const TURN_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    properties: {
        reply: { type: 'string' },
        suggestions: LIST,
        stage: { type: 'string', enum: ['asking', 'report'] },
        report: { anyOf: [{ type: 'null' }, REPORT_SCHEMA] }
    },
    required: ['reply', 'suggestions', 'stage', 'report']
};

/** Call OpenAI and return the parsed turn. The key is only used here. */
async function askCounsellor(messages, profile) {
    let response;
    try {
        response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                model: MODEL,
                temperature: 0.6,
                messages: [{ role: 'system', content: buildSystemPrompt(profile) }, ...messages],
                response_format: {
                    type: 'json_schema',
                    json_schema: { name: 'counsellor_turn', strict: true, schema: TURN_SCHEMA }
                }
            }),
            signal: AbortSignal.timeout(30000)
        });
    } catch (err) {
        console.error('OpenAI request failed:', err.name, err.message);
        throw httpError(502, 'The AI service could not be reached. Please try again.');
    }

    if (!response.ok) {
        // Log the status only. Do not log the response body or the key.
        console.error('OpenAI returned status', response.status);
        throw httpError(502, 'The AI service returned an error. Please try again.');
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw httpError(502, 'The AI service returned an empty reply. Please try again.');

    try {
        return JSON.parse(content);
    } catch {
        throw httpError(502, 'The AI service returned an unreadable reply. Please try again.');
    }
}

// ---------- API routes ----------
app.get('/api/health', (req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(API_KEY), model: MODEL });
});

app.post('/api/counsellor/turn', rateLimit, async (req, res) => {
    if (!API_KEY) {
        return res.status(503).json({ error: 'The AI counsellor is not configured on the server.' });
    }
    try {
        const { messages, profile } = validateTurnRequest(req.body);
        const turn = await askCounsellor(messages, profile);
        res.json(turn);
    } catch (err) {
        if (!err.status) console.error('Unexpected error:', err);
        res.status(err.status || 500).json({
            error: err.publicMessage || 'Something went wrong. Please try again.'
        });
    }
});

// Unknown API routes get a JSON 404 rather than the HTML page.
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

app.listen(PORT, () => {
    console.log(`CareerPath AI running at http://localhost:${PORT}`);
    console.log(API_KEY ? `AI counsellor enabled (model: ${MODEL})` : 'WARNING: OPENAI_API_KEY is not set. AI counsellor is disabled.');
});
