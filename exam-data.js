/**
 * exam-data.js - import, flatten, classify and validate the exam dataset.
 *
 * Works in the browser (global ExamData) and in Node (require).
 *
 * The source file is nested by section. This module flattens it to one list,
 * keeps the section each entry came from, and reports which details exist.
 * It never adds eligibility, dates, syllabus or official links. Those fields
 * show "Information not available" until they are supplied and verified.
 */

const ExamData = (() => {
    const SECTION_LABELS = {
        'Academic_Entrance_Exams/Undergraduate_Level': 'Undergraduate entrance',
        'Academic_Entrance_Exams/Graduate_Level': 'Postgraduate and management entrance',
        'English_Proficiency_Tests': 'English proficiency',
        'Professional_Certification_Exams/Finance_Banking': 'Professional certification: finance and banking',
        'Professional_Certification_Exams/IT_Technology': 'Professional certification: IT and technology',
        'Professional_Certification_Exams/Medical_Healthcare': 'Professional certification: medical and healthcare',
        'Professional_Certification_Exams/Legal': 'Professional certification: legal',
        'Civil_Services_Exams': 'Civil services and government recruitment',
        'Specialized_Tests': 'Specialised tests, awards and fellowships',
        'Country_Specific_Exams': 'Country-specific entrance',
        'Teaching_Education_Exams': 'Teaching and research eligibility'
    };

    // Kind is a classification by us, not a fact from the file. Edit here if needed.
    const KIND_BY_NAME = {
        'Rhodes Scholarship': 'award',
        'Fulbright Scholarship': 'award',
        'All Souls Prize Fellowship': 'award',
        'KVPY': 'award',
        'Mensa IQ Test': 'test',
        'Master Sommelier Diploma': 'certification',
        'IB Diploma': 'qualification',
        'A-Levels': 'qualification',
        'Abitur': 'qualification',
        'Baccalauréat': 'qualification',
        'ATAR': 'qualification',
        'OSSLT': 'qualification'
    };

    const KIND_LABELS = {
        exam: 'Exam',
        test: 'Test',
        certification: 'Certification',
        qualification: 'School-leaving or university qualification',
        award: 'Scholarship, fellowship or award',
        'proficiency test': 'Language proficiency test',
        recruitment: 'Recruitment exam'
    };

    // Fields the master prompt asks for. Most are absent from the dataset.
    const DETAIL_FIELDS = [
        ['conductingAuthority', 'Conducting authority'],
        ['eligibility', 'Eligibility'],
        ['ageLimit', 'Age requirements'],
        ['syllabus', 'Syllabus and subjects'],
        ['pattern', 'Examination pattern'],
        ['selection', 'Selection procedure'],
        ['application', 'Application procedure'],
        ['documents', 'Important documents'],
        ['officialWebsite', 'Official website'],
        ['lastVerified', 'Last verified']
    ];

    const norm = s => String(s == null ? '' : s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
    const slug = s => norm(s).replace(/\s+/g, '-');

    function clean(v) {
        if (v === undefined || v === null) return null;
        if (typeof v === 'string') {
            const t = v.trim();
            return (t === '' || t === '-') ? null : t;
        }
        return v;
    }

    function asList(v) {
        if (Array.isArray(v)) return v.map(clean).filter(Boolean);
        const c = clean(v);
        return c ? [c] : [];
    }

    /** Walk the nested object and collect every entry with its section path. */
    function flatten(node, path, out) {
        if (Array.isArray(node)) {
            node.forEach(item => {
                if (item && typeof item === 'object') out.push({ item, section: path });
            });
        } else if (node && typeof node === 'object') {
            Object.keys(node).forEach(k => flatten(node[k], path ? `${path}/${k}` : k, out));
        }
        return out;
    }

    function sectionLabel(path) {
        if (SECTION_LABELS[path]) return SECTION_LABELS[path];
        // Country entries: "Country_Specific_Exams/Japan" -> "Country-specific entrance: Japan"
        const m = path.match(/^Country_Specific_Exams\/(.+)$/);
        if (m) return `Country-specific entrance: ${m[1].replace(/_/g, ' ')}`;
        return path;
    }

    function kindFor(name, section) {
        if (KIND_BY_NAME[name]) return KIND_BY_NAME[name];
        if (section.startsWith('Professional_Certification')) return 'certification';
        if (section === 'English_Proficiency_Tests') return 'proficiency test';
        if (section === 'Civil_Services_Exams') return 'recruitment';
        if (section === 'Teaching_Education_Exams') return 'exam';
        return 'exam';
    }

    /**
     * Import the raw dataset object.
     * Returns { records, summary }.
     */
    function importExams(raw) {
        const summary = {
            entries: 0,
            imported: 0,
            skipped: [],
            ambiguousGroups: 0,
            ambiguousRecords: 0,
            bySection: {},
            byKind: {},
            indiaCount: 0,
            outsideIndiaCount: 0,
            fieldsFound: {},
            fieldsMissing: DETAIL_FIELDS.map(([k]) => k),
            statusKnown: 0,
            issues: []
        };

        if (!raw || typeof raw !== 'object') {
            summary.skipped.push({ entry: 0, reason: 'dataset is not an object or array' });
            return { records: [], summary };
        }

        const entries = flatten(raw, '', []);
        summary.entries = entries.length;

        const records = [];
        entries.forEach(({ item, section }, i) => {
            const name = clean(item.name);
            if (!name) {
                summary.skipped.push({ entry: i + 1, reason: 'missing name' });
                return;
            }
            const description = clean(item.description);
            if (!description) summary.issues.push({ entry: name, message: 'no description' });

            const region = clean(item.region);
            const india = Boolean(region && /india/i.test(region));
            const kind = kindFor(name, section);

            const counts = {};
            ['levels', 'stages', 'parts', 'tiers', 'phases', 'papers', 'steps'].forEach(k => {
                if (typeof item[k] === 'number') counts[k] = item[k];
            });

            const rec = {
                id: null,
                name,
                description: description || null,
                section: sectionLabel(section),
                sectionKey: section,
                kind,
                region,
                india,
                difficulty: clean(item.difficulty),   // dataset rating, not official
                focus: clean(item.focus),
                subjects: asList(item.subjects),
                skills: asList(item.skills),
                counts,
                ambiguous: false,
                details: {}                            // official details, empty until verified
            };

            if (!rec.difficulty) summary.issues.push({ entry: name, message: 'no difficulty rating' });
            records.push(rec);
        });

        // Flag same-name entries. They stay in the list and are not merged.
        const byName = new Map();
        records.forEach(r => {
            const k = norm(r.name);
            if (!byName.has(k)) byName.set(k, []);
            byName.get(k).push(r);
        });
        byName.forEach(list => {
            if (list.length > 1) {
                summary.ambiguousGroups++;
                summary.ambiguousRecords += list.length;
                list.forEach(r => { r.ambiguous = true; });
            }
        });

        // Unique ids; collisions get a numeric suffix in file order.
        const idCount = new Map();
        records.forEach(r => {
            const base = slug(r.name);
            const n = (idCount.get(base) || 0) + 1;
            idCount.set(base, n);
            r.id = n === 1 ? base : `${base}-${n}`;
        });

        records.forEach(r => {
            summary.bySection[r.section] = (summary.bySection[r.section] || 0) + 1;
            summary.byKind[r.kind] = (summary.byKind[r.kind] || 0) + 1;
            if (r.india) summary.indiaCount++; else summary.outsideIndiaCount++;
        });

        summary.imported = records.length;
        summary.fieldsFound = {
            name: records.length,
            description: records.filter(r => r.description).length,
            difficulty: records.filter(r => r.difficulty).length,
            region: records.filter(r => r.region).length,
            subjects: records.filter(r => r.subjects.length).length,
            focus: records.filter(r => r.focus).length,
            skills: records.filter(r => r.skills.length).length,
            stageCounts: records.filter(r => Object.keys(r.counts).length).length
        };
        summary.issues = summary.issues.slice(0, 200);
        return { records, summary };
    }

    /** Labels for a record's detail fields, showing "not available" where the data is empty. */
    function detailRows(rec) {
        return DETAIL_FIELDS.map(([key, label]) => ({ label, value: rec.details[key] || null }));
    }

    return {
        importExams, detailRows, flatten,
        SECTION_LABELS, KIND_LABELS, DETAIL_FIELDS
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExamData;
}
