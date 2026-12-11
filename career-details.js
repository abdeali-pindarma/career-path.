/**
 * career-details.js - full profile for one career.
 * Depends on: auth.js, app.js, features.js, nav.js, career-validator.js, favourites.js
 */

document.addEventListener('DOMContentLoaded', async() => {
            const id = new URLSearchParams(location.search).get('id');

            const user = Nav.init({
                requireAuth: true,
                title: 'Career details',
                subtitle: 'Explore Careers'
            });
            if (!user) return;

            const main = document.getElementById('pageMain');
            const esc = UI.escapeHtml;

            function notFound(message) {
                main.innerHTML = `
            <div class="card empty-state">
                <h2>Career not found</h2>
                <p class="muted">${esc(message)}</p>
                <a class="btn btn-primary" href="careers.html">Back to Explore Careers</a>
            </div>`;
            }

            if (!id) return notFound('No career was selected.');

            let raw;
            try {
                const res = await fetch('careers.json');
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                raw = await res.json();
            } catch (err) {
                console.error('Career load failed:', err);
                return notFound('Career data could not be loaded. Check that the backend is running.');
            }

            const result = CareerValidator.validate(raw);
            const career = result.records.find(c => c.id === id);
            if (!career) {
                const exists = raw.some(c => c && c.id === id);
                return notFound(exists ?
                    'This record has data problems and cannot be shown yet.' :
                    'The link may be out of date, or this career is not in the database yet.');
            }

            document.title = `CareerPath AI - ${career.name}`;
            document.getElementById('headerMount').querySelector('.header-title h1').textContent = career.name;
            document.getElementById('headerMount').querySelector('.header-title p').textContent = career.category;

            // Shows the list, or "Information not available" when empty.
            const section = (title, items) => `
        <section class="detail-section">
            <h3>${esc(title)}</h3>
            ${items && items.length
                ? `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`
                : '<p class="muted">Information not available</p>'}
        </section>`;

    const relatedHTML = (career.related_careers || [])
        .map(rid => result.records.find(c => c.id === rid))
        .filter(Boolean)
        .map(c => `<a class="chip chip-link" href="career-details.html?id=${encodeURIComponent(c.id)}">${esc(c.name)}</a>`)
        .join('');

    const resourcesHTML = (career.official_resources || []).map(res => {
        if (res.url) {
            return `<li><a href="${esc(res.url)}" target="_blank" rel="noopener noreferrer">${esc(res.label)}</a></li>`;
        }
        return `<li>${esc(res.label)} <span class="muted">(search or check this on the official website)</span></li>`;
    }).join('');

    const isReviewed = career.review_status === 'reviewed';
    const reviewNotice = isReviewed
        ? '<p class="pill live">Reviewed against official sources</p>'
        : `<div class="notice">
               <strong>Draft profile.</strong> The details on this page have not yet been checked against official
               sources. Confirm eligibility, exams and fees on the official websites before making decisions.
           </div>`;

    main.innerHTML = `
        <div class="detail-layout">
            <section class="card detail-hero">
                <div class="hero-top">
                    <div>
                        <span class="cat">${esc(career.category)}</span>
                        <h2>${esc(career.name)}</h2>
                        <div class="meta-row">
                            <span class="pill">${esc(career.entry_level)}</span>
                            <span class="pill">${esc(career.streams.join(' / '))}</span>
                            <span class="pill">${esc(career.industry)}</span>
                        </div>
                    </div>
                    <button class="btn btn-primary" id="favBtn" type="button"></button>
                </div>
                <p class="lead">${esc(career.description)}</p>
                ${reviewNotice}
            </section>

            <section class="card">
                <h2>Entry requirements</h2>
                ${section('Required qualifications', career.required_qualifications)}
                ${section('Relevant school subjects', career.school_subjects)}
                ${section('Entrance examinations', career.entrance_exams)}
            </section>

            <section class="card">
                <h2>Study pathways</h2>
                ${section('Undergraduate options', career.ug_options)}
                ${section('Postgraduate options', career.pg_options)}
                ${section('Higher education', career.higher_education)}
            </section>

            <section class="card">
                <h2>Skills and growth</h2>
                ${section('Skills to develop', career.skills)}
                ${section('Career progression', career.career_progression)}
                ${section('Employment sectors', career.employment_sectors)}
                ${section('Government job opportunities', career.government_jobs)}
            </section>

            <section class="card">
                <h2>Related careers</h2>
                ${relatedHTML
                    ? `<div class="chips">${relatedHTML}</div>`
                    : '<p class="muted">Information not available</p>'}
            </section>

            <section class="card">
                <h2>Official resources</h2>
                ${resourcesHTML
                    ? `<ul class="resource-list">${resourcesHTML}</ul>`
                    : '<p class="muted">Information not available</p>'}
            </section>

            <div class="detail-actions">
                <a class="btn btn-ghost" href="careers.html">Back to Explore Careers</a>
            </div>
        </div>`;

    // Favourite button
    const favBtn = document.getElementById('favBtn');
    function paintFav() {
        const saved = Favourites.has('careers', career.id);
        favBtn.textContent = saved ? '★ Saved' : '☆ Save career';
        favBtn.setAttribute('aria-pressed', String(saved));
    }
    favBtn.addEventListener('click', () => {
        const nowSaved = Favourites.toggle('careers', career.id);
        paintFav();
        UI.toast(nowSaved ? 'Saved to your favourites.' : 'Removed from your favourites.', nowSaved ? 'success' : 'info');
    });
    paintFav();
});