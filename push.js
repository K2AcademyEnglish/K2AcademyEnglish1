/* ===================== 휴대폰 알림(푸시) — Firebase =====================
 * - 학생이 '로그인 유지'로 로그인했을 때만 학생 홈에 [🔔 알림 켜기] 줄을 보여 줍니다.
 * - 켜면 이 기기를 서버 '푸시구독' 시트에 등록하고, 하루 한 번 '아직 쓰는 기기'라고 다시 알립니다.
 * - 로그아웃하면 이 기기 등록을 지웁니다.
 * - 알림을 누르면 앱이 열리고 과제 화면 / 알림 창 / 포인트 창으로 갑니다(sw.js가 ?k2go= 로 전달).
 * - Firebase 프로그램은 알림을 켤 때·하루 한 번 확인할 때만 불러옵니다(첫 화면 속도에 영향 없음).
 * - 서버에 Firebase 설정이 없으면(getPushConfig가 null) 아무것도 보이지 않습니다.
 */
(function () {
  const FB_VER = '10.12.2';
  const CFG_KEY = 'k2_push_cfg', TOK_KEY = 'k2_push_tok', DISMISS_KEY = 'k2_push_dismiss';
  const offKey = uid => 'k2_push_off_' + uid;   // 학생이 알림 창에서 '끄기'를 눌렀는지(이 기기)
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () =>
    (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) ||
    window.navigator.standalone === true;
  const secure = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const supported = () => secure && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  const S = { uid: '', auth: null, cfg: undefined, busy: false, err: '', wait: false, pending: false };
  const $ = id => document.getElementById(id);
  const student = () => (typeof CURRENT_USER !== 'undefined' && CURRENT_USER && CURRENT_USER.id && CURRENT_USER.role !== 'manager') ? CURRENT_USER : null;
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(m, t || 'info'); };
  const esc = v => String(v == null ? '' : v).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]);
  // 실패 안내는 읽을 수 있게 닫을 때까지 떠 있는 창으로
  const box = m => { if (typeof showCustomAlert === 'function') showCustomAlert(m); else alert(m.replace(/<[^>]+>/g, ' ')); };
  // '로그인 유지'로 로그인했는지
  const kept = u => { const s = lsGet('k2_session'); return !!(s && s.keep && s.user && u && s.user.id === u.id); };

  function deviceName() {
    if (/iPhone/.test(ua)) return 'iPhone';
    if (isIOS) return 'iPad';
    if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? 'Android 폰' : 'Android 태블릿';
    if (/Windows/i.test(ua)) return 'Windows PC';
    if (/Macintosh/i.test(ua)) return 'Mac';
    return '기타';
  }

  /* ---------- 서버 설정 (하루 기억, 설정 없음은 10분만 기억) ---------- */
  function getConfig() {
    const c = lsGet(CFG_KEY);
    if (c && Date.now() - c.t < (c.v ? 864e5 : 6e5)) return Promise.resolve(c.v);
    if (typeof gsCall !== 'function') return Promise.resolve(null);
    return gsCall('getPushConfig', []).then(v => { lsSet(CFG_KEY, { t: Date.now(), v: v || null }); return v || null; })
      .catch(() => null);
  }

  /* ---------- Firebase로 이 기기의 알림 주소(토큰) 받기 ---------- */
  async function fbToken(cfg) {
    const base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
    const [fa, fm] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-messaging.js')]);
    const app = fa.getApps().length ? fa.getApp() : fa.initializeApp({
      apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, messagingSenderId: cfg.messagingSenderId, appId: cfg.appId
    });
    const reg = await navigator.serviceWorker.register('sw.js');
    if (!reg.active) await navigator.serviceWorker.ready;
    return fm.getToken(fm.getMessaging(app), { vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg });
  }

  // 허락된 상태면 등록/확인. force=true면 날짜와 상관없이 다시 등록.
  // 실패하면 S.err에 어느 단계에서 왜 실패했는지 남깁니다(화면 안내용).
  async function sync(force) {
    const u = student();
    S.err = '';
    if (!u) { S.err = '로그인 정보 없음'; return false; }
    if (!supported()) { S.err = '이 브라우저는 알림을 지원하지 않음'; return false; }
    if (Notification.permission !== 'granted') { S.err = '알림 허용 안 됨(' + Notification.permission + ')'; return false; }
    if (!kept(u)) { S.err = '로그인 유지가 꺼져 있음'; return false; }
    if (!force && lsGet(offKey(u.id))) { S.err = '학생이 알림을 끔'; return false; }
    if (S.busy) { S.err = '처리 중'; return false; }
    S.busy = true;
    let step = '설정 받기';
    try {
      const cfg = await getConfig();
      if (!cfg) { S.err = '서버에 알림 설정 없음'; return false; }
      const saved = lsGet(TOK_KEY);
      if (!force && saved && saved.uid === u.id && Date.now() - saved.t < 864e5) return true;
      step = 'Firebase 등록';
      const token = await fbToken(cfg);
      if (!token) { S.err = 'Firebase가 기기 주소를 주지 않음'; return false; }
      if (student() !== u) { S.err = '로그인이 바뀜'; return false; }
      step = '서버 저장';
      await gsCall('pushRegister', [u.id, token, deviceName()]);
      lsSet(TOK_KEY, { tok: token, uid: u.id, t: Date.now() });
      return true;
    } catch (e) {
      console.warn('push sync', e);
      S.err = step + ' 실패: ' + String((e && (e.code || e.message)) || e).replace(/^Error:\s*/, '').slice(0, 120);
      return false;
    } finally { S.busy = false; }
  }

  // 로그아웃 뒤에는 CURRENT_USER가 없으므로, 로그인 때 기억해 둔 인증으로 직접 보냅니다.
  function unregister(auth) {
    const saved = lsGet(TOK_KEY);
    lsSet(TOK_KEY, null);
    if (!saved || !auth || !auth.token || saved.uid !== auth.id || typeof GAS_WEB_APP_URL === 'undefined') return;
    try {
      fetch(GAS_WEB_APP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, keepalive: true,
        body: JSON.stringify({ func: 'pushUnregister', args: [auth.id, saved.tok], auth: auth }) }).catch(() => {});
    } catch (e) {}
  }

  /* ---------- 학생 홈의 [알림 켜기] 줄 ---------- */
  function bar() {
    let el = $('k2PushBar');
    if (el) return el;
    const home = $('npHomeCard');
    if (!home || !home.parentNode) return null;
    el = document.createElement('div');
    el.id = 'k2PushBar';
    el.className = 'k2-push-bar';
    el.hidden = true;
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button');
      if (!b) return;
      if (b.disabled || S.pending) return;
      if (b.dataset.push === 'on') { const u = student(); if (u) lsSet(offKey(u.id), null); enable(); }
      else if (b.dataset.push === 'x') { lsSet(DISMISS_KEY, Date.now()); render(); }
    });
    home.parentNode.insertBefore(el, home.nextSibling);
    return el;
  }
  function render() {
    const el = bar();
    if (!el) return;
    const u = student();
    const dismissed = Date.now() - Number(lsGet(DISMISS_KEY) || 0) < 14 * 864e5;
    let html = '';
    if (u && kept(u) && S.cfg && !dismissed && !lsGet(offKey(u.id))) {
      if (S.pending || S.busy) {
        html = '<span>🔔 알림을 켜는 중이에요. 잠시만 기다려 주세요.</span>' +
          '<button type="button" class="k2-push-on" disabled>⏳ 켜는 중</button>';
      } else if (supported() && Notification.permission === 'default') {
        html = '<span>🔔 새 과제·포인트 알림을 <b>휴대폰 알림</b>으로 받아 보세요.</span>' +
          '<button type="button" class="k2-push-on" data-push="on">알림 켜기</button>' +
          '<button type="button" class="k2-push-x" data-push="x" aria-label="2주 동안 숨기기">✕</button>';
      } else if (supported() && Notification.permission === 'granted' && S.err && !lsGet(TOK_KEY)) {
        // 허락은 했는데 등록이 실패한 경우: 다시 시도할 수 있게
        html = '<span>🔔 휴대폰 알림 등록이 아직 안 됐어요.</span>' +
          '<button type="button" class="k2-push-on" data-push="on">다시 시도</button>' +
          '<button type="button" class="k2-push-x" data-push="x" aria-label="2주 동안 숨기기">✕</button>';
      } else if (supported() && Notification.permission === 'denied') {
        html = '<span>🔕 휴대폰 알림이 꺼져 있어요.</span>' +
          '<button type="button" class="k2-push-on" data-push="on">켜는 방법</button>' +
          '<button type="button" class="k2-push-x" data-push="x" aria-label="2주 동안 숨기기">✕</button>';
      } else if (isIOS && !isStandalone()) {
        html = '<span>🔔 아이폰은 <b>홈 화면에 추가</b>한 앱에서 알림을 받을 수 있어요.</span>' +
          '<button type="button" class="k2-push-x" data-push="x" aria-label="2주 동안 숨기기">✕</button>';
      }
    }
    el.innerHTML = html;
    el.hidden = !html;
    updatePanel();
  }

  /* ---------- 알림 창(종 아이콘) 맨 위의 '휴대폰 알림 받기' 줄 ----------
   * 홈의 안내 줄을 ✕로 숨겨도 여기서 언제든 켜고 끌 수 있습니다. notice-points.js가 알림 탭을 그릴 때 넣습니다. */
  function panelState() {
    const u = student();
    if (!u || S.cfg === null) return null;   // 서버에 설정이 없으면 줄 자체를 숨김
    const tok = lsGet(TOK_KEY);
    if (!supported()) return isIOS && !isStandalone()
      ? { on: false, text: '아이폰은 <b>홈 화면에 추가</b>한 앱에서 받을 수 있어요.' }
      : { on: false, text: '이 브라우저에서는 휴대폰 알림을 받을 수 없어요.' };
    if (!kept(u)) return { on: false, text: '<b>로그인 유지</b>를 체크하고 로그인하면 받을 수 있어요.' };
    if (S.pending || S.busy) return { on: false, text: '알림을 켜는 중이에요. 잠시만 기다려 주세요.', btn: 'wait', label: '⏳ 켜는 중', disabled: true };
    if (Notification.permission === 'granted' && tok && tok.uid === u.id && !lsGet(offKey(u.id))) return { on: true, text: '새 과제·포인트·공지를 휴대폰 알림으로 받고 있어요.', diag: true, btn: 'off', label: '끄기' };
    if (Notification.permission === 'denied') return { on: false, text: '휴대폰 설정에서 알림이 막혀 있어요.', diag: true, btn: 'on', label: '켜는 방법' };
    return { on: false, text: '새 과제·포인트·공지를 휴대폰 알림으로 받을 수 있어요.', diag: true, btn: 'on', label: '켜기' };
  }
  function panelHTML() {
    const st = panelState();
    if (!st) return '';
    return '<div id="k2PushPanel" class="k2-push-panel' + (st.on ? ' on' : '') + '">' +
      '<div class="k2pp-text"><b>📱 휴대폰 알림 ' + (st.on ? '<span class="k2pp-on">켜짐</span>' : '<span class="k2pp-off">꺼짐</span>') + '</b><small>' + st.text + '</small>' +
      (st.diag ? '<small class="k2pp-diag">' + esc(diagText()) + '</small>' : '') + '</div>' +
      (st.btn ? '<button type="button" class="k2pp-btn ' + st.btn + '" data-pushp="' + st.btn + '"' + (st.disabled ? ' disabled' : '') + '>' + st.label + '</button>' : '') + '</div>';
  }
  function updatePanel() {
    const el = $('k2PushPanel');
    if (!el) return;
    const html = panelHTML();
    if (!html) { el.remove(); return; }
    el.outerHTML = html;
  }
  function turnOff() {
    const u = student();
    if (!u) return;
    lsSet(offKey(u.id), 1);
    unregister(S.auth);
    render();
    toast('휴대폰 알림을 껐어요. 앱 안의 알림(종 아이콘)은 그대로 볼 수 있어요.', 'info');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-pushp]');
    if (!b) return;
    if (b.disabled || S.pending) return;
    if (b.dataset.pushp === 'on') { const u = student(); if (u) lsSet(offKey(u.id), null); enable(); }
    else if (b.dataset.pushp === 'off') turnOff();
  });

  // 지금 어떤 브라우저로 열었는지(안내 문구용)
  const browserName = () => /SamsungBrowser/i.test(ua) ? '삼성 인터넷' : /EdgA|Edg\//.test(ua) ? '엣지'
    : /CriOS|Chrome/i.test(ua) ? '크롬' : isIOS ? '사파리' : '브라우저';
  const PERM_KO = { granted: '허용됨', denied: '차단됨', default: '아직 허용 안 함' };
  const diagText = () => '알림 권한: ' + (PERM_KO[supported() ? Notification.permission : ''] || '지원 안 함') +
    ' · ' + browserName() + (isStandalone() ? ' 앱' : ' 창') + ' · 알림파일 ' + (S.swVer || '확인 중');
  // 휴대폰이 쓰고 있는 sw.js 버전을 물어봅니다(예전 파일이면 답이 없음 → '예전 버전')
  function askSwVer() {
    if (!('serviceWorker' in navigator) || !secure) return;
    setTimeout(() => { if (!S.swVer) { S.swVer = '없음'; updatePanel(); } }, 5000);   // 서비스 워커가 아예 없을 때
    navigator.serviceWorker.ready.then(reg => {
      if (!reg.active) return;
      const ch = new MessageChannel();
      const t = setTimeout(() => { S.swVer = '예전 버전'; updatePanel(); }, 1500);
      ch.port1.onmessage = ev => { clearTimeout(t); S.swVer = String(ev.data || ''); updatePanel(); };
      reg.active.postMessage({ type: 'k2-sw-ver' }, [ch.port2]);
    }).catch(() => {});
  }
  askSwVer();

  // 처리 중에는 버튼을 '켜는 중'으로 바꾸고 다시 누르지 못하게 합니다.
  function setPending(v) { S.pending = !!v; render(); }

  // 허락을 받은 뒤 이 기기를 등록하고 결과를 알려 줍니다.
  function registerNow() {
    setPending(true);
    return sync(true).then(ok => {
      setPending(false);
      if (ok) toast('알림을 켰어요! 새 과제가 나오면 알려 드릴게요.', 'success');
      else box('알림 등록에 실패했어요.<br><small>' + esc(S.err) + '<br>' + esc(diagText()) + ' · ' + esc(deviceName()) + '<br>' + esc(ua.slice(0, 160)) + '</small><br>이 화면을 선생님께 보여 주세요.');
      return ok;
    });
  }
  const SETTINGS_HELP = () => '① 휴대폰 <b>설정 → 애플리케이션 → 케이투영어</b>(안 보이면 <b>' + browserName() + '</b>) → <b>알림</b>을 켜 주세요.' +
    '<br>② ' + (browserName() === '삼성 인터넷'
      ? '삼성 인터넷 <b>≡ → 설정 → 사이트 및 다운로드 → 알림</b>'
      : '크롬 <b>⋮ → 설정 → 사이트 설정 → 알림</b>') + '에서 이 사이트를 <b>허용</b>해 주세요.' +
    '<br>③ 그래도 안 되면 앱 말고 <b>' + browserName() + '</b>에서 <b>' + esc(location.origin + location.pathname) + '</b> 를 직접 열어 로그인 → 종 아이콘 → <b>[켜기]</b>를 눌러 주세요. 브라우저에서 한 번 허용하면 앱에도 적용됩니다.' +
    '<br><br>허용한 뒤 이 앱으로 돌아오면 <b>자동으로 등록</b>됩니다.<br><small>' + esc(diagText()) + '</small>';

  function enable() {
    if (!supported() || S.pending) return;   // 처리 중이면 무시(중복 누름 방지)
    // 이미 허락되어 있으면(휴대폰 설정에서 켠 경우 등) 바로 등록
    if (Notification.permission === 'granted') { registerNow(); return; }
    if (Notification.permission === 'denied') { S.wait = true; box('🔕 이 앱의 알림이 막혀 있어요.<br>' + SETTINGS_HELP()); return; }
    // 아이폰은 버튼을 누른 그 순간에 바로 물어봐야 하므로 다른 일보다 먼저 묻습니다.
    let p;
    try { p = Notification.requestPermission(); } catch (e) { p = null; }
    setPending(true);
    S.wait = true;   // 설정에서 켜고 돌아올 때 자동 등록
    // 일부 휴대폰은 허용 창이 뜨지 않고 답도 오지 않습니다 → 8초 뒤 안내(버튼도 다시 누를 수 있게)
    let answered = false;
    const timer = setTimeout(() => {
      if (answered) return;
      answered = true;
      setPending(false);
      if (Notification.permission === 'granted') { registerNow(); return; }
      box('알림 허용 창이 뜨지 않았어요.<br>' + SETTINGS_HELP());
    }, 8000);
    Promise.resolve(p).then(perm => {
      if (answered) { if ((perm || Notification.permission) === 'granted' && !lsGet(TOK_KEY)) registerNow(); return; }
      answered = true; clearTimeout(timer);
      setPending(false);
      perm = perm || Notification.permission;
      if (perm === 'granted') return registerNow();
      if (perm === 'denied') box('🔕 알림을 허용하지 않았어요.<br>' + SETTINGS_HELP());
      else box('알림 허용 창이 닫혔어요.<br>다시 <b>[켜기]</b>를 누르고 <b>허용</b>을 눌러 주세요.<br><br>창이 안 뜨면:<br>' + SETTINGS_HELP());
    }).catch(e => { answered = true; clearTimeout(timer); setPending(false); box('알림 허용 창을 열 수 없어요.<br><small>' + esc(String(e && e.message || e).slice(0, 120)) + '</small><br>' + SETTINGS_HELP()); });
  }

  // 설정에서 알림을 켜고 앱으로 돌아오면: 허락됐는지 다시 보고 자동 등록
  function recheck() {
    if (!S.wait || !student() || !supported()) return;
    if (Notification.permission === 'granted' && !lsGet(TOK_KEY)) { S.wait = false; registerNow(); }
    else render();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recheck(); });
  try {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'notifications' }).then(st => { st.onchange = recheck; }).catch(() => {});
    }
  } catch (e) {}

  /* ---------- 알림을 눌러 열린 경우: 해당 화면으로 ---------- */
  function go(where) {
    if (!where || !student()) return false;
    if (where === 'assignment' && typeof routeTo === 'function') routeTo('assignment');
    else if ((where === 'notices' || where === 'points') && window.NP && typeof NP.open === 'function') NP.open(where);
    else return false;
    return true;
  }
  function takeUrlGo() {
    const m = /[?&]k2go=([a-z]+)/.exec(location.search);
    if (!m) return;
    if (!student()) return;   // 로그인한 뒤 다시 시도
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) {}
    setTimeout(() => go(m[1]), 300);
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', e => {
      const d = e.data || {};
      // sw.js가 알림을 누를 때 '설치된 앱 창인지' 묻습니다 → 앱 창을 크롬 탭보다 먼저 엽니다.
      if (d.type === 'k2-ask-mode') { try { e.ports[0].postMessage({ standalone: isStandalone() }); } catch (err) {} return; }
      if (d.type === 'k2-push-open') go(d.go);
      // 앱을 보고 있을 때 알림이 오면 종 아이콘·포인트를 바로 새로 고침
      if ((d.type === 'k2-push' || d.type === 'k2-push-open') && window.NP && typeof NP.refresh === 'function') NP.refresh();
    });
  }

  /* ---------- 로그인 상태가 바뀔 때 (app-core.js refreshHeaderAuth가 부름) ---------- */
  function onAuthChange() {
    const u = student();
    const uid = u ? u.id : '';
    if (uid !== S.uid) {
      if (S.uid && S.auth) unregister(S.auth);   // 로그아웃·계정 전환
      S.uid = uid;
    }
    S.auth = (u && u.token) ? { id: u.id, token: u.token } : null;
    if (!u) { render(); return; }
    if (!kept(u) && lsGet(TOK_KEY)) unregister(S.auth);   // 로그인 유지를 끈 경우 이 기기 등록 해제
    takeUrlGo();
    getConfig().then(cfg => {
      S.cfg = cfg;
      if (student() !== u) return;
      render();
      if (cfg) sync(false).then(render);
    });
  }

  window.K2Push = { onAuthChange: onAuthChange, enable: enable, sync: sync, lastError: () => S.err, panelHTML: panelHTML, diag: () => diagText() };
})();
