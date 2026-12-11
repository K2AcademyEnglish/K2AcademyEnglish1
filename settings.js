/* ===================== ⚙️ 설정 창 (머리줄 종 아이콘 옆) =====================
 * - 휴대폰 알림 켜기/끄기 (push.js의 알림 줄을 그대로 씀)
 * - 내 PIN 바꾸기 (학생만, 서버 changeMyPin)
 * - 이 기기에서 로그인 유지 켜기/끄기
 * - 앱 설치 (pwa.js의 설치 버튼을 그대로 씀)
 * - 앱 새로 고침: 휴대폰에 남은 예전 파일·알림 처리 파일을 지우고 새로 엽니다(로그인은 유지, 알림은 자동 다시 등록)
 * - 버전 정보
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(m, t || 'info'); };
  const me = () => (typeof CURRENT_USER !== 'undefined' && CURRENT_USER && CURRENT_USER.id) ? CURRENT_USER : null;
  const isStudent = () => { const u = me(); return !!(u && u.role !== 'manager'); };
  const isStandalone = () =>
    (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) ||
    window.navigator.standalone === true;
  const RESET_FLAG = 'k2_after_reset';

  function session() { try { return JSON.parse(localStorage.getItem('k2_session') || 'null'); } catch (e) { return null; } }
  function saveSession(s) { try { localStorage.setItem('k2_session', JSON.stringify(s)); } catch (e) {} }
  const keepOn = () => { const s = session(); return !!(s && s.keep); };

  // 화면 버전: index.html에 적힌 ?v= 값 중 가장 최근 값
  function pageVer() {
    let best = '';
    document.querySelectorAll('script[src*="?v="],link[href*="?v="]').forEach(el => {
      const m = /[?&]v=(\d{8}[a-z]?)/.exec(el.getAttribute('src') || el.getAttribute('href') || '');
      if (m && m[1] > best) best = m[1];
    });
    return best || '-';
  }

  /* ---------- 창 ---------- */
  function ensureOverlay() {
    let ov = $('k2SetOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'k2SetOverlay';
    ov.className = 'np-overlay k2set-overlay';
    ov.innerHTML = '<div class="np-modal k2set-modal" role="dialog" aria-label="설정">' +
      '<div class="np-modal-head"><span class="np-modal-title">⚙️ 설정</span><button type="button" class="np-close" data-k2set="close" aria-label="닫기">×</button></div>' +
      '<div class="np-modal-body" id="k2SetBody"></div></div>';
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    document.body.appendChild(ov);
    return ov;
  }
  function open() {
    if (!me()) return;
    ensureOverlay().classList.add('active');
    render();
  }
  function close() { const ov = $('k2SetOverlay'); if (ov) ov.classList.remove('active'); }

  function section(title, inner) {
    return '<section class="k2set-sec"><h4>' + title + '</h4>' + inner + '</section>';
  }
  function render() {
    const body = $('k2SetBody');
    const u = me();
    if (!body || !u) return;
    let h = '';

    // 1) 휴대폰 알림 (학생만)
    if (isStudent() && window.K2Push && typeof K2Push.panelHTML === 'function') {
      const p = K2Push.panelHTML();
      if (p) h += section('🔔 휴대폰 알림', p);
    }

    // 2) 내 정보 · PIN 바꾸기
    let info = '<div class="k2set-row"><span>이름</span><b>' + esc(u.name || '') + '</b></div>' +
      '<div class="k2set-row"><span>ID</span><b>' + esc(u.id) + '</b></div>';
    if (isStudent()) {
      info += '<details class="k2set-pin"><summary>🔐 PIN 바꾸기</summary>' +
        '<input type="password" id="k2SetOldPin" inputmode="numeric" maxlength="6" autocomplete="current-password" placeholder="지금 PIN">' +
        '<input type="password" id="k2SetNewPin" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="새 PIN (숫자 4~6자리)">' +
        '<input type="password" id="k2SetNewPin2" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="새 PIN 한 번 더">' +
        '<button type="button" class="k2set-btn primary" data-k2set="pin">PIN 바꾸기</button>' +
        '<p class="k2set-hint">지금 PIN을 잊었으면 선생님께 초기화해 달라고 말씀하세요.</p></details>';
    }
    h += section('👤 내 정보', info);

    // 2-1) 등원 전 과제 알림 (관리자)
    if (!isStudent()) h += section('⏰ 등원 전 과제 알림', remindHTML());
    // 2-2) Firestore 사용량 (관리자)
    if (!isStudent()) h += section('🔥 Firestore 사용량', fsUsageHTML());

    // 3) 로그인 유지
    const on = keepOn();
    h += section('🔑 로그인 유지',
      '<div class="k2set-row"><span>' + (on ? '이 기기에서 <b>7일 동안</b> 로그인이 유지돼요.' : '30분 동안 쓰지 않으면 로그아웃돼요.') + '</span>' +
      '<button type="button" class="k2set-btn' + (on ? '' : ' primary') + '" data-k2set="keep">' + (on ? '끄기' : '켜기') + '</button></div>' +
      '<p class="k2set-hint">' + (isStudent() ? '휴대폰 알림은 로그인 유지가 켜져 있을 때만 와요. ' : '') + '여러 사람이 같이 쓰는 기기에서는 꺼 두세요.</p>');

    // 4) 앱
    let app = '';
    if (isStandalone()) app += '<div class="k2set-row"><span>📱 설치된 앱으로 쓰고 있어요.</span></div>';
    else app += '<div class="k2set-row"><span>홈 화면에 앱으로 설치하면 주소창 없이 쓸 수 있어요.</span>' +
      '<button type="button" class="k2set-btn k2-install-btn primary">📲 설치</button></div>';
    app += '<div class="k2set-row"><span>화면이 이상하거나 업데이트가 안 보이면</span>' +
      '<button type="button" class="k2set-btn" data-k2set="reset">🔄 앱 새로 고침</button></div>' +
      '<p class="k2set-hint">휴대폰에 저장된 예전 파일을 지우고 새로 엽니다. 로그인은 그대로이고, 휴대폰 알림은 자동으로 다시 등록돼요.</p>';
    h += section('📲 앱', app);

    // 5) 버전 (알림 권한·알림파일 버전은 위 알림 줄의 회색 글씨에 나옵니다)
    h += '<p class="k2set-ver">화면 버전 ' + esc(pageVer()) + '</p>';

    body.innerHTML = h;
    if (typeof window.k2InstallRefresh === 'function') window.k2InstallRefresh();
    // 설치 창을 띄울 수 없는 브라우저(이미 설치됨 등)면 설치 줄 숨김
    body.querySelectorAll('.k2-install-btn').forEach(b => { if (b.hidden) b.closest('.k2set-row').hidden = true; });
  }

  /* ---------- Firestore 사용량 (관리자): 지난 7일, 무료량 대비 ---------- */
  const F = { data: null, loading: false, err: '' };
  function loadFsUsage(refresh) {
    F.loading = true;
    gsCall('adminGetFsUsage', [auth(), !!refresh]).then(d => { F.data = d; F.err = ''; })
      .catch(e => { F.err = String((e && e.message) || e).replace(/^Error:\s*/, ''); })
      .then(() => { F.loading = false; render(); });
  }
  function fsUsageHTML() {
    if (!F.data && !F.loading && !F.err) loadFsUsage(false);
    const reload = '<button type="button" class="k2set-btn" data-k2set="fsusage"' + (F.loading ? ' disabled' : '') + '>' + (F.loading ? '불러오는 중…' : '🔄 새로') + '</button>';
    if (F.err) return '<div class="k2set-row"><span class="k2set-warn">' + esc(F.err) + '</span>' + reload + '</div>';
    const d = F.data;
    if (!d) return '<div class="k2set-row"><span>불러오는 중…</span></div>';
    if (d.err) {
      const help = d.hint === 'api'
        ? 'Google Cloud 콘솔에서 <b>Cloud Monitoring API</b>를 <b>사용</b>으로 켜 주세요.'
        : d.hint === 'role'
          ? 'Google Cloud 콘솔 → IAM에서 Firebase 서비스 계정(firebase-adminsdk…)에 <b>Monitoring 뷰어</b> 역할을 추가해 주세요.'
          : '';
      return '<div class="k2set-row"><span class="k2set-warn">' + esc(d.err) + (help ? '<br>' + help : '') + '</span>' + reload + '</div>' +
        (d.detail ? '<details class="k2set-pin"><summary>자세한 오류 내용</summary><p class="k2set-hint" style="word-break:break-all">' + esc(d.detail) + '</p></details>' : '');
    }
    const fr = d.free || { r: 50000, w: 20000, d: 20000 };
    const cell = (v, max) => {
      const pct = Math.min(100, Math.round(v / max * 100));
      const col = pct >= 80 ? '#dc2626' : pct >= 50 ? '#d97706' : '#16a34a';
      return '<td><b>' + Number(v).toLocaleString() + '</b> <small>(' + pct + '%)</small>' +
        '<div class="k2set-bar"><i style="width:' + Math.max(pct, v ? 2 : 0) + '%;background:' + col + '"></i></div></td>';
    };
    const today = d.days[0] || { r: 0, w: 0, d: 0 };
    let h = '<div class="k2set-row"><span>' + (d.on ? '✅ 켜짐 (FS_ON)' : '⚠️ 꺼짐 (FS_ON)') +
      ' · 오늘 읽기 <b>' + Number(today.r).toLocaleString() + '</b> / ' + fr.r.toLocaleString() + '</span>' + reload + '</div>';
    h += '<table class="k2set-tbl k2set-fs"><thead><tr><th>하루 시작</th><th>읽기</th><th>쓰기</th><th>삭제</th></tr></thead><tbody>' +
      d.days.map(x => '<tr' + (x.today ? ' class="on"' : '') + '><td>' + esc(x.from) + (x.today ? ' <small>(오늘)</small>' : '') + '</td>' +
        cell(x.r, fr.r) + cell(x.w, fr.w) + cell(x.d, fr.d) + '</tr>').join('') + '</tbody></table>';
    h += '<p class="k2set-hint">무료량: 하루 읽기 ' + fr.r.toLocaleString() + ' · 쓰기 ' + fr.w.toLocaleString() + ' · 삭제 ' + fr.d.toLocaleString() +
      '건. 무료량은 매일 한국 시간 오후 5시(여름엔 오후 4시)에 다시 채워져서 그 시각부터 하루로 묶었어요. ' +
      '수치는 몇 분 늦게 반영되고, 10분 동안 기억해 둡니다(' + esc(String(d.at || '').slice(5, 16)) + ' 기준).</p>';
    return h;
  }

  /* ---------- 등원 전 과제 알림 (관리자): 출석부 JSON 올리기 ---------- */
  const DOWS = ['월', '화', '수', '목', '금', '토', '일'];
  const R = { data: null, loading: false, err: '', open: false };
  const auth = () => { const u = me(); return { id: u ? u.id : '', token: u ? (u.token || '') : '' }; };
  function schedText(sc) {
    return Object.keys(sc || {}).map(Number).sort((a, b) => a - b)
      .map(d => DOWS[d] + ' ' + sc[d].in + (sc[d].out ? '~' + sc[d].out : '')).join(' · ');
  }
  function remindHTML() {
    if (!R.data && !R.loading && !R.err) loadRemind();
    let st;
    if (R.err) st = '<span class="k2set-warn">' + esc(R.err) + '</span>';
    else if (!R.data) st = '불러오는 중…';
    else if (!R.data.rows.length) st = '아직 시간표가 없어요. 출석부에서 내보낸 <b>출석부_데이터.json</b>을 올려 주세요.';
    else st = '학생 <b>' + R.data.rows.length + '명</b> 시간표 · ' + esc((R.data.updated || '').slice(0, 16)) + ' 올림<br>' +
      (R.data.on ? '✅ 켜짐: 등원 <b>' + R.data.before + '분 전</b>에 안 한 과제가 있으면 알림' : '⚠️ 예약 실행이 꺼져 있어요. 시간표를 다시 올리거나 편집기에서 remindSetup을 실행해 주세요.') +
      (R.data.last ? '<br><small>마지막으로 보낸 때: ' + esc(R.data.last) + '</small>' : '');
    let h = '<div class="k2set-row"><span>' + st + '</span></div>' +
      '<div class="k2set-row"><span class="k2set-hint" style="margin:0">시간표가 바뀌면 출석부에서 다시 내보내 올려 주세요.</span>' +
      '<label class="k2set-btn primary k2set-file">📂 JSON 올리기<input type="file" accept=".json,application/json" id="k2SetAttFile" hidden></label></div>';
    if (R.data && R.data.rows.length) {
      h += '<details class="k2set-pin"' + (R.open ? ' open' : '') + ' id="k2SetAttList"><summary>📋 학생별 등원 시간 보기</summary><table class="k2set-tbl"><tbody>' +
        R.data.rows.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(r =>
          '<tr><td>' + esc(r.name) + '</td><td>' + esc(schedText(r.sched)) + '</td></tr>').join('') + '</tbody></table></details>';
    }
    return h;
  }
  function loadRemind() {
    R.loading = true;
    gsCall('adminGetAttendSchedule', [auth()]).then(d => { R.data = d; R.err = ''; })
      .catch(e => { R.err = String((e && e.message) || e).replace(/^Error:\s*/, ''); })
      .then(() => { R.loading = false; render(); });
  }
  function uploadAttend(file) {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      let j;
      try { j = JSON.parse(String(rd.result || '')); } catch (e) { return toast('JSON 파일을 읽지 못했어요.', 'error'); }
      const st = j && j.students;
      if (!st || typeof st !== 'object') return toast('출석부 데이터 파일이 아니에요(students가 없음).', 'error');
      const list = Object.keys(st).map(k => st[k]).filter(s => s && s.active !== false && s.name)
        .map(s => ({ name: String(s.name).trim(), sched: s.sched || {} }));
      if (!list.length) return toast('활동 중인 학생이 없어요.', 'error');
      toast('시간표를 올리는 중…', 'info');
      gsCall('adminSaveAttendSchedule', [auth(), list]).then(res => {
        const miss = (res.unmatched || []).concat((res.dup || []).map(n => n + '(이름 겹침)'));
        let msg = '⏰ 등원 시간표를 저장했어요: <b>' + res.saved + '명</b>';
        if (miss.length) msg += '<br><br>사이트 학생과 이름이 안 맞아 빠진 학생:<br><b>' + miss.map(esc).join(', ') + '</b><br><small>사이트(학생관리)와 출석부의 이름을 똑같이 맞춘 뒤 다시 올려 주세요.</small>';
        if (res.noSched && res.noSched.length) msg += '<br><br>시간표가 비어 있는 학생: ' + res.noSched.map(esc).join(', ');
        if (res.trigger && res.trigger !== 'ok') msg += '<br><br>⚠️ ' + esc(res.trigger);
        if (typeof showCustomAlert === 'function') showCustomAlert(msg); else toast('시간표 ' + res.saved + '명 저장', 'success');
        R.data = null; R.err = ''; render();
      }).catch(e => toast(String((e && e.message) || e).replace(/^Error:\s*/, ''), 'error'));
    };
    rd.readAsText(file, 'utf-8');
  }
  document.addEventListener('change', e => {
    if (e.target && e.target.id === 'k2SetAttFile') { uploadAttend(e.target.files && e.target.files[0]); e.target.value = ''; }
  });
  document.addEventListener('toggle', e => { if (e.target && e.target.id === 'k2SetAttList') R.open = e.target.open; }, true);

  /* ---------- PIN 바꾸기 ---------- */
  function changePin(btn) {
    const u = me();
    if (!u || !isStudent()) return;
    const oldP = ($('k2SetOldPin').value || '').trim();
    const n1 = ($('k2SetNewPin').value || '').trim();
    const n2 = ($('k2SetNewPin2').value || '').trim();
    if (!oldP) return toast('지금 PIN을 입력해 주세요.', 'error');
    if (!/^\d{4,6}$/.test(n1)) return toast('새 PIN은 숫자 4~6자리로 정해 주세요.', 'error');
    if (n1 !== n2) return toast('새 PIN 두 번이 서로 달라요.', 'error');
    if (n1 === oldP) return toast('지금 PIN과 새 PIN이 같아요.', 'error');
    btn.disabled = true; btn.textContent = '바꾸는 중…';
    gsCall('changeMyPin', [u.id, oldP, n1]).then(res => {
      if (!res || !res.token) throw new Error('응답이 올바르지 않습니다.');
      // 새 인증값으로 이 기기 로그인 유지
      if (CURRENT_USER && CURRENT_USER.id === u.id) CURRENT_USER.token = res.token;
      const s = session();
      if (s && s.user && s.user.id === u.id) { s.user.token = res.token; saveSession(s); }
      if (window.K2Push && typeof K2Push.onAuthChange === 'function') K2Push.onAuthChange();
      ['k2SetOldPin', 'k2SetNewPin', 'k2SetNewPin2'].forEach(id => { const el = $(id); if (el) el.value = ''; });
      if (typeof showCustomAlert === 'function') showCustomAlert('🔐 PIN을 바꿨어요.<br>다음 로그인부터 <b>새 PIN</b>을 입력하세요.<br><small>다른 기기에서는 다시 로그인해야 해요.</small>');
      else toast('PIN을 바꿨어요.', 'success');
      render();
    }).catch(e => {
      toast(String((e && e.message) || e).replace(/^Error:\s*/, ''), 'error');
      btn.disabled = false; btn.textContent = 'PIN 바꾸기';
    });
  }

  /* ---------- 로그인 유지 ---------- */
  function toggleKeep() {
    const s = session();
    const u = me();
    if (!s || !s.user || !u || s.user.id !== u.id) return toast('로그인 정보를 찾을 수 없어요. 다시 로그인해 주세요.', 'error');
    s.keep = !s.keep;
    s.expiry = Date.now() + (s.keep ? 7 * 24 * 3600 * 1000 : 30 * 60 * 1000);
    saveSession(s);
    try { localStorage.setItem('k2_keep_login', s.keep ? '1' : ''); } catch (e) {}
    const chk = $('keepLoginChk'); if (chk) chk.checked = s.keep;
    if (window.K2Push && typeof K2Push.onAuthChange === 'function') K2Push.onAuthChange();
    toast(s.keep ? '이 기기에서 로그인을 7일 동안 유지해요.' : '로그인 유지를 껐어요.' + (isStudent() ? ' 휴대폰 알림도 오지 않아요.' : ''), 'info');
    render();
  }

  /* ---------- 앱 새로 고침 ---------- */
  async function hardReset(btn) {
    const go = async () => {
      if (btn) { btn.disabled = true; btn.textContent = '새로 고치는 중…'; }
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map(r => r.unregister().catch(() => {})));
        }
        if (window.caches && caches.keys) {
          const keys = await caches.keys();
          await Promise.all(keys.map(k => caches.delete(k).catch(() => {})));
        }
        try { indexedDB.deleteDatabase('firebase-messaging-database'); } catch (e) {}
        ['k2_push_cfg', 'k2_push_tok'].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
        try { localStorage.setItem(RESET_FLAG, String(Date.now())); } catch (e) {}
      } catch (e) { console.warn('reset', e); }
      location.replace(location.pathname + '?r=' + Date.now());
    };
    if (typeof showCustomConfirm === 'function') showCustomConfirm('앱을 새로 고칠까요?<br><small>저장된 예전 파일을 지우고 다시 엽니다. 로그인과 기록은 그대로예요.</small>', go);
    else if (confirm('앱을 새로 고칠까요?')) go();
  }
  // 새로 고침 뒤: 주소의 ?r= 지우고 안내
  (function afterReset() {
    let t = 0;
    try { t = Number(localStorage.getItem(RESET_FLAG) || 0); localStorage.removeItem(RESET_FLAG); } catch (e) {}
    if (/[?&]r=\d+/.test(location.search) && window.history && history.replaceState) {
      const q = location.search.replace(/([?&])r=\d+&?/, '$1').replace(/[?&]$/, '');
      history.replaceState(null, '', location.pathname + q + location.hash);
    }
    if (t && Date.now() - t < 60000) setTimeout(() => toast('앱을 새로 고쳤어요.', 'success'), 800);
  })();

  /* ---------- 버튼 ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-k2set]');
    if (!b) return;
    const a = b.getAttribute('data-k2set');
    if (a === 'open') open();
    else if (a === 'close') close();
    else if (a === 'pin') changePin(b);
    else if (a === 'keep') toggleKeep();
    else if (a === 'reset') hardReset(b);
    else if (a === 'fsusage') { if (!F.loading) { loadFsUsage(true); render(); } }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { const ov = $('k2SetOverlay'); if (ov && ov.classList.contains('active')) close(); }
    if (e.key === 'Enter' && e.target && e.target.id === 'k2SetNewPin2') { const b = document.querySelector('[data-k2set="pin"]'); if (b && !b.disabled) changePin(b); }
  });

  // 로그인/로그아웃 때 (app-core.js refreshHeaderAuth가 부름)
  function onAuthChange() {
    R.data = null; R.err = ''; R.loading = false;
    const btn = $('btnSettings');
    if (btn) btn.style.display = me() ? 'inline-flex' : 'none';
    if (!me()) close();
  }

  window.K2Settings = { open: open, close: close, render: render, onAuthChange: onAuthChange };
})();
