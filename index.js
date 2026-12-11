/**
 * index.js - sign in / register page logic.
 * Depends on: auth.js, app.js
 */

document.addEventListener('DOMContentLoaded', () => {
    Nav.initPublic();

    // Already signed in? Go straight to the dashboard.
    if (Auth.currentUser()) {
        window.location.replace('dashboard.html');
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');

    // Tabs. Links such as landing.html?... "Get started" can open the register tab directly.
    const startTab = new URLSearchParams(location.search).get('tab') === 'register' ? 'register' : 'login';
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
            const isLogin = tab.dataset.tab === 'login';
            loginForm.classList.toggle('hidden', !isLogin);
            registerForm.classList.toggle('hidden', isLogin);
        });
    });

    if (startTab === 'register') {
        document.querySelector('.tab[data-tab="register"]').click();
    }

    document.getElementById('forgotBtn').addEventListener('click', () => {
        UI.toast('Password reset needs an email service. It is not available in demo mode.', 'info');
    });

    // ----- Sign in -----
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.clearErrors(loginForm);

        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const remember = document.getElementById('rememberMe').checked;

        let valid = true;
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            UI.setFieldError('loginEmail', 'Enter a valid email address.');
            valid = false;
        }
        if (!password) {
            UI.setFieldError('loginPassword', 'Enter your password.');
            valid = false;
        }
        if (!valid) return;

        UI.setBusy(loginBtn, true, 'Signing in...');
        try {
            await Auth.login(email, password, remember);
            UI.toast('Welcome back!', 'success');
            setTimeout(() => window.location.href = 'dashboard.html', 400);
        } catch (err) {
            UI.setFieldError('loginPassword', err.message);
            UI.setBusy(loginBtn, false);
        }
    });

    // ----- Register -----
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.clearErrors(registerForm);

        const get = id => document.getElementById(id).value.trim();
        const data = {
            name: get('regName'),
            email: get('regEmail'),
            password: document.getElementById('regPassword').value,
            qualification: get('regQualification'),
            stream: get('regStream'),
            state: get('regState'),
            language: get('regLanguage'),
            interests: get('regInterests').split(',').map(s => s.trim()).filter(Boolean),
            marks: get('regMarks')
        };

        let valid = true;
        if (data.name.length < 2) { UI.setFieldError('regName', 'Enter your full name.'); valid = false; }
        if (!/^\S+@\S+\.\S+$/.test(data.email)) { UI.setFieldError('regEmail', 'Enter a valid email address.'); valid = false; }
        if (data.password.length < 8) { UI.setFieldError('regPassword', 'Use at least 8 characters.'); valid = false; }
        if (!data.qualification) { UI.setFieldError('regQualification', 'Select your current class or qualification.'); valid = false; }
        if (!valid) return;

        UI.setBusy(registerBtn, true, 'Creating account...');
        try {
            await Auth.register(data);
            await Auth.login(data.email, data.password, true);
            UI.toast('Account created. Welcome to CareerPath AI!', 'success');
            setTimeout(() => window.location.href = 'dashboard.html', 400);
        } catch (err) {
            UI.setFieldError('regEmail', err.message);
            UI.setBusy(registerBtn, false);
        }
    });
});
