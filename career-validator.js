/**
 * career-validator.js - checks the career dataset and reports honest counts.
 *
 * Works in the browser (global CareerValidator) and in Node (require).
 * Never fixes or invents data. It only reports problems.
 */

const CareerValidator = (() => {
    const ENTRY_LEVELS = ['Class 10', 'Class 12', 'Graduation', 'Postgraduate'];
    const STREAMS = ['Science', 'Commerce', 'Arts / Humanities', 'Vocational', 'Any stream'];
    const REVIEW_STATUSES = ['draft', 'reviewed'];

    // Must be present and non-empty for a record to be valid.
    const REQUIRED_TEXT = ['id', 'name', 'category', 'industry', 'description', 'entry_level'];
    const REQUIRED_LISTS = [
        'streams', 'interests', 'required_qualifications', 'school_subjects', 'ug_options',
        'entrance_exams', 'skills', 'career_progression', 'employment_sectors',
        'higher_education'
    ];
    // Also needed for a "complete" profile. Optional for validity.
    const COMPLETENESS_LISTS = ['pg_options', 'government_jobs', 'related_careers'];

    const normalise = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

    function isNonEmptyString(v) {
        return typeof v === 'string' && v.trim().length > 0;
    }

    function isNonEmptyList(v) {
        return Array.isArray(v) && v.length > 0 && v.every(isNonEmptyString);
    }

    /**
     * Validate an array of career records.
     * Returns counts, the list of usable records, and every problem found.
     */
    function validate(records) {
        const problems = [];
        const seenIds = new Set();
        const seenNames = new Map();
        const usable = [];
        const allIds = new Set(
            Array.isArray(records) ? records.map(r => r && r.id).filter(isNonEmptyString) : []
        );

        if (!Array.isArray(records)) {
            return {
                total: 0, valid: 0, complete: 0, drafts: 0,
                records: [], problems: [{ id: null, message: 'Dataset is not an array.' }],
                categories: {}, uniqueNames: 0
            };
        }

        records.forEach((r, index) => {
            const label = (r && r.id) || `record #${index + 1}`;
            const recordProblems = [];

            if (!r || typeof r !== 'object') {
                problems.push({ id: label, message: 'Record is not an object.' });
                return;
            }

            REQUIRED_TEXT.forEach(key => {
                if (!isNonEmptyString(r[key])) recordProblems.push(`missing ${key}`);
            });
            REQUIRED_LISTS.forEach(key => {
                if (!isNonEmptyList(r[key])) recordProblems.push(`missing or empty ${key}`);
            });
            if (!Array.isArray(r.official_resources) || r.official_resources.length === 0) {
                recordProblems.push('missing or empty official_resources');
            }

            if (isNonEmptyString(r.id)) {
                if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.id)) recordProblems.push('id must be lowercase words joined by hyphens');
                if (seenIds.has(r.id)) recordProblems.push(`duplicate id "${r.id}"`);
                seenIds.add(r.id);
            }

            const key = normalise(r.name);
            if (key) {
                if (seenNames.has(key)) {
                    recordProblems.push(`duplicate name (same as ${seenNames.get(key)})`);
                } else {
                    seenNames.set(key, label);
                }
            }

            if (isNonEmptyString(r.entry_level) && !ENTRY_LEVELS.includes(r.entry_level)) {
                recordProblems.push(`entry_level must be one of: ${ENTRY_LEVELS.join(', ')}`);
            }
            if (Array.isArray(r.streams) && r.streams.some(s => !STREAMS.includes(s))) {
                recordProblems.push(`streams must be from: ${STREAMS.join(', ')}`);
            }
            if (r.review_status !== undefined && !REVIEW_STATUSES.includes(r.review_status)) {
                recordProblems.push(`review_status must be one of: ${REVIEW_STATUSES.join(', ')}`);
            }

            if (Array.isArray(r.official_resources)) {
                r.official_resources.forEach((res, i) => {
                    if (!res || !isNonEmptyString(res.label)) {
                        recordProblems.push(`official_resources[${i}] needs a label`);
                    } else if (res.url !== null && res.url !== undefined && !/^https:\/\//.test(res.url)) {
                        recordProblems.push(`official_resources[${i}] url must start with https:// or be null`);
                    }
                });
            }

            const links = Array.isArray(r.related_careers) ? r.related_careers : [];
            links.forEach(linkId => {
                if (!allIds.has(linkId)) recordProblems.push(`related career "${linkId}" does not exist`);
                if (linkId === r.id) recordProblems.push('record links to itself');
            });

            if (recordProblems.length) {
                problems.push({ id: label, message: recordProblems.join('; ') });
            } else {
                usable.push(r);
            }
        });

        const complete = usable.filter(r =>
            COMPLETENESS_LISTS.every(k => Array.isArray(r[k]) && r[k].length > 0)
        );

        const categories = {};
        usable.forEach(r => { categories[r.category] = (categories[r.category] || 0) + 1; });

        return {
            total: records.length,
            valid: usable.length,
            complete: complete.length,
            drafts: usable.filter(r => r.review_status !== 'reviewed').length,
            uniqueNames: seenNames.size,
            records: usable,
            problems,
            categories
        };
    }

    return { validate, normalise, ENTRY_LEVELS, STREAMS };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CareerValidator;
}
