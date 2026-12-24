/* ===================== 👥 학생 관리 (관리자) — 시안 B: 왼쪽 학생 목록 + 오른쪽 학생 카드 =====================
 * 목록(검색·담당·상태·경고 거르기) · 학생 카드(이번 주 과제·정답률·단어 연속·포인트, 최근 과제, 바로 가기, 계정, 휴원·삭제)
 * 추가(한 명 / 여러 명 붙여넣기) · 정보 변경 · 휴원 · 담당 일괄 변경 · 삭제
 * 학생 카드: 목록과 함께 온 details(최근 과제) + getVocabOverview(단어 연속·외움)
 * 빨리 열기: 관리자로 들어오면 뒤에서 미리 받아 두고(warm), 아직 못 받았으면 명단만 먼저 받아 보여 줍니다(partial).
 * 서버: adminListStudents / adminAddStudents / adminUpdateStudent / adminUpdateStudents /
 *       adminStudentDataSummary / adminDeleteStudent  (Code.gs [학생 관리])
 * - ID는 바꾸지 않습니다. 풀이 기록·과제·포인트·단어장이 모두 ID로 이어져 있습니다.
 */
window.STM = (function () {
  const S = { data: null, q: '', mgr: 'mine', status: '재원', flag: '', cur: '', sel: new Set(), busy: false, bound: false,
    det: new Map(), vo: null, voErr: '',
    seq: 0, loading: false, gotFull: false, at: 0, err: '', warmed: false };   // 받는 중인 번호 · 받는 중 · 이번에 전체를 받았는지 · 받은 시각
  const FRESH_MS = 60000;   // 받은 지 이 시간 안이면 다시 열어도 새로 받지 않음
  const EMPTY_DET = { recent: [], week: { total: 0, done: 0 }, weekly30: 0, acc: { correct: 0, total: 0 }, asgTotal: 0 };
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const me = () => (typeof CURRENT_USER !== 'undefined' && CURRENT_USER) ? CURRENT_USER : null;
  const auth = () => { const u = me(); return { id: u ? u.id : '', token: u ? (u.token || '') : '' }; };
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(esc(m), t || 'info'); };
  const alertMsg = m => { if (typeof showCustomAlert === 'function') showCustomAlert(esc(m)); else alert(m); };
  const ID_RE = /^[0-9A-Za-z가-힣_.\-]{2,30}$/;

  function call(fn, args) {
    return gsCall(fn, args).catch(err => {
      let m = String(err && err.message ? err.message : err).replace(/^Error:\s*/, '');
      if (typeof isMissingServerFunction === 'function' && isMissingServerFunction(m)) m = '구글 스크립트(Code.gs)를 새 버전으로 배포해야 학생 관리를 쓸 수 있습니다.';
      throw new Error(m);
    });
  }
  function busy(btn, p) {
    if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = '처리 중...'; }
    return p.finally(() => { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || btn.textContent; } });
  }
  const mgrName = id => { const m = S.data && S.data.managers.find(x => x.id === id); return m ? m.name : (id ? id : ''); };

  /* ---------- 화면 틀 ---------- */
  function shell() {
    const page = $('studentsPage');
    if (!page || page.dataset.ready) return;
    page.dataset.ready = '1';
    page.innerHTML = `
      <div class="stm-head">
        <h2>👥 학생 관리</h2>
        <div class="stm-head-btns">
          <button type="button" class="stm-btn" data-stm="reload" title="새로 고침">↻</button>
          <button type="button" class="stm-btn" data-stm="paste">📋 여러 명 추가</button>
          <button type="button" class="stm-btn stm-primary" data-stm="add">＋ 학생 추가</button>
        </div>
      </div>
      <div class="stm-lay" id="stmLay">
        <aside class="stm-side" aria-label="학생 목록">
          <input type="search" id="stmQ" placeholder="🔍 이름·ID·메모" autocomplete="off">
          <div class="stm-row">
            <select id="stmMgr" aria-label="담당 선생님"></select>
            <span class="stm-seg" id="stmStatusSeg"><button type="button" data-stm-status="재원">재원</button><button type="button" data-stm-status="휴원">휴원</button><button type="button" data-stm-status="">전체</button></span>
          </div>
          <div class="stm-flags" id="stmFlags"></div>
          <label class="stm-allpick"><input type="checkbox" data-stm-all> <span id="stmCount" class="stm-muted"></span></label>
          <div id="stmList" class="stm-list"><div class="stm-empty">불러오는 중...</div></div>
          <div id="stmBulk" class="stm-bulk" hidden></div>
        </aside>
        <div class="stm-main" id="stmMain"></div>
      </div>
      <div id="stmModal" class="stm-modal" hidden><div class="stm-modal-box" role="dialog" aria-modal="true"></div></div>`;
    bind(page);
    window.addEventListener('resize', fit);
  }
  // PC: 페이지 전체가 아니라 왼쪽 목록 · 오른쪽 카드가 따로 스크롤되도록 높이를 화면에 맞춤
  function fit() {
    const lay = $('stmLay');
    if (!lay || !lay.offsetParent) return;
    if (window.innerWidth <= 900) { lay.style.height = ''; return; }
    const top = lay.getBoundingClientRect().top + window.scrollY;
    const h = Math.max(420, window.innerHeight - top - 16);
    lay.style.height = h + 'px';
    const over = document.documentElement.scrollHeight - window.innerHeight;
    if (over > 0) lay.style.height = Math.max(420, h - over) + 'px';
  }
  function open() {
    shell();
    if (S.data) show();
    if (S.loading) { if (!S.data) { waiting(); loadBasic(S.seq); } return; }   // 미리 받는 중이면 이어서 기다림
    if (S.data && !S.data.partial && Date.now() - S.at < FRESH_MS) return;
    load();
  }
  const waiting = () => { $('stmList').innerHTML = '<div class="stm-empty">⏳ 학생 목록을 불러오는 중...</div>'; setTimeout(fit, 0); };
  function show() { renderFilters(); render(); syncManaged(); if (!S.vo) loadVocab(); setTimeout(fit, 0); }
  // quiet: 화면을 열기 전에 뒤에서 미리 받기
  function load(quiet) {
    const seq = ++S.seq;
    S.loading = true; S.gotFull = false; S.err = '';
    if (!quiet && !S.data) { waiting(); loadBasic(seq); }
    return call('adminListStudents', [auth()]).then(d => { if (seq === S.seq) apply(d); }).catch(e => {
      if (seq !== S.seq) return;
      S.loading = false;
      if (!$('stmList')) return;                                  // 미리 받기 실패: 열 때 다시 받음
      if (!S.data) { $('stmList').innerHTML = `<div class="stm-empty stm-err">${esc(e.message)}</div>`; renderMain(); return; }
      S.err = e.message;                                          // 보이는 목록은 그대로 두고 알림
      toast('학생 목록을 새로 받지 못했습니다: ' + e.message, 'error');
      renderMain();
    });
  }
  // 명단만 먼저. 전체가 먼저 왔거나 실패하면 아무것도 하지 않음
  function loadBasic(seq) {
    call('adminListStudents', [auth(), { basic: true }]).then(d => { if (seq === S.seq && !S.gotFull) apply(d); }).catch(() => {});
  }
  function apply(d) {
    const u = me();
    if (!u || !d || !d.me || d.me.id !== u.id) return;
    S.data = d;
    if (!d.partial) {
      S.gotFull = true; S.loading = false; S.at = Date.now();
      S.det.clear();
      if (d.details) d.students.forEach(s => S.det.set(s.id, { data: d.details[s.id] || EMPTY_DET }));   // 예전 서버면 학생을 누를 때 받음
    }
    // 선생님은 담당 학생만 받음. 원장은 처음에 전체 선생님
    if (d.me.director && S.mgr === 'mine') S.mgr = '';
    if ($('stmList')) { show(); loadVocab(); }
  }
  // 관리자로 들어오면 잠시 뒤(첫 화면을 먼저 받은 다음) 한 번 미리 받아 둡니다.
  function warm() {
    if (S.warmed) return;
    S.warmed = true;
    const u = me();
    setTimeout(() => { if (u && me() === u && !S.data && !S.loading) load(true); }, 3000);
  }
  // 단어 연속 공부 · 외움 비율 (단어장조회와 같은 요약, 한 번에 모든 학생)
  function loadVocab() {
    const list = S.data.students.slice(0, 300).map(s => ({ id: s.id, name: s.name }));
    if (S.voSeq === S.seq) return;      // 이번 목록으로 이미 받는 중
    const seq = S.voSeq = S.seq;
    S.voErr = '';                       // 새로 받는 동안은 앞서 받은 단어 기록을 그대로 보여 줌
    gsCall('getVocabOverview', [list]).then(r => { if (seq !== S.voSeq) return; S.vo = (r && r.students) || {}; renderList(); renderMain(); })
      .catch(() => { if (seq !== S.voSeq) return; S.voErr = '단어 기록을 불러오지 못했습니다.'; renderMain(); });
  }
  function loadDetail(id, force) {
    const c = S.det.get(id);
    if (c && !force && (c.loading || c.data)) return;
    S.det.set(id, { loading: true });
    call('adminStudentDetail', [auth(), id]).then(d => S.det.set(id, { data: d }))
      .catch(e => S.det.set(id, { err: e.message }))
      .finally(() => { if (S.cur === id) renderMain(); });
  }
  // 과제출제·주간평가의 학생 고르기 목록도 새 목록으로 맞춥니다.
  function syncManaged() {
    const d = S.data, u = me();
    if (!d || !u || typeof MANAGED_STUDENTS === 'undefined') return;
    MANAGED_STUDENTS = d.students.filter(s => s.managerId === u.id && s.status === '재원').map(s => ({ id: s.id, name: s.name }));
    const html = '<option value="">학생 선택</option>' + MANAGED_STUDENTS.map(s => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.id)})</option>`).join('');
    ['targetStudentSelect', 'weeklyStudentSelect'].forEach(id => {
      const el = $(id); if (!el) return;
      const keep = el.value; el.innerHTML = html; el.value = keep;
    });
  }
  function renderFilters() {
    const d = S.data;
    // 선생님: 서버가 담당 학생만 보내므로 거를 것이 없음 → 숨김. 원장: 전체/선생님별/담당 없음
    $('stmMgr').style.display = d.me.director ? '' : 'none';
    if (!d.me.director) S.mgr = 'mine';
    const opts = (d.me.director ? [] : [['mine', '내 학생']]).concat([['', '전체 선생님']]).concat(d.managers.filter(m => m.id !== d.me.id).map(m => [m.id, m.name + ' 선생님'])).concat([['-', '담당 없음']]);
    $('stmMgr').innerHTML = opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
    $('stmMgr').value = S.mgr;
    document.querySelectorAll('#stmStatusSeg [data-stm-status]').forEach(b => b.classList.toggle('on', b.dataset.stmStatus === S.status));
  }
  const open_ = s => Math.max(0, (s.asgTotal || 0) - (s.asgDone || 0));   // 안 끝낸 과제 수
  const FLAGS = [['nopin', 'PIN 없음', s => !s.hasPin && s.status !== '휴원'], ['open', '안 끝낸 과제 2개+', s => open_(s) >= 2],
    ['nomgr', '담당 없음', s => !s.managerId]];
  function visible(noFlag) {
    const d = S.data;
    const q = S.q.trim().toLowerCase();
    const fl = !noFlag && FLAGS.find(f => f[0] === S.flag);
    return d.students.filter(s => {
      if (fl && !fl[2](s)) return false;
      if (S.status && s.status !== S.status) return false;
      if (S.mgr === 'mine' && s.managerId !== d.me.id) return false;
      if (S.mgr === '-' && s.managerId) return false;
      if (S.mgr && S.mgr !== 'mine' && S.mgr !== '-' && s.managerId !== S.mgr) return false;
      if (q && (s.name + ' ' + s.id + ' ' + s.memo).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }
  function render() { renderList(); renderMain(); }
  function renderList() {
    const d = S.data;
    if (!d) return;
    [...S.sel].forEach(id => { if (!d.students.some(s => s.id === id)) S.sel.delete(id); });
    const base = visible(true);
    $('stmFlags').innerHTML = FLAGS.map(([k, t, fn]) => {
      const n = base.filter(fn).length;
      if (!n && S.flag !== k) return '';
      return `<button type="button" class="stm-flag${S.flag === k ? ' on' : ''}" data-stm-flag="${k}">${t} ${n}</button>`;
    }).join('') + (S.flag ? '<button type="button" class="stm-flag x" data-stm-flag="">✕ 거르기 해제</button>' : '');
    const list = visible();
    $('stmCount').textContent = `${list.length}명` + (list.length !== d.students.length ? ` / 전체 ${d.students.length}명` : '');
    const all = document.querySelector('#studentsPage [data-stm-all]');
    if (all) all.checked = list.length > 0 && list.every(s => S.sel.has(s.id));
    if (S.cur && !d.students.some(s => s.id === S.cur)) S.cur = '';
    if (!S.cur && list.length) S.cur = list[0].id;
    if (!list.length) {
      $('stmList').innerHTML = `<div class="stm-empty">${d.students.length ? '조건에 맞는 학생이 없습니다.' : '등록된 학생이 없습니다. [＋ 학생 추가]로 넣어 주세요.'}</div>`;
      renderBulk(); return;
    }
    const showMgr = S.mgr !== 'mine';
    const item = s => {
      const o = S.vo && S.vo[s.id];
      const tags = (!s.hasPin && s.status !== '휴원' ? '<span class="stm-tag warn">PIN</span>' : '') +
        (open_(s) >= 2 ? `<span class="stm-tag warn">미완 ${open_(s)}</span>` : '') +
        (o && o.streak ? `<span class="stm-tag fire">🔥${o.streak}</span>` : '');
      const sub = [s.id, showMgr ? (s.managerId ? mgrName(s.managerId) : '담당 없음') : '', s.memo].filter(Boolean).join(' · ');
      return `<div class="stm-st${s.id === S.cur ? ' on' : ''}${s.status === '휴원' ? ' off' : ''}" data-stm-open="${esc(s.id)}">
        <input type="checkbox" data-stm-pick="${esc(s.id)}" ${S.sel.has(s.id) ? 'checked' : ''} aria-label="${esc(s.name)} 선택">
        <span class="stm-av">${esc(String(s.name || '?').slice(0, 1))}</span>
        <span class="stm-st-t"><b>${esc(s.name)}</b>${tags}<small title="${esc(sub)}">${esc(sub)}</small></span></div>`;
    };
    let html;
    if (!S.status) {
      const on = list.filter(s => s.status !== '휴원'), off = list.filter(s => s.status === '휴원');
      html = (on.length ? `<div class="stm-grp">재원 · ${on.length}</div>` + on.map(item).join('') : '') +
        (off.length ? `<div class="stm-grp">휴원 · ${off.length}</div>` + off.map(item).join('') : '');
    } else html = list.map(item).join('');
    $('stmList').innerHTML = html;
    renderBulk();
  }

  /* ---------- 오른쪽: 학생 카드 ---------- */
  const md = d => d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : '';
  function renderMain() {
    const box = $('stmMain');
    if (!box) return;
    const d = S.data;
    if (!d) { box.innerHTML = ''; return; }
    const s = d.students.find(x => x.id === S.cur);
    if (!s) { box.innerHTML = '<div class="stm-card stm-empty">👈 왼쪽에서 학생을 고르면 학생 카드가 보입니다.</div>'; return; }
    const part = !!d.partial;          // 명단만 온 상태: 포인트·과제는 곧 채워짐
    if (!part) loadDetail(s.id);
    const det = part ? (S.err ? { err: S.err } : { loading: true }) : S.det.get(s.id) || { loading: true };
    const x = det.data;
    const o = S.vo ? (S.vo[s.id] || {}) : null;
    const off = s.status === '휴원';
    const pct = o && o.words ? Math.round(o.memorized / o.words * 100) : 0;
    const acc = x && x.acc.total ? Math.round(x.acc.correct / x.acc.total * 100) : null;
    const wait = `<span class="stm-muted">${part && S.err ? '-' : '…'}</span>`;
    const stat = (v, t, cls) => `<div class="stm-stat"><b${cls ? ` class="${cls}"` : ''}>${v}</b><span>${t}</span></div>`;
    const dots = o && Array.isArray(o.d7) ? `<span class="stm-dots">${o.d7.map(v => `<i class="${v ? 'on' : ''}${v && v[2] ? ' t' : ''}"></i>`).join('')}</span>` : '';
    const recent = det.err ? `<div class="stm-err">${esc(det.err)} <button type="button" class="stm-btn stm-sm" data-stm="${part ? 'reload' : 'det-retry'}">다시</button></div>`
      : !x ? '<div class="stm-muted">불러오는 중...</div>'
      : !x.recent.length ? '<div class="stm-muted">아직 받은 과제가 없습니다.</div>'
      : '<div class="stm-asg">' + x.recent.map(a => {
          const sc = a.correct !== null && a.total ? `<b class="${a.correct / a.total < 0.6 ? 'bad' : ''}">${a.correct}/${a.total}</b>` : a.done ? '<b>완료</b>' : '<span class="stm-tag warn">안 끝냄</span>';
          return `<div class="stm-asg-row"><span class="stm-muted">${md(a.date)}</span><span class="t" title="${esc(a.title)}">${a.weekly ? '<span class="stm-tag blue">주간</span>' : ''}${esc(a.title)}</span>${sc}</div>`;
        }).join('') + '</div>';
    box.innerHTML = `
      <div class="stm-card stm-prof">
        <span class="stm-av big">${esc(String(s.name || '?').slice(0, 1))}</span>
        <div class="stm-prof-t"><div class="stm-nm">${esc(s.name)} ${off ? '<span class="stm-chip stm-chip-off">휴원</span>' : '<span class="stm-chip">재원</span>'}</div>
          <div class="stm-muted"><span class="stm-mono">${esc(s.id)}</span> · 담당 ${s.managerId ? esc(mgrName(s.managerId)) + ' 선생님' : '없음'}${s.memo ? ' · ' + esc(s.memo) : ''}</div></div>
        <span class="stm-sp"></span><button type="button" class="stm-btn" data-stm="edit" data-id="${esc(s.id)}">✏️ 정보 수정</button>
      </div>
      <div class="stm-card"><h4>이번 주 한눈에 <span class="stm-muted">최근 7일</span></h4>
        <div class="stm-stats">
          ${stat(x ? `${x.week.done} / ${x.week.total}` : wait, '이번 주 과제 완료')}
          ${stat(x ? (acc !== null ? acc + '%' : '-') : wait, '최근 과제 5개 정답률', acc !== null && acc < 60 ? 'bad' : '')}
          ${stat(o ? (o.streak ? `🔥 ${o.streak}일` : '0일') : (S.voErr ? '-' : wait), `단어 연속 공부${o && o.words ? ` · 외움 ${pct}%` : ''}`, 'fire')}
          ${stat(part ? wait : Number(s.points || 0).toLocaleString(), '포인트')}
        </div>
        <div class="stm-row stm-sub">${dots ? `<span class="stm-muted">최근 7일 단어</span>${dots}` : ''}<span class="stm-sp"></span>
          <span class="stm-muted">${part ? '' : s.lastAsg ? '마지막 과제 ' + md(s.lastAsg) : '받은 과제 없음'}${x && x.weekly30 ? ` · 최근 30일 주간평가 ${x.weekly30}회` : ''}</span></div>
      </div>
      <div class="stm-card"><h4>최근 과제</h4>${recent}</div>
      <div class="stm-card"><h4>바로 가기 <span class="stm-muted">이 학생을 고른 채로 열립니다</span></h4>
        <div class="stm-links">
          <button type="button" class="stm-btn" data-stm="go" data-go="hist">📋 배부기록${s.asgTotal ? ` (과제 ${s.asgTotal}개)` : ''}</button>
          <button type="button" class="stm-btn" data-stm="go" data-go="vocab">📖 단어장${o && o.words ? ` (${o.words}개)` : ''}</button>
          <button type="button" class="stm-btn" data-stm="go" data-go="create" ${off ? 'disabled title="휴원 학생에게는 과제를 낼 수 없습니다."' : ''}>✏️ 과제 내기</button>
          <button type="button" class="stm-btn" data-stm="go" data-go="weekly" ${off ? 'disabled title="휴원 학생에게는 주간평가를 낼 수 없습니다."' : ''}>🗓 주간평가 출제</button>
        </div>
      </div>
      <div class="stm-card"><h4>계정</h4>
        <dl class="stm-kv">
          <dt>로그인 ID</dt><dd class="stm-mono">${esc(s.id)}</dd><dd class="stm-muted">바꿀 수 없음</dd>
          <dt>로그인 PIN</dt><dd>${s.hasPin ? '✅ 등록됨' : '⬜ 아직 없음 <span class="stm-muted">(처음 로그인할 때 정합니다)</span>'}</dd>
            <dd>${s.hasPin ? `<button type="button" class="stm-btn stm-sm" data-stm="pin-reset" data-id="${esc(s.id)}">PIN 초기화</button>` : ''}</dd>
          <dt>메모</dt><dd>${s.memo ? esc(s.memo) : '<span class="stm-muted">없음</span>'}</dd><dd><button type="button" class="stm-btn stm-sm" data-stm="edit" data-id="${esc(s.id)}">수정</button></dd>
        </dl>
      </div>
      <div class="stm-card stm-danger-card"><h4>휴원 · 삭제</h4>
        <div class="stm-row"><span class="stm-muted">${off ? '다시 다니면 재원으로 바꾸세요. 기록이 그대로 이어집니다.' : '잠시 쉬면 휴원(로그인·출제에서 빠지고 기록은 남음), 그만두면 삭제.'}</span><span class="stm-sp"></span>
          <button type="button" class="stm-btn" data-stm="toggle-off" data-id="${esc(s.id)}">${off ? '재원으로' : '휴원으로'}</button>
          <button type="button" class="stm-btn stm-danger" data-stm="del" data-id="${esc(s.id)}">삭제…</button></div>
      </div>`;
  }

  /* ---------- 바로 가기: 다른 화면을 이 학생으로 열기 ---------- */
  function go(kind) {
    const s = S.data && S.data.students.find(x => x.id === S.cur);
    if (!s || typeof routeTo !== 'function') return;
    const stu = { id: s.id, name: s.name };
    const ensureOpt = sel => {
      if (sel && ![...sel.options].some(o => o.value === s.id)) {
        const op = document.createElement('option'); op.value = s.id; op.textContent = `${s.name} (${s.id})`; op.setAttribute('data-name', s.name); sel.appendChild(op);
      }
    };
    if (kind === 'hist') {
      try { HS_WANT = 'id:' + s.id; HS_CUR = HS_WANT; HS_FILTER = 'all'; } catch (e) {}
      const q = $('hsSearch'); if (q) q.value = '';
      routeTo('admin-history');
      if (typeof setHistView === 'function') setHistView('student');
    } else if (kind === 'vocab') {
      if (typeof AV !== 'undefined') AV.openNext = stu;
      routeTo('admin-vocab');
    } else if (kind === 'create') {
      routeTo('admin-create');
      ensureOpt($('targetStudentSelect'));
      if (typeof setMakerStudents === 'function') setMakerStudents([stu]);
    } else if (kind === 'weekly') {
      routeTo('weekly');
      const sel = $('weeklyStudentSelect');
      ensureOpt(sel);
      if (sel && sel.value !== s.id) { sel.value = s.id; sel.dispatchEvent(new Event('change')); }
    }
  }
  function renderBulk() {
    const bar = $('stmBulk');
    const n = S.sel.size;
    bar.hidden = !n;
    if (!n) return;
    const d = S.data;
    bar.innerHTML = `<b>${n}명 선택</b>
      <label>담당 <select id="stmBulkMgr"><option value="">(담당 없음)</option>${d.managers.map(m => `<option value="${esc(m.id)}"${m.id === d.me.id ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
      <button type="button" class="stm-btn stm-sm" data-stm="bulk-mgr">적용</button>
      <button type="button" class="stm-btn stm-sm" data-stm="bulk-off">휴원으로</button>
      <button type="button" class="stm-btn stm-sm" data-stm="bulk-on">재원으로</button>
      <button type="button" class="stm-btn stm-sm stm-ghost" data-stm="bulk-clear">선택 해제</button>`;
  }

  /* ---------- 대화상자 ---------- */
  function modal(html) {
    const m = $('stmModal');
    m.querySelector('.stm-modal-box').innerHTML = html;
    m.hidden = false;
    const f = m.querySelector('input:not([type=checkbox]):not([readonly]), textarea');
    if (f) setTimeout(() => f.focus(), 30);
  }
  function closeModal() { $('stmModal').hidden = true; }
  function mgrOptions(sel) {
    return '<option value="">(담당 없음)</option>' + S.data.managers.map(m => `<option value="${esc(m.id)}"${m.id === sel ? ' selected' : ''}>${esc(m.name)} (${esc(m.id)})</option>`).join('');
  }
  function editDialog(id) {
    const d = S.data;
    const s = id ? d.students.find(x => x.id === id) : { id: '', name: '', managerId: d.me.id, status: '재원', memo: '' };
    if (!s) return;
    modal(`
      <div class="stm-modal-head"><b>${id ? '학생 정보 변경' : '학생 추가'}</b><button type="button" class="stm-x" data-stm="close" aria-label="닫기">×</button></div>
      <div class="stm-form">
        <label>ID ${id ? '<span class="stm-muted">(바꿀 수 없음 — 모든 기록이 ID로 이어져 있습니다)</span>' : '<span class="stm-muted">(로그인할 때 쓰는 값 · 2~30자, 한글·영문·숫자·_ . -)</span>'}
          <input type="text" id="stmFId" value="${esc(s.id)}" ${id ? 'readonly' : ''} autocomplete="off" spellcheck="false"></label>
        <label>이름 <input type="text" id="stmFName" value="${esc(s.name)}" maxlength="20" autocomplete="off"></label>
        <label>담당 선생님 <select id="stmFMgr">${mgrOptions(s.managerId)}</select></label>
        <div class="stm-radio">상태
          <label><input type="radio" name="stmFSt" value="재원" ${s.status !== '휴원' ? 'checked' : ''}> 재원</label>
          <label><input type="radio" name="stmFSt" value="휴원" ${s.status === '휴원' ? 'checked' : ''}> 휴원 <span class="stm-muted">(로그인·출제·공지 대상에서 빠지고 기록은 남습니다)</span></label>
        </div>
        <label>메모 <textarea id="stmFMemo" rows="3" maxlength="500" placeholder="학교·학년·연락처 등">${esc(s.memo)}</textarea></label>
        ${id ? `<div class="stm-radio">로그인 PIN
          <span>${s.hasPin ? '✅ 등록됨' : '⬜ 아직 없음 <span class="stm-muted">(학생이 처음 로그인할 때 정합니다)</span>'}</span>
          ${s.hasPin ? `<button type="button" class="stm-btn stm-sm" data-stm="pin-reset" data-id="${esc(s.id)}">PIN 초기화</button>` : ''}
        </div>` : ''}
        <div id="stmFErr" class="stm-err"></div>
      </div>
      <div class="stm-modal-foot"><button type="button" class="stm-btn stm-primary" data-stm="save" data-id="${esc(id || '')}">${id ? '저장' : '추가'}</button>
        <button type="button" class="stm-btn" data-stm="close">취소</button></div>`);
  }
  function saveDialog(btn) {
    const isNew = !btn.dataset.id;
    const s = {
      id: $('stmFId').value.trim(), name: $('stmFName').value.trim(), managerId: $('stmFMgr').value,
      status: (document.querySelector('input[name="stmFSt"]:checked') || {}).value || '재원', memo: $('stmFMemo').value
    };
    const err = m => { $('stmFErr').textContent = m; };
    if (isNew) {
      if (!ID_RE.test(s.id)) return err('ID는 2~30자의 한글·영문·숫자·_ . - 로 적어 주세요.');
      if (S.data.students.concat(S.data.managers).some(x => x.id.toLowerCase() === s.id.toLowerCase())) return err('이미 있는 ID입니다.');
    }
    if (!s.name) return err('이름을 적어 주세요.');
    const p = isNew ? call('adminAddStudents', [auth(), [s]]).then(r => { if (r.skipped.length) throw new Error(r.skipped[0].reason); })
      : call('adminUpdateStudent', [auth(), s]);
    busy(btn, p).then(() => { closeModal(); toast(isNew ? `${s.name} 학생을 추가했습니다.` : '저장했습니다.'); load(); })
      .catch(e => err(e.message));
  }

  // PIN 초기화: 학생은 다음 로그인 때 PIN을 새로 정하고, 로그인 유지 중인 기기도 다시 로그인해야 합니다.
  function pinReset(btn) {
    const s = S.data.students.find(x => x.id === btn.dataset.id);
    if (!s) return;
    const run = () => busy(btn, call('adminResetStudentPin', [auth(), s.id])).then(() => {
      s.hasPin = false;
      if (S.loading) load();            // 초기화 전에 읽은 목록이 뒤늦게 덮지 않게
      toast(`${s.name} 학생의 PIN을 초기화했습니다. 다음 로그인 때 새로 정합니다.`);
      if (!$('stmModal').hidden) editDialog(s.id);
      render();
    }).catch(e => { if (!$('stmModal').hidden && $('stmFErr')) $('stmFErr').textContent = e.message; else alertMsg(e.message); });
    const msg = `${esc(s.name)} 학생의 PIN을 초기화할까요?<br>로그인 유지 중인 기기도 로그아웃되고, 다음 로그인 때 PIN을 새로 정합니다.`;
    if (typeof showCustomConfirm === 'function') showCustomConfirm(msg, run);
    else if (confirm(msg.replace('<br>', '\n'))) run();
  }

  /* ---------- 여러 명 붙여넣기 ---------- */
  function pasteDialog() {
    modal(`
      <div class="stm-modal-head"><b>여러 명 추가</b><button type="button" class="stm-x" data-stm="close" aria-label="닫기">×</button></div>
      <div class="stm-form">
        <div class="stm-muted">엑셀에서 <b>ID · 이름 · 담당(선택) · 메모(선택)</b> 순서의 칸을 복사해 붙여 넣으세요. 한 줄에 한 명입니다.
          담당을 비우면 아래 기본 담당으로 들어갑니다. 담당 칸에는 선생님 ID나 이름을 적을 수 있습니다.</div>
        <textarea id="stmPaste" rows="9" spellcheck="false" placeholder="kim01	김민준	ms_lee	고2 대일고&#10;park02	박서연"></textarea>
        <label>기본 담당 <select id="stmPasteMgr">${mgrOptions(S.data.me.id)}</select></label>
        <div id="stmPastePrev" class="stm-paste-prev"></div>
      </div>
      <div class="stm-modal-foot"><button type="button" class="stm-btn stm-primary" data-stm="paste-add" disabled>추가</button>
        <button type="button" class="stm-btn" data-stm="close">취소</button></div>`);
  }
  function parsePaste() {
    const d = S.data;
    const def = $('stmPasteMgr').value;
    const seen = new Set(d.students.concat(d.managers).map(x => x.id.toLowerCase()));
    const rows = [];
    $('stmPaste').value.split(/\r?\n/).forEach(line => {
      if (!line.trim()) return;
      // 엑셀 복사(탭)면 칸 그대로, 아니면 쉼표나 띄어쓰기로 나눕니다. (네 번째 칸부터는 메모)
      let cells = line.indexOf('\t') >= 0 ? line.split('\t') : line.indexOf(',') >= 0 ? line.split(',') : line.trim().split(/\s+/);
      cells = cells.map(c => c.trim());
      if (/^(id|아이디)$/i.test(cells[0])) return;          // 머리글 줄
      const [id, name, mgr] = cells, memo = cells.slice(3).join(' ').trim();
      const r = { id: id || '', name: name || '', managerId: def, memo: memo || '', status: '재원', err: '' };
      if (mgr) {
        const m = d.managers.find(x => x.id === mgr || x.name === mgr || x.name + '선생님' === mgr.replace(/\s/g, ''));
        if (m) r.managerId = m.id; else r.err = `담당 "${mgr}"을 찾을 수 없음`;
      }
      if (!ID_RE.test(r.id)) r.err = 'ID 형식이 맞지 않음';
      else if (seen.has(r.id.toLowerCase())) r.err = '이미 있는 ID';
      else if (!r.name) r.err = '이름 없음';
      if (!r.err) seen.add(r.id.toLowerCase());
      rows.push(r);
    });
    return rows;
  }
  function renderPaste() {
    const rows = parsePaste();
    const ok = rows.filter(r => !r.err);
    $('stmPastePrev').innerHTML = rows.length ? `<table class="stm-table stm-mini"><thead><tr><th>ID</th><th>이름</th><th>담당</th><th>메모</th><th></th></tr></thead><tbody>` +
      rows.map(r => `<tr class="${r.err ? 'is-err' : ''}"><td class="stm-mono">${esc(r.id)}</td><td>${esc(r.name)}</td><td>${esc(mgrName(r.managerId) || '없음')}</td><td>${esc(r.memo)}</td><td>${r.err ? '⚠ ' + esc(r.err) : '✓'}</td></tr>`).join('') +
      '</tbody></table>' : '';
    const b = document.querySelector('#stmModal [data-stm="paste-add"]');
    b.disabled = !ok.length;
    b.textContent = ok.length ? `${ok.length}명 추가` + (rows.length > ok.length ? ` (${rows.length - ok.length}줄 제외)` : '') : '추가';
  }
  function pasteAdd(btn) {
    const ok = parsePaste().filter(r => !r.err).map(r => ({ id: r.id, name: r.name, managerId: r.managerId, memo: r.memo, status: '재원' }));
    if (!ok.length) return;
    busy(btn, call('adminAddStudents', [auth(), ok])).then(r => {
      closeModal(); load();
      if (r.skipped.length) alertMsg(`${r.added.length}명을 추가했습니다.\n추가하지 못한 학생:\n` + r.skipped.map(x => `· ${x.id}: ${x.reason}`).join('\n'));
      else toast(`${r.added.length}명을 추가했습니다.`);
    }).catch(e => alertMsg(e.message));
  }

  /* ---------- 삭제 ---------- */
  const KIND_LABEL = [
    ['logs', '문제 풀이 기록', '줄'], ['assignments', '과제', '개'], ['results', '과제 결과표', '줄'], ['vocabWords', '단어장 단어', '개'],
    ['vocabLogs', '단어 학습 기록', '줄'], ['points', '포인트 내역', '줄'], ['exchanges', '교환권 신청', '건'], ['notices', '받은 개인 알림', '건'], ['reads', '알림 읽음 표시', '줄']
  ];
  function deleteDialog(id) {
    const s = S.data.students.find(x => x.id === id);
    if (!s) return;
    modal(`
      <div class="stm-modal-head"><b>학생 삭제 — ${esc(s.name)} (${esc(s.id)})</b><button type="button" class="stm-x" data-stm="close" aria-label="닫기">×</button></div>
      <div class="stm-form" id="stmDelBody"><div class="stm-empty">⏳ 이 학생의 기록을 세는 중...</div></div>
      <div class="stm-modal-foot"><button type="button" class="stm-btn" data-stm="close">취소</button></div>`);
    call('adminStudentDataSummary', [auth(), id]).then(sum => {
      if ($('stmModal').hidden) return;
      const c = sum.counts;
      const total = KIND_LABEL.reduce((a, [k]) => a + (c[k] || 0), 0);
      $('stmDelBody').innerHTML = `
        <div class="stm-muted">이 학생이 가진 기록입니다.</div>
        <ul class="stm-data">${KIND_LABEL.map(([k, t, u]) => `<li><span>${t}</span><b>${Number(c[k] || 0).toLocaleString()}${u}</b></li>`).join('')}
          <li><span>포인트 잔액</span><b>${Number(sum.balance || 0).toLocaleString()}pt</b></li></ul>
        ${s.status !== '휴원' ? '<div class="stm-tip">💡 잠시 쉬는 학생이면 삭제 대신 <b>휴원</b>으로 바꾸세요. 기록이 그대로 남고, 다시 재원으로 바꾸면 이어서 씁니다.</div>' : ''}
        <div class="stm-del-choice">
          <label class="stm-opt"><input type="radio" name="stmDelMode" value="member" checked>
            <span><b>멤버에서만 삭제</b><br><span class="stm-muted">로그인할 수 없게 되고 목록에서 사라집니다. 기록은 시트에 남습니다. (같은 ID로 다시 추가하면 기록이 다시 이어집니다)</span></span></label>
          <label class="stm-opt stm-opt-danger"><input type="radio" name="stmDelMode" value="all" ${total ? '' : 'disabled'}>
            <span><b>기록까지 모두 삭제</b><br><span class="stm-muted">위 기록을 모든 시트에서 지웁니다. <b>되돌릴 수 없습니다.</b></span></span></label>
        </div>
        <label id="stmDelConfirm" hidden>확인을 위해 학생 이름 <b>${esc(s.name)}</b>을(를) 입력하세요
          <input type="text" id="stmDelName" autocomplete="off"></label>
        <div id="stmDelErr" class="stm-err"></div>`;
      document.querySelector('#stmModal .stm-modal-foot').innerHTML = `<button type="button" class="stm-btn stm-danger-fill" data-stm="del-run" data-id="${esc(s.id)}">삭제</button>
        <button type="button" class="stm-btn" data-stm="close">취소</button>`;
    }).catch(e => { $('stmDelBody').innerHTML = `<div class="stm-err">${esc(e.message)}</div>`; });
  }
  function deleteRun(btn) {
    const s = S.data.students.find(x => x.id === btn.dataset.id);
    const all = ((document.querySelector('input[name="stmDelMode"]:checked') || {}).value === 'all');
    const name = all ? $('stmDelName').value.trim() : '';
    if (all && name !== s.name) { $('stmDelErr').textContent = '입력한 이름이 학생 이름과 다릅니다.'; return; }
    if (all) btn.closest('.stm-modal-box').querySelector('[data-stm="close"]').disabled = true;
    busy(btn, call('adminDeleteStudent', [auth(), s.id, { withData: all, confirmName: name }])).then(r => {
      closeModal();
      S.sel.delete(s.id);
      toast(all ? `${s.name} 학생과 기록을 모두 삭제했습니다.` : `${s.name} 학생을 멤버에서 삭제했습니다. (기록은 남아 있습니다)`);
      load();
    }).catch(e => { $('stmDelErr').textContent = e.message + (all ? ' — 일부만 지워졌을 수 있습니다. 다시 [삭제]를 누르면 남은 기록을 지웁니다.' : ''); })
      .finally(() => { const c = document.querySelector('#stmModal [data-stm="close"]'); if (c) c.disabled = false; });
  }

  /* ---------- 일괄 변경 ---------- */
  function bulk(btn, patch, label) {
    const ids = [...S.sel];
    if (!ids.length) return;
    busy(btn, call('adminUpdateStudents', [auth(), ids, patch])).then(r => {
      toast(`${r.updated}명을 ${label}.`); S.sel.clear(); load();
    }).catch(e => alertMsg(e.message));
  }

  /* ---------- 이벤트 ---------- */
  function bind(page) {
    if (S.bound) return;
    S.bound = true;
    page.addEventListener('input', e => {
      if (e.target.id === 'stmQ') { S.q = e.target.value; render(); }
      if (e.target.id === 'stmPaste') renderPaste();
    });
    page.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'stmMgr') { S.mgr = t.value; render(); }
      if (t.id === 'stmPasteMgr') renderPaste();
      if (t.dataset.stmPick != null) { t.checked ? S.sel.add(t.dataset.stmPick) : S.sel.delete(t.dataset.stmPick); renderList(); }
      if (t.dataset.stmAll != null) { visible().forEach(s => t.checked ? S.sel.add(s.id) : S.sel.delete(s.id)); renderList(); }
      if (t.name === 'stmDelMode') { const on = t.value === 'all'; $('stmDelConfirm').hidden = !on; if (on) $('stmDelName').focus(); $('stmDelErr').textContent = ''; }
    });
    page.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !$('stmModal').hidden) closeModal();
      if (e.key === 'Enter' && e.target.matches('#stmFId, #stmFName')) { e.preventDefault(); const b = document.querySelector('#stmModal [data-stm="save"]'); if (b) saveDialog(b); }
    });
    page.addEventListener('click', e => {
      if (e.target.id === 'stmModal') { closeModal(); return; }
      const st = e.target.closest('[data-stm-status]');
      if (st) { S.status = st.dataset.stmStatus; renderFilters(); render(); return; }
      const fl = e.target.closest('[data-stm-flag]');
      if (fl) { S.flag = S.flag === fl.dataset.stmFlag ? '' : fl.dataset.stmFlag; render(); return; }
      const row = e.target.closest('[data-stm-open]');
      if (row && !e.target.closest('input')) {
        S.cur = row.dataset.stmOpen;
        document.querySelectorAll('#stmList .stm-st').forEach(x => x.classList.toggle('on', x === row));
        renderMain();
        const m = $('stmMain'); if (m) m.scrollTop = 0;
        if (window.innerWidth <= 900 && m) m.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const b = e.target.closest('[data-stm]');
      if (!b || b.disabled) return;
      const a = b.dataset.stm;
      if (a === 'reload') load();
      else if (a === 'add') editDialog('');
      else if (a === 'edit') editDialog(b.dataset.id);
      else if (a === 'save') saveDialog(b);
      else if (a === 'pin-reset') pinReset(b);
      else if (a === 'paste') pasteDialog();
      else if (a === 'paste-add') pasteAdd(b);
      else if (a === 'del') deleteDialog(b.dataset.id);
      else if (a === 'del-run') deleteRun(b);
      else if (a === 'close') closeModal();
      else if (a === 'bulk-mgr') { const v = $('stmBulkMgr').value; bulk(b, { managerId: v }, `${v ? mgrName(v) + ' 선생님' : '담당 없음'}으로 옮겼습니다`); }
      else if (a === 'bulk-off') bulk(b, { status: '휴원' }, '휴원으로 바꿨습니다');
      else if (a === 'bulk-on') bulk(b, { status: '재원' }, '재원으로 바꿨습니다');
      else if (a === 'bulk-clear') { S.sel.clear(); render(); }
      else if (a === 'go') go(b.dataset.go);
      else if (a === 'det-retry') { loadDetail(S.cur, true); renderMain(); }
      else if (a === 'toggle-off') {
        const s = S.data.students.find(x => x.id === b.dataset.id); if (!s) return;
        const toOff = s.status !== '휴원';
        busy(b, call('adminUpdateStudents', [auth(), [s.id], { status: toOff ? '휴원' : '재원' }])).then(() => {
          toast(`${s.name} 학생을 ${toOff ? '휴원' : '재원'}으로 바꿨습니다.`); load();
        }).catch(e => alertMsg(e.message));
      }
    });
  }

  // 다른 관리자로 다시 로그인하면 화면을 비웁니다.
  function reset() { S.seq++; S.voSeq = -1; S.loading = false; S.gotFull = false; S.at = 0; S.err = ''; S.warmed = false; S.data = null; S.sel.clear(); S.mgr = 'mine'; S.q = ''; S.flag = ''; S.cur = ''; S.det.clear(); S.vo = null; const p = $('studentsPage'); if (p) { p.innerHTML = ''; delete p.dataset.ready; } }
  return { open: open, reset: reset, warm: warm };
})();
