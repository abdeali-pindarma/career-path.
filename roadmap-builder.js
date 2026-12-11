/**
 * roadmap-builder.js - turns one career record into alternative pathways.
 *
 * Works in the browser (global RoadmapBuilder) and in Node (require).
 *
 * Every milestone comes from the career record. Nothing is invented. Where the
 * record has no information for a stage, that stage is left out. Pathways are
 * alternatives, not a single compulsory route.
 */

const RoadmapBuilder = (() => {
    const MAX_UG_PATHWAYS = 3;

    // Which stage a student is probably at, from the qualification on their profile.
    const CURRENT_STAGE_BY_QUALIFICATION = {
        'Class 10': 'school',
        'Class 11': 'school',
        'Class 12': 'entry',
        'Undergraduate': 'ug',
        'Postgraduate': 'pg'
    };

    const norm = s => String(s == null ? '' : s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

    function milestone(pathwayId, stageId, index, text, extra) {
        return Object.assign({
            id: `${pathwayId}/${stageId}/${index}`,
            text
        }, extra || {});
    }

    function stage(id, title, items) {
        return { id, title, items: items.filter(Boolean) };
    }

    function examItems(career, pathwayId, examIdsByName) {
        return (career.entrance_exams || []).map((text, i) => {
            const examId = examIdsByName ? (examIdsByName.get(norm(text)) || null) : null;
            return milestone(pathwayId, 'exams', i, text, { examId });
        });
    }

    function schoolStage(career, pathwayId) {
        const streams = (career.streams || []).filter(s => s !== 'Any stream');
        const items = [];
        if (streams.length) {
            items.push(milestone(pathwayId, 'school', 0,
                `Choose ${streams.join(' or ')} in Class 11. This career's profile lists ${streams.join(' or ')}.`));
        } else {
            items.push(milestone(pathwayId, 'school', 0,
                "Choose any stream in Class 11. This career's profile does not require a particular stream."));
        }
        (career.school_subjects || []).slice(0, 4).forEach((subject, i) =>
            items.push(milestone(pathwayId, 'school', i + 1, `Build a solid base in ${subject}`)));
        return stage('school', 'Class 10 to 12: school foundation', items);
    }

    function entryStage(career, pathwayId) {
        return stage('entry', 'Entry requirements',
            (career.required_qualifications || []).map((q, i) => milestone(pathwayId, 'entry', i, q)));
    }

    function examStage(career, pathwayId, examIdsByName, extraItems) {
        const items = examItems(career, pathwayId, examIdsByName).concat(extraItems || []);
        if (!items.length) return null;
        return stage('exams', 'Entrance and selection examinations', items);
    }

    function skillsStage(career, pathwayId) {
        return stage('skills', 'Skills to develop',
            (career.skills || []).map((s, i) => milestone(pathwayId, 'skills', i, s)));
    }

    function careerStage(career, pathwayId) {
        const items = [];
        (career.career_progression || []).forEach((s, i) => items.push(milestone(pathwayId, 'career', i, `Career step: ${s}`)));
        (career.employment_sectors || []).forEach((s, i) => items.push(milestone(pathwayId, 'career', 100 + i, `Possible employer: ${s}`)));
        return stage('career', 'Career start and progression', items);
    }

    function ugPathway(career, index, ugText, examIdsByName) {
        const pathwayId = `ug-${index + 1}`;
        const stages = [
            schoolStage(career, pathwayId),
            entryStage(career, pathwayId),
            examStage(career, pathwayId, examIdsByName),
            stage('ug', 'Undergraduate study', [milestone(pathwayId, 'ug', 0, ugText)]),
            stage('pg', 'Postgraduate and further study',
                (career.pg_options || []).map((t, i) => milestone(pathwayId, 'pg', i, `Postgraduate option: ${t}`))
                    .concat((career.higher_education || []).map((t, i) => milestone(pathwayId, 'pg', 100 + i, `Further study: ${t}`)))),
            skillsStage(career, pathwayId),
            careerStage(career, pathwayId)
        ].filter(Boolean);

        return {
            id: pathwayId,
            title: `Pathway ${index + 1}: ${ugText}`,
            summary: 'A degree-based route. Check entry rules with each institute.',
            stages: stages.filter(s => s.items.length)
        };
    }

    function governmentPathway(career, examIdsByName) {
        const pathwayId = 'govt';
        const stages = [
            schoolStage(career, pathwayId),
            entryStage(career, pathwayId),
            examStage(career, pathwayId, examIdsByName,
                (career.government_jobs || []).map((t, i) => milestone(pathwayId, 'exams', 100 + i, `Government recruitment: ${t}`))),
            stage('ug', 'Qualification for government posts',
                (career.ug_options || []).map((t, i) => milestone(pathwayId, 'ug', i, t))),
            skillsStage(career, pathwayId)
        ].filter(Boolean);

        return {
            id: pathwayId,
            title: 'Government route',
            summary: 'Recruitment through government exams. Eligibility and dates come from each official notice.',
            stages: stages.filter(s => s.items.length)
        };
    }

    /**
     * Build pathways for a career.
     * options:
     *   profile: { qualification, stream }
     *   examIdsByName: Map(normalised exam name -> exam id), optional. Lets milestones link to exam pages.
     */
    function buildRoadmap(career, options) {
        const profile = (options && options.profile) || {};
        const examIdsByName = (options && options.examIdsByName) || null;
        const notes = [];

        const ugOptions = (career.ug_options || []).slice(0, MAX_UG_PATHWAYS);
        const pathways = ugOptions.map((t, i) => ugPathway(career, i, t, examIdsByName));
        if ((career.government_jobs || []).length) {
            pathways.push(governmentPathway(career, examIdsByName));
        }

        if (career.review_status !== 'reviewed') {
            notes.push('This career profile is a draft. Check every step against official sources before relying on it.');
        }
        if (profile.stream && profile.stream !== 'Not decided yet') {
            const streams = career.streams || [];
            if (!streams.includes(profile.stream) && !streams.includes('Any stream')) {
                notes.push(`Your profile stream is ${profile.stream}, but this career's profile lists ${streams.join(' or ')}. Talk to a counsellor or teacher about the gap before choosing a stream.`);
            }
        }
        if (!(career.entrance_exams || []).length) {
            notes.push('No entrance examination is listed for this career.');
        }

        const currentStageId = CURRENT_STAGE_BY_QUALIFICATION[profile.qualification] || null;

        return {
            careerId: career.id,
            careerName: career.name,
            pathways,
            notes,
            currentStageId
        };
    }

    /** Count milestones in a pathway (used for progress). */
    function milestoneIds(pathway) {
        return pathway.stages.flatMap(s => s.items.map(i => i.id));
    }

    return { buildRoadmap, milestoneIds, CURRENT_STAGE_BY_QUALIFICATION, norm };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = RoadmapBuilder;
}
