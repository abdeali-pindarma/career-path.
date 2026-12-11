/**
 * dashboard.js - personalised dashboard.
 * Depends on: auth.js, app.js, features.js, nav.js
 */

// "marks" is optional at sign-up, so it is not counted toward completeness.
const REQUIRED_FIELDS = ['name', 'qualification', 'stream', 'state', 'language', 'interests'];

document.addEventListener('DOMContentLoaded', () => {
    let user = Nav.init({
        requireAuth: true,
        title: 'Dashboard',
        subtitle: 'Your personal overview'
    });
    if (!user) return;

    const $ = id => document.getElementById(id);
    const esc = UI.escapeHtml;

    function completeness(u) {
        const filled = REQUIRED_FIELDS.filter(key => {
            const v = u[key];
            return Array.isArray(v) ? v.length > 0 : Boolean(v && String(v).trim());
        });
        return Math.round((filled.length / REQUIRED_FIELDS.length) * 100);
    }

    function renderQuickLinks() {
        const order = ['counsellor', 'careers', 'colleges', 'exams', 'roadmap'];
        $('quickGrid').innerHTML = order.map(key => {
            const f = FEATURES[key];
            const badge = f.status === 'planned' ? 'Coming soon' : 'Open';
            return `
                <a class="quick" href="${featureHref(key)}">
                    <div class="icon" aria-hidden="true">${f.icon}</div>
                    <div class="title">${esc(f.title)}</div>
                    <div class="note">${badge}</div>
                </a>`;
        }).join('');
    }

    function render() {
        const firstName = user.name.split(' ')[0];
        $('welcomeTitle').textContent = `Welcome, ${firstName}`;
        $('welcomeSub').textContent = 'Keep your profile up to date to get better guidance.';

        $('statLevel').textContent = user.qualification || '-';
        $('statStream').textContent = user.stream || 'Not set';
        $('statInterests').textContent = user.interests.length;

        const pct = completeness(user);
        $('statComplete').textContent = `${pct}%`;
        $('completeText').textContent = pct === 100
            ? 'Your profile is complete.'
            : 'Add the missing details to reach 100%.';
        $('completeFill').style.width = `${pct}%`;

        $('profileSummary').innerHTML = `
            <p><strong>Name:</strong> ${esc(user.name)}</p>
            <p><strong>Email:</strong> ${esc(user.email)}</p>
            <p><strong>Qualification:</strong> ${esc(user.qualification || 'Not set')}</p>
            <p><strong>Stream:</strong> ${esc(user.stream || 'Not set')}</p>
            <p><strong>State:</strong> ${esc(user.state || 'Not set')}</p>
            <p><strong>Language:</strong> ${esc(user.language || 'English')}</p>
            <p><strong>Recent marks:</strong> ${esc(user.marks || 'Not provided')}</p>`;

        $('interestChips').innerHTML = user.interests.length
            ? user.interests.map(i => `<span class="chip">${esc(i)}</span>`).join('')
            : '<span class="empty">No interests added yet. Edit your profile to add some.</span>';
    }

    // ----- Edit profile -----
    const profileModal = $('profileModal');
    const profileForm = $('profileForm');

    function openProfileModal() {
        $('editName').value = user.name;
        $('editQualification').value = user.qualification || 'Class 10';
        $('editStream').value = user.stream || 'Not decided yet';
        $('editState').value = user.state || '';
        $('editLanguage').value = user.language || 'English';
        $('editInterests').value = user.interests.join(', ');
        $('editMarks').value = user.marks || '';
        UI.clearErrors(profileForm);
        profileModal.classList.remove('hidden');
        $('editName').focus();
    }

    function closeProfileModal() {
        profileModal.classList.add('hidden');
    }

    $('editProfileBtn').addEventListener('click', openProfileModal);
    $('cancelEditBtn').addEventListener('click', closeProfileModal);
    profileModal.addEventListener('click', e => { if (e.target === profileModal) closeProfileModal(); });

    profileForm.addEventListener('submit', e => {
        e.preventDefault();
        UI.clearErrors(profileForm);

        const name = $('editName').value.trim();
        if (name.length < 2) {
            UI.setFieldError('editName', 'Enter your full name.');
            return;
        }

        try {
            user = Auth.updateProfile({
                name,
                qualification: $('editQualification').value,
                stream: $('editStream').value,
                state: $('editState').value.trim(),
                language: $('editLanguage').value,
                interests: $('editInterests').value.split(',').map(s => s.trim()).filter(Boolean),
                marks: $('editMarks').value.trim()
            });
            closeProfileModal();
            render();
            UI.toast('Profile saved.', 'success');
        } catch (err) {
            UI.toast(err.message, 'error');
        }
    });

    // ----- Delete account -----
    const deleteModal = $('deleteModal');
    $('deleteAccountBtn').addEventListener('click', () => deleteModal.classList.remove('hidden'));
    $('cancelDeleteBtn').addEventListener('click', () => deleteModal.classList.add('hidden'));
    $('confirmDeleteBtn').addEventListener('click', () => {
        Auth.deleteAccount();
        UI.toast('Your account has been deleted.', 'info');
        setTimeout(() => { window.location.href = 'index.html'; }, 600);
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            closeProfileModal();
            deleteModal.classList.add('hidden');
        }
    });

    // Sidebar "Edit Profile" link opens the modal directly.
    if (new URLSearchParams(location.search).get('edit') === '1') {
        history.replaceState(null, '', 'dashboard.html');
        openProfileModal();
    }

    renderQuickLinks();
    render();
});
