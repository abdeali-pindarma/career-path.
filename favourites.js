/**
 * favourites.js - saved items per signed-in student, stored in this browser.
 * Shape: { careers: [ids], colleges: [ids], exams: [ids] }
 * Depends on: auth.js
 */

const Favourites = (() => {
    const TYPES = ['careers', 'colleges', 'exams'];

    function key() {
        const user = Auth.currentUser();
        return user ? `cp_favourites_${user.id}` : null;
    }

    function readAll() {
        const k = key();
        if (!k) return { careers: [], colleges: [], exams: [] };
        try {
            const data = JSON.parse(localStorage.getItem(k)) || {};
            return TYPES.reduce((acc, t) => {
                acc[t] = Array.isArray(data[t]) ? data[t] : [];
                return acc;
            }, {});
        } catch {
            return { careers: [], colleges: [], exams: [] };
        }
    }

    function writeAll(data) {
        const k = key();
        if (k) localStorage.setItem(k, JSON.stringify(data));
    }

    function list(type) {
        return readAll()[type] || [];
    }

    function has(type, id) {
        return list(type).includes(id);
    }

    /** Adds or removes the item. Returns true if it is now saved. */
    function toggle(type, id) {
        if (!TYPES.includes(type)) throw new Error(`Unknown favourite type: ${type}`);
        const data = readAll();
        const idx = data[type].indexOf(id);
        if (idx >= 0) {
            data[type].splice(idx, 1);
        } else {
            data[type].push(id);
        }
        writeAll(data);
        return idx < 0;
    }

    return { list, has, toggle };
})();
