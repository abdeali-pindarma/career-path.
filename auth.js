/**
 * auth.js - DEMO AUTHENTICATION
 *
 * This module runs entirely in the browser. It is for demonstration only.
 * It is NOT secure authentication: anyone with access to the browser can read
 * the stored data. Real accounts need a backend auth service (see README).
 *
 * Passwords are hashed with SHA-256 before storage so they are never kept in
 * plaintext, but a client-side hash is still not a substitute for server-side auth.
 */

const Auth = (() => {
    const USERS_KEY = 'cp_demo_users';
    const SESSION_KEY = 'cp_demo_session';

    const readUsers = () => JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    const writeUsers = (users) => localStorage.setItem(USERS_KEY, JSON.stringify(users));

    async function hashPassword(password) {
        const data = new TextEncoder().encode(password);
        const digest = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(digest))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }

    function normaliseEmail(email) {
        return String(email || '').trim().toLowerCase();
    }

    /** Create an account. Throws an Error with a user-facing message on failure. */
    async function register(profile) {
        const email = normaliseEmail(profile.email);
        const users = readUsers();

        if (users.some(u => u.email === email)) {
            throw new Error('An account with this email already exists.');
        }

        const user = {
            id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
            name: profile.name.trim(),
            email,
            passwordHash: await hashPassword(profile.password),
            qualification: profile.qualification,
            stream: profile.stream,
            state: profile.state,
            language: profile.language,
            interests: profile.interests || [],
            marks: profile.marks || '',
            createdAt: new Date().toISOString()
        };

        users.push(user);
        writeUsers(users);
        return publicUser(user);
    }

    /** Sign in. remember=true keeps the session across browser restarts. */
    async function login(email, password, remember = false) {
        const normal = normaliseEmail(email);
        const user = readUsers().find(u => u.email === normal);
        const hash = await hashPassword(password);

        if (!user || user.passwordHash !== hash) {
            throw new Error('Incorrect email or password.');
        }

        const session = JSON.stringify({ userId: user.id });
        if (remember) {
            localStorage.setItem(SESSION_KEY, session);
            sessionStorage.removeItem(SESSION_KEY);
        } else {
            sessionStorage.setItem(SESSION_KEY, session);
            localStorage.removeItem(SESSION_KEY);
        }
        return publicUser(user);
    }

    function logout() {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
    }

    /** Returns the signed-in user (without password hash) or null. */
    function currentUser() {
        const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const { userId } = JSON.parse(raw);
        const user = readUsers().find(u => u.id === userId);
        return user ? publicUser(user) : null;
    }

    /** Update profile fields for the signed-in user. */
    function updateProfile(changes) {
        const session = currentUser();
        if (!session) throw new Error('You need to sign in first.');
        const users = readUsers();
        const idx = users.findIndex(u => u.id === session.id);
        const allowed = ['name', 'qualification', 'stream', 'state', 'language', 'interests', 'marks'];
        allowed.forEach(key => {
            if (key in changes) users[idx][key] = changes[key];
        });
        writeUsers(users);
        return publicUser(users[idx]);
    }

    /** Permanently delete the signed-in account and its data. */
    function deleteAccount() {
        const session = currentUser();
        if (!session) return;
        writeUsers(readUsers().filter(u => u.id !== session.id));
        logout();
    }

    function publicUser(user) {
        const { passwordHash, ...safe } = user;
        return safe;
    }

    return { register, login, logout, currentUser, updateProfile, deleteAccount };
})();
