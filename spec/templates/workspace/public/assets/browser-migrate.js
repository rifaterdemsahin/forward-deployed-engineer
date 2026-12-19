// UX-25 (spec §16.10): retire browser-only copies. A page reads an old localStorage value once with
// DuetMigrate.take(key, fallback), pushes it to the server only when the server has nothing yet, then calls
// DuetMigrate.drop(key). After that the server is the only copy, so two browsers can never disagree.
(function () {
  const ls = () => { try { return window.localStorage; } catch (e) { return null; } };
  window.DuetMigrate = {
    take(key, fallback) {
      const s = ls(); if (!s) return fallback;
      const raw = s.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      try { return JSON.parse(raw); } catch (e) { return raw; }
    },
    has(key) { const s = ls(); return !!(s && s.getItem(key) !== null); },
    drop(...keys) { const s = ls(); if (s) keys.forEach((k) => { try { s.removeItem(k); } catch (e) {} }); },
  };
})();
