/**
 * college-data.js - import, clean, validate and match college records.
 *
 * Works in the browser (global CollegeData) and in Node (require).
 *
 * Rules:
 *  - Never invent values. Missing or "--" values become null.
 *  - Exact duplicate rows are removed and counted.
 *  - Rows with the same name, state and stream but different values are KEPT
 *    and flagged as ambiguous. They are not merged or guessed between.
 *  - Field names are mapped through FIELD_MAP, so a future dataset with other
 *    column names only needs this map changed.
 */

const CollegeData = (() => {
    // Canonical field -> accepted source column names, in priority order.
    const FIELD_MAP = {
        name:          ['College_Name', 'college_name', 'name'],
        state:         ['State', 'state'],
        stream:        ['Stream', 'stream'],
        ugFee:         ['UG_fee', 'ug_fee'],
        pgFee:         ['PG_fee', 'pg_fee'],
        rating:        ['Rating', 'rating'],
        academic:      ['Academic', 'academic'],
        accommodation: ['Accommodation', 'accommodation'],
        faculty:       ['Faculty', 'faculty'],
        infrastructure:['Infrastructure', 'infrastructure'],
        placement:     ['Placement', 'placement'],
        socialLife:    ['Social_Life', 'social_life'],
        // Optional. Not in the current dataset; shown only if a future file has them.
        district:      ['District', 'district'],
        city:          ['City', 'city'],
        collegeType:   ['College_Type', 'type'],
        university:    ['University', 'affiliation'],
        website:       ['Website', 'website'],
        contact:       ['Contact', 'contact'],
        entranceExams: ['Entrance_Exams', 'entrance_exams'],
        eligibility:   ['Eligibility', 'eligibility'],
        admission:     ['Admission_Procedure', 'admission_procedure'],
        accreditation: ['Accreditation', 'accreditation']
    };

    const LABELS = {
        district: 'District', city: 'City', collegeType: 'College type', university: 'University affiliation',
        website: 'Official website', contact: 'Contact', entranceExams: 'Entrance examinations',
        eligibility: 'Eligibility', admission: 'Admission procedure', accreditation: 'Accreditation'
    };

    const SCORE_LABELS = {
        rating: 'Overall rating', academic: 'Academics', accommodation: 'Accommodation', faculty: 'Faculty',
        infrastructure: 'Infrastructure', placement: 'Placement', socialLife: 'Social life'
    };

    // Which dataset streams a student's school stream should see.
    // This is a starting guess and a product decision. Edit it here if needed.
    const STREAM_GROUPS = {
        'Science': ['Engineering', 'Medical', 'Pharmacy', 'Agriculture', 'Science'],
        'Commerce': ['Commerce', 'Management'],
        'Arts / Humanities': ['Arts', 'Law'],
        'Vocational': ['Hotel-management', 'Agriculture']
    };

    // State spellings that differ from the dataset. Keys and values are normalised.
    const STATE_ALIASES = {
        'delhi': 'delhi ncr',
        'new delhi': 'delhi ncr',
        'odisha': 'orissa',
        'jammu and kashmir': 'jammu',
        'jammu kashmir': 'jammu'
    };

    const MISSING_TOKENS = new Set(['', '--', '-', 'n/a', 'na', 'null', 'undefined']);

    const norm = s => String(s == null ? '' : s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

    function normaliseState(s) {
        const key = norm(s);
        return STATE_ALIASES[key] || key;
    }

    function titleCase(s) {
        return String(s).toLowerCase()
            .replace(/\b([a-z])/g, c => c.toUpperCase())
            .replace(/\bNcr\b/g, 'NCR');
    }

    function slug(s) {
        return norm(s).replace(/\s+/g, '-');
    }

    function clean(v) {
        if (v === undefined || v === null) return null;
        if (typeof v === 'string') {
            const t = v.trim();
            return MISSING_TOKENS.has(t.toLowerCase()) ? null : t;
        }
        return v;
    }

    function pick(row, keys) {
        for (const k of keys) {
            if (Object.prototype.hasOwnProperty.call(row, k)) return clean(row[k]);
        }
        return null;
    }

    function parseScore(v) {
        const c = clean(v);
        if (c === null) return { value: null };
        const n = typeof c === 'number' ? c : Number(String(c));
        if (!Number.isFinite(n)) return { value: null, issue: 'not a number' };
        if (n < 0 || n > 10) return { value: null, issue: 'outside 0 to 10' };
        return { value: n };
    }

    function parseFee(v) {
        const c = clean(v);
        if (c === null) return { value: null };
        const digits = String(c).replace(/[₹,\s]/g, '');
        if (!/^\d+(\.\d+)?$/.test(digits)) return { value: null, issue: 'not a number' };
        const n = Number(digits);
        return { value: n, unusual: n < 1000 || n > 1000000 };
    }

    /**
     * Import an array of raw rows.
     * Returns { records, summary }. Records are clean; summary explains every decision.
     */
    function importRecords(rows) {
        const summary = {
            rawCount: Array.isArray(rows) ? rows.length : 0,
            imported: 0,
            skipped: [],
            exactDuplicates: 0,
            ambiguousGroups: 0,
            ambiguousRecords: 0,
            institutions: 0,
            states: {},
            streams: {},
            fieldsFound: {},
            fieldsMissing: [],
            missing: {},
            issues: []
        };

        if (!Array.isArray(rows)) {
            summary.skipped.push({ row: 0, reason: 'dataset is not an array' });
            return { records: [], summary };
        }

        const seenExact = new Set();
        const groups = new Map();
        const records = [];

        rows.forEach((row, i) => {
            const rowNo = i + 1;
            if (!row || typeof row !== 'object' || Array.isArray(row)) {
                summary.skipped.push({ row: rowNo, reason: 'not an object' });
                return;
            }

            const name = pick(row, FIELD_MAP.name);
            const state = pick(row, FIELD_MAP.state);
            const stream = pick(row, FIELD_MAP.stream);
            if (!name || !state || !stream) {
                summary.skipped.push({ row: rowNo, reason: 'missing name, state or stream' });
                return;
            }

            const exactKey = JSON.stringify(Object.keys(row).sort().map(k => [k, row[k]]));
            if (seenExact.has(exactKey)) {
                summary.exactDuplicates++;
                return;
            }
            seenExact.add(exactKey);

            const rec = {
                id: null,
                name,
                state: titleCase(state),
                stateKey: normaliseState(state),
                stream,
                ugFee: null,
                pgFee: null,
                scores: {},
                extra: {},
                ambiguous: false
            };

            const ug = parseFee(pick(row, FIELD_MAP.ugFee));
            const pg = parseFee(pick(row, FIELD_MAP.pgFee));
            rec.ugFee = ug.value;
            rec.pgFee = pg.value;
            if (ug.issue) summary.issues.push({ row: rowNo, field: 'UG fee', message: ug.issue });
            if (pg.issue) summary.issues.push({ row: rowNo, field: 'PG fee', message: pg.issue });
            if (ug.unusual || pg.unusual) summary.issues.push({ row: rowNo, field: 'fee', message: 'unusual value, check the source' });

            ['rating', 'academic', 'accommodation', 'faculty', 'infrastructure', 'placement', 'socialLife'].forEach(f => {
                const s = parseScore(pick(row, FIELD_MAP[f]));
                rec.scores[f] = s.value;
                if (s.issue) summary.issues.push({ row: rowNo, field: f, message: s.issue });
            });

            ['district', 'city', 'collegeType', 'university', 'website', 'contact', 'entranceExams', 'eligibility', 'admission', 'accreditation'].forEach(f => {
                const v = pick(row, FIELD_MAP[f]);
                if (v !== null) rec.extra[f] = v;
            });

            const gk = `${norm(name)}|${normaliseState(state)}|${norm(stream)}`;
            if (!groups.has(gk)) groups.set(gk, []);
            groups.get(gk).push(rec);
            records.push(rec);
        });

        // Flag conflicting duplicates. They stay in the list.
        groups.forEach(list => {
            if (list.length > 1) {
                summary.ambiguousGroups++;
                summary.ambiguousRecords += list.length;
                list.forEach(r => { r.ambiguous = true; });
            }
        });

        // Stable, unique ids. Collisions get a numeric suffix in file order.
        const idCount = new Map();
        records.forEach(r => {
            const base = `${slug(r.name)}-${slug(r.state)}-${slug(r.stream)}`;
            const n = (idCount.get(base) || 0) + 1;
            idCount.set(base, n);
            r.id = n === 1 ? base : `${base}-${n}`;
        });

        // Summaries
        const instKeys = new Set();
        records.forEach(r => {
            instKeys.add(`${norm(r.name)}|${r.stateKey}`);
            summary.states[r.stateKey] = summary.states[r.stateKey] || { label: r.state, count: 0 };
            summary.states[r.stateKey].count++;
            summary.streams[r.stream] = (summary.streams[r.stream] || 0) + 1;
        });
        summary.institutions = instKeys.size;
        summary.imported = records.length;

        // Field coverage across the raw rows
        const allFields = Object.keys(FIELD_MAP);
        allFields.forEach(f => {
            let present = 0;
            rows.forEach(row => { if (row && typeof row === 'object' && pick(row, FIELD_MAP[f]) !== null) present++; });
            summary.fieldsFound[f] = present;
            if (present === 0) summary.fieldsMissing.push(f);
        });

        ['ugFee', 'pgFee', 'rating', 'academic', 'accommodation', 'faculty', 'infrastructure', 'placement', 'socialLife']
            .forEach(f => {
                const missingCount = records.filter(r => (f in r ? r[f] : r.scores[f]) == null).length;
                summary.missing[f] = missingCount;
            });

        summary.issues = summary.issues.slice(0, 200);
        return { records, summary };
    }

    /**
     * Match records to a student profile: { stream, state }.
     * Returns the ranked list and reasons. This is NOT an admission prediction.
     */
    function matchForProfile(records, profile) {
        const groups = profile && STREAM_GROUPS[profile.stream] ? STREAM_GROUPS[profile.stream] : null;
        const stateKey = profile && profile.state ? normaliseState(profile.state) : '';
        const stateKnown = Boolean(stateKey) && records.some(r => r.stateKey === stateKey);

        const matches = [];
        records.forEach(r => {
            if (groups && !groups.includes(r.stream)) return;
            const reasons = [];
            let score = 0;
            if (groups) reasons.push(`Offers ${r.stream}, which fits your ${profile.stream} stream`);
            if (stateKnown && r.stateKey === stateKey) {
                reasons.push(`Located in ${r.state}, your state`);
                score += 100;
            }
            if (r.scores.rating != null) score += r.scores.rating;
            matches.push({ record: r, reasons, score });
        });

        matches.sort((a, b) => b.score - a.score || a.record.name.localeCompare(b.record.name));
        return {
            matches,
            streamUsed: Boolean(groups),
            stateUsed: stateKnown,
            stateNotFound: Boolean(stateKey) && !stateKnown
        };
    }

    return {
        FIELD_MAP, LABELS, SCORE_LABELS, STREAM_GROUPS,
        importRecords, matchForProfile, normaliseState, titleCase
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CollegeData;
}
