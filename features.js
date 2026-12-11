/**
 * features.js - single source of truth for platform features.
 *
 * status: 'planned' means the feature page is not built yet and shows a
 * "coming soon" screen. Change it to 'live' once a real page exists.
 *
 * Text here describes what each feature WILL do. Keep it honest: do not
 * describe capabilities that have not been built.
 */

const FEATURES = {
    counsellor: {
        title: 'AI Career Counsellor',
        icon: '🤖',
        status: 'live',
        page: 'ai-counsellor',
        summary: 'A guided conversation that asks one question at a time about your interests, strengths and goals, then explains suitable career options.',
        highlights: [
            'Questions adapt to your previous answers',
            'Career suggestions with reasons, required qualifications and entrance exams',
            'Recommendations are exploratory, not a diagnosis of your aptitude',
            'Save or print your report'
        ]
    },
    careers: {
        title: 'Explore Careers',
        icon: '💼',
        status: 'live',
        page: 'careers',
        summary: 'Search and compare career profiles, with qualifications, required skills, and official resources. Profiles are being added in batches.',
        highlights: [
            'Search by name, keyword, interest, category, stream or qualification',
            'Detailed profile for every career',
            'Compare up to three careers side by side',
            'Save favourites'
        ]
    },
    colleges: {
        title: 'Find Your College',
        icon: '🏫',
        status: 'live',
        page: 'colleges',
        summary: 'Search thousands of colleges by name, state and stream, with fees and ratings as stated in the dataset.',
        highlights: [
            'Search by name, filter by state and stream',
            'Matches for your profile, with the reasons for each match',
            'Compare up to three colleges side by side',
            'Shows "Information not available" where the dataset has no value'
        ]
    },
    exams: {
        title: 'Exams & Opportunities',
        icon: '📝',
        status: 'live',
        page: 'exams',
        summary: 'Browse 90+ entrance, recruitment, certification and language exams. Eligibility and official links are added once verified.',
        highlights: [
            'Search by name or subject, and filter by section, type and region',
            'Says clearly which details are missing from the dataset',
            'General preparation checklist you can tick off',
            'Save exams to your favourites'
        ]
    },
    roadmap: {
        title: 'My Career Roadmap',
        icon: '🗺️',
        status: 'live',
        page: 'roadmap',
        summary: 'Pick a career to see its possible pathways, from school to the first job, with milestones you can tick off.',
        highlights: [
            'Several pathways for each career, not one compulsory route',
            'Tick off milestones; progress is saved in this browser',
            'Links to exam pages where the names match',
            'Print or save the roadmap as PDF'
        ]
    },
    saved: {
        title: 'Saved Items',
        icon: '🔖',
        status: 'planned',
        summary: 'All the careers, colleges, exams and roadmaps you have saved, in one place.',
        highlights: [
            'Favourites from every section',
            'Remove items at any time'
        ]
    },
    help: {
        title: 'Help & Feedback',
        icon: '❓',
        status: 'planned',
        summary: 'Answers to common questions about careers, colleges and exams, and a way to send feedback about the platform.',
        highlights: [
            'Frequently asked questions',
            'Send feedback about the platform'
        ]
    }
};

/** Link to a feature: its own page if it has one, otherwise its coming-soon page. */
function featureHref(key) {
    const f = FEATURES[key];
    if (!f) return 'dashboard.html';
    return f.page ? `${f.page}.html` : `coming-soon.html?feature=${key}`;
}
