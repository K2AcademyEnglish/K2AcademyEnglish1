/* ===================== 알림(공지) · 포인트 · 교환권 =====================
 * 이 파일 하나가 아래 화면을 모두 담당합니다.
 *  - 관리자 비밀번호 입력 창
 *  - 상단 🔔 종 아이콘과 알림함
 *  - 학생: 내 포인트, 교환권 신청
 *  - 관리자: 교환 신청 승인, 포인트 적립/차감, 공지 보내기, 보낸 공지
 * 서버 쪽 코드는 Code.gs 맨 아래 "5) 관리자 비밀번호 · 알림 · 포인트 · 교환권" 부분입니다.
 */
(function () {
  'use strict';

  // 자주 쓰는 값: 필요하면 여기만 고치면 됩니다.
  const QUICK_AMOUNTS = [5, 10, 20, 50, 100];
  const QUICK_REASONS = ['출석', '숙제 완료', '단어시험 통과', '수업 태도 우수', '과제 만점'];
  const DEFAULT_NOTICE_DAYS = 7;
  const REFRESH_MS = 3 * 60 * 1000; // 3분마다 새 알림 확인

  const S = {
    userKey: '', home: null, admin: null, scope: 'mine', tab: '',
    myPoints: null, sent: null, timer: null,
    sel: new Set(), nsel: new Set(), dupSel: new Set(), dupNotify: true, dup: null,
    form: { amount: '', reason: '' },
    notice: { target: 'managed', title: '', body: '', important: false, days: DEFAULT_NOTICE_DAYS },
    popupShown: new Set(), initTimer: null
  };

  /* ---------- 공지 미리 보관 ----------
   * 마지막으로 받은 공지·포인트를 이 기기에 저장해 두고, 다음 접속 때 서버 응답을 기다리지 않고 먼저 보여 줍니다.
   * (최신 내용은 바로 이어서 서버에서 다시 받아 바꿉니다)
   */
  const homeCacheKey = id => 'k2_np_home:' + id;
  function saveHomeCache() {
    const u = me();
    if (!u || isManager() || !S.home) return;
    try { localStorage.setItem(homeCacheKey(u.id), JSON.stringify(S.home)); } catch (e) {}
  }
  function loadHomeCache(id) {
    try { const v = JSON.parse(localStorage.getItem(homeCacheKey(id)) || 'null'); return v && Array.isArray(v.notices) ? v : null; } catch (e) { return null; }
  }
  function clearHomeCache(id) { try { localStorage.removeItem(homeCacheKey(id)); } catch (e) {} }

  // 로그인 응답에 같이 온 공지로 바로 화면을 채웁니다. (서버를 다시 부르지 않음)
  function prime(home) {
    const u = me();
    if (!u || isManager() || !home || !Array.isArray(home.notices)) return;
    if (S.initTimer) { clearTimeout(S.initTimer); S.initTimer = null; }
    S.home = home;
    saveHomeCache();
    setBadge(home.unread);
    renderHomeCard();
    showImportantPopup();
  }

  /* ---------- 공통 도구 ---------- */
  const esc = v => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const nl2br = v => esc(v).replace(/\n/g, '<br>');
  const $ = id => document.getElementById(id);
  const me = () => (typeof CURRENT_USER !== 'undefined' && CURRENT_USER && CURRENT_USER.id) ? CURRENT_USER : null;
  const isManager = () => { const u = me(); return !!u && u.role === 'manager'; };
  const auth = () => { const u = me(); return { id: u ? u.id : '', token: u ? (u.token || '') : '' }; };
  const fmtTime = t => { const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(String(t || '')); return m ? `${m[2]}/${m[3]} ${m[4]}:${m[5]}` : esc(t || ''); };
  const fmtPt = n => (n > 0 ? '+' : '') + Number(n || 0).toLocaleString() + 'pt';
  const num = n => Number(n || 0).toLocaleString();
  const toast = (msg, type) => { if (typeof showToast === 'function') showToast(esc(msg), type || 'info'); };
  const alertMsg = msg => { if (typeof showCustomAlert === 'function') showCustomAlert(esc(msg)); else alert(msg); };
  const loadingHTML = text => `<div class="np-empty">⏳ ${esc(text || '불러오는 중...')}</div>`;

  function call(fn, args) {
    return gsCall(fn, args).catch(err => {
      let m = String(err && err.message ? err.message : err).replace(/^Error:\s*/, '');
      if (typeof isMissingServerFunction === 'function' && isMissingServerFunction(m)) {
        m = '구글 스크립트(Code.gs)가 아직 새 버전으로 배포되지 않았습니다.';
      }
      throw new Error(m);
    });
  }
  // 버튼을 누른 뒤 서버 응답을 기다리는 동안 중복 클릭을 막습니다.
  function busy(btn, promise) {
    if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = '처리 중...'; }
    const done = () => { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = btn.dataset.label || btn.textContent; } };
    return promise.then(v => { done(); return v; }, e => { done(); alertMsg(e.message || String(e)); throw e; });
  }

  /* ---------- 작은 입력 창(비밀번호 / 반려 사유) ---------- */
  function dialog(opts) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'popup-overlay dark';
      overlay.innerHTML = `
        <div class="popup-box confirm np-dialog">
          <div class="np-dialog-title">${esc(opts.title)}</div>
          ${opts.desc ? `<div class="np-dialog-desc">${nl2br(opts.desc)}</div>` : ''}
          ${opts.error ? `<div class="np-dialog-error">${esc(opts.error)}</div>` : ''}
          ${opts.fields.map((f, i) => `<input class="np-input" data-i="${i}" type="${f.type || 'text'}" placeholder="${esc(f.placeholder || '')}" maxlength="${f.max || 100}"${f.mode ? ` inputmode="${esc(f.mode)}"` : ''} autocomplete="${f.type === 'password' ? 'current-password' : 'off'}">`).join('')}
          <div class="np-dialog-error" data-role="err" style="display:none;"></div>
          <div class="popup-btn-group" style="margin-top:14px;">
            <button type="button" class="popup-btn yes" data-role="yes">${esc(opts.okText || '확인')}</button>
            <button type="button" class="popup-btn no" data-role="no">취소</button>
          </div>
        </div>`;
      const inputs = Array.from(overlay.querySelectorAll('input'));
      const errEl = overlay.querySelector('[data-role="err"]');
      const close = val => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); resolve(val); };
      const submit = () => {
        const values = inputs.map(i => i.value);
        const problem = opts.validate ? opts.validate(values) : '';
        if (problem) { errEl.textContent = problem; errEl.style.display = 'block'; return; }
        close(values);
      };
      overlay.querySelector('[data-role="no"]').onclick = () => close(null);
      overlay.querySelector('[data-role="yes"]').onclick = submit;
      inputs.forEach((inp, i) => inp.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        if (i < inputs.length - 1) inputs[i + 1].focus(); else submit();
      }));
      document.body.appendChild(overlay);
      if (inputs[0]) setTimeout(() => inputs[0].focus(), 50);
    });
  }

  // 관리자 로그인 때 app-core.js에서 호출합니다. 취소하면 null.
  function askPassword(firstTime, errorMsg) {
    if (firstTime) {
      return dialog({
        title: '🔐 관리자 비밀번호 만들기',
        desc: '처음 로그인하셨습니다.\n앞으로 사용할 비밀번호를 정해 주십시오. (4자 이상)',
        error: errorMsg,
        okText: '등록',
        fields: [{ type: 'password', placeholder: '새 비밀번호' }, { type: 'password', placeholder: '한 번 더 입력' }],
        validate: v => {
          if (v[0].length < 4) return '비밀번호는 4자 이상이어야 합니다.';
          if (v[0] !== v[1]) return '두 칸의 비밀번호가 서로 다릅니다.';
          return '';
        }
      }).then(v => v ? v[0] : null);
    }
    return dialog({
      title: '🔐 관리자 비밀번호',
      desc: '관리자 계정입니다. 비밀번호를 입력하십시오.',
      error: errorMsg,
      okText: '로그인',
      fields: [{ type: 'password', placeholder: '비밀번호' }],
      validate: v => v[0] ? '' : '비밀번호를 입력하십시오.'
    }).then(v => v ? v[0] : null);
  }

  // 학생 로그인 때 app-core.js에서 호출합니다. 숫자 4~6자리 PIN. 취소하면 null.
  function askPin(firstTime, errorMsg) {
    const pinOk = v => /^\d{4,6}$/.test(v);
    const field = ph => ({ type: 'password', placeholder: ph, max: 6, mode: 'numeric' });
    if (firstTime) {
      return dialog({
        title: '🔐 내 PIN 만들기',
        desc: '처음 로그인했습니다.\n앞으로 로그인할 때 쓸 숫자 4~6자리를 정해 주세요.\n잊어버리면 선생님께 초기화해 달라고 말씀하세요.',
        error: errorMsg,
        okText: '등록',
        fields: [field('새 PIN (숫자 4~6자리)'), field('한 번 더 입력')],
        validate: v => {
          if (!pinOk(v[0])) return 'PIN은 숫자 4~6자리입니다.';
          if (v[0] !== v[1]) return '두 칸의 PIN이 서로 다릅니다.';
          return '';
        }
      }).then(v => v ? v[0] : null);
    }
    return dialog({
      title: '🔐 PIN 입력',
      desc: '내 PIN(숫자 4~6자리)을 입력하세요.',
      error: errorMsg,
      okText: '로그인',
      fields: [field('PIN')],
      validate: v => pinOk(v[0]) ? '' : 'PIN은 숫자 4~6자리입니다.'
    }).then(v => v ? v[0] : null);
  }

  /* ---------- 종 아이콘 / 홈 카드 ---------- */
  function setBadge(n) {
    const b = $('bellBadge');
    if (!b) return;
    b.textContent = n > 99 ? '99+' : String(n);
    b.style.display = n > 0 ? 'inline-block' : 'none';
    const tabBadge = $('npAdminTabBadge');
    if (tabBadge) { tabBadge.textContent = String(n); tabBadge.style.display = (n > 0 && isManager()) ? 'inline-block' : 'none'; }
  }

  /* 학생 첫 화면(시안 B): 위 이름·포인트 띠 + [⭐ 포인트 쓰기] / 공부 4칸의 작은 상태 글씨 / 아래 공지 한 줄 */
  function renderHomeCard() {
    if (typeof window.oqRenderStrip === 'function') { try { window.oqRenderStrip(); } catch (e) {} }   // 온라인 문제 띠의 이번 주 포인트
    const el = $('npHomeCard');
    const nt = $('npHomeNotice');
    if (!el) return;
    const u = me();
    if (!u || isManager()) { el.innerHTML = ''; el.style.display = 'none'; if (nt) nt.innerHTML = ''; return; }
    el.style.display = 'block';
    const h = S.home;
    const p = h && h.points;
    const name = String(u.name || u.id || '').trim();
    const w = h && h.week;
    let week = '';
    if (w && w.on) {
      const cap = w.cap || 300, got = Math.min(cap, Math.max(0, w.earned || 0));
      week = `<div class="hm-week" title="이번 주 온라인 학습으로 받은 포인트 (월요일 0시에 새로 시작)"><span>이번 주 온라인 학습 <b>${num(got)} / ${num(cap)}pt</b></span><i><em class="${got >= cap ? 'full' : ''}" style="width:${Math.round(got / cap * 100)}%"></em></i></div>`;
    }
    el.innerHTML = `
      <div class="hm-prof">
        <div class="hm-av" aria-hidden="true">${esc(name.charAt(0) || '🙂')}</div>
        <div class="hm-who"><b>${esc(name)}</b>${week}</div>
        <button type="button" class="hm-pt" data-np="open:points" title="포인트 내역 보기">
          <b>${p ? num(p.balance) : '…'}</b><small>⭐ 포인트${p && p.pending ? ` · 신청 중 ${num(p.pending)}` : ''}</small>
        </button>
        <button type="button" class="hm-spend" data-hm-spend>⭐ 포인트 쓰기</button>
      </div>`;
    if (nt) {
      const latest = h && (h.notices.find(n => !n.read) || h.notices[0]);
      nt.innerHTML = latest ? `<button type="button" class="np-home-notice ${latest.read ? '' : 'unread'}" data-np="open:notices">
          <span>${latest.important ? '📌' : '📢'}</span>
          <span class="np-home-notice-title">${esc(latest.title)}</span>
          ${h.unread ? `<span class="np-new">새 알림 ${h.unread}</span>` : ''}
        </button>` : '';
    }
    renderHomeTiles();
  }

  // 공부 4칸 아래 작은 글씨: 휴대폰에 저장해 둔 과제·단어장·오답노트로 바로 채웁니다(서버를 따로 부르지 않음).
  function renderHomeTiles() {
    const u = me();
    if (!u || isManager()) return;
    const set = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
    const read = k => (typeof swrRead === 'function' ? swrRead(k, u.id) : null);
    // 과제
    const a = read('myAssignments');
    if (a && a.v) {
      const act = Array.isArray(a.v.active) ? a.v.active : [];
      const old = (typeof ASG_OLD_DAYS === 'number') ? ASG_OLD_DAYS : 8;
      const late = typeof asgDaysAgo === 'function' ? act.filter(x => { const d = asgDaysAgo(x.date); return d != null && d >= old; }).length : 0;
      set('hmAsgSub', act.length ? `${act.length}개 남음${late ? ` · 밀린 과제 ${late}` : ''}` : '남은 과제 없음 🎉');
    } else set('hmAsgSub', '내 과제 보기');
    // 단어장
    let words = null;
    try { words = (typeof VOCAB_CACHE !== 'undefined' && Array.isArray(VOCAB_CACHE)) ? VOCAB_CACHE : (typeof vocabReadLocal === 'function' ? vocabReadLocal(u) : null); } catch (e) {}
    if (Array.isArray(words)) {
      const ok = x => String(x.word || '').trim() && String(x.meaning || '').trim();
      const learning = words.filter(x => ok(x) && !x.memorized).length;
      let todo = null;
      try { if (typeof _svTodo === 'function' && typeof VOCAB_CACHE !== 'undefined' && VOCAB_CACHE === words) todo = _svTodo(); } catch (e) {}
      if (!words.length) set('hmVocSub', '단어를 모아 보세요');
      else if (!learning) set('hmVocSub', '모두 외웠어요 🎉');
      else if (todo && todo.fresh && todo.items.length) set('hmVocSub', `오늘 외울 단어 ${todo.items.length}개`);
      else set('hmVocSub', `외우는 중 ${learning}개`);
    } else {
      set('hmVocSub', '모은 단어 외우기');
      // 로그인 직후 단어장을 받는 중이면 끝난 뒤 다시 채웁니다.
      try {
        if (typeof VOCAB_PREFETCH !== 'undefined' && VOCAB_PREFETCH && !VOCAB_PREFETCH._hm) { VOCAB_PREFETCH._hm = true; VOCAB_PREFETCH.then(() => renderHomeTiles()); }
      } catch (e) {}
    }
    // 오답노트
    const wn = read('wrongNote');
    const items = wn && wn.v && Array.isArray(wn.v.items) ? wn.v.items : null;
    // getWrongNote는 푼 문항을 모두 돌려주므로, 마지막에 틀린 것(남은 오답)만 셉니다.
    const open = items ? items.filter(it => it && !it.lastCorrect).length : 0;
    set('hmWrongSub', items ? (open ? `남은 오답 ${open}개` : '남은 오답 없음 👍') : '틀린 문제 다시 풀기');
  }
  // 과제·오답 목록이 새로 저장되거나 단어장이 바뀌면 첫 화면 글씨도 맞춥니다.
  if (typeof window.swrWrite === 'function') {
    const origWrite = window.swrWrite;
    window.swrWrite = function (key) {
      const r = origWrite.apply(this, arguments);
      if (key === 'myAssignments' || key === 'wrongNote') setTimeout(renderHomeTiles, 0);
      return r;
    };
  }
  document.addEventListener('vocab:changed', () => setTimeout(renderHomeTiles, 0));

  /* [⭐ 포인트 쓰기] 작은 창: 포인트 교환 · 오늘의 타로 · 단어 퀴즈 */
  function openSpend() {
    const h = S.home, p = h && h.points;
    let o = $('hmSpendOverlay');
    if (!o) {
      o = document.createElement('div');
      o.id = 'hmSpendOverlay';
      o.className = 'np-overlay hm-spend-overlay';
      o.addEventListener('click', e => {
        if (e.target === o || e.target.closest('[data-hm-close]')) { o.classList.remove('active'); return; }
        const b = e.target.closest('[data-hm-go]');
        if (!b) return;
        o.classList.remove('active');
        if (b.dataset.hmGo === 'points') openModal('points');
        else if (b.dataset.hmGo === 'tarot' && window.K2Tarot) window.K2Tarot.open();
        else if (b.dataset.hmGo === 'wordquiz' && window.K2WordQuiz) window.K2WordQuiz.open();
      });
      document.body.appendChild(o);
    }
    const tarotOn = !!(h && h.tarot && h.tarot.on && window.K2Tarot);
    const wqOn = !!(h && h.wordQuiz && h.wordQuiz.on && window.K2WordQuiz);
    const unit = p && p.unit ? p.unit : 0;
    o.innerHTML = `<div class="hm-spend-box" role="dialog" aria-label="포인트 쓰기">
        <div class="hm-spend-head"><b>⭐ 포인트 쓰기</b><button type="button" class="hm-spend-x" data-hm-close aria-label="닫기">×</button></div>
        <div class="hm-spend-bal">내 포인트 <b>${p ? num(p.balance) : '…'}</b>pt${p && p.pending ? ` <small>(교환 신청 중 ${num(p.pending)}pt)</small>` : ''}</div>
        <button type="button" class="hm-spend-it" data-hm-go="points"><span class="i">🎁</span><span class="t"><b>포인트 교환</b><small>교환권 신청 · 포인트 내역${unit ? ` · ${num(unit)}pt = 1장` : ''}</small></span><span class="r">›</span></button>
        ${tarotOn ? `<button type="button" class="hm-spend-it" data-hm-go="tarot"><span class="i">🔮</span><span class="t"><b>오늘의 타로</b><small>${num(h.tarot.cost)}pt로 카드 1장 뽑기</small></span><span class="r">›</span></button>` : ''}
        ${wqOn ? `<button type="button" class="hm-spend-it" data-hm-go="wordquiz"><span class="i">🔤</span><span class="t"><b>단어 퀴즈</b><small>${num(h.wordQuiz.cost)}pt · 뜻 보고 철자 맞히기 · 빨리 맞히면 포인트 돌려받기</small></span><span class="r">›</span></button>` : ''}
      </div>`;
    o.classList.add('active');
    // 단어 퀴즈를 누를 때 기다리지 않게 미리 받아 둠 (누른 버튼이 ⏳로 잠기지 않도록 한 박자 뒤에)
    if (wqOn && window.K2WordQuiz.prefetch) setTimeout(window.K2WordQuiz.prefetch, 0);
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-hm-spend]')) openSpend(); });

  /* ---------- 데이터 새로고침 ---------- */
  function refresh() {
    const u = me();
    if (!u || typeof hasGsRun !== 'function' || !hasGsRun()) return Promise.resolve();
    const key = S.userKey;
    if (isManager()) {
      if (!u.token) return Promise.resolve();
      const full = () => call('adminGetPoints', [auth(), S.scope]).then(data => {
        if (key !== S.userKey) return;
        S.admin = data; S.scope = data.scope;
        setBadge(data.pendingRequests.length);
        if (isOpen() && S.tab === 'requests') render();
      });
      // [속도] 창이 닫혀 있으면 종 아이콘 숫자(교환 신청 대기 수)만 가볍게 확인합니다. 창을 열면 전부 받습니다.
      if (isOpen()) return full();
      return gsCall('adminPointsBadge', [auth(), S.scope]).then(data => {
        if (key !== S.userKey || !data) return;
        setBadge(data.pending || 0);
        if (S.admin && S.admin.pendingRequests.length !== (data.pending || 0)) S.admin = null;   // 바뀌었으면 창을 열 때 새로 받음
      }).catch(err => {
        // 서버(Code.gs)를 아직 새 버전으로 배포하지 않았으면 예전처럼 전부 받습니다.
        if (typeof isMissingServerFunction === 'function' && isMissingServerFunction(String(err && err.message || err))) return full();
        throw err;
      });
    }
    return call('getStudentHome', [u.id]).then(data => {
      if (key !== S.userKey) return;
      S.home = data;
      saveHomeCache();
      setBadge(data.unread);
      renderHomeCard();
      if (isOpen() && S.tab === 'notices') render();
      showImportantPopup();
    });
  }

  // 로그인/로그아웃/새로고침 때 app-core.js의 refreshHeaderAuth()가 호출합니다.
  function onAuthChange() {
    const u = me();
    const bell = $('btnBell');
    if (bell) bell.style.display = u ? 'inline-flex' : 'none';
    const key = u ? (u.id + '|' + u.role) : '';
    if (key === S.userKey) return;

    // 로그아웃·계정 전환: 이전 학생의 보관 공지는 지웁니다(같은 기기를 여럿이 쓰는 경우 대비).
    const prevId = S.userKey.split('|')[0];
    if (prevId && (!u || prevId !== u.id)) clearHomeCache(prevId);
    if (S.initTimer) { clearTimeout(S.initTimer); S.initTimer = null; }
    S.userKey = key;
    S.home = null; S.admin = null; S.myPoints = null; S.sent = null; S.perf = null; S.dup = null; S.dupSel = new Set(); S.dupNotify = true; S.scope = 'mine';
    S.sel.clear(); S.nsel.clear(); S.popupShown.clear();
    S.form = { amount: '', reason: '' };
    S.notice = { target: 'managed', title: '', body: '', important: false, days: DEFAULT_NOTICE_DAYS };
    closeModal();
    setBadge(0);
    renderHomeCard();
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    if (u) {
      // 보관해 둔 공지가 있으면 서버 응답 전에 먼저 보여 줍니다. (중요 공지 팝업은 최신 내용으로만 띄움)
      if (!isManager()) {
        const cached = loadHomeCache(u.id);
        if (cached) { S.home = cached; setBadge(cached.unread); renderHomeCard(); }
      }
      // 기다리지 않고 바로 최신 공지를 요청합니다. (로그인 응답에 공지가 같이 오면 prime()이 이 요청을 취소)
      S.initTimer = setTimeout(() => { S.initTimer = null; refresh().catch(() => {}); }, 0);
      S.timer = setInterval(() => { if (!document.hidden) refresh().catch(() => {}); }, REFRESH_MS);
    }
  }

  // 아직 읽지 않은 '중요' 공지는 로그인하면 한 번 크게 띄웁니다.
  function showImportantPopup() {
    if (!S.home || isOpen()) return;
    const list = S.home.notices.filter(n => n.important && !n.read && !S.popupShown.has(n.id));
    if (!list.length) return;
    list.forEach(n => S.popupShown.add(n.id));
    const overlay = document.createElement('div');
    overlay.className = 'popup-overlay dark';
    overlay.innerHTML = `
      <div class="popup-box np-important">
        <div class="np-important-head">📌 중요 공지</div>
        <div class="np-important-body">
          ${list.map(n => `<div class="np-important-item"><b>${esc(n.title)}</b><div>${nl2br(n.body)}</div><small>${esc(n.author)} · ${fmtTime(n.time)}</small></div>`).join('')}
        </div>
        <button type="button" class="popup-btn yes full">확인했습니다</button>
      </div>`;
    overlay.querySelector('button').onclick = () => {
      overlay.parentNode.removeChild(overlay);
      markRead(list.map(n => n.id));
    };
    document.body.appendChild(overlay);
  }

  function markRead(ids) {
    const u = me();
    if (!u || !ids.length || !S.home) return;
    S.home.notices.forEach(n => { if (ids.indexOf(n.id) !== -1) n.read = true; });
    S.home.unread = S.home.notices.filter(n => !n.read).length;
    setBadge(S.home.unread);
    renderHomeCard();
    saveHomeCache();
    call('markNoticesRead', [u.id, ids]).catch(() => {});
  }

  /* ---------- 큰 창(모달) ---------- */
  function isOpen() { const o = $('npOverlay'); return !!o && o.classList.contains('active'); }

  function ensureOverlay() {
    let o = $('npOverlay');
    if (o) return o;
    o = document.createElement('div');
    o.id = 'npOverlay';
    o.className = 'np-overlay';
    o.innerHTML = `
      <div class="np-modal" role="dialog" aria-modal="true">
        <div class="np-modal-head">
          <div class="np-modal-title" id="npTitle"></div>
          <button type="button" class="np-close" data-np="close" aria-label="닫기">&times;</button>
        </div>
        <div class="np-tabs" id="npTabs"></div>
        <div class="np-modal-body" id="npBody"></div>
      </div>`;
    o.addEventListener('click', e => { if (e.target === o) closeModal(); });
    o.addEventListener('click', onClick);
    o.addEventListener('change', onChange);
    o.addEventListener('input', onInput);
    document.body.appendChild(o);
    return o;
  }

  function openModal(tab) {
    const u = me();
    if (!u) return;
    if (isManager() && !u.token) {
      alertMsg('관리자 인증 정보가 없습니다. 로그아웃 후 다시 로그인해 주십시오.');
      return;
    }
    const o = ensureOverlay();
    o.classList.add('active');
    // ⏱ 속도 · 🔁 단어 중복은 ⚙️ 설정의 '관리 도구'에서 따로 엽니다(공지·포인트 탭에는 안 보임).
    S.mode = isManager() && (tab === 'perf' || tab === 'dup') ? 'tools' : 'np';
    const valid = !isManager() ? ['notices', 'points'] : S.mode === 'tools' ? ['perf', 'dup'] : ['requests', 'points', 'send', 'sent'];
    S.tab = valid.indexOf(tab) !== -1 ? tab : valid[0];
    render();
    loadTab();
  }
  function closeModal() { const o = $('npOverlay'); if (o) o.classList.remove('active'); }

  function switchTab(tab) { S.tab = tab; render(); loadTab(); }

  // 탭을 열 때마다 최신 데이터를 다시 받습니다.
  function loadTab() {
    const key = S.userKey, tab = S.tab;
    const after = () => { if (key === S.userKey && isOpen() && S.tab === tab) render(); };
    const fail = e => { const b = $('npBody'); if (b && key === S.userKey && S.tab === tab) b.innerHTML = `<div class="np-empty np-error">${esc(e.message || e)}</div>`; };
    if (isManager()) {
      if (tab === 'perf') {
        call('adminGetPerf', [auth()]).then(d => { if (key === S.userKey) S.perf = d; after(); }).catch(fail);
        return;
      }
      if (tab === 'dup') {
        if (S.dup) return;   // 점검은 오래 걸려서 [다시 점검]을 누를 때만 새로 함
        call('adminCheckVocabDuplicates', [auth()]).then(d => { if (key === S.userKey) S.dup = d; after(); }).catch(fail);
        return;
      }
      if (tab === 'sent') {
        call('adminListNotices', [auth()]).then(list => { if (key === S.userKey) S.sent = list; after(); }).catch(fail);
      } else {
        call('adminGetPoints', [auth(), S.scope]).then(data => {
          if (key !== S.userKey) return;
          S.admin = data; S.scope = data.scope; setBadge(data.pendingRequests.length);
          // 입력 중인 칸이 있으면 화면을 다시 그리지 않습니다(커서가 튀는 것 방지).
          const typing = document.activeElement && $('npBody') && $('npBody').contains(document.activeElement)
            && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
          if (!typing) { syncForms(); after(); }
        }).catch(fail);
      }
      return;
    }
    if (tab === 'points') {
      call('getMyPoints', [me().id]).then(data => {
        if (key !== S.userKey) return;
        S.myPoints = data;
        if (S.home) { S.home.points = data.points; renderHomeCard(); }
        after();
      }).catch(fail);
    } else {
      refresh().catch(fail);
    }
  }

  function render() {
    const mgr = isManager();
    const pendingCount = (S.admin && S.admin.pendingRequests.length) || 0;
    const tools = mgr && S.mode === 'tools';
    const tabs = tools
      ? [['perf', '⏱ 서버 속도'], ['dup', '🔁 단어 중복 · 포인트 점검']]
      : mgr
      ? [['requests', '🎟️ 교환 신청' + (pendingCount ? ` <span class="np-count">${pendingCount}</span>` : '')], ['points', '⭐ 포인트 지급'], ['send', '📢 공지 보내기'], ['sent', '📋 보낸 공지']]
      : [['notices', '🔔 알림' + (S.home && S.home.unread ? ` <span class="np-count">${S.home.unread}</span>` : '')], ['points', '⭐ 내 포인트']];
    $('npTitle').textContent = tools ? '🛠 관리 도구' : mgr ? '공지 · 포인트 관리' : '알림 · 포인트';
    $('npTabs').innerHTML = tabs.map(t => `<button type="button" class="np-tab ${S.tab === t[0] ? 'on' : ''}" data-np="tab:${t[0]}">${t[1]}</button>`).join('');
    const body = $('npBody');
    const views = mgr
      ? { requests: viewRequests, points: viewAdminPoints, send: viewSend, sent: viewSent, perf: viewPerf, dup: viewDup }
      : { notices: viewNotices, points: viewMyPoints };
    body.innerHTML = views[S.tab]();
    if (document.querySelector('#npOverlay .np-stepper')) stepTickets(0);
    if (!mgr && S.tab === 'notices' && S.home) {
      const unread = S.home.notices.filter(n => !n.read).map(n => n.id);
      if (unread.length) markRead(unread);
    }
  }

  /* ---------- 학생 화면 ---------- */
  function viewNotices() {
    // 맨 위: 휴대폰 알림 켜기/끄기 줄 (push.js)
    const push = (window.K2Push && typeof K2Push.panelHTML === 'function') ? K2Push.panelHTML() : '';
    if (!S.home) return push + loadingHTML();
    if (!S.home.notices.length) return push + `<div class="np-empty">아직 받은 알림이 없습니다.</div>`;
    return push + `<div class="np-list">` + S.home.notices.map(n => `
      <div class="np-item ${n.read ? '' : 'unread'} ${n.important ? 'important' : ''}">
        <div class="np-item-head">
          <span class="np-tag np-tag-${n.kind === '공지' ? 'notice' : (n.kind === '포인트' ? 'point' : 'personal')}">${esc(n.kind === '개인' ? '개인 알림' : n.kind)}</span>
          ${n.important ? '<span class="np-tag np-tag-important">중요</span>' : ''}
          <b>${esc(n.title)}</b>
          ${n.read ? '' : '<span class="np-new">NEW</span>'}
        </div>
        ${n.body ? `<div class="np-item-body">${nl2br(n.body)}</div>` : ''}
        <div class="np-item-meta">${esc(n.author)} · ${fmtTime(n.time)}</div>
      </div>`).join('') + `</div>`;
  }

  // 이번 주 온라인 학습 포인트(월요일 0시 시작, 한도 300) 막대
  function weekBarHTML(w) {
    if (!w || !w.on) return '';
    const cap = w.cap || 300, got = Math.min(cap, Math.max(0, w.earned || 0));
    const pct = Math.round(got / cap * 100);
    return `<div class="np-week">
        <div class="np-week-head"><span>이번 주 온라인 학습</span><b>${num(got)} / ${num(cap)}pt</b></div>
        <div class="np-week-track"><div class="np-week-fill${got >= cap ? ' full' : ''}" style="width:${pct}%"></div></div>
        <div class="np-week-sub">${got >= cap ? '이번 주 한도를 모두 채웠어요 🎉 ' : ''}월요일 0시에 새로 시작${w.weekly ? ` · 주간평가 +${num(w.weekly)}pt(한도 별도)` : ''}</div>
      </div>`;
  }

  function viewMyPoints() {
    const d = S.myPoints;
    if (!d) return loadingHTML();
    const p = d.points, unit = p.unit || 100;
    const available = Math.max(0, p.balance - p.pending);
    const maxTickets = Math.floor(available / unit);
    const pendingReqs = d.requests.filter(r => r.status === '대기');
    const doneReqs = d.requests.filter(r => r.status !== '대기').slice(0, 5);
    const maxPick = Math.min(maxTickets, 50);
    S.tickets = Math.min(Math.max(1, S.tickets || 1), Math.max(1, maxPick));
    return `
      <div class="np-balance">
        <div class="np-balance-label">내 포인트</div>
        <div class="np-balance-value">${num(p.balance)}<small>pt</small></div>
        ${p.pending ? `<div class="np-balance-sub">교환 신청 중 ${num(p.pending)}pt · 신청 가능 ${num(available)}pt</div>` : ''}
      </div>
      ${weekBarHTML(d.week)}

      <div class="np-section">
        <div class="np-section-title">🎟️ 교환권 신청</div>
        <div class="np-hint">교환권 1장 = ${num(unit)}pt. 선생님이 승인하면 포인트가 차감되고, 교환권으로 간식을 바꿀 수 있습니다.</div>
        ${maxTickets > 0 ? `
          <div class="np-row np-stepper-row">
            <div class="np-stepper" data-max="${maxPick}" data-unit="${unit}">
              <button type="button" class="np-step" data-np="tk:-1" aria-label="한 장 줄이기">−</button>
              <div class="np-step-val"><b id="npTicketCount">${S.tickets}</b>장<small id="npTicketPt">${num(S.tickets * unit)}pt</small></div>
              <button type="button" class="np-step" data-np="tk:1" aria-label="한 장 늘리기">＋</button>
            </div>
            <button type="button" class="np-btn np-btn-gold" data-np="exchange">신청하기</button>
          </div>
          <div class="np-hint">최대 ${maxPick}장까지 신청할 수 있습니다.</div>` : `<div class="np-empty np-empty-small">신청하려면 ${num(unit)}pt 이상이 필요합니다. (${num(unit - available)}pt 더 모으면 신청할 수 있습니다.)</div>`}
        ${pendingReqs.map(r => `
          <div class="np-item">
            <div class="np-item-head"><span class="np-tag np-tag-wait">승인 대기</span><b>교환권 ${Math.round(r.points / unit)}장 (${num(r.points)}pt)</b></div>
            <div class="np-item-meta">${fmtTime(r.time)} 신청 <button type="button" class="np-link" data-np="cancelreq:${esc(r.id)}">신청 취소</button></div>
          </div>`).join('')}
        ${doneReqs.map(r => `
          <div class="np-item np-item-dim">
            <div class="np-item-head"><span class="np-tag np-tag-${r.status === '승인' ? 'ok' : 'no'}">${esc(r.status)}</span><b>교환권 ${Math.round(r.points / unit)}장 (${num(r.points)}pt)</b></div>
            <div class="np-item-meta">${fmtTime(r.doneTime || r.time)}${r.memo ? ' · ' + esc(r.memo) : ''}</div>
          </div>`).join('')}
      </div>

      <div class="np-section">
        <div class="np-section-title">📒 포인트 내역</div>
        ${d.history.length ? `<table class="np-table"><tbody>` + d.history.map(h => `
          <tr class="${h.cancelled ? 'np-cancelled' : ''}">
            <td class="np-td-time">${fmtTime(h.time)}</td>
            <td>${esc(h.reason)}${h.cancelled ? ' <span class="np-tag np-tag-no">취소됨</span>' : ''}</td>
            <td class="np-td-num ${h.delta >= 0 ? 'np-plus' : 'np-minus'}">${fmtPt(h.delta)}</td>
            <td class="np-td-num np-td-bal">${num(h.balance)}</td>
          </tr>`).join('') + `</tbody></table>` : `<div class="np-empty np-empty-small">아직 내역이 없습니다.</div>`}
      </div>`;
  }

  /* ---------- 관리자: 교환 신청 ---------- */
  function scopeToggle() {
    const a = S.admin;
    // 선생님은 서버가 담당 학생만 보내므로 고를 것이 없음. 원장이 담당 학생도 있을 때만 보여 줍니다.
    if (!a || !a.hasMine || !a.director) return '';
    return `<div class="np-scope">
      <button type="button" class="np-chip ${S.scope === 'mine' ? 'on' : ''}" data-np="scope:mine">내 담당 학생</button>
      <button type="button" class="np-chip ${S.scope === 'all' ? 'on' : ''}" data-np="scope:all">전체 학생</button>
    </div>`;
  }

  function viewRequests() {
    const a = S.admin;
    if (!a) return loadingHTML();
    const unit = a.unit || 100;
    return scopeToggle() + `
      <div class="np-section">
        <div class="np-section-title">승인 대기 ${a.pendingRequests.length}건</div>
        ${a.pendingRequests.length ? a.pendingRequests.map(r => `
          <div class="np-item ${r.balance < r.points ? 'np-item-warn' : ''}">
            <div class="np-item-head"><b>${esc(r.studentName)}</b><span class="np-muted">(${esc(r.studentId)})</span>
              <span class="np-req-amount">교환권 ${Math.round(r.points / unit)}장 · ${num(r.points)}pt</span></div>
            <div class="np-item-meta">${fmtTime(r.time)} 신청 · 현재 잔액 ${num(r.balance)}pt${r.balance < r.points ? ' · <b class="np-minus">잔액 부족</b>' : ''}</div>
            <div class="np-row np-row-right">
              <button type="button" class="np-btn np-btn-ghost" data-np="reject:${esc(r.id)}">반려</button>
              <button type="button" class="np-btn np-btn-primary" data-np="approve:${esc(r.id)}">승인 (${num(r.points)}pt 차감)</button>
            </div>
          </div>`).join('') : `<div class="np-empty np-empty-small">대기 중인 교환 신청이 없습니다.</div>`}
      </div>
      ${a.doneRequests.length ? `<div class="np-section">
        <div class="np-section-title">최근 처리 내역</div>
        <table class="np-table"><tbody>` + a.doneRequests.map(r => `
          <tr><td class="np-td-time">${fmtTime(r.doneTime || r.time)}</td>
            <td>${esc(r.studentName)} · 교환권 ${Math.round(r.points / unit)}장${r.memo ? ' · ' + esc(r.memo) : ''}</td>
            <td><span class="np-tag np-tag-${r.status === '승인' ? 'ok' : 'no'}">${esc(r.status)}</span></td>
            <td class="np-muted">${esc(r.actor)}</td></tr>`).join('') + `</tbody></table></div>` : ''}`;
  }

  /* ---------- 관리자: 포인트 지급 ---------- */
  function studentChecklist(selSet, kind) {
    const a = S.admin;
    return `
      <div class="np-row">
        <input type="search" class="np-input" placeholder="이름 또는 ID 검색" data-filter="${kind}">
        <button type="button" class="np-btn np-btn-ghost" data-np="selall:${kind}">전체 선택/해제</button>
      </div>
      <div class="np-students" data-list="${kind}">
        ${a.students.length ? a.students.map(s => `
          <label class="np-student" data-key="${esc((s.name + ' ' + s.id).toLowerCase())}">
            <input type="checkbox" data-sel="${kind}" value="${esc(s.id)}" ${selSet.has(s.id) ? 'checked' : ''}>
            <span class="np-student-name">${esc(s.name)}</span>
            <span class="np-student-pt">${num(s.balance)}pt${s.pending ? ` <small>(신청 중 ${num(s.pending)})</small>` : ''}</span>
          </label>`).join('') : `<div class="np-empty np-empty-small">학생이 없습니다.</div>`}
      </div>
      <div class="np-hint" data-selcount="${kind}">${selSet.size}명 선택됨</div>`;
  }

  function viewAdminPoints() {
    const a = S.admin;
    if (!a) return loadingHTML();
    return scopeToggle() + `
      <div class="np-section" id="npPointForm">
        <div class="np-section-title">1. 학생 선택</div>
        ${studentChecklist(S.sel, 'pt')}
        <div class="np-section-title" style="margin-top:14px;">2. 포인트와 사유</div>
        <div class="np-chips">${QUICK_AMOUNTS.map(v => `<button type="button" class="np-chip" data-np="amount:${v}">${v}</button>`).join('')}</div>
        <div class="np-row">
          <input id="npAmount" type="number" min="1" step="1" inputmode="numeric" class="np-input np-input-amount" placeholder="포인트" value="${esc(S.form.amount)}">
          <input id="npReason" type="text" maxlength="100" class="np-input" placeholder="사유 (예: 숙제 완료)" value="${esc(S.form.reason)}">
        </div>
        <div class="np-chips">${QUICK_REASONS.map(v => `<button type="button" class="np-chip" data-np="reason:${esc(v)}">${esc(v)}</button>`).join('')}</div>
        <div class="np-row np-row-right">
          <button type="button" class="np-btn np-btn-danger" data-np="adjust:-1">− 차감</button>
          <button type="button" class="np-btn np-btn-primary" data-np="adjust:1">＋ 적립</button>
        </div>
      </div>
      <div class="np-section">
        <div class="np-section-title">최근 내역</div>
        ${a.ledger.length ? `<div class="np-table-wrap"><table class="np-table"><tbody>` + a.ledger.map(h => `
          <tr class="${h.cancelled ? 'np-cancelled' : ''}">
            <td class="np-td-time">${fmtTime(h.time)}</td>
            <td><b>${esc(h.studentName)}</b> · ${esc(h.reason)} <span class="np-muted">(${esc(h.actor)})</span></td>
            <td class="np-td-num ${h.delta >= 0 ? 'np-plus' : 'np-minus'}">${fmtPt(h.delta)}</td>
            <td class="np-td-num">${h.cancelled ? '<span class="np-tag np-tag-no">취소됨</span>' : (h.kind === '취소' ? '' : `<button type="button" class="np-link" data-np="cancelentry:${esc(h.id)}">취소</button>`)}</td>
          </tr>`).join('') + `</tbody></table></div>` : `<div class="np-empty np-empty-small">아직 내역이 없습니다.</div>`}
      </div>`;
  }

  /* ---------- 관리자: 공지 보내기 / 보낸 공지 ---------- */
  function viewSend() {
    const a = S.admin;
    if (!a) return loadingHTML();
    const n = S.notice;
    if (n.target === 'managed' && !a.hasMine) n.target = 'all';
    const radio = (v, label) => `<label class="np-radio"><input type="radio" name="npTarget" value="${v}" ${n.target === v ? 'checked' : ''}> ${label}</label>`;
    return `
      <div class="np-section" id="npNoticeForm">
        <div class="np-section-title">받는 사람</div>
        <div class="np-radios">
          ${a.hasMine ? radio('managed', '내 담당 학생 전체') : ''}
          ${radio('all', '학원 전체 학생')}
          ${radio('ids', '학생 선택 (개인 알림)')}
        </div>
        <div id="npTargetPick" style="${n.target === 'ids' ? '' : 'display:none;'}">
          ${scopeToggle()}
          ${studentChecklist(S.nsel, 'nt')}
        </div>
        <div class="np-section-title" style="margin-top:14px;">내용</div>
        <input id="npNoticeTitle" type="text" maxlength="100" class="np-input np-input-block" placeholder="제목" value="${esc(n.title)}">
        <textarea id="npNoticeBody" maxlength="2000" rows="6" class="np-input np-input-block" placeholder="내용을 입력하십시오">${esc(n.body)}</textarea>
        <div class="np-row np-row-wrap">
          <label class="np-radio"><input id="npNoticeImportant" type="checkbox" ${n.important ? 'checked' : ''}> 📌 중요 (로그인하면 팝업으로 띄움)</label>
          <label class="np-radio">게시 기간 <input id="npNoticeDays" type="number" min="1" max="365" step="1" class="np-input np-input-days" value="${esc(n.days)}"> 일 뒤 자동으로 내려감</label>
        </div>
        <div class="np-row np-row-right">
          <button type="button" class="np-btn np-btn-primary" data-np="sendnotice">보내기</button>
        </div>
      </div>`;
  }

  function viewSent() {
    if (!S.sent) return loadingHTML();
    if (!S.sent.length) return `<div class="np-empty">보낸 공지가 없습니다.</div>`;
    return `<div class="np-list">` + S.sent.map(n => `
      <div class="np-item ${n.expired ? 'np-item-dim' : ''}">
        <div class="np-item-head">
          <span class="np-tag np-tag-${n.kind === '공지' ? 'notice' : 'personal'}">${esc(n.kind === '개인' ? '개인 알림' : '공지')}</span>
          ${n.important ? '<span class="np-tag np-tag-important">중요</span>' : ''}
          ${n.expired ? '<span class="np-tag np-tag-no">게시 종료</span>' : ''}
          <b>${esc(n.title)}</b>
        </div>
        ${n.body ? `<div class="np-item-body">${nl2br(n.body)}</div>` : ''}
        <div class="np-item-meta">
          ${esc(n.author)} · ${fmtTime(n.time)} · 받는 사람: ${esc(n.targetLabel)} · ${n.expired ? '' : esc(n.expiry) + '까지 게시'}
        </div>
        <div class="np-item-meta">
          <b>읽음 ${n.readCount} / ${n.targetCount}명</b>
          ${n.unreadNames.length ? `<details class="np-details"><summary>안 읽은 학생 보기</summary>${esc(n.unreadNames.join(', '))}</details>` : ''}
          <button type="button" class="np-link np-link-danger" data-np="delnotice:${esc(n.id)}">삭제</button>
        </div>
      </div>`).join('') + `</div>`;
  }

  /* ---------- 관리자: 속도 기록 ---------- */
  const PERF_NAMES = {
    doLogin: '로그인', getStudentHome: '학생 홈 (알림·포인트)', getStudentBootstrap: '학생 로그인 묶음', getAllMyAssignments: '과제 목록',
    loadRetryData: '과제 OMR 열기', logAttempt: '답안 저장', getQuestionsByQids: '문항 본문 불러오기', fillQuestionCopies: '문항 복사본 새로 쓰기 (기다리지 않음)', getVocabOverview: '단어장 요약 (관리자)',
    getAssignmentResult: '과제 결과 (관리자)', getVocabulary: '단어장', getWrongStats: '오답 통계', getWrongNote: '오답노트',
    getQuestionsByFilter: '문제 뽑기', getSourceFiltersAndTypes: '문제 범위 목록', markNoticesRead: '알림 읽음 표시',
    getMyPoints: '내 포인트', getAllAssignmentsForAdmin: '배부 기록 (관리자)', getAdminQuestionInventory: '문제 목록 (관리자)',
    getManagedStudents: '담당 학생 목록', getRecentAssignmentsForStudent: '최근 과제 (관리자)', loadWeeklyStudentBundle: '주간평가 (관리자)',
    getWeeklyReportData: '주간 리포트', updateMasterIndex: '문제 목록 인덱스 갱신', createAssignment: '과제 출제', createBulkAssignments: '과제 일괄 출제',
    adminGetPoints: '포인트 관리', adminAdjustPoints: '포인트 지급', adminSendNotice: '공지 보내기', adminListNotices: '보낸 공지', adminCheckVocabDuplicates: '단어 중복 점검', adminDeductVocabExcess: '단어 포인트 정정', adminDiagnoseVocabPoints: '포인트 진단', adminRunPointsQueue: '포인트 처리',
    adminPointsBadge: '포인트 알림 숫자 (관리자)', pointsKick: '자동 포인트 계산', getDailyLogs: '단어 공부 기록', addWordToFormAndSheet: '단어 저장',
    'login:members': '└ 로그인: 멤버 시트 열고 읽기', 'login:auth': '└ 로그인: PIN·비밀번호 확인', 'login:home': '└ 로그인: 공지·포인트 (예전 화면)',
    'auth:members': '인증: 멤버 시트 읽기 (기억이 없을 때만)', 'hist:read': '└ 배부 기록: 시트 열고 읽기',
    'boot:assignments': '└ 로그인 묶음: 과제 목록', 'boot:filters': '└ 로그인 묶음: 문제 범위', 'boot:vocab': '└ 로그인 묶음: 단어장', 'boot:firstOmr': '└ 로그인 묶음: 첫 과제 OMR',
    'omr:questions': '└ 과제 OMR: 문항', 'omr:history': '└ 과제 OMR: 풀이 기록(빠른 길)', 'omr:history-logs': '└ 과제 OMR: 풀이 기록(로그 검색)', 'omr:fs-write': '└ 과제 OMR: Firestore 복사본 쓰기', 'fs:prewrite': 'Firestore: 배부 때 OMR 미리 쓰기', 'fs:qb-write': 'Firestore: 문항 복사본 쓰기(시트)', getFsToken: 'Firestore 읽기 표 발급'
  };
  const perfName = f => PERF_NAMES[f] ? `${esc(PERF_NAMES[f])} <span class="np-muted">${esc(f)}</span>` : esc(f);
  const sec = ms => (Number(ms || 0) / 1000).toFixed(1) + '초';
  const perfColor = ms => ms >= 5000 ? 'np-minus' : (ms >= 2500 ? 'np-warn' : 'np-plus');
  // 지난 7일 날짜별 요약('속도기록' 시트). 개선 전후·요일별 비교용
  function perfDaily(d) {
    const rows = (d && d.daily) || [];
    if (!rows.length) return '';
    const days = [...new Set(rows.map(r => r.day))];
    return `
      <div class="np-section">
        <div class="np-section-title">지난 7일 (날짜별 · 한 시간마다 기록)</div>
        ${days.map(day => {
          const rs = rows.filter(r => r.day === day).slice(0, 8);
          return `<details class="np-dup"${day === days[0] ? ' open' : ''}><summary><b>${esc(day)}</b>
              <span class="np-dup-sum">${rs.reduce((a, r) => a + r.count, 0)}건</span></summary>
            <div class="np-table-wrap"><table class="np-table">
              <thead><tr><td><b>기능</b></td><td class="np-td-num"><b>횟수</b></td><td class="np-td-num"><b>평균</b></td><td class="np-td-num"><b>최대</b></td><td class="np-td-num"><b>실패</b></td></tr></thead>
              <tbody>${rs.map(r => `<tr><td>${perfName(r.func)}</td><td class="np-td-num">${r.count}</td>
                <td class="np-td-num ${perfColor(r.avg)}">${sec(r.avg)}</td><td class="np-td-num ${perfColor(r.max)}">${sec(r.max)}</td>
                <td class="np-td-num ${r.fails ? 'np-minus' : ''}">${r.fails}</td></tr>`).join('')}</tbody>
            </table></div></details>`;
        }).join('')}
      </div>`;
  }
  function viewPerf() {
    const d = S.perf;
    if (!d) return loadingHTML();
    const head = `
      <div class="np-hint">최근 6시간 동안 서버가 각 기능을 처리한 시간입니다. (최근 400건까지)<br>
      학생 기기 ↔ 구글 서버 사이의 기본 연결 시간(보통 1~2초)은 포함되지 않습니다. 개선 전후를 비교할 때 쓰십시오.</div>
      <div class="np-row np-row-right">
        <button type="button" class="np-btn np-btn-ghost" data-np="perfclear">기록 지우기</button>
        <button type="button" class="np-btn np-btn-primary" data-np="perfreload">새로고침</button>
      </div>`;
    if (!d.total) return head + `<div class="np-empty np-empty-small">아직 기록이 없습니다. 학생들이 사용하면 쌓입니다.</div>` + perfDaily(d);
    return head + `
      <div class="np-section">
        <div class="np-section-title">기능별 평균 (${d.total}건)</div>
        <div class="np-table-wrap"><table class="np-table">
          <thead><tr><td><b>기능</b></td><td class="np-td-num"><b>횟수</b></td><td class="np-td-num"><b>평균</b></td><td class="np-td-num"><b>중간</b></td><td class="np-td-num"><b>최대</b></td><td class="np-td-num"><b>실패</b></td></tr></thead>
          <tbody>${d.summary.map(r => `<tr>
            <td>${perfName(r.func)}</td><td class="np-td-num">${r.count}</td>
            <td class="np-td-num ${perfColor(r.avg)}">${sec(r.avg)}</td><td class="np-td-num">${sec(r.median)}</td>
            <td class="np-td-num ${perfColor(r.max)}">${sec(r.max)}</td><td class="np-td-num ${r.fails ? 'np-minus' : ''}">${r.fails}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>
      ${perfDaily(d)}
      <div class="np-section">
        <div class="np-section-title">최근 기록</div>
        <div class="np-table-wrap"><table class="np-table"><tbody>${d.recent.map(r => `<tr>
          <td class="np-td-time">${esc(r.time)}</td><td>${perfName(r.func)}${r.ok ? '' : ' <span class="np-tag np-tag-no">실패</span>'}</td>
          <td class="np-td-num ${perfColor(r.ms)}">${sec(r.ms)}</td></tr>`).join('')}</tbody></table></div>
      </div>`;
  }


  /* ---------- 🔁 단어 중복 · 중복 포인트 점검 (읽기만 함) ---------- */
  function viewDiag() {
    const g = S.diag;
    let body = '';
    if (g && g.loading) body = loadingHTML();
    else if (g && g.error) body = `<div class="np-empty np-empty-small">${esc(g.error)}</div>`;
    else if (g) {
      const why = [];
      if (!g.autoOn) why.push('자동 포인트가 꺼져 있습니다 (POINT_AUTO_ON).');
      if (g.left <= 0) why.push(`이번 주 한도 ${g.cap}pt를 모두 받아서, 다음 월요일까지 문제·단어·과제완료 포인트가 0입니다.`);
      if (g.queued.length) why.push(`아직 처리되지 않은 기록이 ${g.queued.length}건 있습니다(가장 오래된 것 ${esc(g.queued[0].time)}, 전체 학생 대기 ${g.totalQueued || 0}건). 보통 10분 안에 처리됩니다.
        <button type="button" class="np-btn np-btn-primary np-btn-sm" data-np="runqueue">지금 처리</button>`);
      if (g.lastError) why.push(`<span class="np-minus">최근 처리 오류: ${esc(g.lastError)}</span>`);
      if (g.missing) why.push(`최근 7일에 추가한 단어 중 <b>${g.missing}개</b>는 포인트 기록이 없습니다(처리 중 빠짐).`);
      if (!why.length) why.push('이상 없음: 최근 추가한 단어는 모두 포인트 처리가 되었습니다.');
      body = `
        <div class="np-hint"><b>${esc(g.name)}</b> <span class="np-muted">${esc(g.id)}</span> ·
          이번 주(${esc(g.week)}~) 받은 양 <b>${g.earned}</b> / 한도 ${g.cap}pt · 남은 한도 <b>${g.left}pt</b></div>
        <ul class="np-diag">${why.map(w => `<li>${w}</li>`).join('')}</ul>
        <div class="np-diag-cols">
          <div><div class="np-section-title">최근 7일 추가한 단어 (${g.added.length})</div>
            <div class="np-table-wrap"><table class="np-table"><tbody>${g.added.slice(0, 60).map(a => `<tr>
              <td class="np-td-time">${esc(a.time)}</td><td><b>${esc(a.word)}</b></td>
              <td>${a.credited ? '<span class="np-muted">처리됨</span>' : '<span class="np-minus">포인트 기록 없음</span>'}</td></tr>`).join('') || '<tr><td>없음</td></tr>'}</tbody></table></div></div>
          <div><div class="np-section-title">최근 단어 포인트 내역</div>
            <div class="np-table-wrap"><table class="np-table"><tbody>${g.recent.map(r => `<tr>
              <td class="np-td-time">${esc(r.time.slice(5, 16))}</td><td class="np-td-num ${r.delta < 0 ? 'np-minus' : ''}">${r.delta > 0 ? '+' : ''}${r.delta}</td><td>${esc(r.reason)}</td></tr>`).join('') || '<tr><td>없음</td></tr>'}</tbody></table></div></div>
        </div>`;
    }
    return `
      <div class="np-section np-diag-box">
        <div class="np-section-title">🔎 학생 한 명 진단 — "단어를 넣었는데 포인트가 안 들어와요"</div>
        <div class="np-row">
          <input type="text" class="np-input" data-npf="diagWho" placeholder="학생 이름 또는 ID" value="${esc(S.diagWho || '')}" style="max-width:220px">
          <button type="button" class="np-btn np-btn-primary" data-np="diag">진단</button>
        </div>
        ${body}
      </div>`;
  }

  function viewDup() {
    return viewDiag() + viewDupMain();
  }
  function viewDupMain() {
    const d = S.dup;
    if (!d) return `<div class="np-hint">학생 단어장 시트와 포인트 내역을 모두 훑는 중입니다. 학생 수에 따라 10~30초 걸릴 수 있습니다.</div>` + loadingHTML();
    const head = `
      <div class="np-hint">학생 단어장에서 <b>같은 단어가 두 줄 이상</b> 들어간 경우와, 그 때문에 <b>더 받은 단어 포인트</b>를 보여 줍니다.<br>
      중복 포인트는 '기록' 시트의 단어 추가 기록으로 계산한 <b>최대 추정치</b>입니다(주간 한도에 걸렸다면 실제로는 덜 받았습니다).
      포인트 시작일: <b>${esc(d.start || '기록 없음')}</b> · 점검한 학생 ${d.checkedStudents}명. [차감] 버튼을 누르기 전에는 아무것도 바뀌지 않습니다.</div>
      <div class="np-row np-row-right"><button type="button" class="np-btn np-btn-primary" data-np="dupreload">다시 점검</button></div>`;
    const multi = (d.multiSheets || []).length ? `
      <div class="np-section">
        <div class="np-section-title">⚠️ 단어장 시트가 2개 이상인 학생 (${d.multiSheets.length}명)</div>
        <div class="np-hint">이름을 바꾸면서 시트가 따로 생긴 경우입니다. 단어를 한 시트로 모으고 남는 시트를 지워 주십시오.</div>
        <div class="np-table-wrap"><table class="np-table"><tbody>${d.multiSheets.map(m => `<tr>
          <td><b>${esc(m.name)}</b> <span class="np-muted">${esc(m.id)}</span></td>
          <td>${m.sheets.map(x => `${esc(x.name)} <span class="np-muted">(${x.words}단어)</span>`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
      </div>` : '';
    const ded = (d.deduct || []);
    const todo = ded.filter(x => x.total > 0);
    const dedHtml = ded.length ? `
      <div class="np-section">
        <div class="np-section-title">💸 중복으로 더 받은 단어 포인트 차감</div>
        <div class="np-hint">포인트 시작일부터 학생별로 <b>받은 단어 포인트 − 실제 기록으로 계산한 정상 포인트</b>를 더한 값입니다.
          이미 정정한 양은 빼고 보여 주며, 차감은 <b>교환 신청 중인 양을 뺀 잔액</b>까지만 합니다. 같은 학생을 다시 차감해도 두 번 빠지지 않습니다.<br>
          ⚠️ 예전에 '기록' 시트에 기록이 빠진 경우 정상 포인트가 적게 잡힐 수 있으니, 아래 날짜별 표를 보고 확인한 학생만 골라 주십시오.</div>
        ${todo.length ? `<div class="np-row">
          <label class="np-check"><input type="checkbox" data-np="dupall" ${todo.every(x => S.dupSel.has(x.id)) ? 'checked' : ''}> 모두 선택</label>
          <label class="np-check"><input type="checkbox" data-np="dupnotify" ${S.dupNotify ? 'checked' : ''}> 학생에게 알림 보내기</label>
          <span class="np-muted" data-dupcount>${S.dupSel.size}명 선택됨</span>
          <button type="button" class="np-btn np-btn-danger" data-np="dupdeduct" style="margin-left:auto">선택한 학생 차감</button>
        </div>` : ''}
        <div class="np-table-wrap"><table class="np-table">
          <thead><tr><td></td><td><b>학생</b></td><td class="np-td-num"><b>더 받은 양</b></td><td class="np-td-num"><b>이미 정정</b></td><td class="np-td-num"><b>차감할 양</b></td><td><b>많이 받은 날</b></td></tr></thead>
          <tbody>${ded.map(x => `<tr>
            <td>${x.total > 0 ? `<input type="checkbox" data-np="dupsel:${esc(x.id)}" ${S.dupSel.has(x.id) ? 'checked' : ''}>` : '✅'}</td>
            <td><b>${esc(x.name)}</b> <span class="np-muted">${esc(x.id)}</span></td>
            <td class="np-td-num">${x.over}</td><td class="np-td-num">${x.fixed || '-'}</td>
            <td class="np-td-num ${x.total ? 'np-minus' : ''}">${x.total ? '-' + x.total : '완료'}</td>
            <td class="np-td-time">${esc((x.days || []).join(', '))}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>` : '';
    const daily = d.daily || [];
    const bad = daily.filter(r => r.excess > 0);
    const shown = bad.length ? bad : daily.slice(0, 20);
    const dailyHtml = `
      <div class="np-section">
        <div class="np-section-title">📅 날짜별 단어 포인트 점검 (${esc(d.since || '')} 이후)</div>
        <div class="np-hint">포인트에 적힌 단어 <b>추가·외움 횟수</b>와 '기록' 시트의 <b>실제 기록</b>을 비교합니다.
          포인트 쪽이 더 많으면 <span class="np-minus">빨간색</span>으로 표시됩니다(같은 기록이 두 번 적립된 것).
          외움은 등록 24시간 뒤에만 인정되므로 실제 기록보다 적은 것은 정상입니다.
          ${bad.length ? `<br><b class="np-minus">이상한 날 ${bad.length}건</b>` : (daily.length ? '<br>이상한 날은 없습니다. 포인트가 많은 순으로 20건을 보여 줍니다.' : '')}</div>
        ${shown.length ? `<div class="np-table-wrap"><table class="np-table">
          <thead><tr><td><b>날짜</b></td><td><b>학생</b></td><td class="np-td-num"><b>단어 pt</b></td>
            <td class="np-td-num"><b>적립된 추가</b></td><td class="np-td-num"><b>실제 추가</b></td>
            <td class="np-td-num"><b>적립된 외움</b></td><td class="np-td-num"><b>실제 외움</b></td><td class="np-td-num"><b>초과</b></td></tr></thead>
          <tbody>${shown.map(r => `<tr>
            <td class="np-td-time">${esc(r.day)}</td><td><b>${esc(r.name)}</b> <span class="np-muted">${esc(r.id)}</span></td>
            <td class="np-td-num">${r.pts}</td>
            <td class="np-td-num ${r.overAdd ? 'np-minus' : ''}">${r.add}</td><td class="np-td-num">${r.logAdd}${r.repeatWords ? ` <span class="np-muted">(같은 단어 ${r.repeatWords})</span>` : ''}</td>
            <td class="np-td-num ${r.overMemo ? 'np-minus' : ''}">${r.memo}</td><td class="np-td-num">${r.logMemo}</td>
            <td class="np-td-num ${r.excess ? 'np-minus' : ''}">${r.excess ? '+' + r.excess : '-'}</td></tr>`).join('')}</tbody>
        </table></div>` : '<div class="np-empty np-empty-small">최근 단어 포인트 기록이 없습니다.</div>'}
      </div>`;
    if (!d.students.length) return head + dedHtml + dailyHtml + `<div class="np-empty np-empty-small">중복으로 저장된 단어가 없습니다. 👍</div>` + multi;
    const list = d.students.map(st => `
      <details class="np-dup">
        <summary><b>${esc(st.name)}</b> <span class="np-muted">${esc(st.id)}${st.role === 'inactive' ? ' · 휴원' : ''}</span>
          <span class="np-dup-sum">중복 단어 ${st.dupWords}개 · 남는 줄 ${st.dupRows}줄 ·
          <span class="${st.extraPts ? 'np-minus' : 'np-muted'}">중복 포인트 ${st.extraPts}pt</span></span></summary>
        <div class="np-table-wrap"><table class="np-table">
          <thead><tr><td><b>단어</b></td><td class="np-td-num"><b>줄 수</b></td><td><b>뜻 (시트 줄 번호)</b></td><td><b>추가 기록</b></td><td class="np-td-num"><b>중복pt</b></td></tr></thead>
          <tbody>${st.words.map(w => `<tr>
            <td><b>${esc(w.word)}</b></td><td class="np-td-num">${w.count}</td>
            <td>${w.meanings.map((m, i) => `${esc(m || '(뜻 없음)')} <span class="np-muted">#${w.rows[i]}</span>`).join('<br>')}</td>
            <td class="np-td-time">${w.adds.length ? w.adds.map(esc).join('<br>') : '<span class="np-muted">기록 없음</span>'}</td>
            <td class="np-td-num ${w.extraPts ? 'np-minus' : ''}">${w.extraPts}</td></tr>`).join('')}</tbody>
        </table></div>
      </details>`).join('');
    return head + dedHtml + dailyHtml + `
      <div class="np-section">
        <div class="np-section-title">중복이 있는 학생 ${d.students.length}명 · 남는 줄 ${d.totalRows}줄 · 중복 포인트 합계 최대 ${d.totalExtra}pt</div>
        ${list}
      </div>` + multi;
  }

  /* ---------- 입력값 기억 (화면을 다시 그려도 지워지지 않도록) ---------- */
  function syncForms() {
    if ($('npAmount')) S.form.amount = $('npAmount').value;
    if ($('npReason')) S.form.reason = $('npReason').value;
    if ($('npNoticeTitle')) S.notice.title = $('npNoticeTitle').value;
    if ($('npNoticeBody')) S.notice.body = $('npNoticeBody').value;
    if ($('npNoticeImportant')) S.notice.important = $('npNoticeImportant').checked;
    if ($('npNoticeDays')) S.notice.days = $('npNoticeDays').value;
  }
  function updateSelCount(kind) {
    const set = kind === 'pt' ? S.sel : S.nsel;
    const el = document.querySelector(`[data-selcount="${kind}"]`);
    if (el) el.textContent = set.size + '명 선택됨';
  }

  function onInput(e) {
    const t = e.target;
    if (t.dataset && t.dataset.filter) {
      const q = t.value.trim().toLowerCase();
      document.querySelectorAll(`[data-list="${t.dataset.filter}"] .np-student`).forEach(row => {
        row.style.display = (!q || row.dataset.key.indexOf(q) !== -1) ? '' : 'none';
      });
      return;
    }
    syncForms();
  }

  function onChange(e) {
    const t = e.target;
    if (t.dataset && t.dataset.sel) {
      const set = t.dataset.sel === 'pt' ? S.sel : S.nsel;
      if (t.checked) set.add(t.value); else set.delete(t.value);
      updateSelCount(t.dataset.sel);
      return;
    }
    if (t.name === 'npTarget') {
      syncForms();
      S.notice.target = t.value;
      const pick = $('npTargetPick');
      if (pick) pick.style.display = t.value === 'ids' ? '' : 'none';
      return;
    }
    syncForms();
  }

  /* ---------- 버튼 동작 ---------- */
  function onClick(e) {
    const btn = e.target.closest('[data-np]');
    if (!btn) return;
    const raw = btn.dataset.np;
    const cut = raw.indexOf(':');
    const act = cut < 0 ? raw : raw.slice(0, cut);
    const arg = cut < 0 ? '' : raw.slice(cut + 1);
    const actions = {
      close: closeModal,
      tab: () => { syncForms(); switchTab(arg); },
      scope: () => { syncForms(); S.scope = arg; S.admin = null; S.sel.clear(); S.nsel.clear(); render(); loadTab(); },
      selall: () => toggleAll(arg),
      amount: () => { const el = $('npAmount'); if (el) { el.value = arg; syncForms(); } },
      reason: () => { const el = $('npReason'); if (el) { el.value = arg; syncForms(); } },
      adjust: () => adjustPoints(Number(arg), btn),
      cancelentry: () => cancelEntry(arg),
      approve: () => resolveExchange(arg, true, btn),
      reject: () => resolveExchange(arg, false, btn),
      sendnotice: () => sendNotice(btn),
      delnotice: () => deleteNotice(arg),
      exchange: () => requestExchange(btn),
      tk: () => stepTickets(Number(arg)),
      cancelreq: () => cancelRequest(arg),
      perfreload: () => { S.perf = null; render(); loadTab(); },
      dupreload: () => { S.dup = null; render(); loadTab(); },
      dupsel: () => { if (btn.checked) S.dupSel.add(arg); else S.dupSel.delete(arg); _dupCount(); },
      dupall: () => {
        const ids = ((S.dup && S.dup.deduct) || []).filter(x => x.total > 0).map(x => x.id);
        if (btn.checked) ids.forEach(id => S.dupSel.add(id)); else S.dupSel.clear();
        document.querySelectorAll('[data-np^="dupsel:"]').forEach(c => { c.checked = S.dupSel.has(c.dataset.np.slice(7)); });
        _dupCount();
      },
      dupnotify: () => { S.dupNotify = btn.checked; },
      runqueue: () => {
        busy(btn, call('adminRunPointsQueue', [auth()])).then(r => {
          toast(r && r.busy ? '다른 처리가 진행 중입니다. 잠시 후 다시 진단해 주십시오.' : `대기 기록 ${(r && r.processed) || 0}건 처리 완료`, 'success');
          const b = document.querySelector('[data-np="diag"]'); if (b) b.click();
        }).catch(e => alertMsg('처리 실패: ' + ((e && e.message) || e)));
      },
      diag: () => {
        const inp = document.querySelector('[data-npf="diagWho"]');
        const who = ((inp && inp.value) || '').trim();
        if (!who) return alertMsg('학생 이름 또는 ID를 입력하십시오.');
        S.diagWho = who; S.diag = { loading: true }; render();
        call('adminDiagnoseVocabPoints', [auth(), who]).then(g => { S.diag = g; render(); })
          .catch(e => { S.diag = { error: (e && e.message) || String(e) }; render(); });
      },
      dupdeduct: () => deductVocab(btn),
      perfclear: () => showCustomConfirm('속도 기록을 모두 지우시겠습니까?', () => {
        call('adminGetPerf', [auth(), true]).then(d => { S.perf = d; render(); }).catch(e => alertMsg(e.message));
      })
    };
    if (actions[act]) actions[act]();
  }

  function toggleAll(kind) {
    const set = kind === 'pt' ? S.sel : S.nsel;
    const boxes = Array.from(document.querySelectorAll(`[data-list="${kind}"] .np-student`))
      .filter(row => row.style.display !== 'none').map(row => row.querySelector('input'));
    const allOn = boxes.length && boxes.every(b => b.checked);
    boxes.forEach(b => { b.checked = !allOn; if (b.checked) set.add(b.value); else set.delete(b.value); });
    updateSelCount(kind);
  }

  const nameOf = id => { const s = S.admin && S.admin.students.find(x => x.id === id); return s ? s.name : id; };

  function adjustPoints(sign, btn) {
    syncForms();
    const amount = Math.floor(Number(S.form.amount));
    const reason = String(S.form.reason || '').trim();
    const ids = Array.from(S.sel);
    if (!ids.length) return alertMsg('학생을 선택하십시오.');
    if (!(amount >= 1)) return alertMsg('포인트를 1 이상의 숫자로 입력하십시오.');
    if (!reason) return alertMsg('사유를 입력하십시오.');
    const delta = sign * amount;
    const who = ids.length <= 5 ? ids.map(nameOf).join(', ') : `${nameOf(ids[0])} 외 ${ids.length - 1}명`;
    showCustomConfirm(`${esc(who)}<br><b>${fmtPt(delta)}</b> ${sign > 0 ? '적립' : '차감'}하시겠습니까?<br><small>사유: ${esc(reason)}</small>`, () => {
      busy(btn, call('adminAdjustPoints', [auth(), { studentIds: ids, delta: delta, reason: reason }])).then(res => {
        toast(`${res.count}명에게 ${fmtPt(delta)} ${sign > 0 ? '적립' : '차감'} 완료`, 'success');
        S.sel.clear();
        S.form = { amount: '', reason: '' };
        S.admin = null; render(); loadTab();
      }).catch(() => {});
    });
  }

  function _dupCount() { const el = document.querySelector('[data-dupcount]'); if (el) el.textContent = S.dupSel.size + '명 선택됨'; }
  function deductVocab(btn) {
    const list = ((S.dup && S.dup.deduct) || []).filter(x => x.total > 0 && S.dupSel.has(x.id));
    if (!list.length) return alertMsg('차감할 학생을 선택하십시오.');
    const sum = list.reduce((a, x) => a + x.total, 0);
    const who = list.length <= 5 ? list.map(x => `${esc(x.name)} -${x.total}pt`).join('<br>') : `${esc(list[0].name)} 외 ${list.length - 1}명`;
    showCustomConfirm(`단어 포인트 중복 적립분을 차감합니다.<br>${who}<br><b>합계 -${sum}pt</b>${S.dupNotify ? '<br><small>학생에게 정정 알림이 갑니다.</small>' : ''}`, () => {
      busy(btn, call('adminDeductVocabExcess', [auth(), list.map(x => x.id), S.dupNotify])).then(res => {
        const rs = (res && res.results) || [];
        const done = rs.reduce((a, r) => a + r.done, 0);
        const short = rs.filter(r => r.short > 0);
        toast(`${rs.length}명 · 총 -${done}pt 차감 완료`, 'success');
        if (short.length) alertMsg('잔액이 부족해 일부만 차감한 학생: ' + short.map(r => `${r.name}(${r.short}pt 남음)`).join(', '));
        S.dupSel.clear(); S.dup = null; render(); loadTab();
      }).catch(() => {});
    });
  }

  function cancelEntry(id) {
    const h = S.admin && S.admin.ledger.find(x => x.id === id);
    if (!h) return;
    showCustomConfirm(`${esc(h.studentName)} · ${esc(h.reason)} (${fmtPt(h.delta)})<br>이 내역을 취소하시겠습니까?`, () => {
      call('adminCancelPointEntry', [auth(), id]).then(() => {
        toast('취소했습니다.', 'success');
        syncForms(); S.admin = null; render(); loadTab();
      }).catch(e => alertMsg(e.message));
    });
  }

  function resolveExchange(id, approve, btn) {
    const r = S.admin && S.admin.pendingRequests.find(x => x.id === id);
    if (!r) return;
    const run = memo => busy(btn, call('adminResolveExchange', [auth(), id, approve, memo || ''])).then(() => {
      toast(approve ? `${r.studentName} 교환 승인 · ${num(r.points)}pt 차감` : '반려했습니다.', 'success');
      S.admin = null; render(); loadTab();
    }).catch(() => { S.admin = null; loadTab(); });
    if (approve) {
      showCustomConfirm(`<b>${esc(r.studentName)}</b> 학생의 교환 신청을 승인하시겠습니까?<br>${num(r.points)}pt가 바로 차감됩니다.`, () => run(''));
    } else {
      dialog({ title: '교환 신청 반려', desc: r.studentName + ' 학생에게 알림으로 전달됩니다.', okText: '반려',
               fields: [{ placeholder: '반려 사유 (선택)', max: 100 }] }).then(v => { if (v) run(v[0]); });
    }
  }

  function sendNotice(btn) {
    syncForms();
    const n = S.notice;
    const title = String(n.title || '').trim();
    const days = Math.floor(Number(n.days));
    const ids = Array.from(S.nsel);
    if (!title) return alertMsg('제목을 입력하십시오.');
    if (n.target === 'ids' && !ids.length) return alertMsg('받는 학생을 선택하십시오.');
    if (!(days >= 1 && days <= 365)) return alertMsg('게시 기간은 1~365일 사이로 입력하십시오.');
    const label = n.target === 'all' ? '학원 전체 학생' : (n.target === 'managed' ? '내 담당 학생 전체' : `선택한 학생 ${ids.length}명`);
    showCustomConfirm(`<b>${esc(label)}</b>에게 보내시겠습니까?<br><small>${days}일 동안 게시됩니다.</small>`, () => {
      busy(btn, call('adminSendNotice', [auth(), { targetType: n.target, targetIds: ids, title: title, body: n.body, important: n.important, days: days }])).then(() => {
        toast('공지를 보냈습니다.', 'success');
        S.notice = { target: n.target, title: '', body: '', important: false, days: DEFAULT_NOTICE_DAYS };
        S.nsel.clear(); S.sent = null;
        switchTab('sent');
      }).catch(() => {});
    });
  }

  function deleteNotice(id) {
    showCustomConfirm('이 공지를 삭제하시겠습니까?<br><small>학생 화면에서도 바로 사라집니다.</small>', () => {
      call('adminDeleteNotice', [auth(), id]).then(() => {
        toast('삭제했습니다.', 'success');
        S.sent = (S.sent || []).filter(n => n.id !== id);
        render();
      }).catch(e => alertMsg(e.message));
    });
  }

  // 교환권 장 수 +/− (1장 ~ 신청 가능한 최대 장 수)
  function stepTickets(d) {
    const box = document.querySelector('#npOverlay .np-stepper');
    if (!box) return;
    const max = Number(box.dataset.max) || 1, unit = Number(box.dataset.unit) || 100;
    S.tickets = Math.min(max, Math.max(1, (S.tickets || 1) + d));
    $('npTicketCount').textContent = S.tickets;
    $('npTicketPt').textContent = num(S.tickets * unit) + 'pt';
    box.querySelector('[data-np="tk:-1"]').disabled = S.tickets <= 1;
    box.querySelector('[data-np="tk:1"]').disabled = S.tickets >= max;
  }

  function requestExchange(btn) {
    const tickets = Number(S.tickets) || 0;
    const unit = (S.myPoints && S.myPoints.points.unit) || 100;
    if (!(tickets >= 1)) return;
    showCustomConfirm(`교환권 <b>${tickets}장</b> (${num(tickets * unit)}pt)을 신청하시겠습니까?<br><small>선생님이 승인하면 포인트가 차감됩니다.</small>`, () => {
      busy(btn, call('requestPointExchange', [me().id, tickets])).then(() => {
        S.tickets = 1;
        toast('신청했습니다. 선생님 승인을 기다려 주십시오.', 'success');
        loadTab();
      }).catch(() => {});
    });
  }

  function cancelRequest(id) {
    showCustomConfirm('교환 신청을 취소하시겠습니까?', () => {
      call('cancelPointExchange', [me().id, id]).then(() => { toast('신청을 취소했습니다.', 'success'); loadTab(); })
        .catch(e => { alertMsg(e.message); loadTab(); });
    });
  }

  /* ---------- 시작 ---------- */
  // 모달 밖(상단 종, 홈 카드, 메뉴)에 있는 버튼
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-np^="open"]');
    if (!btn || btn.closest('#npOverlay')) return;
    const arg = btn.dataset.np.split(':')[1] || '';
    openModal(arg);
  });
  // 다른 탭에 있다가 돌아오면 새 알림 확인
  document.addEventListener('visibilitychange', () => { if (!document.hidden && me()) refresh().catch(() => {}); });

  window.NP = { askPassword: askPassword, askPin: askPin, onAuthChange: onAuthChange, open: openModal, close: closeModal, refresh: refresh, prime: prime, renderHome: renderHomeCard, week: function () { return S.home && S.home.week || null; } };
})();
