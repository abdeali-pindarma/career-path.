/**
 * college-details.js - full profile for one college record.
 * Depends on: auth.js, app.js, features.js, nav.js, college-data.js, favourites.js
 */

document.addEventListener('DOMContentLoaded', async() => {
            const id = new URLSearchParams(location.search).get('id');
            const user = Nav.init({
                requireAuth: true,
                title: 'College details',
                subtitle: 'Find Your College'
            });
            if (!user) return;

            const main = document.getElementById('pageMain');
            const esc = UI.escapeHtml;
            const NA = '<span class="na">Information not available</span>';

            function notFound(message) {
                main.innerHTML = `
            <div class="card empty-state">
                <h2>College not found</h2>
                <p class="muted">${esc(message)}</p>
                <a class="btn btn-primary" href="colleges.html">Back to Find Your College</a>
            </div>`;
            }

            if (!id) return notFound('No college was selected.');

            let rows;
            try {
                const res = await fetch('colleges.json');
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                rows = await res.json();
            } catch (err) {
                console.error('College load failed:', err);
                return notFound('College data could not be loaded. Check that the backend is running.');
            }

            const { records } = CollegeData.importRecords(rows);
            const rec = records.find(r => r.id === id);
            if (!rec) return notFound('The link may be out of date, or this college is not in the dataset.');

            document.title = `CareerPath AI - ${rec.name}`;
            const header = document.getElementById('headerMount');
            header.querySelector('.header-title h1').textContent = rec.name;
            header.querySelector('.header-title p').textContent = `${rec.state} · ${rec.stream}`;

            const money = n => (n == null ? NA : `₹${n.toLocaleString('en-IN')} <span class="muted small">(as stated)</span>`);
            const score = v => (v == null ?
                NA :
                `${v.toFixed(1)} / 10
           <div class="score-bar"><div class="track"><div class="fill" style="width:${Math.round(v * 10)}%"></div></div></div>`);

            const scoreRows = Object.keys(CollegeData.SCORE_LABELS).map(k => `
        <dt>${esc(CollegeData.SCORE_LABELS[k])}</dt>
        <dd>${score(rec.scores[k])}</dd>`).join('');

            // Only the optional fields this record actually has are listed under "Other details".
            // Fields the dataset does not contain at all are listed as "not in this dataset".
            const extraKeys = Object.keys(CollegeData.LABELS);
            const extraRows = extraKeys.map(k => `
        <dt>${esc(CollegeData.LABELS[k])}</dt>
        <dd>${rec.extra[k] ? esc(rec.extra[k]) : NA}</dd>`).join('');


            main.innerHTML = `
        <div class="detail-grid">
            <section class="card wide">
                <div class="hero-top">
                    <div>
                        <span class="cat">${esc(rec.stream)}</span>
                        <h2 style="font-size:1.5rem;margin:0.3rem 0">${esc(rec.name)}</h2>
                        <p class="muted" style="margin:0">${esc(rec.state)}</p>
                    </div>
                    <button class="btn btn-primary" id="favBtn" type="button"></button>
                </div>
                ${rec.ambiguous
                    ? `<p class="flag" style="margin-top:0.9rem">Another record in the dataset has the same name, state and stream but different values. The values shown here may not match the official source. Check the college's official website before relying on them.</p>`
                    : ''}
            </section>

            <section class="card">
                <h2>Fees</h2>
                <dl class="kv">
                    <dt>Undergraduate</dt><dd>${money(rec.ugFee)}</dd>
                    <dt>Postgraduate</dt><dd>${money(rec.pgFee)}</dd>
                </dl>
                <p class="muted small" style="margin-top:0.8rem">The dataset does not say whether fees are annual or total for the course.</p>
            </section>

            <section class="card">
                <h2>Location and type</h2>
                <dl class="kv">
                    <dt>State</dt><dd>${esc(rec.state)}</dd>
                    <dt>Stream (course area)</dt><dd>${esc(rec.stream)}</dd>
                    <dt>District</dt><dd>${rec.extra.district ? esc(rec.extra.district) : NA}</dd>
                    <dt>City</dt><dd>${rec.extra.city ? esc(rec.extra.city) : NA}</dd>
                </dl>
            </section>

            <section class="card wide">
                <h2>Ratings</h2>
                <dl class="kv">${scoreRows}</dl>
                <p class="muted small" style="margin-top:0.8rem">Scores come from the dataset and are not independently verified.</p>
            </section>

            <section class="card wide">
                <h2>Admission and other details</h2>
                <dl class="kv">${extraRows}</dl>
                <p class="muted small" style="margin-top:0.8rem">
                    Fields without a value in the dataset show "Information not available". Admission rules and cut-offs are
                    not part of this dataset. Check the official website.
                </p>
            </section>

            <div class="wide">
                <a class="btn btn-ghost" href="colleges.html">Back to Find Your College</a>
            </div>
        </div>`;

    const favBtn = document.getElementById('favBtn');
    function paintFav() {
        const saved = Favourites.has('colleges', rec.id);
        favBtn.textContent = saved ? '★ Saved' : '☆ Save college';
        favBtn.setAttribute('aria-pressed', String(saved));
    }
    favBtn.addEventListener('click', () => {
        const nowSaved = Favourites.toggle('colleges', rec.id);
        paintFav();
        UI.toast(nowSaved ? 'Saved to your favourites.' : 'Removed from your favourites.', nowSaved ? 'success' : 'info');
    });
    paintFav();
});