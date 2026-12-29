/* 케이투학원 영어 - [속도] Firestore 읽기용 복사본 (1단계: 과제 OMR · 2단계: 문제은행 문항)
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
  // 문항 복사본(qb/…)을 읽을 수 있는 사람: 학생 + 선생님(관리자). 과제 OMR(k2s/…)은 학생만.
  const reader = () => { const u = cur(); return u && u.id && (u.role === 'student' || u.role === 'manager') ? u : null; };

  function fetchT(url, opts) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), TIMEOUT) : null;
    return fetch(url, Object.assign({}, opts, ctl ? { signal: ctl.signal } : {}))
      .finally(() => { if (timer) clearTimeout(timer); });
  }

  async function exchange(r, uid, role) {
    const res = await fetchT('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=' + encodeURIComponent(r.apiKey), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: r.token, returnSecureToken: true })
    });
    if (!res.ok) throw new Error('fs sign-in ' + res.status);
    const j = await res.json();
    return { uid, role, sid: r.sid, pid: r.projectId, key: r.apiKey, idt: j.idToken, rt: j.refreshToken, exp: Date.now() + (Number(j.expiresIn) || 3600) * 1000 };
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

  // 저장해 둔 표가 이 사람 것인지 (예전에 저장한 것은 role이 없고 학생 것)
  const mine = (a, u) => !!a && a.uid === u.id && (a.role || 'student') === u.role;
  // 지금 로그인한 사람(학생·선생님)의 읽기 표. 없거나 꺼져 있으면 null.
  function auth() {
    const u = reader();
    if (!u) return Promise.resolve(null);
    if (authP) return authP;
    authP = (async () => {
      let a = load();
      if (a && !mine(a, u)) { a = null; save(null); }
      if (a && a.off) { if (Date.now() - a.off < 3600e3) return null; a = null; }
      if (a && a.idt && a.exp - Date.now() > 120e3) return a;
      if (a && a.rt) {
        try { a = await refresh(a); save(a); return a; } catch (e) { a = null; }
      }
      if (typeof gsCall !== 'function') return null;
      // 선생님은 문항 복사본만 읽는 표(getFsTokenAdmin)를 받습니다. 서버가 예전 버전이면 실패 → 1시간 뒤 다시.
      const r = await (u.role === 'manager' ? gsCall('getFsTokenAdmin', []) : gsCall('getFsToken', [u])).catch(() => null);
      if (cur() !== u) return null;
      if (!r || !r.token) { save({ uid: u.id, role: u.role, off: Date.now() }); return null; }
      // 표 바꾸기가 실패하면(Firebase Authentication 미설정 등) 1시간 동안 다시 시도하지 않습니다.
      try { a = await exchange(r, u.id, u.role); } catch (e) { if (cur() === u) save({ uid: u.id, role: u.role, off: Date.now() }); return null; }
      if (cur() !== u) return null;
      save(a);
      return a;
    })().catch(() => null).finally(() => { authP = null; });
    return authP;
  }

  // 바로 쓸 수 있는 표가 있는지(없으면 서버에 표를 받으러 가야 해서 느림)
  function ready(u) {
    const a = load();
    return !!(mine(a, u) && !a.off && (a.rt || (a.idt && a.exp - Date.now() > 120e3)));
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
      return { d: bindImg(JSON.parse(f.j.stringValue)), h: (f.h && f.h.stringValue) || '' };
    } catch (e) { return null; }
  }

  /* ---------- 문제은행 문항 (qb/{시트 16진수}) ----------
   * 한 번에(batchGet) 필요한 시트 문서와 qb/_ver를 읽습니다. 읽은 시트는 10분 동안 이 화면에 기억(읽기 횟수 줄이기).
   * 복사본이 없거나, 버전이 다르거나, 쓴 지 6시간이 넘으면 '채워 달라'(fill)고 알려 줍니다 → 서버가 새로 써 둠. */
  const QB_MEM = new Map();          // 시트 이름 → { at, v, t, big, cols }
  const REFILL_AT = new Map();       // 시트 이름 → 복사본을 새로 써 달라고 알린 시각
  const QB_MEM_MS = 10 * 60e3, QB_MAX_AGE = 6 * 3600e3;
  // 선생님은 문제은행에서 고친 문항을 바로 다시 보는 일이 많아 15초만 기억합니다(연속으로 누를 때만 묶임). 학생은 10분.
  const memMs = () => { const u = cur(); return u && u.role === 'manager' ? 15e3 : QB_MEM_MS; };
  let qbVer = { at: 0, v: '' }, qbOffAt = 0;
  const hex = s => Array.from(new TextEncoder().encode(String(s)), b => ('0' + b.toString(16)).slice(-2)).join('');
  const sheetOf = qid => { const m = String(qid).match(/^(.+)!([0-9]+)$/); return m ? { n: m[1], c: m[2] } : null; };
  async function qbRead(names, a) {
    const base = 'projects/' + a.pid + '/databases/(default)/documents/qb/';
    const needVer = Date.now() - qbVer.at > memMs();
    const docs = names.map(n => base + hex(n));
    if (needVer) docs.push(base + '_ver');
    const res = await fetchT('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(a.pid) + '/databases/(default)/documents:batchGet', {
      method: 'POST', headers: { Authorization: 'Bearer ' + a.idt, 'Content-Type': 'application/json' },
      body: JSON.stringify({ documents: docs })
    });
    if (res.status === 401) { save(Object.assign({}, a, { exp: 0 })); return false; }
    // 403 = 규칙에 qb 읽기가 아직 없음(콘솔에 게시 전) → 1시간 동안 문항은 서버로만
    if (res.status === 403) { qbOffAt = Date.now(); return false; }
    if (!res.ok) return false;
    const arr = await res.json();
    const byName = {};
    (arr || []).forEach(x => { if (x.found) byName[x.found.name] = x.found.fields || {}; });
    if (needVer) { const f = byName[base + '_ver']; qbVer = { at: Date.now(), v: (f && f.v && f.v.stringValue) || '' }; }
    names.forEach(n => {
      const f = byName[base + hex(n)];
      if (!f) { QB_MEM.set(n, { at: Date.now(), missing: true }); return; }
      let cols = null;
      if (f.j && typeof f.j.stringValue === 'string') { try { cols = JSON.parse(f.j.stringValue); } catch (e) { cols = null; } }
      QB_MEM.set(n, { at: Date.now(), v: (f.v && f.v.stringValue) || '', t: Number((f.t && f.t.integerValue) || 0), big: !!(f.big && f.big.booleanValue), cols });
    });
    return true;
  }
  const fresh = d => d && !d.missing && d.v === qbVer.v && Date.now() - d.t < QB_MAX_AGE;

  // 서버 응답(api-utils.js gsCall)과 똑같이 <image> 태그를 그 문항 ID로 묶습니다. 안 하면 도표 그림이 빠집니다.
  function bindImg(data) { try { attachQuestionImages(data); } catch (e) {} return data; }

  window.K2FS = {
    /* 문항 본문 → { got: Map(qid → 문항 복사본), fill: 서버에 '이 시트 복사본을 새로 써 달라'고 할지 }
     * 학생이 아니거나 표가 아직 없으면 got이 비어 있습니다(화면은 서버로 받음). */
    async questions(qids) {
      const got = new Map();
      const u = reader();
      if (!u || !ready(u) || typeof TextEncoder !== 'function') { if (u) auth(); return { got, fill: false }; }
      if (Date.now() - qbOffAt < 3600e3) return { got, fill: false };
      const ids = [...new Set((qids || []).map(String))];
      const names = [...new Set(ids.map(sheetOf).filter(Boolean).map(x => x.n))];
      if (!names.length) return { got, fill: false };
      try {
        const a = await auth();
        if (!a || a.uid !== u.id) return { got, fill: false };
        const need = names.filter(n => { const d = QB_MEM.get(n); return !d || Date.now() - d.at > memMs(); });
        if (need.length || Date.now() - qbVer.at > memMs()) { if (!(await qbRead(need, a))) return { got, fill: false }; }
        if (cur() !== u) return { got: new Map(), fill: false };
      } catch (e) { return { got, fill: false }; }
      let fill = false;
      ids.forEach(id => {
        const s = sheetOf(id), d = s && QB_MEM.get(s.n);
        if (!d || d.big) return;
        if (!fresh(d) || !d.cols) { fill = true; return; }
        const q = d.cols[s.c];
        if (q) got.set(id, bindImg(JSON.parse(JSON.stringify(q))));   // 화면이 고쳐도 기억한 것은 그대로
        else fill = true;
      });
      return { got, fill };
    },
    /* 없거나 오래된 시트 복사본을 새로 써 달라고 서버에 따로 알립니다. 화면은 기다리지 않습니다(문항 본문을 받은 뒤에 부름).
     * 같은 시트는 1분 안에 다시 부르지 않습니다. 실패해도 조용히(다음에 다시 알림). */
    refill(qids) {
      const now = Date.now();
      const ids = [...new Set((qids || []).map(String))].filter(id => { const s = sheetOf(id); return s && now - (REFILL_AT.get(s.n) || 0) > 60e3; });
      if (!ids.length || typeof gsCall !== 'function') return;
      ids.forEach(id => REFILL_AT.set(sheetOf(id).n, now));
      gsCall('fillQuestionCopies', [ids]).then(() => window.K2FS.forgetSheets(ids)).catch(() => {});
    },
    // 서버가 시트 복사본을 새로 썼을 것이므로 기억한 것을 버립니다(다음에 다시 읽음).
    forgetSheets(qids) { (qids || []).forEach(id => { const s = sheetOf(id); if (s) QB_MEM.delete(s.n); }); },
    // 과제 OMR 복사본 (없으면 null)
    omr(assignmentId) {
      const id = String(assignmentId || '');
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(id) || !student()) return Promise.resolve(null);
      return getDoc('omr/' + id).then(r => (r && r.d && Array.isArray(r.d.qs) && r.d.qs.length && r.d.history) ? r : null);
    },
    // 로그인 직후 미리 표를 받아 둡니다(첫 OMR을 열 때 기다리지 않도록).
    warm() { if (reader()) auth(); },
    clear() { save(null); }
  };
})();
