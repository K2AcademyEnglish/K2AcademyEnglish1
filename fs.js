/* 케이투학원 영어 - [속도] Firestore 읽기용 복사본 (1단계: 과제 OMR)
 * 원본은 구글 시트. 서버(Code.gs)가 학생이 자주 읽는 것을 Firestore에 복사해 두고, 화면은 그것을 바로 읽습니다.
 * - 라이브러리 없이 REST로 읽습니다(가볍게).
 * - 읽기 표: 서버 getFsToken → Firebase에서 1시간짜리 표(idToken)로 바꿈 → 시간이 지나면 refreshToken으로 새로 받음.
 * - 무엇이든 실패하면 null을 돌려주고, 화면은 예전처럼 Apps Script로 받습니다.
 * - 서버에서 꺼져 있으면(FS_ON 없음) 1시간 동안 다시 묻지 않습니다.
 */
(function () {
  const KEY = 'k2_fs_auth';
  const TIMEOUT = 3000;
  let authP = null;

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const save = v => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) {} };
  // CURRENT_USER는 app-core.js의 let 변수라 window에 붙어 있지 않습니다. 이름으로 직접 읽습니다.
  const cur = () => (typeof CURRENT_USER !== 'undefined' ? CURRENT_USER : null);
  const student = () => { const u = cur(); return u && u.id && u.role === 'student' ? u : null; };

  function fetchT(url, opts) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), TIMEOUT) : null;
    return fetch(url, Object.assign({}, opts, ctl ? { signal: ctl.signal } : {}))
      .finally(() => { if (timer) clearTimeout(timer); });
  }

  async function exchange(r, uid) {
    const res = await fetchT('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=' + encodeURIComponent(r.apiKey), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: r.token, returnSecureToken: true })
    });
    if (!res.ok) throw new Error('fs sign-in ' + res.status);
    const j = await res.json();
    return { uid, sid: r.sid, pid: r.projectId, key: r.apiKey, idt: j.idToken, rt: j.refreshToken, exp: Date.now() + (Number(j.expiresIn) || 3600) * 1000 };
  }
  async function refresh(a) {
    const res = await fetchT('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(a.key), {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.rt)
    });
    if (!res.ok) throw new Error('fs refresh ' + res.status);
    const j = await res.json();
    return Object.assign({}, a, { idt: j.id_token, rt: j.refresh_token || a.rt, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 });
  }

  // 지금 학생의 읽기 표. 없거나 꺼져 있으면 null.
  function auth() {
    const u = student();
    if (!u) return Promise.resolve(null);
    if (authP) return authP;
    authP = (async () => {
      let a = load();
      if (a && a.uid !== u.id) { a = null; save(null); }
      if (a && a.off) { if (Date.now() - a.off < 3600e3) return null; a = null; }
      if (a && a.idt && a.exp - Date.now() > 120e3) return a;
      if (a && a.rt) {
        try { a = await refresh(a); save(a); return a; } catch (e) { a = null; }
      }
      if (typeof gsCall !== 'function') return null;
      const r = await gsCall('getFsToken', [u]).catch(() => null);
      if (cur() !== u) return null;
      if (!r || !r.token) { save({ uid: u.id, off: Date.now() }); return null; }
      // 표 바꾸기가 실패하면(Firebase Authentication 미설정 등) 1시간 동안 다시 시도하지 않습니다.
      try { a = await exchange(r, u.id); } catch (e) { if (cur() === u) save({ uid: u.id, off: Date.now() }); return null; }
      if (cur() !== u) return null;
      save(a);
      return a;
    })().catch(() => null).finally(() => { authP = null; });
    return authP;
  }

  // 바로 쓸 수 있는 표가 있는지(없으면 서버에 표를 받으러 가야 해서 느림)
  function ready(u) {
    const a = load();
    return !!(a && a.uid === u.id && !a.off && (a.rt || (a.idt && a.exp - Date.now() > 120e3)));
  }
  // 문서 하나 읽기 → { d: 내용(JSON), h: 표식 } 또는 null
  // 표가 아직 없으면 기다리지 않고 null(뒤에서 표를 받아 둠) — 화면은 예전 방식으로 받습니다.
  async function getDoc(path) {
    const u = student();
    if (!u) return null;
    if (!ready(u)) { auth(); return null; }
    const a = await auth();
    if (!a || !u || a.uid !== u.id) return null;
    try {
      const url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(a.pid) + '/databases/(default)/documents/k2s/' + encodeURIComponent(a.sid) + '/' + path;
      const res = await fetchT(url, { headers: { Authorization: 'Bearer ' + a.idt } });
      if (res.status === 401 || res.status === 403) { save(Object.assign({}, a, { exp: 0 })); return null; }
      if (!res.ok) return null;
      const j = await res.json();
      const f = (j && j.fields) || {};
      if (!f.j || typeof f.j.stringValue !== 'string') return null;
      if (cur() !== u) return null;
      return { d: JSON.parse(f.j.stringValue), h: (f.h && f.h.stringValue) || '' };
    } catch (e) { return null; }
  }

  window.K2FS = {
    // 과제 OMR 복사본 (없으면 null)
    omr(assignmentId) {
      const id = String(assignmentId || '');
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(id) || !student()) return Promise.resolve(null);
      return getDoc('omr/' + id).then(r => (r && r.d && Array.isArray(r.d.qs) && r.d.qs.length && r.d.history) ? r : null);
    },
    // 로그인 직후 미리 표를 받아 둡니다(첫 OMR을 열 때 기다리지 않도록).
    warm() { if (student()) auth(); },
    clear() { save(null); }
  };
})();
