/* ===================== 단어장 ===================== */
// 메인 단어장과 드로어가 같은 VOCAB_CACHE(app-core.js)를 공유합니다.
function vocabList(){ return Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : []; }
let VOCAB_TYPO = {};
let VOCAB_TYPO_READY = false;

function vocabInitTypoOnce(){
  if(VOCAB_TYPO_READY) return;
  if(!hasGsRun()) return;
  google.script.run.withSuccessHandler(function(data){
    VOCAB_TYPO = data || {};
    VOCAB_TYPO_READY = true;
  }).getTypoCorrections();
}
function vocabCorrectTypo(word){
  const lower = String(word||'').toLowerCase();
  return VOCAB_TYPO[lower] || word;
}
let ADMIN_TARGET_VOCAB_USER = null;

/* ===================== [선생님] 단어장조회: 학생별 대시보드 (시안 B) =====================
 * 왼쪽: 학생 목록(getVocabOverview 요약: 단어 수 · 외운 비율 · 마지막 활동)
 * 오른쪽: 학생 요약 + 최근 14/30일 추가·외움 막대(getDailyLogs) + 단어 표(날짜별 묶기 · 이번 주 추가 · 여러 단어 선택)
 * 단어장 시트에는 날짜가 없어서, '기록' 시트의 add 기록으로 단어마다 추가한 날짜를 찾습니다.
 */
const AV = {
  on: false,
  sort: (function () { try { return localStorage.getItem('k2_av_sort') === 'name' ? 'name' : 'recent'; } catch (e) { return 'recent'; } })(),
  group: (function () { try { return localStorage.getItem('k2_av_group') !== '0'; } catch (e) { return true; } })(),
  days: 14,
  ov: null, ovErr: '',
  logs: new Map(),      // 학생 ID → { loading } | { dates: Map(단어→날짜), byDay: Map(날짜→{a,m}), last, err }
  picked: new Set(),    // 선택한 단어(소문자)
  openNext: null        // 다른 화면에서 '이 학생 단어장' 으로 왔을 때 {id, name}
};
function _avDay(offset) {
  const d = new Date(Date.now() + (offset || 0) * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function _avAgo(date) {
  if (!date) return '';
  const n = Math.round((new Date(_avDay(0) + 'T00:00:00') - new Date(date + 'T00:00:00')) / 86400000);
  return n <= 0 ? '오늘' : n === 1 ? '어제' : `${n}일 전`;
}
function _avLog() { const u = getActiveVocabUser(); return u && u.id ? AV.logs.get(u.id) : null; }
function avDatesReady() { const l = _avLog(); return !!(l && l.dates); }
function avDateOf(x) { const l = _avLog(); return l && l.dates ? (l.dates.get(String(x.word || '').toLowerCase()) || '') : ''; }
function avIsThisWeek(x) { const d = avDateOf(x); return !!d && d >= _avDay(-6); }

function avSetMode(on) {
  AV.on = !!on;
  const page = document.getElementById('vocabPage');
  if (page) page.classList.toggle('av-on', AV.on);
  const side = document.getElementById('avSide'), head = document.getElementById('avHead');
  if (side) side.style.display = AV.on ? '' : 'none';
  if (head) head.style.display = AV.on ? '' : 'none';
  const g = document.getElementById('avGroupDate');
  if (g) g.checked = AV.group;   // 선생님·학생 같은 설정
  const st = document.getElementById('btnVocabStudy');
  if (st) st.textContent = AV.on ? '📝 시험지 · 인쇄' : '📝 시험';
  if (page) page.classList.toggle('sv-on', !AV.on && SV.on);
  const home = document.getElementById('svHome');
  if (home) home.style.display = !AV.on && SV.on ? '' : 'none';
  if (!AV.on && !SV.on && VP.filter === 'week') VP.filter = 'all';
  if (!AV.on) { const bar = document.getElementById('avSelBar'); if (bar) bar.style.display = 'none'; }
  avFit();
}
function avSetSort(v) { AV.sort = v === 'name' ? 'name' : 'recent'; try { localStorage.setItem('k2_av_sort', AV.sort); } catch (e) {} avRenderList(); }
function avSetGroup(on) { AV.group = !!on; try { localStorage.setItem('k2_av_group', AV.group ? '1' : '0'); } catch (e) {} renderVocabPage(true); }
function avSetDays(n) { AV.days = n === 30 ? 30 : 14; avRenderHead(); }

function avLoadOverview() {
  if (!CURRENT_USER || !Array.isArray(MANAGED_STUDENTS) || !MANAGED_STUDENTS.length || typeof swrLoad !== 'function') return;
  const user = CURRENT_USER;
  swrLoad({
    key: 'vocabOverview', scope: user.id, func: 'getVocabOverview',
    args: [MANAGED_STUDENTS.map(s => ({ id: s.id, name: s.name }))],
    guard: () => CURRENT_USER === user,
    onData: res => { AV.ov = (res && res.students) || {}; AV.ovErr = ''; avRenderList(); avRenderHead(); },
    onError: err => {
      AV.ovErr = (typeof isMissingServerFunction === 'function' && isMissingServerFunction(err))
        ? '서버(Code.gs)를 새 버전으로 배포하면 학생마다 단어 수·외운 비율이 표시됩니다.' : '학생별 요약을 불러오지 못했습니다.';
      avRenderList();
    }
  });
}

function avLoadLogs(target, force) {
  if (!target || !target.id) return;
  const cur = AV.logs.get(target.id);
  if (cur && !force && (cur.loading || cur.dates)) return;
  AV.logs.set(target.id, { loading: true });
  const user = CURRENT_USER;
  gsCall('getDailyLogs', [target, '']).then(list => {
    if (CURRENT_USER !== user) return;
    const dates = new Map(), byDay = new Map(), tests = [];
    let last = '';
    (Array.isArray(list) ? list : []).forEach(l => {
      const d = String(l.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      if (d > last) last = d;
      const day = byDay.get(d) || { a: 0, m: 0 };
      if (l.action === 'memorize') day.m++;
      else if (l.action === 'test') {
        day.t = (day.t || 0) + 1;
        const sc = String(l.meaning || '').match(/(\d+)\s*\/\s*(\d+)\s*(\w*)/);
        tests.push({ date: d, correct: sc ? +sc[1] : 0, total: sc ? +sc[2] : 0, mode: sc ? sc[3] : '',
          wrong: String(l.word || '').replace(/^'/, '').split('|').map(w => w.trim().toLowerCase()).filter(Boolean) });
      }
      else if (l.action === 'add' || !l.action) {
        day.a++;
        const k = String(l.word || '').trim().toLowerCase();
        if (k && (!dates.has(k) || d > dates.get(k))) dates.set(k, d);   // 지웠다가 다시 넣은 단어는 마지막 날짜
      }
      byDay.set(d, day);
    });
    tests.reverse();   // 최근 시험 먼저 (기록은 시간순)
    AV.logs.set(target.id, { dates, byDay, last, tests });
  }).catch(err => {
    AV.logs.set(target.id, { err: String(err && err.message || err) });
  }).finally(() => {
    const active = getActiveVocabUser();
    if (active && active.id === target.id) {
      avRenderHead();
      if (Array.isArray(VOCAB_CACHE)) renderVocabPage(true); else svRenderHome();
    }
  });
}

function avRenderList() {
  const box = document.getElementById('avList');
  if (!box || !AV.on) return;
  document.querySelectorAll('#avSide [data-av-sort]').forEach(b => b.classList.toggle('on', b.dataset.avSort === AV.sort));
  const q = ((document.getElementById('avSearch') || {}).value || '').trim().toLowerCase();
  const ov = AV.ov || {};
  let list = (Array.isArray(MANAGED_STUDENTS) ? MANAGED_STUDENTS : []).map(s => ({ id: s.id, name: s.name, o: ov[s.id] || null }));
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'ko');
  if (AV.sort === 'recent' && AV.ov) list.sort((a, b) => String((b.o && b.o.last) || '').localeCompare(String((a.o && a.o.last) || '')) || byName(a, b));
  else list.sort(byName);
  if (q) list = list.filter(s => String(s.name).toLowerCase().includes(q) || String(s.id).toLowerCase().includes(q));
  const curId = ADMIN_TARGET_VOCAB_USER ? ADMIN_TARGET_VOCAB_USER.id : '';
  box.innerHTML = list.length ? list.map(s => {
    const o = s.o;
    const pct = o && o.words ? Math.round(o.memorized / o.words * 100) : 0;
    const sub = !AV.ov ? escapeHTML(s.id) : !o || !o.words ? '단어 없음' : `${o.words}개 · 외움 ${pct}%${o.last ? ' · ' + _avAgo(o.last) : ''}`;
    const stale = o && o.last && o.last < _avDay(-6);
    return `<button type="button" class="av-st${s.id === curId ? ' on' : ''}" data-av-id="${_escAttr(s.id)}">
      <span class="av-av">${escapeHTML(String(s.name || '?').slice(0, 1))}</span>
      <span class="av-st-t"><b>${escapeHTML(s.name)}${o && o.streak ? ` <em class="av-fire" title="${o.streak}일 연속 공부">🔥${o.streak}</em>` : ''}</b><small${stale ? ' class="stale"' : ''}>${sub}</small>${o && o.words ? `<span class="av-bar"><i style="width:${pct}%"></i></span>` : ''}</span>
    </button>`;
  }).join('') : '<div class="av-note">찾는 학생이 없습니다.</div>';
  box.querySelectorAll('.av-st').forEach(b => b.onclick = () => avOpenStudent(b.dataset.avId));
  const note = document.getElementById('avListNote');
  if (note) note.textContent = AV.ovErr || (AV.ov ? '' : '학생별 요약을 불러오는 중...');
}

function avRenderHead() {
  const box = document.getElementById('avHead');
  if (!box || !AV.on) return;
  const t = ADMIN_TARGET_VOCAB_USER;
  if (!t) { avRenderBoard(); return; }
  const data = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : null;
  const o = AV.ov && AV.ov[t.id];
  const words = data ? data.length : (o ? o.words : 0);
  const memo = data ? data.filter(x => x.memorized).length : (o ? o.memorized : 0);
  const pct = words ? Math.round(memo / words * 100) : 0;
  const lg = _avLog();
  const since = _avDay(-6);
  let add7 = '…', memo7 = '…', last = '', chart = '<div class="av-chart-msg">공부 기록을 불러오는 중...</div>';
  if (lg && lg.err) chart = `<div class="av-chart-msg">공부 기록을 불러오지 못했습니다. <button type="button" class="av-link" onclick="avLoadLogs(ADMIN_TARGET_VOCAB_USER, true); avRenderHead();">다시</button></div>`;
  if (lg && lg.byDay) {
    add7 = 0; memo7 = 0;
    lg.byDay.forEach((v, d) => { if (d >= since) { add7 += v.a; memo7 += v.m; } });
    last = lg.last;
    const days = [];
    for (let i = AV.days - 1; i >= 0; i--) days.push(_avDay(-i));
    const vals = days.map(d => lg.byDay.get(d) || { a: 0, m: 0 });
    const max = Math.max(4, ...vals.map(v => v.a + v.m));
    const lab = d => { const [, m, dd] = d.split('-'); return `${+m}/${+dd}`; };
    const step = AV.days > 14 ? 5 : 2;
    chart = `<div class="av-cols">${vals.map((v, i) => `<div title="${lab(days[i])} · 추가 ${v.a} · 외움 ${v.m} · 시험 ${v.t || 0}"${v.t ? ' class="t"' : ''}><i class="m" style="height:${v.m / max * 100}%"></i><i class="a" style="height:${v.a / max * 100}%"></i></div>`).join('')}</div>
      <div class="av-cols-x">${days.map((d, i) => `<span>${(days.length - 1 - i) % step === 0 ? lab(d) : ''}</span>`).join('')}</div>`;
  }
  if (!last && o) last = o.last;
  const stk = lg && lg.byDay ? _svStreak(lg).n : (o && typeof o.streak === 'number' ? o.streak : null);
  const tests = lg && lg.tests ? lg.tests.filter(x => x.date >= since) : null;
  const tq = tests ? tests.reduce((n, x) => n + x.total, 0) : 0, tok = tests ? tests.reduce((n, x) => n + x.correct, 0) : 0;
  const MODE = { choice: '객관식', write: '주관식', card: '카드', quiz: '단어퀴즈' };
  const testHtml = !tests ? '' : `<div class="av-tests"><b>최근 7일 시험</b>${tests.length ? tests.slice(0, 6).map(x =>
      `<span class="av-test" title="${_escAttr(x.wrong.length ? '틀린 단어: ' + x.wrong.join(', ') : '모두 맞힘')}">${x.date.slice(5).replace('-', '/')} <b>${x.correct}/${x.total}</b> ${MODE[x.mode] || ''}${x.wrong.length ? ` <small>틀림 ${x.wrong.length}</small>` : ''}</span>`).join('') + (tests.length > 6 ? `<span class="av-muted">외 ${tests.length - 6}번</span>` : '')
      : '<span class="av-muted">시험 기록 없음</span>'}</div>`;
  box.innerHTML = `<div class="av-back"><button type="button" class="av-link" onclick="avOpenStudent('')">← 이번 주 공부한 학생 목록</button></div><div class="av-head-top">
      <span class="av-av big">${escapeHTML(String(t.name || '?').slice(0, 1))}</span>
      <div class="av-head-t"><div class="av-name">${escapeHTML(t.name || '')} <small>단어 ${words}개</small></div>
        <div class="av-head-p"><span class="av-pill ok">외움 ${memo}</span><span class="av-pill ing">외우는 중 ${words - memo}</span>${stk ? `<span class="av-pill fire">🔥 ${stk}일 연속</span>` : ''}${last ? `<span class="${last < _avDay(-6) ? 'av-stale' : 'av-muted'}">마지막 활동 ${_avAgo(last)}</span>` : ''}</div></div>
      <div class="av-kpi"><div><b>${pct}%</b><span>외운 비율</span></div><div><b>${typeof add7 === 'number' ? '+' + add7 : add7}</b><span>최근 7일 추가</span></div><div><b>${typeof memo7 === 'number' ? '+' + memo7 : memo7}</b><span>최근 7일 외움</span></div><div><b>${tests ? tests.length + '번' : '…'}</b><span>최근 7일 시험${tq ? ` · ${Math.round(tok / tq * 100)}%` : ''}</span></div></div>
    </div>
    <div class="av-chart"><div class="av-chart-h"><b>최근 ${AV.days}일 활동</b><span class="av-lg"><i class="a"></i>추가 <i class="m"></i>외움 <i class="t"></i>시험한 날</span><span class="av-sp"></span>
      <span class="av-seg sm"><button type="button" class="${AV.days === 14 ? 'on' : ''}" onclick="avSetDays(14)">14일</button><button type="button" class="${AV.days === 30 ? 'on' : ''}" onclick="avSetDays(30)">30일</button></span></div>${chart}</div>${testHtml}`;
}

// 학생 열기('' = 이번 주 목록으로)
function avOpenStudent(id) {
  const sel = document.getElementById('adminVocabStudentSelect');
  if (sel) sel.value = id || '';
  if (id && typeof vocabStudyExit === 'function') { const vt = _vtBox(); if (vt && vt.style.display !== 'none') vocabStudyExit(); }
  onAdminVocabStudentChange(id || '');
  if (window.innerWidth <= 900) { const m = document.querySelector('#vocabPage .av-main'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
// 학생을 고르지 않았을 때: 단어 목록 대신 '이번 주 공부한 학생' 표
function avShowBoard() {
  const addSec = document.getElementById('vocabAddWordSection');
  if (addSec) addSec.style.display = 'none';
  const vt = _vtBox(); if (vt && vt.style.display !== 'none') _vtShowStudy(false);
  const wl = document.getElementById('wordList'); if (wl) wl.innerHTML = '';
  const st = document.getElementById('vocabStats'); if (st) st.style.display = 'none';
  const bar = document.getElementById('avSelBar'); if (bar) bar.style.display = 'none';
  avRenderHead();
  const main = document.querySelector('#vocabPage .av-main'); if (main) main.scrollTop = 0;
  avFit();
}
function avRenderBoard() {
  const box = document.getElementById('avHead');
  if (!box) return;
  const studs = Array.isArray(MANAGED_STUDENTS) ? MANAGED_STUDENTS : [];
  if (!AV.ov) {
    box.innerHTML = `<div class="av-pick-hint">${AV.ovErr ? escapeHTML(AV.ovErr) : '이번 주 공부 기록을 불러오는 중...'}</div>`;
    return;
  }
  const since = _avDay(-6);
  const days = [6, 5, 4, 3, 2, 1, 0].map(i => _avDay(-i));
  const hasD7 = studs.some(s => AV.ov[s.id] && Array.isArray(AV.ov[s.id].d7));
  const rows = studs.map(s => ({ s, o: AV.ov[s.id] || {} }));
  const act = rows.filter(r => r.o.last && r.o.last >= since);
  const idle = rows.filter(r => !(r.o.last && r.o.last >= since));
  const score = r => (r.o.add7 || 0) + (r.o.memo7 || 0) + (r.o.test7 || 0) * 3;
  act.sort((a, b) => String(b.o.last).localeCompare(String(a.o.last)) || score(b) - score(a));
  idle.sort((a, b) => String(b.o.last || '').localeCompare(String(a.o.last || '')) || String(a.s.name).localeCompare(String(b.s.name), 'ko'));
  const wd = d => '일월화수목금토'[new Date(d + 'T00:00:00').getDay()];
  const dots = o => !Array.isArray(o.d7) ? '' : o.d7.map((v, i) => {
    const tip = `${days[i].slice(5).replace('-', '/')} ` + (v ? `추가 ${v[0]} · 외움 ${v[1]} · 시험 ${v[2]}` : '기록 없음');
    return `<i class="${v ? 'on' : ''}${v && v[2] ? ' t' : ''}" title="${tip}"></i>`;
  }).join('');
  const tr = r => {
    const o = r.o, pct = o.words ? Math.round(o.memorized / o.words * 100) : 0;
    const acc = o.q7 ? Math.round(o.ok7 / o.q7 * 100) : null;
    return `<tr data-av-open="${_escAttr(r.s.id)}">
      <td class="nm"><span class="av-av">${escapeHTML(String(r.s.name || '?').slice(0, 1))}</span><b>${escapeHTML(r.s.name)}</b></td>
      <td class="c">${o.streak ? `<span class="av-fire">🔥${o.streak}</span>` : '<span class="av-muted">-</span>'}</td>
      ${hasD7 ? `<td class="c"><span class="av-dots">${dots(o)}</span></td>` : ''}
      <td class="c">${o.add7 ? '+' + o.add7 : '<span class="av-muted">0</span>'}</td>
      <td class="c">${o.memo7 ? '+' + o.memo7 : '<span class="av-muted">0</span>'}</td>
      ${hasD7 ? `<td class="c">${o.test7 ? `${o.test7}번${acc !== null ? ` <small class="${acc < 60 ? 'bad' : ''}">${acc}%</small>` : ''}` : '<span class="av-muted">0</span>'}</td>` : ''}
      <td><span class="av-wpct">${o.words || 0}개 · ${pct}%<span class="av-bar"><i style="width:${pct}%"></i></span></span></td>
      <td class="c av-muted">${o.last ? _avAgo(o.last) : '-'}</td>
    </tr>`;
  };
  const head = `<tr><th>학생</th><th>연속</th>${hasD7 ? `<th class="dh">${days.map(d => `<span>${wd(d)}</span>`).join('')}</th>` : ''}<th>추가</th><th>외움</th>${hasD7 ? '<th>시험 · 정답률</th>' : ''}<th>단어 · 외움</th><th>마지막</th></tr>`;
  box.innerHTML = `<div class="av-board">
    <div class="av-board-h"><b>이번 주 단어 공부한 학생</b><span class="av-muted">최근 7일 (${since.slice(5).replace('-', '/')} ~ 오늘) · ${act.length}명 / 전체 ${studs.length}명</span>
      <span class="av-sp"></span><span class="av-lg"><i class="on"></i>공부한 날 <i class="t"></i>시험 본 날</span></div>
    ${act.length ? `<div class="av-tbl-wrap"><table class="av-tbl"><thead>${head}</thead><tbody>${act.map(tr).join('')}</tbody></table></div>` : '<div class="av-pick-hint">최근 7일 동안 단어 공부한 학생이 없습니다.</div>'}
    ${!hasD7 ? '<div class="av-note">서버(Code.gs)를 새 버전으로 배포하면 연속 일수·요일별 기록·시험 횟수가 함께 보입니다.</div>' : ''}
    ${idle.length ? `<div class="av-idle"><b>이번 주 기록 없음 ${idle.length}명</b><div>${idle.map(r => `<button type="button" class="av-chip" data-av-open="${_escAttr(r.s.id)}">${escapeHTML(r.s.name)} <small>${r.o.last ? _avAgo(r.o.last) : '기록 없음'}</small></button>`).join('')}</div></div>` : ''}
  </div>`;
  box.onclick = e => { const b = e.target.closest('[data-av-open]'); if (b) avOpenStudent(b.dataset.avOpen); };
}
// PC: 페이지 전체가 아니라 왼쪽 목록과 오른쪽 내용이 각각 스크롤되도록 높이를 화면에 맞춤
function avFit() {
  const lay = document.querySelector('#vocabPage .av-lay');
  if (!lay) return;
  if (!AV.on || window.innerWidth <= 900) { lay.style.height = ''; return; }
  const top = lay.getBoundingClientRect().top + window.scrollY;
  let h = Math.max(360, window.innerHeight - top - 16);
  lay.style.height = h + 'px';
  const over = document.documentElement.scrollHeight - window.innerHeight;
  if (over > 0) lay.style.height = Math.max(360, h - over) + 'px';
}
window.addEventListener('resize', () => { if (AV.on) avFit(); });

// 단어 줄 HTML (선생님: '추가한 날짜로 묶기'면 날짜 머리줄을 끼워 넣음)
function avRowsHtml(all, shown) {
  if (!(AV.on || SV.on) || !AV.group || VP.sort === 'abc' || !avDatesReady()) return shown.map(_vpRowHtml).join('');
  const cnt = new Map();
  all.forEach(x => { const d = avDateOf(x); cnt.set(d, (cnt.get(d) || 0) + 1); });
  let prev = null;
  return shown.map(x => {
    const d = avDateOf(x);
    let h = '';
    if (d !== prev) {
      prev = d;
      const wd = d ? '일월화수목금토'[new Date(d + 'T00:00:00').getDay()] : '';
      h = `<div class="av-date">${d ? `${d.slice(5).replace('-', '/')} (${wd}) 추가` : '추가 날짜 기록 없음'} · ${cnt.get(d)}개${d ? ` <span>${_avAgo(d)}</span>` : ''}` +
        (SV.on && !AV.on && d ? `<button type="button" class="sv-day-btn" data-sv-day="${d}">이 날 단어 시험</button>` : '') + '</div>';
    }
    return h + _vpRowHtml(x);
  }).join('');
}

function avRenderSelBar() {
  const bar = document.getElementById('avSelBar');
  if (!bar) return;
  const data = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : [];
  const have = new Set(data.map(x => String(x.word || '').toLowerCase()));
  [...AV.picked].forEach(k => { if (!have.has(k)) AV.picked.delete(k); });
  const n = AV.picked.size;
  if (!AV.on || !n) { bar.style.display = 'none'; return; }
  const items = data.filter(x => AV.picked.has(String(x.word || '').toLowerCase()));
  const notDone = items.filter(x => !x.memorized).length, done = items.length - notDone;
  bar.style.display = 'flex';
  bar.innerHTML = `<b>${n}개 선택</b><span class="av-sp"></span>
    <button type="button" data-av-sel="memo" ${notDone ? '' : 'disabled'}>✅ 외움 표시${notDone ? ` (${notDone})` : ''}</button>
    <button type="button" data-av-sel="unmemo" ${done ? '' : 'disabled'}>외움 해제${done ? ` (${done})` : ''}</button>
    <button type="button" data-av-sel="test" class="w">📝 이 단어로 시험지</button>
    <button type="button" data-av-sel="del">🗑 삭제</button>
    <button type="button" data-av-sel="clear" class="x">해제</button>`;
  bar.onclick = e => {
    const b = e.target.closest('[data-av-sel]');
    if (!b || b.disabled) return;
    const a = b.dataset.avSel;
    if (a === 'clear') { AV.picked.clear(); renderVocabPage(true); return; }
    if (a === 'test') { vocabStudyOpenSetup({ picked: true }); const box = _vtBox(); if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (a === 'memo' || a === 'unmemo') {
      const on = a === 'memo';
      const target = items.filter(x => !!x.memorized !== on);
      const user = getActiveVocabUser();
      target.forEach(x => { x.memorized = on; });
      renderVocabPage(true);
      _vtSaveMemorized(target, on).then(() => {
        showToast(`${target.length}개 단어를 ${on ? '외움으로 표시' : '외움 해제'}했습니다.`, 'success');
        if (user) avLoadLogs(user, true);   // 외움 기록이 늘었으니 막대 다시 받기
      }).catch(err => {
        showToast('외움 표시 저장 실패: ' + escapeHTML(String(err && err.message || err)), 'error');
        vocabLoadWordList(true);
      });
      return;
    }
    if (a === 'del') {
      const list = items.slice(0, 8).map(x => escapeHTML(String(x.word))).join(', ') + (items.length > 8 ? ` 외 ${items.length - 8}개` : '');
      showCustomConfirm(`<b>단어 ${items.length}개를 삭제할까요?</b><br><div style="font-size:13px; color:#4b5563; margin:8px 0;">${list}</div>학생 단어장에서 사라지며 <b>되돌릴 수 없습니다.</b>`, () => {
        items.forEach(x => vocabDeleteWord(x.word, true));
        AV.picked.clear();
        renderVocabPage(true);
        VOCAB_SAVE_CHAIN = VOCAB_SAVE_CHAIN.then(() => showToast(`단어 ${items.length}개를 삭제했습니다.`, 'info'));
      });
    }
  };
}

/* ===================== [학생] 단어장 홈 (시안 B) =====================
 * 맨 위: 오늘 외울 단어 → 바로 시험 / 🔥 연속 공부 일수 · 이번 주 출석 / 다시 볼 단어(최근 시험에서 틀린 단어)
 * '공부한 날' = 기록 시트에 단어 추가 · 외움 · 시험(test) 기록이 있는 날. 시험 기록은 logVocabTest로 남깁니다.
 */
const SV = { on: false };
const SV_TODO_MAX = 20, SV_REVIEW_MAX = 20;

function _svItems(keys) {
  const data = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : [];
  const by = new Map(data.map(x => [String(x.word || '').toLowerCase(), x]));
  return keys.map(k => by.get(k)).filter(x => x && String(x.word || '').trim() && String(x.meaning || '').trim());
}
// 오늘 외울 단어: 어제·오늘 추가했는데 아직 못 외운 단어. 없으면 최근에 모은 '외우는 중' 단어.
function _svTodo() {
  const data = (Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : []).filter(x => !x.memorized && String(x.word || '').trim() && String(x.meaning || '').trim());
  const num = x => Number(x.number) || 0;
  if (avDatesReady()) {
    const y = _avDay(-1);
    const recent = data.filter(x => avDateOf(x) >= y).sort((a, b) => num(b) - num(a));
    if (recent.length) return { items: recent.slice(0, SV_TODO_MAX), fresh: true };
  }
  return { items: data.sort((a, b) => num(b) - num(a)).slice(0, 10), fresh: false };
}
function _svStreak(lg) {
  if (!lg || !lg.byDay) return null;
  const has = d => lg.byDay.has(d);
  let i = has(_avDay(0)) ? 0 : -1, n = 0;
  while (has(_avDay(i))) { n++; i--; }
  return { n, today: has(_avDay(0)) };
}
function _svReview(lg) {
  if (!lg || !lg.tests) return [];
  const since = _avDay(-13), seen = new Set(), keys = [];
  lg.tests.filter(t => t.date >= since).forEach(t => t.wrong.forEach(k => { if (!seen.has(k)) { seen.add(k); keys.push(k); } }));
  return _svItems(keys).filter(x => !x.memorized).slice(0, SV_REVIEW_MAX);
}
function _svStart(items, mode) {
  if (!items.length) { showToast('시험 볼 단어가 없습니다.', 'info'); return; }
  const p = Object.assign({}, VT_DEFAULT, { mode: mode || 'choice', dir: 'e2k', count: items.length, scope: 'recent', skipDone: false });
  vocabStudyStart(p, items.slice());
}
function svStartToday(mode) { _svStart(_svTodo().items, mode); }
function svStartReview() { _svStart(_svReview(_avLog()), 'choice'); }
function svStartDay(d) {
  const items = (Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : []).filter(x => avDateOf(x) === d && String(x.meaning || '').trim());
  _svStart(items, 'choice');
}

// 학생 단어장(시안 C): 위 초록 띠 + [📋 내 단어 | ⚡ 공부하기] 탭. 공부하기 칸은 #svStudy에 그립니다.
SV.tab = 'words';
function svSetTab(t) {
  SV.tab = t === 'study' ? 'study' : 'words';
  const page = document.getElementById('vocabPage');
  if (page) page.classList.toggle('sv-study', SV.on && !AV.on && SV.tab === 'study');
  document.querySelectorAll('#svHome [data-sv-tab]').forEach(b => b.classList.toggle('on', b.dataset.svTab === SV.tab));
  if (SV.tab === 'study') svRenderStudy();
}
function svStartCards() {
  const data = (Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : []).filter(x => !x.memorized && String(x.word || '').trim() && String(x.meaning || '').trim());
  const num = x => Number(x.number) || 0;
  _svStart(data.sort((a, b) => num(b) - num(a)).slice(0, 50), 'card');
}
function svRenderHome() {
  const box = document.getElementById('svHome');
  if (!box) return;
  svDockSetup();
  if (!SV.on || AV.on) { box.style.display = 'none'; const st = document.getElementById('svStudy'); if (st) st.style.display = 'none'; const pg = document.getElementById('vocabPage'); if (pg) pg.classList.remove('sv-study'); return; }
  box.style.display = '';
  const st = document.getElementById('svStudy'); if (st) st.style.display = '';
  const data = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : null;
  const total = data ? data.length : 0;
  const memo = data ? data.filter(x => x.memorized).length : 0;
  const pct = total ? Math.round(memo / total * 100) : 0;
  box.innerHTML = `
    <div class="sv-strip">
      <div class="sv-ic" aria-hidden="true">📖</div>
      <div class="sv-who"><b>내 단어장</b><small>${data ? `외운 비율 ${pct}% · 외움 ${memo}` : '단어장을 불러오는 중…'}</small><i><em style="width:${pct}%"></em></i></div>
      <div class="sv-tot"><b>${data ? total : '…'}</b><small>모은 단어</small></div>
    </div>
    <div class="sv-tabs" role="tablist">
      <button type="button" data-sv-tab="words" class="${SV.tab === 'words' ? 'on' : ''}">📋 내 단어 <span>${data ? total : ''}</span></button>
      <button type="button" data-sv-tab="study" class="${SV.tab === 'study' ? 'on' : ''}">⚡ 공부하기</button>
    </div>`;
  const page = document.getElementById('vocabPage');
  if (page) page.classList.toggle('sv-study', SV.tab === 'study');
  if (SV.tab === 'study') svRenderStudy();
}
function svRenderStudy() {
  const box = document.getElementById('svStudy');
  if (!box) return;
  const data = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : null;
  if (!data) { box.innerHTML = '<div class="sv-empty">단어장을 불러오는 중…</div>'; return; }
  const learning = data.filter(x => !x.memorized && String(x.word || '').trim() && String(x.meaning || '').trim()).length;
  const todo = _svTodo(), rv = _svReview(_avLog());
  const card = (ic, bg, title, sub, btn, color, onclick, extra) => `
    <div class="sv-sc">
      <div class="sv-sc-h"><span class="sv-sc-ic" style="background:${bg}">${ic}</span><div class="sv-sc-t"><b>${title}</b><small>${sub}</small></div>
      ${btn ? `<button type="button" class="sv-sc-go" style="background:${color}" onclick="${onclick}">${btn}</button>` : ''}</div>${extra || ''}
    </div>`;
  let html = '';
  if (!data.length) {
    html += `<div class="sv-empty"><b>단어장을 채워 볼까요?</b><br>[📋 내 단어] 탭 아래 검색 칸에 영어 단어나 뜻을 치면 바로 넣을 수 있어요.<br>문제 풀 때 지문의 단어를 두 번 눌러도 모입니다.</div>`;
  } else {
    const n = todo.items.length;
    html += n
      ? card('⚡', '#dcfce7', `${todo.fresh ? '오늘 외울 단어' : '외우는 중인 단어'} ${n}개`, todo.fresh ? '어제·오늘 모았는데 아직 못 외운 단어' : '최근에 모은 단어 중 아직 못 외운 단어', '시험', '#059669', "svStartToday('choice')",
        `<div class="sv-sc-sub"><button type="button" onclick="svStartToday('card')">🃏 카드로 먼저</button><button type="button" onclick="svStartToday('write')">✍️ 주관식으로</button></div>`)
      : card('🎉', '#dcfce7', '외우는 중인 단어가 없어요', '모은 단어를 모두 외웠어요. 새 단어를 모아 보세요.', '', '', '');
    if (rv.length) html += card('🔁', '#ffedd5', `다시 볼 단어 ${rv.length}개`, escapeHTML(rv.slice(0, 4).map(x => x.word).join(', ') + (rv.length > 4 ? '…' : '')) + ' · 최근 2주 시험에서 틀림', '시험', '#ea580c', 'svStartReview()');
    if (learning) html += card('🃏', '#e0f2fe', '카드로 보기', `외우는 중 ${learning}개 넘기며 보기`, '보기', '#0a7bb0', 'svStartCards()');
    html += card('📝', '#ede9fe', '직접 골라 시험', '범위 · 문제 수 · 객관식/주관식 정하기', '설정', '#7c3aed', 'vocabStudyOpenSetup()');
  }
  box.innerHTML = html;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#svHome [data-sv-tab]');
  if (b) svSetTab(b.dataset.svTab);
});

/* ===================== [학생] 사진에서 단어 (글자 인식) =====================
 * 내 단어 탭 아래 검색 칸 옆 📷 버튼 → 교재 사진을 올리면 서버(ocrImage, 구글 드라이브 글자 인식)가 글자로 바꿔 줍니다.
 * 읽은 글은 #ocrText에 지문처럼 보여 주고, 단어를 드래그(휴대폰은 길게 누르기)하면 문제 풀 때와 같은 단어 카드가 뜹니다.
 * 마지막으로 읽은 글은 이 기기에 남겨 두어 다시 열면 이어서 고를 수 있습니다.
 */
const OCR_MAX_SIDE = 2000;   // 서버로 보내기 전 사진 긴 변 최대 픽셀
function _ocrKey() { return 'k2_ocr_last:' + ((CURRENT_USER && CURRENT_USER.id) || 'guest'); }
function _ocrLoadLast() { try { return JSON.parse(localStorage.getItem(_ocrKey()) || 'null'); } catch (e) { return null; } }
function _ocrSaveLast(o) { try { localStorage.setItem(_ocrKey(), JSON.stringify(o)); } catch (e) {} }

// pick: 📷 버튼에서 열 때. 창을 열면서 바로 카메라를 띄웁니다.
function ocrOpen(pick) {
  if (CURRENT_USER && CURRENT_USER.role === 'manager' && !ADMIN_TARGET_VOCAB_USER) { showCustomAlert('단어를 추가할 학생을 먼저 선택해 주십시오.'); return; }
  let m = document.getElementById('ocrModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'ocrModal';
    m.className = 'ocr-modal no-print';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-label', '사진에서 단어');
    m.innerHTML = `
      <div class="ocr-box">
        <div class="ocr-head"><b>📷 사진에서 단어</b><span class="ocr-who" id="ocrWho"></span><span class="ocr-sp"></span><button type="button" class="ocr-x" data-ocr="close" aria-label="닫기">✕</button></div>
        <div class="ocr-bar">
          <label class="ocr-pick">📷 카메라로 찍기<input type="file" accept="image/*" capture="environment" id="ocrCam" hidden></label>
          <label class="ocr-pick ocr-pick2">🖼 앨범에서 고르기<input type="file" accept="image/*" id="ocrFile" hidden></label>
          <span class="ocr-msg" id="ocrMsg"></span>
        </div>
        <div class="ocr-help">영어 글이 잘 보이게 반듯하게 찍어 주세요. 읽은 글에서 <b>모르는 단어를 드래그</b>(휴대폰은 <b>길게 누르기</b>)하면 단어 카드가 떠요.</div>
        <div class="ocr-body">
          <details class="ocr-img" id="ocrImgWrap" hidden><summary>찍은 사진 보기</summary><img id="ocrImg" alt="찍은 사진"></details>
          <div id="ocrText" class="ocr-text"></div>
        </div>
      </div>`;
    document.body.appendChild(m);
    // 바깥(어두운 곳)을 눌러 닫기. 글을 드래그하다 바깥에서 손을 떼도 닫히지 않게, 누르기 시작한 곳도 바깥일 때만 닫습니다.
    m.addEventListener('mousedown', e => { m._downBg = e.target === m; });
    m.addEventListener('click', e => {
      if ((e.target === m && m._downBg) || (e.target.closest && e.target.closest('[data-ocr="close"]'))) ocrClose();
    });
    // 카메라(capture: 휴대폰에서 바로 카메라가 열림, 컴퓨터에서는 파일 고르기) · 앨범 둘 다 같은 처리
    m.querySelectorAll('#ocrCam, #ocrFile').forEach(inp => inp.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) ocrRead(f);
    }));
  }
  m.style.display = 'flex';
  document.body.classList.add('ocr-on');
  const tgt = getActiveVocabUser();
  document.getElementById('ocrWho').textContent = CURRENT_USER && CURRENT_USER.role === 'manager' && tgt ? `→ ${tgt.name || tgt.id} 단어장에 저장` : '';
  const last = _ocrLoadLast();
  if (last && last.text && !document.getElementById('ocrText').textContent) {
    _ocrShowText(last.text);
    _ocrMsg(`지난번에 읽은 글이에요 (${String(last.at || '').slice(5, 16).replace('T', ' ')})`);
  } else if (!document.getElementById('ocrText').textContent) {
    _ocrShowText('');
  }
  // 📷 버튼으로 열면 바로 카메라
  if (pick) { try { document.getElementById('ocrCam').click(); } catch (e) {} }
  vocabInitTypoOnce();
  drawerEnsureLoaded();
}
function ocrClose() {
  const m = document.getElementById('ocrModal');
  if (m) m.style.display = 'none';
  document.body.classList.remove('ocr-on');
  hideWordPopover();
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const m = document.getElementById('ocrModal');
  const pop = document.getElementById('wordPopover');
  if (m && m.style.display !== 'none' && !(pop && pop.style.display !== 'none')) ocrClose();
});
function _ocrMsg(s, bad) { const el = document.getElementById('ocrMsg'); if (el) { el.textContent = s || ''; el.classList.toggle('bad', !!bad); } }
function _ocrShowText(text) {
  const box = document.getElementById('ocrText');
  if (!box) return;
  if (!text) { box.innerHTML = '<div class="ocr-empty">위의 <b>📷 카메라로 찍기</b>로 교재나 프린트를 찍거나, <b>🖼 앨범에서 고르기</b>로 사진을 골라 주세요.</div>'; return; }
  box.innerHTML = String(text).split(/\n{2,}/).map(p => `<p>${escapeHTML(p).replace(/\n/g, '<br>')}</p>`).join('');
}
// 사진을 긴 변 OCR_MAX_SIDE 이하 JPEG로 줄입니다(휴대폰 사진은 5~10MB라 그대로 보내면 느림).
function _ocrShrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, OCR_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('사진을 열 수 없습니다. jpg·png 사진으로 다시 해 주세요.')); };
    img.src = url;
  });
}
async function ocrRead(file) {
  const pick = document.querySelector('#ocrModal .ocr-bar');
  if (pick && pick.classList.contains('busy')) return;
  if (pick) pick.classList.add('busy');
  hideWordPopover();
  _ocrMsg('사진을 글자로 바꾸는 중… (10초쯤 걸려요)');
  try {
    const dataUrl = await _ocrShrink(file);
    const imgWrap = document.getElementById('ocrImgWrap');
    document.getElementById('ocrImg').src = dataUrl;
    imgWrap.hidden = false; imgWrap.open = false;
    const r = await gsCall('ocrImage', [CURRENT_USER, dataUrl.split(',')[1], 'image/jpeg']);
    const text = (r && r.text) || '';
    if (!/[A-Za-z]{2,}/.test(text)) {
      _ocrShowText(text);
      _ocrMsg('영어 글자를 찾지 못했어요. 글자가 크고 반듯하게 보이게 다시 찍어 주세요.', true);
      return;
    }
    _ocrShowText(text);
    _ocrSaveLast({ text: text, at: new Date().toISOString() });
    _ocrMsg(`다 읽었어요. 모르는 단어를 드래그해 저장하세요.${r && r.left != null && r.left <= 10 ? ` (오늘 ${r.left}장 더 읽을 수 있어요)` : ''}`);
    const body = document.querySelector('#ocrModal .ocr-body');
    if (body) body.scrollTop = 0;
  } catch (err) {
    const msg = isMissingServerFunction(err) ? '서버에 아직 이 기능이 없어요. 선생님께 알려 주세요.' : String(err && err.message ? err.message : err);
    _ocrMsg(msg, true);
  } finally {
    if (pick) pick.classList.remove('busy');
  }
}

/* ---------- 아래 검색 칸: 찾기 + 바로 추가 (학생) ----------
 * 영어: 내 단어장에 똑같은 단어가 없으면 새 단어 카드 → 학원 사전, 없으면 서버(네이버·구글)로 뜻 자동
 * 한글: 내 단어장에서 뜻이 들어간 단어를 걸러 보여 주고, 위에 그 뜻의 영어 단어 추천(학원 사전 + 서버 번역) */
const SVN = { seq: 0, card: null, timer: null, src: '' };   // src: 지금 카드를 만든 검색어
function svDockSetup() {
  const dock = document.getElementById('svDock');
  const input = document.getElementById('vocabSearchInput');
  const bar = document.querySelector('#vocabAddWordSection .vp-toolbar');
  if (!dock || !input || !bar) return;
  const on = SV.on && !AV.on;
  dock.style.display = on ? '' : 'none';
  const slot = document.getElementById('svDockInput');
  if (on && input.parentNode !== slot) { slot.insertBefore(input, slot.firstChild); input.placeholder = '🔍 찾거나, 새 단어를 쳐서 바로 추가'; input.setAttribute('enterkeyhint', 'done'); }
  if (!on && input.parentNode !== bar) { bar.insertBefore(input, bar.firstChild); input.placeholder = '🔍 단어 또는 뜻 검색'; svNewClear(); }
}
function svNewClear() { SVN.seq++; SVN.card = null; SVN.src = ''; const n = document.getElementById('svNew'); if (n) n.innerHTML = ''; }
const _svIsKo = s => /[ㄱ-ㅎ가-힣]/.test(s);
function _svHas(w) { return !!_vpFindItem(w); }
function svLookup(raw) {
  clearTimeout(SVN.timer);
  const q = String(raw || '').trim();
  const clr = document.getElementById('svDockClear'); if (clr) clr.hidden = !raw;
  if (!SV.on || AV.on) return;
  if (!q) { svNewClear(); return; }
  if (q !== SVN.src) SVN.seq++;   // 늦게 도착하는 예전 검색 결과는 버림
  SVN.timer = setTimeout(() => _svLookupRun(q), _svIsKo(q) ? 450 : 350);
}
async function _svLookupRun(q) {
  const seq = ++SVN.seq;
  SVN.src = q;
  const live = () => seq === SVN.seq;
  if (_svIsKo(q)) {
    SVN.card = { kind: 'ko', q, loading: true }; svNewRender();
    const D = await vocabDictLoad();
    const hits = [];
    D.forEach((ms, w) => {
      let best = 9;
      (ms || []).forEach(m => { const t = String(m).replace(/\([^)]*\)|~|…/g, '').trim(); if (t === q) best = Math.min(best, 0); else if (t.startsWith(q)) best = Math.min(best, 1); else if (t.includes(q)) best = Math.min(best, 2); });
      if (best < 9) hits.push([best, w]);
    });
    hits.sort((a, b) => a[0] - b[0] || a[1].length - b[1].length);
    const fromDict = hits.slice(0, 4).map(h => h[1]);
    let fromWeb = [];
    try { fromWeb = await gsCall('suggestEnglishWords', [q]); } catch (e) { fromWeb = []; }
    if (!live()) return;
    const list = [...new Set(fromDict.concat(Array.isArray(fromWeb) ? fromWeb : []))].slice(0, 6);
    SVN.card = { kind: 'ko', q, loading: false, list: list.map(w => ({ w, m: (D.get(w) || []).slice(0, 3).join(', ') })) };
    svNewRender();
    return;
  }
  if (!WORD_PICK_RE.test(q) || _svHas(q)) { svNewClear(); return; }
  SVN.card = { kind: 'en', q, loading: true }; svNewRender();
  const r = await vocabDictSuggest(q);
  if (!live()) return;
  if (r && r.meanings && r.meanings.length) {
    if (_svHas(r.word)) { svNewClear(); return; }
    SVN.card = { kind: 'en', q: r.word, from: r.from || '', loading: false, parts: r.meanings.slice(0, 6).map(t => ({ t, on: true })) };
    svNewRender(); return;
  }
  // 학원 사전에 없음: 내 단어장에 걸리는 단어가 있으면 '찾는 중'으로 보고 카드는 띄우지 않음
  const ql = q.toLowerCase();
  if (Array.isArray(VOCAB_CACHE) && VOCAB_CACHE.some(x => String(x.word || '').toLowerCase().includes(ql))) { svNewClear(); return; }
  const list = await fetchMeaningSuggestions(ql);
  if (!live()) return;
  SVN.card = list.length ? { kind: 'en', q: ql, loading: false, parts: list.slice(0, 6).map(t => ({ t, on: true })) } : { kind: 'en', q: ql, loading: false, miss: true, custom: '' };
  svNewRender();
}
function _svCardMeaning() {
  const c = SVN.card;
  if (!c || c.kind !== 'en' || c.loading) return '';
  if (c.miss || c.edit) return String(c.custom || '').trim();
  return c.parts.filter(p => p.on).map(p => p.t).join(', ');
}
function svNewRender() {
  const box = document.getElementById('svNew');
  if (!box) return;
  const c = SVN.card;
  if (!c) { box.innerHTML = ''; return; }
  if (c.kind === 'en') {
    let body;
    if (c.loading) body = '<div class="svn-ld"><span class="svn-spin"></span>사전에서 뜻 찾는 중…</div>';
    else if (c.miss) body = `<div class="svn-ld">🤔 사전에서 찾지 못했어요. 철자를 확인하거나 뜻을 직접 적어 주세요.</div><input type="text" class="svn-mi" placeholder="뜻 직접 적기" value="${_escAttr(c.custom)}" autocomplete="off">`;
    else if (c.edit) body = `<input type="text" class="svn-mi" value="${_escAttr(c.custom)}" autocomplete="off">`;
    else body = `<div class="svn-chips">${c.parts.map((p, i) => `<button type="button" data-svn-chip="${i}" class="${p.on ? '' : 'off'}">${escapeHTML(p.t)}</button>`).join('')}</div>
      <div class="svn-hint">필요 없는 뜻은 눌러서 빼세요 · <button type="button" class="svn-link" data-svn="edit">직접 고치기</button></div>`;
    box.innerHTML = `<div class="svn-card">
      <div class="svn-hd"><span class="svn-tag">새 단어</span>내 단어장에 없어요${c.from ? ` <small>(${escapeHTML(c.from)} → 원형)</small>` : ''}</div>
      <div class="svn-wd">${escapeHTML(c.q)} ${ttsBtnHtml(c.q)}</div>${body}
      <div class="svn-row"><button type="button" class="svn-ok" data-svn="save"${_svCardMeaning() ? '' : ' disabled'}>＋ 단어장에 추가</button><button type="button" data-svn="dict">📘 사전</button><button type="button" data-svn="close">닫기</button></div>
    </div>`;
    const mi = box.querySelector('.svn-mi');
    if (mi) {
      mi.addEventListener('input', () => { c.custom = mi.value; const ok = box.querySelector('.svn-ok'); if (ok) ok.disabled = !_svCardMeaning(); });
      mi.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); svNewSave(); } });
    }
    return;
  }
  let body;
  if (c.loading) body = `<div class="svn-ld"><span class="svn-spin"></span>"${escapeHTML(c.q)}" 뜻의 영어 단어 찾는 중…</div>`;
  else if (!c.list.length) body = '<div class="svn-ld">추천할 영어 단어를 찾지 못했어요.</div>';
  else body = `<div class="svn-sug">${c.list.map(x => { const h = _svHas(x.w); return `<div class="svn-it${h ? ' have' : ''}">${ttsBtnHtml(x.w)}<b>${escapeHTML(x.w)}</b><span>${escapeHTML(x.m)}</span><button type="button" data-svn-add="${_escAttr(x.w)}"${h ? ' disabled' : ''}>${h ? '있음' : '+ 넣기'}</button></div>`; }).join('')}</div>`;
  box.innerHTML = `<div class="svn-card"><div class="svn-hd"><span class="svn-tag">사전 추천</span>"${escapeHTML(c.q)}" 뜻의 영어 단어</div>${body}</div>`;
}
function _svFlash(word) {
  const row = document.querySelector(`#wordList .vw-row[data-word="${CSS.escape(word)}"]`);
  if (!row) return;
  row.classList.remove('sv-flash'); void row.offsetWidth; row.classList.add('sv-flash');
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function _svSaved(r) {
  showToast(r.status === 'exists' ? `'${escapeHTML(r.word)}'은(는) 이미 있어요.` : r.status === 'merged' ? `'${escapeHTML(r.word)}'에 새 뜻을 더했어요.` : `'${escapeHTML(r.word)}' 추가했어요 · 외우는 중`, r.status === 'exists' ? 'info' : 'success');
}
function svNewSave() {
  const c = SVN.card;
  if (!c || c.kind !== 'en' || c.loading) return;
  // 카드가 나온 뒤 검색 칸 글자를 바꿨으면(찾기 대기 중) 예전 단어를 저장하지 않고 바로 다시 찾음
  const inp = document.getElementById('vocabSearchInput');
  const cur = inp ? String(inp.value || '').trim() : SVN.src;
  if (cur && cur !== SVN.src) { clearTimeout(SVN.timer); _svLookupRun(cur); return; }
  const m = _svCardMeaning();
  if (!m) { showToast('뜻을 적어 주세요.', 'info'); return; }
  const r = vocabQuickSave(c.q, m);
  if (!r.ok) { showToast(r.msg, 'error'); return; }
  _svSaved(r);
  const input = document.getElementById('vocabSearchInput');
  if (input) input.value = '';
  VP.query = '';
  if (VP.filter === 'done') VP.filter = 'all';
  svLookup('');
  renderVocabPage(false);
  if (input) input.focus({ preventScroll: true });
  setTimeout(() => _svFlash(r.word), 60);
}
async function svNewAddSuggested(btn) {
  const w = btn.dataset.svnAdd;
  btn.disabled = true; btn.textContent = '넣는 중…';
  const r0 = await vocabSuggest(w);
  const ms = (r0 && r0.meanings) || [];
  if (!ms.length) { showToast(`'${escapeHTML(w)}' 뜻을 찾지 못했어요. 검색 칸에서 뜻을 직접 적어 넣어 주세요.`, 'info'); btn.disabled = false; btn.textContent = '+ 넣기'; return; }
  const r = vocabQuickSave((r0 && r0.word) || w, ms.slice(0, 3).join(', '));
  if (!r.ok) { showToast(r.msg, 'error'); btn.disabled = false; btn.textContent = '+ 넣기'; return; }
  _svSaved(r);
  svNewRender();
  setTimeout(() => _svFlash(r.word), 60);
}
document.addEventListener('click', e => {
  const box = e.target.closest && e.target.closest('#svNew');
  if (!box) return;
  const c = SVN.card; if (!c) return;
  const chip = e.target.closest('[data-svn-chip]');
  if (chip) { const p = c.parts[+chip.dataset.svnChip]; p.on = !p.on; if (!c.parts.some(x => x.on)) { p.on = true; showToast('뜻은 하나 이상 남겨 주세요.', 'info'); } svNewRender(); return; }
  const add = e.target.closest('[data-svn-add]');
  if (add && !add.disabled) { svNewAddSuggested(add); return; }
  const b = e.target.closest('[data-svn]');
  if (!b) return;
  const act = b.dataset.svn;
  if (act === 'close') svNewClear();
  else if (act === 'dict') openDictionary(c.q);
  else if (act === 'save') svNewSave();
  else if (act === 'edit') { c.custom = _svCardMeaning(); c.edit = true; svNewRender(); const mi = box.querySelector('.svn-mi'); if (mi) mi.focus(); }
});

// 시험을 마치면 서버 기록 + 이 화면의 기록에도 바로 반영
function svLogTest(solved) {
  const user = getActiveVocabUser();
  if (!user || !user.id) return;
  const wrong = [...new Set((VT.wrong || []).map(x => String(x.word || '').trim().toLowerCase()).filter(Boolean))];
  const info = { total: solved, correct: VT.correct, mode: VT.mode, wrong };
  svNoteLocal(user, 'test', '', info);
  gsCall('logVocabTest', [user, info]).catch(err => {
    // 서버를 아직 새 버전으로 배포하지 않았으면 조용히 넘어갑니다(이 기기 화면에는 이미 반영됨).
    if (!(typeof isMissingServerFunction === 'function' && isMissingServerFunction(err))) console.warn('시험 기록 저장 실패', err);
  });
}
// 서버를 다시 받지 않고 지금 화면의 기록(AV.logs)에 바로 더하기
function svNoteLocal(user, action, word, info) {
  const lg = user && user.id ? AV.logs.get(user.id) : null;
  if (!lg || !lg.byDay) return;
  const d = _avDay(0);
  const day = lg.byDay.get(d) || { a: 0, m: 0 };
  if (action === 'add') { day.a++; if (word) lg.dates.set(String(word).toLowerCase(), d); }
  if (action === 'test') { day.t = (day.t || 0) + 1; lg.tests.unshift({ date: d, correct: info.correct, total: info.total, mode: info.mode, wrong: info.wrong }); }
  lg.byDay.set(d, day);
  if (d > lg.last) lg.last = d;
}

function getActiveVocabUser() {
  if (CURRENT_USER && CURRENT_USER.role === 'manager' && ADMIN_TARGET_VOCAB_USER) {
    return ADMIN_TARGET_VOCAB_USER;
  }
  return CURRENT_USER;
}

function initAdminVocabMode() {
  const bar = document.getElementById('adminVocabBar');
  const addSec = document.getElementById('vocabAddWordSection');
  
  SV.on = !!(CURRENT_USER && CURRENT_USER.role !== 'manager');
  avSetMode(!!(CURRENT_USER && CURRENT_USER.role === 'manager'));
  const who = CURRENT_USER ? CURRENT_USER.id : '';
  if (SV.user !== who) {
    SV.user = who;
    clearTimeout(SVN.timer); svNewClear(); SV.tab = 'words';
    const si = document.getElementById('vocabSearchInput'); if (si) si.value = '';
    const clr = document.getElementById('svDockClear'); if (clr) clr.hidden = true;
    if (typeof VP !== 'undefined') VP.query = '';
  }
  svDockSetup();
  if (CURRENT_USER && CURRENT_USER.role === 'manager') {
    if (bar) bar.style.display = 'none';   // 학생 고르기는 왼쪽 목록에서 (드롭다운은 상태 보관용으로만 둡니다)
    // 관리자도 단어를 직접 추가/수정할 수 있도록 단어 추가 섹션 노출
    if (addSec) addSec.style.display = 'block';
    
    // 관리 학생 드롭다운 채우기
    const sel = document.getElementById('adminVocabStudentSelect');
    if (sel && MANAGED_STUDENTS.length > 0 && sel.children.length <= 1) {
      sel.innerHTML = '<option value="">학생 선택</option>' + 
        MANAGED_STUDENTS.map(s => `<option value="${escapeAttr(s.id)}" data-name="${escapeAttr(s.name)}">${escapeHTML(s.name)} (${escapeHTML(s.id)})</option>`).join('');
    }
    
    // 단어장조회를 열면 항상 '이번 주 공부한 학생' 목록부터 보여 줍니다. (학생을 누르면 상세)
    if (ADMIN_TARGET_VOCAB_USER) { ADMIN_TARGET_VOCAB_USER = null; VOCAB_CACHE = null; AV.picked.clear(); if (sel) sel.value = ''; }
    avRenderList();
    avLoadOverview();
    if (!ADMIN_TARGET_VOCAB_USER) {
      avShowBoard();
      // 학생 관리 화면의 [단어장] 바로 가기: 그 학생을 바로 엽니다.
      const nx = AV.openNext; AV.openNext = null;
      if (nx && nx.id && sel) {
        if (![...sel.options].some(o => o.value === nx.id)) {
          const op = document.createElement('option');
          op.value = nx.id; op.textContent = nx.name || nx.id; op.setAttribute('data-name', nx.name || nx.id);
          sel.appendChild(op);
        }
        avOpenStudent(nx.id);
      }
      return;
    }
    // 이미 고른 학생이 있으면 그 학생 단어장을 다시 표시 (불러온 데이터 재사용)
    vocabLoadWordList();
    avLoadLogs(ADMIN_TARGET_VOCAB_USER);
    avRenderHead();
  } else {
    if (bar) bar.style.display = 'none';
    if (addSec) addSec.style.display = 'block';
    vocabLoadWordList();
    if (CURRENT_USER) avLoadLogs(CURRENT_USER);
    svRenderHome();
  }
}

function onAdminVocabStudentChange(id) {
  if (!id) {
    ADMIN_TARGET_VOCAB_USER = null;
    VOCAB_CACHE = null;
    AV.picked.clear();
    avShowBoard();
    avRenderList();
    return;
  }
  const addSec = document.getElementById('vocabAddWordSection');
  if (addSec) addSec.style.display = 'block';
  const sel = document.getElementById('adminVocabStudentSelect');
  const opt = sel.options[sel.selectedIndex];
  const name = opt.getAttribute('data-name');
  
  ADMIN_TARGET_VOCAB_USER = { id: id, name: name };
  VOCAB_CACHE = null; // 캐시 초기화 후 새로 로드
  AV.picked.clear();
  vocabLoadWordList(true);
  avLoadLogs(ADMIN_TARGET_VOCAB_USER);
  avRenderList();
  avRenderHead();
  const main = document.querySelector('#vocabPage .av-main');
  if (main) main.scrollTop = 0;
  avFit();
}

/* ===================== [속도] 단어장을 휴대폰에 저장해 두기 =====================
 * 앱을 다시 열어도 단어장이 서버를 기다리지 않고 바로 보이고, 뒤에서 최신 단어장으로 바뀝니다.
 * 본인 단어장만 저장하며(선생님이 보는 학생 단어장은 저장하지 않음), 로그아웃하면 지웁니다.
 */
const VOCAB_LOCAL_PREFIX = 'k2v:';
function vocabSaveLocal(user, data) {
  if (!user || !user.id || !Array.isArray(data) || user !== CURRENT_USER || user.role === 'manager') return;
  try { localStorage.setItem(VOCAB_LOCAL_PREFIX + user.id, JSON.stringify({ t: Date.now(), v: data })); } catch (e) {}
}
function vocabReadLocal(user) {
  if (!user || !user.id) return null;
  try {
    const o = JSON.parse(localStorage.getItem(VOCAB_LOCAL_PREFIX + user.id) || 'null');
    if (o && Array.isArray(o.v) && Date.now() - o.t < 30 * 86400000) return o.v;
  } catch (e) {}
  return null;
}
function vocabClearLocal() {
  try { Object.keys(localStorage).filter(k => k.indexOf(VOCAB_LOCAL_PREFIX) === 0).forEach(k => localStorage.removeItem(k)); } catch (e) {}
}
let _vocabLocalTimer = null;
document.addEventListener('vocab:changed', () => {
  clearTimeout(_vocabLocalTimer);
  _vocabLocalTimer = setTimeout(() => { if (Array.isArray(VOCAB_CACHE)) vocabSaveLocal(getActiveVocabUser(), VOCAB_CACHE); }, 800);
});

/* 저장 대기 중인 단어 수(화면 표시용) */
let VOCAB_PENDING = 0;
function _vocabPendingUI() {
  let el = document.getElementById('vocabSaveStatus');
  if (!el) {
    el = document.createElement('div');
    el.id = 'vocabSaveStatus';
    el.className = 'vocab-save-status';
    document.body.appendChild(el);
  }
  if (VOCAB_PENDING > 0) { el.textContent = '☁️ 단어 저장 중 ' + VOCAB_PENDING + '개'; el.classList.add('on'); el.classList.remove('done'); }
  else if (el.classList.contains('on')) {
    el.textContent = '✅ 저장 완료'; el.classList.add('done');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on', 'done'), 1500);
  }
}

// 학생 본인 또는 관리자가 선택한 학생의 단어장을 불러오는 통합 함수
function vocabLoadWordList(forceReload){
  const targetUser = getActiveVocabUser();
  if(!targetUser) return;
  vocabInitTypoOnce();
  // [속도] 뜻 추천에 쓰는 학원 사전을 단어장을 여는 동안 미리 받아 둡니다(처음 한 번).
  if (!_vocabDictP) setTimeout(() => { try { vocabDictLoad(); } catch (e) {} }, 1200);
  // 시험 도중 다른 화면에 갔다 오거나 학생을 바꾸면 목록 화면으로 복귀
  const studyBox = document.getElementById('vocabStudy');
  if (studyBox && studyBox.style.display !== 'none' && typeof _vtShowStudy === 'function') { _vtShowStudy(false); studyBox.innerHTML = ''; }

  // 1. 이미 불러온 데이터(캐시)가 있으면 재요청 없이 바로 렌더링
  if(!forceReload && VOCAB_CACHE) {
      const statsEl = document.getElementById('vocabStats');
      const addSecEl = document.getElementById('vocabAddWordSection');
      if(statsEl) statsEl.style.display = 'block';
      if(addSecEl) addSecEl.style.display = 'block';

      renderVocabTableFromData(VOCAB_CACHE);
      vocabUpdateStats();
      return;
  }

  // 1-1. 휴대폰에 저장해 둔 단어장이 있으면 바로 보여 주고, 최신 단어장은 뒤에서 받습니다.
  if (!forceReload && targetUser === CURRENT_USER && !(typeof VOCAB_PREFETCH !== 'undefined' && VOCAB_PREFETCH)) {
      const local = vocabReadLocal(targetUser);
      if (local) {
          VOCAB_CACHE = local;
          const statsEl = document.getElementById('vocabStats');
          const addSecEl = document.getElementById('vocabAddWordSection');
          if(statsEl) statsEl.style.display = 'block';
          if(addSecEl) addSecEl.style.display = 'block';
          renderVocabTableFromData(VOCAB_CACHE);
          vocabUpdateStats();
          vocabRefreshInBackground(targetUser);
          return;
      }
  }

  // 2. 로그인 직후 미리 받기가 진행 중이면 그 결과를 기다립니다(중복 요청 방지)
  if(!forceReload && typeof VOCAB_PREFETCH !== 'undefined' && VOCAB_PREFETCH && targetUser === CURRENT_USER) {
    const box = document.getElementById('wordList');
    if (box) box.innerHTML = inlineLoadingHTML('단어장을 펼치는 중...');
    VOCAB_PREFETCH.then(() => { if (getActiveVocabUser() === targetUser) vocabLoadWordList(); });
    return;
  }

  // 3. 서버에서 단어 목록 로드 (화면 전체를 막지 않고 목록 자리에만 로딩 표시)
  if(!hasGsRun()){ showCustomAlert('서버 연결에 문제가 있습니다.'); return; }

  const loadEl = null;
  const listBox = document.getElementById('wordList');
  if (listBox) { listBox.style.display = 'block'; listBox.innerHTML = inlineLoadingHTML('단어장을 펼치는 중...'); }

  const statsEl = document.getElementById('vocabStats');
  const addSecEl = document.getElementById('vocabAddWordSection');
  if(statsEl) statsEl.style.display = 'block';
  if(addSecEl) addSecEl.style.display = 'block';

  vocabUpdateStats();

  google.script.run.withSuccessHandler(function(data) {
    if(loadEl) loadEl.classList.remove('active');
    if (getActiveVocabUser() !== targetUser) return; // 그 사이 학생 변경/로그아웃
    VOCAB_CACHE = data; 
    vocabSaveLocal(targetUser, data);
    renderVocabTableFromData(data);
  }).withFailureHandler(err => {
    if(loadEl) loadEl.classList.remove('active');
    showCustomAlert('단어장 불러오기 오류: ' + err);
  }).getVocabulary(targetUser);
}

let _vocabNewWordTimer = null;


/* ===================== 단어 수정/저장 기능 ===================== */





function vocabUpdateStats(){
  const targetUser = getActiveVocabUser();
  if(!targetUser) return;
  if (AV.on || SV.on) return;   // 새 화면에서는 '오늘' 숫자 대신 위쪽 요약을 씁니다(기록은 avLoadLogs로 한 번에 받음)

  // 브라우저 환경 표준 KST 날짜 계산 (Utilities 참조 오류 제거)
  const now = new Date();
  const kstDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

  google.script.run.withSuccessHandler(function(logData) {
    const arr = Array.isArray(logData) ? logData : [];
    const todayAdded = arr.filter(d => d.action === 'add' && d.date === kstDateStr).length;
    const todayMemorized = arr.filter(d => d.action === 'memorize' && d.date === kstDateStr).length;

    const todayQuiz = parseInt(sessionStorage.getItem('vocab_todayQuiz') || '0', 10);
    const todayCorrect = parseInt(sessionStorage.getItem('vocab_todayCorrect') || '0', 10);

    const addEl = document.getElementById('todayAdded');
    const memoEl = document.getElementById('todayMemorized');
    const qEl = document.getElementById('todayQuiz');
    const cEl = document.getElementById('todayCorrect');

    if(addEl) addEl.innerText = todayAdded;
    if(memoEl) memoEl.innerText = todayMemorized;
    if(qEl) qEl.innerText = todayQuiz;
    if(cEl) cEl.innerText = todayCorrect;
  }).getDailyLogs(targetUser, kstDateStr); // 오늘 기록만 받아 전송량을 줄입니다
}
  
function vocabUpdateQuizStats(correct, total){
  const todayQuiz = parseInt(sessionStorage.getItem('vocab_todayQuiz') || '0', 10) + total;
  const todayCorrect = parseInt(sessionStorage.getItem('vocab_todayCorrect') || '0', 10) + correct;
  sessionStorage.setItem('vocab_todayQuiz', String(todayQuiz));
  sessionStorage.setItem('vocab_todayCorrect', String(todayCorrect));

  document.getElementById('todayQuiz').innerText = todayQuiz;
  document.getElementById('todayCorrect').innerText = todayCorrect;
}
function vocabSearchNaverDict(){
  const word = document.getElementById('newWord').value.trim();
  if (!word) { showCustomAlert('검색할 단어를 입력하십시오!'); return; }
  const iframe = document.getElementById('dictFrame');
  const container = document.getElementById('dictContainer');
  const searchUrl = 'https://en.dict.naver.com/#/search?query=' + encodeURIComponent(word);
  iframe.src = searchUrl;
  container.style.display = 'block';
}

function setVocabFabVisible(visible){
  const fab = document.getElementById('btnVocabDrawerFab');
  if (fab) fab.style.display = visible ? 'block' : 'none';
}

function openNavDrawer() {
  const d = document.getElementById('navDrawer'); // 아까 만든 aside 태그 찾기
  const o = document.getElementById('drawerOverlay'); // 검은 배경 찾기
  if(d) d.classList.add('open'); // 'open' 클래스를 붙여서 화면에 보이게 함
  if(o) o.style.display = 'block'; // 배경을 어둡게 처리
}

/* [신규 추가] 좌측 메뉴바 닫기 함수 */
function closeNavDrawer() {
  const d = document.getElementById('navDrawer');
  const o = document.getElementById('drawerOverlay');
  if(d) d.classList.remove('open'); // 'open' 클래스를 떼서 숨김
  if(o) o.style.display = 'none'; // 배경 어두운 것 제거
}

// opts: { word, resultEl, onPick(word) } — 단어장 펼침 영역처럼 입력칸 없이 호출할 때 사용
function fetchDatamuse(type, isMain, opts) {
  opts = opts || {};
  const inputId = isMain ? 'newWord' : 'drawerDictWord';
  const resultId = isMain ? 'datamuseResultMain' : 'datamuseResult';
  
  const inputEl = document.getElementById(inputId);
  const word = (opts.word != null ? String(opts.word) : (inputEl ? inputEl.value : '')).trim();
  const resultBox = opts.resultEl || document.getElementById(resultId);
  if (!resultBox) return;
  if (!word) {
    resultBox.innerHTML = '<span style="color:#dc2626;">단어를 먼저 입력하십시오.</span>';
    return;
  }

  resultBox.innerHTML = '검색 중...';

  // [수정] 1순위: 자체 DB 기반 연관어(혼동어휘) 탐색
  if (type === 'trg') {
    const lowerWord = word.toLowerCase();
    let foundGroup = null;
    
  // 혼동어휘 DB가 아직 로드되지 않았다면 최초 1회 로드 후 재실행
    if ((!CONFUSING_WORDS_DB || CONFUSING_WORDS_DB.length === 0) && hasGsRun()) {
      google.script.run.withSuccessHandler(data => {
        CONFUSING_WORDS_DB = data || [];
        fetchDatamuse(type, isMain, opts);
      }).getConfusingWordsFromSheet();
      return;
    }
    if (typeof CONFUSING_WORDS_DB !== 'undefined' && Array.isArray(CONFUSING_WORDS_DB)) {
      foundGroup = CONFUSING_WORDS_DB.find(group => group.some(w => w.toLowerCase() === lowerWord));
    }
    
    if (foundGroup) {
      resultBox.innerHTML = '';
      // 본인 단어를 제외한 짝꿍 단어들만 추출
      const displayData = foundGroup.filter(w => w.toLowerCase() !== lowerWord);
      
      displayData.forEach(w => {
        const chip = document.createElement('span');
        chip.textContent = w;
        chip.style.cssText = 'background:#f3f4f6; padding:6px 12px; border-radius:8px; cursor:pointer; border:1px solid #005c82; font-weight:bold; color:#005c82;';
        
        chip.onmouseover = function() { this.style.background = '#e5e7eb'; };
        chip.onmouseout = function() { this.style.background = '#f3f4f6'; };
        chip.onclick = function() {
          if (opts.onPick) { opts.onPick(w, chip); return; }
          document.getElementById(inputId).value = w;
          if (isMain) vocabSearchNaverDict();
          else drawerSearchDict(w);
          resultBox.innerHTML = ''; 
        };
        resultBox.appendChild(chip);
      });
      return; // 자체 DB에서 결과를 찾은 경우 API 호출 우회 및 종료
    }
  }

  // [수정] 2순위: 자체 DB에 없거나 type이 다른 경우 외부 API 우회 (Fallback)
  let endpoints = [];
  if (type === 'syn') {
      endpoints.push('https://api.datamuse.com/words?rel_syn=' + encodeURIComponent(word) + '&max=15');
  } else if (type === 'ant') {
      endpoints.push('https://api.datamuse.com/words?rel_ant=' + encodeURIComponent(word) + '&max=15');
  } else if (type === 'trg') {
      const rootLen = Math.max(3, word.length - 2);
      const rootSp = word.substring(0, rootLen) + '*';
      endpoints.push('https://api.datamuse.com/words?sp=' + encodeURIComponent(rootSp) + '&max=15');
      endpoints.push('https://api.datamuse.com/words?rel_cns=' + encodeURIComponent(word) + '&max=15');
      endpoints.push('https://api.datamuse.com/words?sl=' + encodeURIComponent(word) + '&max=15');
  }

  Promise.all(endpoints.map(url => fetch(url).then(res => res.json())))
    .then(results => {
      resultBox.innerHTML = '';
      
      let combined = [];
      results.forEach(arr => {
          if(arr && arr.length) combined = combined.concat(arr);
      });
      
      const uniqueWords = new Set();
      const finalData = [];
      const lowerWord = word.toLowerCase();

      combined.forEach(item => {
          const w = item.word.toLowerCase();
          if (w !== lowerWord && !w.includes(' ') && !uniqueWords.has(w)) {
              uniqueWords.add(w);
              finalData.push(item);
          }
      });

      finalData.sort((a, b) => (b.score || 0) - (a.score || 0));
      const displayData = finalData.slice(0, 15);

      if (displayData.length === 0) {
        resultBox.innerHTML = '결과 없음';
        return;
      }
      
      displayData.forEach(item => {
        const chip = document.createElement('span');
        chip.textContent = item.word;
        chip.style.cssText = 'background:#f3f4f6; padding:6px 12px; border-radius:8px; cursor:pointer; border:1px solid #d1d5db; font-weight:bold; color:#1f2937;';
        
        chip.onmouseover = function() { this.style.background = '#e5e7eb'; };
        chip.onmouseout = function() { this.style.background = '#f3f4f6'; };

        chip.onclick = function() {
          if (opts.onPick) { opts.onPick(item.word, chip); return; }
          document.getElementById(inputId).value = item.word;
          if (isMain) {
            vocabSearchNaverDict(); 
          } else {
            drawerSearchDict(item.word); 
          }
          resultBox.innerHTML = ''; 
        };
        
        resultBox.appendChild(chip);
      });
    })
    .catch(err => {
      resultBox.innerHTML = '<span style="color:#dc2626;">API 호출 오류</span>';
    });
}

let _drawerNewWordTimer = null;
function drawerCheckDuplicateInput(el) {
    clearTimeout(_drawerNewWordTimer);
    const statusBox = document.getElementById('drawerWordStatus');
    if (!statusBox) return;

    _drawerNewWordTimer = setTimeout(() => {
        const rawQuery = el.value.trim().toLowerCase();
        if (!rawQuery) {
            statusBox.innerText = '';
            return;
        }

        const query = String(vocabCorrectTypo(rawQuery)).toLowerCase();
        const cacheToUse = vocabList();
        const duplicate = cacheToUse.find(item => String(item.word || '').toLowerCase() === query);

        if (duplicate) {
            statusBox.innerHTML = `💡 이미 등록된 단어 (뜻: <b>${escapeHTML(duplicate.meaning)}</b>)`;
            statusBox.style.color = '#d97706';
        } else {
            statusBox.innerHTML = '<span style="color:#6b7280;">추천 뜻을 불러오는 중...</span>';
            // 학원 사전 → 없으면 인터넷 사전. 변형이면 원형 뜻과 [원형으로 바꾸기] 버튼
            vocabSuggest(query).then(r => {
                if (document.getElementById('drawerWord').value.trim().toLowerCase() !== rawQuery) return;
                if (!r || !r.meanings.length) { statusBox.innerText = ''; return; }
                const esc = v => escapeHTML(v).replace(/"/g, '&quot;');
                let html = '<div class="dw-suggest"><span class="dw-suggest-label">추천: </span>' +
                    r.meanings.map(m => `<button type="button" class="dw-chip" data-m="${esc(m)}">${escapeHTML(m)}</button>`).join('') + '</div>';
                if (r.from) html += `<div class="dw-note">📌 원형 <b>${escapeHTML(r.word)}</b>의 뜻입니다. <button type="button" class="dw-link" data-w="${esc(r.word)}">${escapeHTML(r.word)}(으)로 바꾸기</button></div>`;
                if (r.alt) html += `<div class="dw-note">📌 <b>${escapeHTML(r.word)}</b> 모양으로 자주 쓰입니다. <button type="button" class="dw-link" data-w="${esc(r.alt.word)}">원형 ${escapeHTML(r.alt.word)}(으)로 바꾸기</button></div>`;
                statusBox.style.color = '';
                statusBox.innerHTML = html;
                statusBox.onclick = e => {
                    const chip = e.target.closest('.dw-chip'), link = e.target.closest('.dw-link');
                    if (chip) {
                        const inp = document.getElementById('drawerMeaning');
                        const parts = inp.value.split(',').map(x => x.trim()).filter(Boolean);
                        if (parts.indexOf(chip.dataset.m) < 0) parts.push(chip.dataset.m);
                        inp.value = parts.join(', ');
                        chip.classList.add('on');
                    } else if (link) {
                        const wEl = document.getElementById('drawerWord');
                        wEl.value = link.dataset.w;
                        drawerCheckDuplicateInput(wEl);
                    }
                };
            });
        }
    }, 300);
}



/* =====================================================================
 * 미니 단어장 (문제 풀이 중) — 오른쪽 고정 패널(PC) / 아래 시트(휴대폰)
 * - 지문 단어 더블클릭/길게 누르기 → 단어 카드(추천 뜻 → 저장)
 * - 저장은 화면에 즉시 반영하고 서버 저장은 뒤에서 순서대로 처리
 * - '이번에 저장한 단어'는 학생별로 이 탭(sessionStorage)에 보관
 * ===================================================================== */
let VOCAB_SAVE_CHAIN = Promise.resolve();
const MINI_DICT_URL = 'https://en.dict.naver.com/#/search?query=';
const MEANING_SUGGEST_CACHE = new Map();

function _miniWordsKey() { return 'k2_mini_words:' + ((CURRENT_USER && CURRENT_USER.id) || 'guest'); }
function getMiniWords() {
  try { return JSON.parse(sessionStorage.getItem(_miniWordsKey()) || '[]'); } catch (e) { return []; }
}
function setMiniWords(list) {
  try { sessionStorage.setItem(_miniWordsKey(), JSON.stringify(list.slice(0, 200))); } catch (e) {}
}
function rememberMiniWord(word, meaning) {
  const list = getMiniWords().filter(x => x.word !== word);
  list.unshift({ word: word, meaning: meaning, ts: Date.now() });
  setMiniWords(list);
  renderMiniWordList();
}

// 서버 순서 보장 저장 (실패 시 안내)
// 단어 추가는 서버가 '이미 있음'을 확인하고 넣으므로 다시 보내도 두 번 저장되지 않습니다.
// 그래서 통신이 끊기거나 서버가 바쁠 때는 조용히 한 번 더 보내 보고, 그래도 안 되면 안내합니다.
const _VOCAB_RETRY_FUNCS = { addWordToFormAndSheet: 1 };
// 저장해 둔 단어장을 보여 준 뒤 최신 단어장을 받아 바뀐 경우에만 다시 그립니다.
// 저장 중인 단어가 있으면 그것까지 끝난 뒤에 받습니다(방금 넣은 단어가 사라져 보이지 않도록).
function vocabRefreshInBackground(user) {
  VOCAB_SAVE_CHAIN.then(() => gsCall('getVocabulary', [user])).then(data => {
    if (getActiveVocabUser() !== user || VOCAB_PENDING > 0) return;
    if (!Array.isArray(data) && !(data && data.error)) return;
    if (JSON.stringify(data) === JSON.stringify(VOCAB_CACHE)) return;
    VOCAB_CACHE = data;
    vocabSaveLocal(user, data);
    const page = document.getElementById('vocabPage');
    if (page && page.classList.contains('active')) { renderVocabPage(true); vocabUpdateStats(); }
  }).catch(() => {});
}

function _queueVocabServer(funcName, args, failMsg) {
  const once = () => gsCall(funcName, args).then(res => {
    if (typeof res === 'string' && res.indexOf('오류') === 0) throw res;
    return res;
  });
  const retry = err => {
    if (!_VOCAB_RETRY_FUNCS[funcName]) throw err;
    return new Promise(r => setTimeout(r, 1500)).then(once);
  };
  VOCAB_PENDING++; _vocabPendingUI();
  VOCAB_SAVE_CHAIN = VOCAB_SAVE_CHAIN
    .then(() => once().catch(retry))
    .catch(err => {
      console.error('vocab save', funcName, err);
      showToast((failMsg || '단어 저장 실패') + ' — 인터넷 연결을 확인하고 다시 저장해 주세요. (같은 단어를 다시 저장해도 두 번 들어가지 않습니다)', 'error');
    })
    .then(() => { VOCAB_PENDING = Math.max(0, VOCAB_PENDING - 1); _vocabPendingUI(); });
}

/**
 * 단어 빠른 저장 (미니 단어장·단어 카드 공통)
 * 반환: { ok, status:'new'|'merged'|'exists', word, meaning, msg }
 * 서버(addWordToFormAndSheet)가 중복 단어의 뜻 합치기를 직접 처리하므로 항상 같은 함수로 보냅니다.
 */
function vocabQuickSave(rawWord, rawMeaning) {
  if (CURRENT_USER && CURRENT_USER.role === 'manager' && !ADMIN_TARGET_VOCAB_USER) {
    return { ok: false, msg: '단어를 추가할 학생을 먼저 선택해 주십시오.' };
  }
  const user = getActiveVocabUser(); // 학생 본인 또는 관리자가 고른 학생
  if (!user || !user.id) return { ok: false, msg: '로그인이 필요합니다.' };
  const word = String(vocabCorrectTypo(String(rawWord || '').trim()) || '').trim().toLowerCase();
  const inputMeanings = String(rawMeaning || '').split(',').map(m => m.trim()).filter(Boolean);
  if (!word || !inputMeanings.length) return { ok: false, msg: '단어와 뜻을 모두 입력해 주십시오.' };

  let merged = inputMeanings.join(', '), status = 'new';
  if (Array.isArray(VOCAB_CACHE)) {
    const dup = VOCAB_CACHE.find(x => String(x.word || '').toLowerCase() === word);
    if (dup) {
      const existing = String(dup.meaning || '').split(',').map(m => m.trim()).filter(Boolean);
      const lowerSet = new Set(existing.map(m => m.toLowerCase()));
      const added = inputMeanings.filter(m => !lowerSet.has(m.toLowerCase()));
      if (!added.length) {
        if (user === CURRENT_USER) rememberMiniWord(word, dup.meaning);
        return { ok: true, status: 'exists', word: word, meaning: dup.meaning };
      }
      merged = existing.concat(added).join(', ');
      dup.meaning = merged;
      status = 'merged';
    } else {
      VOCAB_CACHE.push({ number: VOCAB_CACHE.length + 1, word: word, meaning: merged, memorized: false });
    }
  }
  if (user === CURRENT_USER) rememberMiniWord(word, merged);
  _queueVocabServer('addWordToFormAndSheet', [user, word, inputMeanings.join(', ')], '단어 저장 실패');
  if (status === 'new') svNoteLocal(user, 'add', word);
  if (status === 'new') { const el = document.getElementById('todayAdded'); if (el) el.textContent = (parseInt(el.textContent, 10) || 0) + 1; }
  document.dispatchEvent(new CustomEvent('vocab:changed', { detail: { word: word } }));
  return { ok: true, status: status, word: word, meaning: merged };
}

// 이번에 저장한 단어 수정 (단어·뜻 전체 교체)
function vocabQuickEdit(oldWord, newWordRaw, newMeaningRaw) {
  const user = getActiveVocabUser();
  const newWord = String(newWordRaw || '').trim().toLowerCase();
  const newMeaning = String(newMeaningRaw || '').split(',').map(m => m.trim()).filter(Boolean).join(', ');
  if (!user || !newWord || !newMeaning) return false;
  if (Array.isArray(VOCAB_CACHE)) {
    const item = VOCAB_CACHE.find(x => String(x.word || '').toLowerCase() === oldWord);
    if (item) { item.word = newWord; item.meaning = newMeaning; }
  }
  if (user === CURRENT_USER) {
    setMiniWords(getMiniWords().map(x => x.word === oldWord ? { word: newWord, meaning: newMeaning, ts: x.ts } : x));
    renderMiniWordList();
  }
  _queueVocabServer('editWord', [user, oldWord, newWord, newMeaning], '단어 수정 실패');
  document.dispatchEvent(new CustomEvent('vocab:changed', { detail: { word: newWord } }));
  return true;
}

// 단어 삭제 (선생님 단어장조회 전용). 화면에서 먼저 지우고, 서버 저장이 실패하면 목록을 다시 불러옵니다.
function vocabDeleteWord(word, quiet) {
  const user = getActiveVocabUser();
  if (!user || !(CURRENT_USER && CURRENT_USER.role === 'manager')) return;
  const lower = String(word || '').toLowerCase();
  if (Array.isArray(VOCAB_CACHE)) {
    const idx = VOCAB_CACHE.findIndex(x => String(x.word || '').toLowerCase() === lower);
    if (idx >= 0) {
      const removedNo = Number(VOCAB_CACHE[idx].number) || 0;
      VOCAB_CACHE.splice(idx, 1);
      // 시트 행 번호와 맞도록 뒤 단어의 번호를 하나씩 당김
      if (removedNo) VOCAB_CACHE.forEach(x => { if (Number(x.number) > removedNo) x.number = Number(x.number) - 1; });
    }
  }
  if (VP.open === lower) VP.open = null;
  document.dispatchEvent(new CustomEvent('vocab:changed', { detail: {} }));
  VOCAB_SAVE_CHAIN = VOCAB_SAVE_CHAIN
    .then(() => gsCall('deleteWord', [user, word]))
    .then(res => {
      if (res && res.error) throw res.error;
      if (!quiet) showToast('단어를 삭제했습니다.', 'info');
    })
    .catch(err => {
      const msg = isMissingServerFunction(err) ? '서버(Code.gs)를 새 버전으로 배포해야 삭제할 수 있습니다.' : escapeHTML(String(err && err.message || err));
      showToast('단어 삭제 실패: ' + msg, 'error');
      vocabLoadWordList(true); // 실제 단어장 상태로 되돌림
    });
}

function renderMiniWordList() {
  const box = document.getElementById('drawerSessionList');
  const cnt = document.getElementById('drawerSessionCount');
  if (!box) return;
  const list = getMiniWords();
  if (cnt) cnt.textContent = list.length;
  if (!list.length) {
    box.innerHTML = '<div class="drawer-muted">아직 저장한 단어가 없습니다.</div>';
    return;
  }
  box.innerHTML = list.map(x => `
    <div class="vd-item" data-word="${escapeHTML(x.word).replace(/"/g, '&quot;')}">
      <div class="vd-item-main"><b>${escapeHTML(x.word)} ${ttsBtnHtml(x.word)}</b><span>${escapeHTML(x.meaning)}</span></div>
      <button type="button" class="vd-btn vd-btn-mini" data-act="edit">수정</button>
    </div>`).join('');
}

function _onMiniListClick(e) {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const item = btn.closest('.vd-item');
  const word = item ? item.dataset.word : '';
  if (!item) return;
  if (btn.dataset.act === 'edit') {
    const cur = getMiniWords().find(x => x.word === word) || { word: word, meaning: '' };
    item.classList.add('editing');
    item.innerHTML = `
      <div class="vd-edit">
        <input type="text" class="vd-edit-word" value="${escapeHTML(cur.word).replace(/"/g, '&quot;')}">
        <input type="text" class="vd-edit-meaning" value="${escapeHTML(cur.meaning).replace(/"/g, '&quot;')}">
        <div class="vd-edit-actions">
          <button type="button" class="vd-btn vd-btn-primary" data-act="save">저장</button>
          <button type="button" class="vd-btn vd-btn-ghost" data-act="cancel">취소</button>
        </div>
      </div>`;
  } else if (btn.dataset.act === 'cancel') {
    renderMiniWordList();
  } else if (btn.dataset.act === 'save') {
    const w = item.querySelector('.vd-edit-word').value;
    const m = item.querySelector('.vd-edit-meaning').value;
    if (!vocabQuickEdit(word, w, m)) showToast('단어와 뜻을 모두 입력해 주십시오.', 'error');
    else showToast('단어를 수정했습니다.', 'info');
  }
}

// 단어장 원본(중복 확인용)이 없으면 뒤에서 한 번 받아 둡니다.
function drawerEnsureLoaded() {
  if (!CURRENT_USER || Array.isArray(VOCAB_CACHE)) return;
  if (typeof VOCAB_PREFETCH !== 'undefined' && VOCAB_PREFETCH) return;
  const user = CURRENT_USER;
  gsCall('getVocabulary', [user]).then(data => {
    if (CURRENT_USER === user && !Array.isArray(VOCAB_CACHE) && Array.isArray(data)) VOCAB_CACHE = data;
  }).catch(() => {});
}

function isVocabDrawerOpen() {
  const d = document.getElementById('vocabDrawer');
  return !!(d && d.classList.contains('open'));
}
function openVocabDrawer() {
  const d = document.getElementById('vocabDrawer');
  if (!d) return;
  d.classList.add('open');
  document.body.classList.add('vocab-dock-open');
  renderMiniWordList();
  drawerEnsureLoaded();
  vocabInitTypoOnce();
}
function closeVocabDrawer() {
  const d = document.getElementById('vocabDrawer');
  if (d) d.classList.remove('open');
  document.body.classList.remove('vocab-dock-open');
  closeDrawerDict();
}
function toggleVocabDrawer() { isVocabDrawerOpen() ? closeVocabDrawer() : openVocabDrawer(); }

// 사전: PC는 미니 단어장 안에서, 휴대폰은 새 탭으로 크게 엽니다.
function openDictionary(word) {
  const w = String(word || '').trim();
  if (!w) { showToast('사전에서 찾을 단어를 입력하십시오.', 'info'); return; }
  const url = MINI_DICT_URL + encodeURIComponent(w);
  const quizActive = document.getElementById('quizPage') && document.getElementById('quizPage').classList.contains('active');
  if (window.innerWidth < 821 || !quizActive) { window.open(url, '_blank', 'noopener'); return; }
  if (!isVocabDrawerOpen()) openVocabDrawer();
  const wrap = document.getElementById('drawerDictWrap');
  const frame = document.getElementById('drawerDictFrame');
  const title = document.getElementById('drawerDictTitle');
  if (title) title.textContent = '네이버 사전: ' + w;
  if (frame) frame.src = url;
  if (wrap) wrap.style.display = 'block';
}
function closeDrawerDict() {
  const wrap = document.getElementById('drawerDictWrap');
  const frame = document.getElementById('drawerDictFrame');
  if (wrap) wrap.style.display = 'none';
  if (frame && frame.src && frame.src !== 'about:blank') frame.src = 'about:blank';
}
// 기존 호출부 호환 (fetchDatamuse 등)
function drawerSearchDict(word) {
  const wEl = document.getElementById('drawerWord');
  if (wEl && word) wEl.value = String(word).trim();
  openDictionary(word);
}

// 미니 단어장 '저장' 버튼
function drawerSaveWord() {
  const wEl = document.getElementById('drawerWord');
  const mEl = document.getElementById('drawerMeaning');
  const st = document.getElementById('drawerSaveStatus');
  const r = vocabQuickSave(wEl ? wEl.value : '', mEl ? mEl.value : '');
  if (!r.ok) { if (st) st.textContent = r.msg; return; }
  if (st) {
    st.textContent = r.status === 'exists' ? `'${r.word}'은(는) 이미 같은 뜻으로 저장되어 있습니다.`
                   : r.status === 'merged' ? `'${r.word}'에 새 뜻을 추가했습니다.`
                   : `'${r.word}' 저장했습니다.`;
    clearTimeout(drawerSaveWord._t);
    drawerSaveWord._t = setTimeout(() => { st.textContent = ''; }, 2500);
  }
  if (wEl) wEl.value = '';
  if (mEl) mEl.value = '';
  const sBox = document.getElementById('drawerWordStatus');
  if (sBox) sBox.innerHTML = '';
  if (wEl) wEl.focus();
}

function vocabResetMiniDrawer() {
  closeVocabDrawer();
  hideWordPopover();
  ['drawerWord', 'drawerMeaning'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  ['drawerWordStatus', 'drawerSaveStatus', 'drawerSessionList'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
  const cnt = document.getElementById('drawerSessionCount'); if (cnt) cnt.textContent = '0';
}

/* ---------------- 지문 단어 카드 (더블클릭 / 길게 누르기) ---------------- */
const WORD_PICK_RE = /^[A-Za-z][A-Za-z'\-]*(?: [A-Za-z][A-Za-z'\-]*){0,3}$/;
let _wordPickTimer = null;
let _wordPopRange = null;

/* ===================== 학원 단어 사전 (dict-ko.json) =====================
 * 학원에서 정리한 단어·숙어 엑셀을 변환한 사전입니다(tools/make_dict.py). 추천 뜻은 이 사전을 먼저 쓰고,
 * 사전에 없을 때만 서버(네이버·구글 번역)로 찾습니다.
 * 지문에서 고른 단어가 변형이면 원형으로 찾습니다(went → go, studies → study, running → run).
 * 단, 사전에 그 모양 그대로 올라 있는 단어(분사형 형용사 abandoned, interested 등)는 그 모양을 먼저 보여 줍니다.
 */
const VOCAB_DICT_URL = 'dict-ko.json?v=20261118a';
let _vocabDictP = null;
function vocabDictLoad() {
  if (!_vocabDictP) {
    _vocabDictP = fetch(VOCAB_DICT_URL).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(o => new Map(Object.entries(o)))
      .catch(() => { _vocabDictP = null; return new Map(); });
  }
  return _vocabDictP;
}
// 불규칙 동사: 원형 과거 과거분사 (과거분사가 같으면 생략)
const VOCAB_IRREGULAR = ('arise arose arisen|awake awoke awoken|be was been|be were|bear bore born|bear bore borne|beat beat beaten|become became become|begin began begun|' +
  'bend bent|bet bet|bind bound|bite bit bitten|bleed bled|blow blew blown|break broke broken|breed bred|bring brought|broadcast broadcast|build built|burn burnt|' +
  'burst burst|buy bought|cast cast|catch caught|choose chose chosen|cling clung|come came come|cost cost|creep crept|cut cut|deal dealt|dig dug|do did done|do does|' +
  'draw drew drawn|dream dreamt|drink drank drunk|drive drove driven|dwell dwelt|eat ate eaten|fall fell fallen|feed fed|feel felt|fight fought|find found|flee fled|' +
  'fling flung|fly flew flown|forbid forbade forbidden|forecast forecast|foresee foresaw foreseen|forget forgot forgotten|forgive forgave forgiven|freeze froze frozen|' +
  'get got gotten|give gave given|go went gone|go goes|grind ground|grow grew grown|hang hung|have had|have has|hear heard|hide hid hidden|hit hit|hold held|hurt hurt|' +
  'keep kept|kneel knelt|know knew known|lay laid|lead led|lean leant|leap leapt|learn learnt|leave left|lend lent|let let|lie lay lain|light lit|lose lost|make made|' +
  'mean meant|meet met|mislead misled|mistake mistook mistaken|misunderstand misunderstood|overcome overcame overcome|overtake overtook overtaken|overthrow overthrew overthrown|' +
  'pay paid|prove proved proven|put put|quit quit|read read|rid rid|ride rode ridden|ring rang rung|rise rose risen|run ran run|say said|see saw seen|seek sought|' +
  'sell sold|send sent|set set|sew sewed sewn|shake shook shaken|shed shed|shine shone|shoot shot|show showed shown|shrink shrank shrunk|shut shut|sing sang sung|' +
  'sink sank sunk|sit sat|sleep slept|slide slid|sling slung|slit slit|smell smelt|sow sowed sown|speak spoke spoken|speed sped|spell spelt|spend spent|spill spilt|' +
  'spin spun|spit spat|split split|spoil spoilt|spread spread|spring sprang sprung|stand stood|steal stole stolen|stick stuck|sting stung|stink stank stunk|stride strode stridden|' +
  'strike struck|string strung|strive strove striven|swear swore sworn|sweep swept|swell swelled swollen|swim swam swum|swing swung|take took taken|teach taught|' +
  'tear tore torn|tell told|think thought|throw threw thrown|thrust thrust|tread trod trodden|undergo underwent undergone|understand understood|undertake undertook undertaken|' +
  'undo undid undone|uphold upheld|upset upset|wake woke woken|wear wore worn|weave wove woven|weep wept|win won|wind wound|withdraw withdrew withdrawn|' +
  'withhold withheld|withstand withstood|wring wrung|write wrote written|' +
  // 불규칙 복수·비교
  'child children|man men|woman women|foot feet|tooth teeth|mouse mice|goose geese|person people|ox oxen|crisis crises|analysis analyses|basis bases|hypothesis hypotheses|' +
  'thesis theses|phenomenon phenomena|criterion criteria|medium media|datum data|bacterium bacteria|curriculum curricula|stimulus stimuli|nucleus nuclei|fungus fungi|' +
  'good better best|well better best|bad worse worst|many more most|much more most|little less least|far farther farthest|far further furthest')
  .split('|').reduce((m, line) => { const [b, ...fs] = line.trim().split(/\s+/); fs.forEach(f => { if (f !== b && !m[f]) m[f] = b; }); return m; }, {});
// 고른 모양에서 나올 수 있는 원형 후보 (사전에 있는 것만 씁니다)
function vocabLemmaCandidates(w) {
  const out = [];
  const add = x => { if (x && x !== w && x.length > 1 && out.indexOf(x) < 0) out.push(x); };
  if (VOCAB_IRREGULAR[w]) add(VOCAB_IRREGULAR[w]);
  const dbl = (stem) => (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2] && !/[aeiouwxy]/.test(stem[stem.length - 1])) ? stem.slice(0, -1) : null;
  let m;
  if ((m = w.match(/^(.+)ies$/))) add(m[1] + 'y');
  if ((m = w.match(/^(.+)ves$/))) { add(m[1] + 'f'); add(m[1] + 'fe'); }
  if ((m = w.match(/^(.+(?:s|x|z|ch|sh|o))es$/))) add(m[1]);
  if ((m = w.match(/^(.+[^s])s$/))) add(m[1]);
  if ((m = w.match(/^(.+)ied$/))) add(m[1] + 'y');
  if ((m = w.match(/^(.+)ed$/))) { add(dbl(m[1])); add(m[1] + 'e'); add(m[1]); }
  if ((m = w.match(/^(.+)ying$/))) add(m[1] + 'ie');
  if ((m = w.match(/^(.+)ing$/))) { add(dbl(m[1])); add(m[1] + 'e'); add(m[1]); }
  if ((m = w.match(/^(.+)i(er|est)$/))) add(m[1] + 'y');
  if ((m = w.match(/^(.+?)(er|est)$/))) { add(dbl(m[1])); add(m[1] + 'e'); add(m[1]); }
  if ((m = w.match(/^(.+)ily$/))) add(m[1] + 'y');
  if ((m = w.match(/^(.+)ly$/))) { add(m[1]); add(m[1] + 'le'); }
  return out;
}
// → { word, meanings, from?, alt?: {word, meanings} } 또는 null(사전에 없음)
async function vocabDictSuggest(raw) {
  const D = await vocabDictLoad();
  const w = String(raw || '').replace(/[’‘]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim();
  if (!w || !D.size) return null;
  const words = w.split(' ');
  // 숙어: 첫 낱말만 원형으로 바꿔 찾습니다(gave up → give up)
  const forms = words.length > 1 ? vocabLemmaCandidates(words[0]).map(b => [b].concat(words.slice(1)).join(' ')) : vocabLemmaCandidates(w);
  const base = forms.find(b => D.has(b));
  if (D.has(w)) {
    // 사전에 그 모양 그대로 있음(분사형 형용사 등) → 그대로 보여 주고 원형은 따로 고를 수 있게
    return base ? { word: w, meanings: D.get(w), alt: { word: base, meanings: D.get(base) } } : { word: w, meanings: D.get(w) };
  }
  if (base) return { word: base, meanings: D.get(base), from: w };
  return null;
}
// 화면에서 쓰는 추천: 학원 사전 → 없으면 서버(네이버·구글)
async function vocabSuggest(raw) {
  const r = await vocabDictSuggest(raw);
  if (r) return Object.assign({ src: 'dict' }, r);
  const w = String(raw || '').toLowerCase().trim();
  // 학원 사전에 없는 불규칙 변형(went, felt …)은 원형으로 인터넷 사전을 찾습니다.
  const irr = VOCAB_IRREGULAR[w];
  if (irr) return { word: irr, meanings: await fetchMeaningSuggestions(irr), src: 'web', from: w };
  const list = await fetchMeaningSuggestions(w);
  return { word: w, meanings: list, src: 'web' };
}

/* ===================== 유의어 · 반의어 · 파생어 (학원 사전 기반) =====================
 * 학원 사전(dict-ko.json, 해커스 보카 단어·숙어)만으로 계산합니다. 서버 요청 없음, 처음 한 번만 색인을 만듭니다.
 * - 유의어: 학원 사전에서 '같은 우리말 뜻'을 가진 단어 (겹치는 뜻이 많을수록 앞)
 * - 반의어: un-/in-/im-/il-/ir-/dis-/non- 이 붙은 짝, -ful ↔ -less 짝(뜻에 '불·비·무·않·없…'이 있는지 확인),
 *           그리고 그 반대말과 같은 뜻을 가진 단어
 * - 파생어: 같은 어근(영어 철자)에서 나왔고 우리말 뜻도 겹치는 단어 (decide → decision, decisive)
 */
let _vrIndexP = null;
const _VR_SUF = ['ically','ational','ization','isation','iveness','fulness','lessness','ability','ibility','ation','ition','ement','ments','ment','ness','ity','ance','ence','ancy','ency','ive','ous','ious','eous','ial','al','ful','less','able','ible','ly','er','or','ist','ism','ize','ise','ify','ate','ed','ing','ic','ical','ary','ery','ory','ure','ant','ent','age','ship','hood','sion','tion','s','y']
  .sort((a, b) => b.length - a.length);
const _VR_KSUF = ['하는','하게','하다','되다','시키다','적으로','적인','스러운','스럽게','로운','롭게','한','히','적','의','성','함','됨','화','자','가','인','는','을','를','이']
  .sort((a, b) => b.length - a.length);
function _vrRoot(w) {
  let r = w;
  for (let i = 0; i < 3; i++) {
    const s = _VR_SUF.find(x => r.endsWith(x) && r.length - x.length >= 4);
    if (!s) break;
    r = r.slice(0, -s.length);
  }
  if (r.length > 4) r = r.replace(/[eiy]$/, '');
  if (r.length > 4 && r[r.length - 1] === r[r.length - 2] && !/[aeiou]/.test(r[r.length - 1])) r = r.slice(0, -1);
  return r;
}
function _vrNormMeaning(m) {
  return String(m).replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[~∼]\S*\s*/g, '').replace(/\s+/g, '').replace(/^[.,]+|[.,]+$/g, '');
}
function _vrKStems(list) {
  const out = new Set();
  (list || []).forEach(m => {
    String(m).replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[~∼]\S*/g, '').split(/[,;/·]/).forEach(part => {
      const ws = part.trim().split(/\s+/);
      let t = (ws[ws.length - 1] || '').replace(/[^가-힣]/g, '');
      for (let k = 0; k < 2; k++) {
        const s = _VR_KSUF.find(x => t.endsWith(x) && t.length - x.length >= 2);
        if (!s) break;
        t = t.slice(0, -s.length);
      }
      if (t.length >= 2) out.add(t.slice(0, 2));
    });
  });
  return out;
}
function _vrNegMeaning(list) {
  return (list || []).some(m => /^(불|비|무|부|몰|미|반)|않|없|못|싫|잃/.test(String(m).replace(/\([^)]*\)|[~∼]\S*/g, '').trim()));
}
function vocabRelIndex() {
  if (_vrIndexP) return _vrIndexP;
  _vrIndexP = vocabDictLoad().then(D => {
    const inv = new Map();       // 우리말 뜻 → 단어들
    const bucket = new Map();    // 어근 앞 4글자 → 단어들
    const root = new Map(), kst = new Map();
    D.forEach((ms, w) => {
      ms.forEach(m => {
        const n = _vrNormMeaning(m);
        if (n.length < 2) return;
        if (!inv.has(n)) inv.set(n, new Set());
        inv.get(n).add(w);
      });
      if (/^[a-z]{4,}$/.test(w)) {
        const r = _vrRoot(w);
        root.set(w, r);
        const k = r.slice(0, 4);
        if (!bucket.has(k)) bucket.set(k, []);
        bucket.get(k).push(w);
      }
    });
    return { D, inv, bucket, root, kst };
  });
  return _vrIndexP;
}
function _vrKs(ix, w) {
  if (!ix.kst.has(w)) ix.kst.set(w, _vrKStems(ix.D.get(w)));
  return ix.kst.get(w);
}
function _vrSyn(ix, w, limit) {
  const score = new Map();
  (ix.D.get(w) || []).forEach(m => {
    const set = ix.inv.get(_vrNormMeaning(m));
    if (!set || set.size > 12) return;      // '하다'처럼 너무 흔한 뜻은 빼기
    set.forEach(o => { if (o !== w) score.set(o, (score.get(o) || 0) + 1); });
  });
  return Array.from(score.entries()).filter(x => x[0].indexOf('(') < 0).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).slice(0, limit || 12).map(x => x[0]);
}
function _vrDer(ix, w) {
  if (!/^[a-z]{4,}$/.test(w)) return [];
  const r = ix.root.get(w) || _vrRoot(w);
  const mine = _vrKs(ix, w);
  const out = [];
  (ix.bucket.get(r.slice(0, 4)) || []).forEach(o => {
    if (o === w) return;
    const ro = ix.root.get(o);
    const n = Math.max(4, Math.min(r.length, ro.length) - 1);
    if (!(ro.startsWith(r.slice(0, n)) || r.startsWith(ro.slice(0, n)))) return;
    // 굴절·흔한 접미사 짝(abandon → abandoned)은 뜻이 달라 보여도 넣고, 나머지는 우리말 뜻이 겹칠 때만
    const simple = o.startsWith(w) && /^(d|ed|ing|ly|ness|ment|er|or|s|es)$/.test(o.slice(w.length));
    const simpleRev = w.startsWith(o) && /^(d|ed|ing|ly|ness|ment|er|or|s|es)$/.test(w.slice(o.length));
    if (simple || simpleRev || [..._vrKs(ix, o)].some(k => mine.has(k))) out.push(o);
  });
  return out.sort((a, b) => a.length - b.length || a.localeCompare(b));
}
function _vrAnt(ix, w) {
  const D = ix.D, out = [];
  const add = o => { if (o && o !== w && D.has(o) && out.indexOf(o) < 0) out.push(o); };
  ['un', 'non'].forEach(p => { add(D.has(p + w) ? p + w : null); if (w.startsWith(p) && w.length > p.length + 3) add(w.slice(p.length)); });
  ['in', 'im', 'il', 'ir', 'dis'].forEach(p => {
    if (D.has(p + w) && _vrNegMeaning(D.get(p + w))) add(p + w);
    if (w.startsWith(p) && D.has(w.slice(p.length)) && _vrNegMeaning(D.get(w))) add(w.slice(p.length));
  });
  if (w.endsWith('ful')) add(w.slice(0, -3) + 'less');
  if (w.endsWith('less')) add(w.slice(0, -4) + 'ful');
  // 그 반대말과 같은 뜻을 가진 단어도(unwilling → reluctant)
  const base = out.slice();
  base.forEach(a => _vrSyn(ix, a, 4).forEach(s => { if (s !== w && !_vrSyn(ix, w, 30).includes(s)) add(s); }));
  return out.slice(0, 10);
}
// 미리 계산해 둔 관련어 파일(dict-rel.json, 단어 엑셀의 유의어·반의어·파생어·혼동어휘 칸에서 만듦)
const VOCAB_REL_URL = 'dict-rel.json?v=20261124a';
let _vocabRelP = null;
function vocabRelLoad() {
  if (!_vocabRelP) {
    _vocabRelP = fetch(VOCAB_REL_URL).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(o => new Map(Object.entries(o)))
      .catch(() => null);   // 파일이 없으면 브라우저에서 계산
  }
  return _vocabRelP;
}
// → { word, syn:[], ant:[], der:[], cf:[] } (단어는 사전 표제어 기준. 변형이면 원형으로)
async function vocabRelated(raw) {
  const [ix, REL] = await Promise.all([vocabRelIndex(), vocabRelLoad()]);
  let w = String(raw || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!w) return { word: w, syn: [], ant: [], der: [], cf: [] };
  if (!ix.D.has(w)) {
    const base = vocabLemmaCandidates(w).find(b => ix.D.has(b));
    if (base) w = base;
  }
  if (!ix.D.has(w)) return { word: w, syn: [], ant: [], der: [], cf: [], missing: true };
  if (REL) {
    const r = REL.get(w) || {};
    const ok = x => ix.D.has(x);
    return { word: w, syn: (r.s || []).filter(ok), ant: (r.a || []).filter(ok), der: (r.d || []).filter(ok), cf: (r.c || []).filter(ok) };
  }
  const der = _vrDer(ix, w);
  const ant = _vrAnt(ix, w).filter(x => der.indexOf(x) < 0 || /^(un|non|in|im|il|ir|dis)/.test(x));
  const syn = _vrSyn(ix, w, 14).filter(x => der.indexOf(x) < 0 && ant.indexOf(x) < 0).slice(0, 10);
  return { word: w, syn, ant, der: der.filter(x => ant.indexOf(x) < 0).slice(0, 12), cf: [] };
}
function vocabFirstMeaning(w) {
  return vocabRelIndex().then(ix => ((ix.D.get(w) || [])[0] || ''));
}
// 관련어 칩 HTML (단어 + 첫 뜻)
function _vrChipsHtml(ix, list, cls) {
  return list.map(w => {
    const m = (ix.D.get(w) || [])[0] || '';
    return `<button type="button" class="vr-chip ${cls || ''}" data-vr="${escapeHTML(w).replace(/"/g, '&quot;')}" title="${escapeHTML((ix.D.get(w) || []).join(', ')).replace(/"/g, '&quot;')}"><b>${escapeHTML(w)}</b>${m ? `<span>${escapeHTML(m)}</span>` : ''}</button>`;
  }).join('');
}

function fetchMeaningSuggestions(word) {
  const key = word.toLowerCase();
  if (MEANING_SUGGEST_CACHE.has(key)) return MEANING_SUGGEST_CACHE.get(key);
  const p = gsCall('getWordTranslation', [key])
    .then(t => String(t || '').split(',').map(x => x.trim()).filter(Boolean))
    .catch(() => []);
  MEANING_SUGGEST_CACHE.set(key, p);
  return p;
}

function _ensureWordPopover() {
  let pop = document.getElementById('wordPopover');
  if (pop) return pop;
  pop = document.createElement('div');
  pop.id = 'wordPopover';
  pop.className = 'word-popover no-print';
  pop.setAttribute('role', 'dialog');
  pop.innerHTML = `
    <div class="wp-head">
      <input type="text" class="wp-word" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="단어">
      <button type="button" class="wp-btn tts-btn wp-tts" aria-label="발음 듣기" title="발음 듣기">🔊</button>
      <button type="button" class="wp-btn wp-cam" aria-label="사진에서 단어" title="사진에서 단어 (교재 사진을 글로 바꿔 단어를 드래그해 저장)">📷</button>
      <button type="button" class="wp-btn wp-close" aria-label="닫기">✕</button>
    </div>
    <div class="wp-status"></div>
    <div class="wp-chips"></div>
    <div class="wp-rel"></div>
    <input type="text" class="wp-meaning" placeholder="뜻 (추천 뜻을 누르거나 직접 입력)" autocomplete="off">
    <div class="wp-actions">
      <button type="button" class="wp-btn wp-dict">사전</button>
      <button type="button" class="wp-btn wp-save">단어장에 저장</button>
    </div>`;
  document.body.appendChild(pop);

  pop.addEventListener('mousedown', e => e.stopPropagation());
  pop.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  pop.querySelector('.wp-close').addEventListener('click', hideWordPopover);
  pop.querySelector('.wp-tts').addEventListener('click', () => speakWord(pop.querySelector('.wp-word').value));
  pop.querySelector('.wp-dict').addEventListener('click', () => openDictionary(pop.querySelector('.wp-word').value));
  pop.querySelector('.wp-save').addEventListener('click', _saveFromPopover);
  pop.querySelector('.wp-cam').addEventListener('click', () => { hideWordPopover(); ocrOpen(true); });
  pop.querySelector('.wp-meaning').addEventListener('keydown', e => { if (e.key === 'Enter') _saveFromPopover(); });
  let editTimer = null;
  pop.querySelector('.wp-word').addEventListener('input', e => {
    clearTimeout(editTimer);
    editTimer = setTimeout(() => _fillWordPopover(e.target.value.trim()), 400);
  });
  pop.querySelector('.wp-status').addEventListener('click', _wordPopNoteClick);
  // 관련어(유의어·반의어·파생어) 칩: 누르면 그 단어로 카드가 바뀝니다.
  pop.querySelector('.wp-rel').addEventListener('click', e => {
    const c = e.target.closest('[data-vr]');
    if (!c) return;
    const prev = pop.querySelector('.wp-word').value.trim();
    pop.querySelector('.wp-word').value = c.dataset.vr;
    _fillWordPopover(c.dataset.vr, {});
    pop._relBack = prev;
  });
  pop.querySelector('.wp-chips').addEventListener('click', e => {
    const chip = e.target.closest('.wp-chip');
    if (!chip) return;
    const inp = pop.querySelector('.wp-meaning');
    const parts = inp.value.split(',').map(x => x.trim()).filter(Boolean);
    const m = chip.dataset.m;
    const idx = parts.indexOf(m);
    if (idx >= 0) parts.splice(idx, 1); else parts.push(m);
    inp.value = parts.join(', ');
    chip.classList.toggle('on', idx < 0);
  });
  return pop;
}

// 단어 카드 채우기. opts.auto: 지문에서 고른 단어(변형이면 단어 칸을 원형으로 바꿈) / 직접 입력이면 칸은 그대로 두고 원형 버튼만
function _fillWordPopover(word, opts) {
  opts = opts || {};
  const pop = _ensureWordPopover();
  const status = pop.querySelector('.wp-status');
  const chips = pop.querySelector('.wp-chips');
  const wordEl = pop.querySelector('.wp-word');
  pop.querySelector('.wp-meaning').value = '';
  chips.innerHTML = '';
  pop.querySelector('.wp-rel').innerHTML = '';
  const seq = pop._seq = (pop._seq || 0) + 1;
  if (!word) { status.innerHTML = '<span class="wp-sub">영어 단어를 입력하면 추천 뜻이 나옵니다.</span>'; return; }
  const typed = String(vocabCorrectTypo(word) || word);
  status.innerHTML = '<span class="wp-sub">추천 뜻을 불러오는 중...</span>';
  const p = opts.exact ? fetchMeaningSuggestions(typed.toLowerCase()).then(list => ({ word: typed.toLowerCase(), meanings: list, src: 'web' })) : vocabSuggest(typed);
  p.then(r => {
    if (seq !== pop._seq) return;   // 그 사이 다른 단어
    r = r || { word: typed.toLowerCase(), meanings: [] };
    if (opts.auto && r.word !== wordEl.value.trim().toLowerCase()) wordEl.value = r.word;
    _wordPopShow(pop, r, Object.assign({}, opts, { typed: typed.toLowerCase() }));
  });
}
// 추천 결과를 카드에 그립니다(원형/분사형 안내와 바꾸기 버튼 포함).
function _wordPopShow(pop, r, o) {
  const status = pop.querySelector('.wp-status');
  const chips = pop.querySelector('.wp-chips');
  const shown = pop.querySelector('.wp-word').value.trim().toLowerCase();
  const dup = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE.find(x => String(x.word || '').toLowerCase() === shown) : null;
  const notes = [];
  const btn = (act, w, label) => `<button type="button" class="wp-link" data-act="${act}" data-w="${escapeHTML(w).replace(/"/g, '&quot;')}">${label}</button>`;
  if (r.from && o.auto) notes.push(`📌 <b>${escapeHTML(r.from)}</b>의 원형 <b>${escapeHTML(r.word)}</b>의 뜻입니다. ${btn('exact', r.from, escapeHTML(r.from) + ' 그대로 저장')}`);
  else if (r.from) notes.push(`📌 원형 <b>${escapeHTML(r.word)}</b>의 뜻입니다. ${btn('use', r.word, escapeHTML(r.word) + '(으)로 바꾸기')}`);
  if (r.alt) notes.push(`📌 <b>${escapeHTML(r.word)}</b> 모양으로 자주 쓰여 이 뜻을 먼저 보여 줍니다. ${btn('alt', r.alt.word, '원형 ' + escapeHTML(r.alt.word) + ' 보기')}`);
  if (r.back) notes.push(btn('use', r.back, '← ' + escapeHTML(r.back) + '(으)로 돌아가기'));
  const head = dup ? `📘 이미 저장된 단어: <b>${escapeHTML(dup.meaning)}</b><br><span class="wp-sub">새 뜻을 고르면 추가됩니다.</span>`
    : (r.meanings.length ? '<span class="wp-sub">추천 뜻을 눌러 고르십시오.</span>'
      : '<span class="wp-sub">추천 뜻이 없습니다. 직접 입력해 주십시오.</span>');
  status.innerHTML = head + (notes.length ? '<div class="wp-note">' + notes.join('<br>') + '</div>' : '');
  chips.innerHTML = r.meanings.map(m => `<button type="button" class="wp-chip" data-m="${escapeHTML(m).replace(/"/g, '&quot;')}">${escapeHTML(m)}</button>`).join('');
  pop._last = r;
  _positionWordPopover();
  _wordPopRelated(pop, r.word);
}
// 카드 아래쪽: 학원 사전 기준 유의어·반의어·파생어 (없는 칸은 숨김)
function _wordPopRelated(pop, word) {
  const box = pop.querySelector('.wp-rel');
  const seq = pop._seq;
  box.innerHTML = '';
  if (!word) return;
  Promise.all([vocabRelated(word), vocabRelIndex()]).then(([rel, ix]) => {
    if (seq !== pop._seq) return;
    const back = pop._relBack && pop._relBack.toLowerCase() !== String(word).toLowerCase() ? pop._relBack : '';
    const rows = [['유의어', rel.syn, 'syn'], ['반의어', rel.ant, 'ant'], ['파생어', rel.der, 'der'], ['혼동', rel.cf || [], 'cf']]
      .filter(x => x[1].length)
      .map(([label, list, cls]) => `<div class="vr-line"><span class="vr-label ${cls}">${label}</span><div class="vr-chips">${_vrChipsHtml(ix, list.slice(0, 6), cls)}</div></div>`);
    if (!rows.length && !back) return;
    box.innerHTML = rows.join('') + (back ? `<div class="vr-line"><button type="button" class="vr-chip vr-back" data-vr="${escapeHTML(back).replace(/"/g, '&quot;')}">← ${escapeHTML(back)}(으)로 돌아가기</button></div>` : '');
    if (back) pop._relBack = '';
    _positionWordPopover();
  }).catch(() => {});
}
// 안내 줄의 버튼: 원형/그대로/분사형 사이를 바꿉니다.
function _wordPopNoteClick(e) {
  const b = e.target.closest && e.target.closest('.wp-link');
  if (!b) return;
  const pop = _ensureWordPopover();
  const w = b.dataset.w, act = b.dataset.act, last = pop._last || {};
  const wordEl = pop.querySelector('.wp-word');
  pop.querySelector('.wp-meaning').value = '';
  if (act === 'alt' && last.alt) {
    wordEl.value = last.alt.word;
    _wordPopShow(pop, { word: last.alt.word, meanings: last.alt.meanings, src: 'dict', back: last.word }, {});
  } else if (act === 'exact') {
    wordEl.value = w;
    _fillWordPopover(w, { exact: true });
  } else {
    wordEl.value = w;
    _fillWordPopover(w, {});
  }
}

function _positionWordPopover() {
  const pop = document.getElementById('wordPopover');
  if (!pop || pop.style.display === 'none') return;
  const vv = window.visualViewport;
  const viewH = vv ? vv.height : window.innerHeight;
  const viewTop = vv ? vv.offsetTop : 0;
  if (window.innerWidth < 821) {
    // 휴대폰: 화면 아래쪽 카드 (키보드가 올라오면 그 위로)
    pop.classList.add('wp-sheet');
    pop.style.left = ''; pop.style.top = '';
    pop.style.bottom = Math.max(8, window.innerHeight - (viewH + viewTop) + 8) + 'px';
    return;
  }
  pop.classList.remove('wp-sheet');
  pop.style.bottom = '';
  if (!_wordPopRange) return;
  const rect = _wordPopRange.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight;
  let top = rect.bottom + 8;
  if (top + h > viewH - 8) top = rect.top - h - 8;
  let left = rect.left + rect.width / 2 - w / 2;
  left = Math.min(Math.max(8, left), window.innerWidth - w - 8);
  pop.style.top = Math.max(8, top) + 'px';
  pop.style.left = left + 'px';
}

// anchor: 선택 범위(Range) 또는 기준 요소(버튼 등). 단어가 비어 있으면 단어 입력부터 시작합니다.
function showWordPopover(word, anchor) {
  const pop = _ensureWordPopover();
  _wordPopRange = anchor ? (anchor.cloneRange ? anchor.cloneRange() : anchor) : null;
  pop.querySelector('.wp-word').value = word || '';
  pop.classList.toggle('wp-add', !word && !document.body.classList.contains('ocr-on'));
  pop.style.display = 'block';
  _fillWordPopover(word || '', { auto: true });
  _positionWordPopover();
  vocabInitTypoOnce();
  drawerEnsureLoaded();
  if (!word) setTimeout(() => pop.querySelector('.wp-word').focus(), 0);
}
// 카드를 닫을 때 지문의 단어 선택도 해제합니다(휴대폰에서 선택이 남아 카드가 다시 뜨는 것 방지).
function hideWordPopover() {
  const pop = document.getElementById('wordPopover');
  const wasOpen = pop && pop.style.display !== 'none';
  if (pop) pop.style.display = 'none';
  _wordPopRange = null;
  _wordPopSig = ''; _wordPopNode = null;
  if (wasOpen) {
    try {
      const sel = window.getSelection();
      const node = sel && sel.anchorNode;
      const el = node && (node.nodeType === 1 ? node : node.parentElement);
      if (el && el.closest(WORD_PICK_AREA)) sel.removeAllRanges();
    } catch (e) {}
  }
}

function _saveFromPopover() {
  const pop = _ensureWordPopover();
  const word = pop.querySelector('.wp-word').value;
  const meaning = pop.querySelector('.wp-meaning').value;
  const r = vocabQuickSave(word, meaning);
  if (!r.ok) { showToast(r.msg, 'error'); return; }
  showToast(r.status === 'exists' ? `'${escapeHTML(r.word)}'은(는) 이미 저장되어 있습니다.`
          : r.status === 'merged' ? `'${escapeHTML(r.word)}'에 새 뜻을 추가했습니다.`
          : `'${escapeHTML(r.word)}' 단어장에 저장했습니다.`, r.status === 'exists' ? 'info' : 'success');
  hideWordPopover();
}

// 드래그한 단어를 찾아 주는 곳: 문제 풀이 화면 · 태블릿 시험지(지문 / OMR 위 선택지 칸) · 사진에서 단어
const WORD_PICK_AREA = '#quizPage, #omrPaper, #omrOpts, #ocrText';

// 지금 드래그해 둔 단어(없으면 null): { text, range, el, opt: 선택지 칸 또는 null }
function _pickedWord() {
  if (!CURRENT_USER) return null;
  // 선생님은 사진에서 단어 창(#ocrText)에서만 (단어장조회에서 고른 학생 단어장에 저장)
  if (CURRENT_USER.role === 'manager' && !document.body.classList.contains('ocr-on')) return null;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const text = sel.toString().replace(/[’‘]/g, "'").trim().replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
  if (!text || text.length > 40 || !WORD_PICK_RE.test(text)) return null;
  const node = sel.anchorNode;
  const el = node && (node.nodeType === 1 ? node : node.parentElement);
  if (!el || !el.closest(WORD_PICK_AREA) || el.closest('input, textarea, button, .omr-options-wrap, .op-font-bar')) return null;
  const opt = el.closest('.op-opt');
  // 선택지는 누르면 답이 되는 칸이라, 마우스는 분명히 끌었을 때만(누르다 살짝 흔들린 것·두 번 누르기는 빼고) 단어로 봅니다.
  if (opt && (text.length < 2 || (_optPress.mouse && !_optPress.moved))) return null;
  return { text: text, range: sel.getRangeAt(0), el: el, opt: opt };
}
const _wordLocked = () => typeof WK_WORD_LOCK !== 'undefined' && WK_WORD_LOCK;

// 지문·선택지 안에서 영어 단어가 선택되면 단어 카드를 띄웁니다.
function _checkWordSelection() {
  // 단어 카드 안(뜻 입력·추천 뜻·버튼)을 쓰는 중이면 지문 선택을 다시 읽지 않습니다.
  const pop = document.getElementById('wordPopover');
  const popOpen = pop && pop.style.display !== 'none';
  if (popOpen && document.activeElement && pop.contains(document.activeElement)) return;
  const picked = _pickedWord();
  if (!picked) return;
  const { text, range, el } = picked;
  // 주간평가를 푸는 동안(처음 제출하기 전)에는 뜻이 힌트가 되므로 띄우지 않습니다. (student-quiz.js wkWordLock)
  if (_wordLocked() && !el.closest('#ocrText')) {
    if (Date.now() - _wkLockToastAt > 20000) { _wkLockToastAt = Date.now(); showToast('주간평가는 제출한 뒤에 단어 뜻을 볼 수 있어요.', 'info'); }
    return;
  }
  // 이미 같은 선택으로 카드가 떠 있으면 그대로 둡니다(새로 채우면 고른 뜻·입력이 지워짐).
  const sig = text + '|' + range.startOffset + '|' + range.endOffset;
  if (popOpen && _wordPopSig === sig && range.startContainer === _wordPopNode) return;
  _wordPopSig = sig; _wordPopNode = range.startContainer;
  showWordPopover(text, range);
}

let _wordPopSig = '', _wordPopNode = null, _wkLockToastAt = 0;
const _optPress = { x: 0, y: 0, mouse: false, moved: false };   // 마지막으로 누른 자리와, 떼기까지 끌었는지
// 선택지의 단어를 드래그하면 손을 떼는 순간 '클릭'이 되어 답이 눌립니다. 단어를 찾으려고 끈 것이면 그 클릭을 막습니다.
// (주간평가 제출 전에는 단어 카드가 안 뜨므로 막지 않고 예전처럼 답으로 받습니다)
function _bindOptionDrag() {
  document.addEventListener('pointerdown', e => {
    Object.assign(_optPress, { x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse', moved: false });
  }, true);
  document.addEventListener('pointerup', e => {
    _optPress.moved = Math.hypot(e.clientX - _optPress.x, e.clientY - _optPress.y) >= 6;
  }, true);
  document.addEventListener('click', e => {
    if (!_optPress.moved || !e.detail || !e.target.closest || !e.target.closest('.op-opt') || _wordLocked()) return;   // detail 0 = 키보드·코드가 누른 것
    const picked = _pickedWord();
    if (picked && picked.opt) { e.preventDefault(); e.stopPropagation(); }
  }, true);
}
function initPassageWordPicker() {
  _bindOptionDrag();
  const schedule = (delay) => { clearTimeout(_wordPickTimer); _wordPickTimer = setTimeout(_checkWordSelection, delay); };
  const inPop = e => !!(e && e.target && e.target.closest && e.target.closest('#wordPopover'));
  document.addEventListener('mouseup', e => { if (!inPop(e)) schedule(200); });
  document.addEventListener('touchend', e => { if (!inPop(e)) schedule(450); });
  // 휴대폰에서 길게 눌러 선택 범위를 조정할 때
  document.addEventListener('selectionchange', () => {
    if (window.innerWidth >= 821) return;
    const pop = document.getElementById('wordPopover');
    if (pop && pop.style.display !== 'none' && document.activeElement && pop.contains(document.activeElement)) return;
    schedule(600);
  });
  // 카드 밖을 누르면 닫기
  const outside = e => { if (!e.target.closest || !e.target.closest('#wordPopover')) hideWordPopover(); };
  document.addEventListener('mousedown', outside);
  document.addEventListener('touchstart', outside, { passive: true });
  window.addEventListener('scroll', _positionWordPopover, { passive: true });
  window.addEventListener('resize', _positionWordPopover);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', _positionWordPopover);
  const list = document.getElementById('drawerSessionList');
  if (list) list.addEventListener('click', _onMiniListClick);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideWordPopover(); });
}
initPassageWordPicker();


/* =====================================================================
 * 단어장 페이지 목록 (검색 · 보기 탭 · 정렬 · 가리기 · 펼쳐 보기 · 이어서 보기)
 * 데이터는 VOCAB_CACHE(학생 본인 또는 관리자가 고른 학생)를 사용합니다.
 * ===================================================================== */
const VP_PAGE = 80;
const VP = { filter: 'all', sort: 'recent', hideMeaning: false, hideWord: false, query: '', shown: VP_PAGE, open: null };
let _vpBound = false, _vpObserver = null;

function _escAttr(v) { return escapeHTML(String(v == null ? '' : v)).replace(/"/g, '&quot;'); }
function _vpPrefsKey() { return 'k2_vocab_view:' + ((CURRENT_USER && CURRENT_USER.id) || 'guest'); }
function _vpLoadPrefs() {
  try {
    const o = JSON.parse(localStorage.getItem(_vpPrefsKey()) || '{}');
    if (['all', 'learning', 'done'].includes(o.filter)) VP.filter = o.filter;
    if (['recent', 'old', 'abc'].includes(o.sort)) VP.sort = o.sort;
    VP.hideMeaning = !!o.hideMeaning; VP.hideWord = !!o.hideWord;
  } catch (e) {}
}
function _vpSavePrefs() {
  try { localStorage.setItem(_vpPrefsKey(), JSON.stringify({ filter: VP.filter, sort: VP.sort, hideMeaning: VP.hideMeaning, hideWord: VP.hideWord })); } catch (e) {}
}

function _vpSyncControls() {
  document.querySelectorAll('#vpTabs .vp-tab').forEach(b => b.classList.toggle('on', b.dataset.filter === VP.filter));
  const sort = document.getElementById('vpSort'); if (sort) sort.value = VP.sort;
  document.querySelectorAll('#vocabPage .vp-toggle').forEach(b => {
    b.classList.toggle('on', b.dataset.hide === 'meaning' ? VP.hideMeaning : VP.hideWord);
  });
}

function _vpFiltered(data) {
  const q = VP.query;
  let list = data.filter(x => {
    if (VP.filter === 'learning' && x.memorized) return false;
    if (VP.filter === 'done' && !x.memorized) return false;
    if (VP.filter === 'week' && !avIsThisWeek(x)) return false;
    if (!q) return true;
    return String(x.word || '').toLowerCase().includes(q) || String(x.meaning || '').toLowerCase().includes(q);
  });
  const num = x => Number(x.number) || 0;
  if (VP.sort === 'recent') list.sort((a, b) => num(b) - num(a));
  else if (VP.sort === 'old') list.sort((a, b) => num(a) - num(b));
  else list.sort((a, b) => String(a.word || '').localeCompare(String(b.word || '')));
  return list;
}

// 외움 표시는 단어 시험 결과로만 바뀝니다. 학생의 단어 목록에서는 상태만 보여 주고,
// 선생님(단어장조회)만 목록에서 직접 체크할 수 있습니다.
function _vpCanToggleMemo() { return !!(CURRENT_USER && CURRENT_USER.role === 'manager'); }
function _vpMemoHtml(x) {
  if (_vpCanToggleMemo()) {
    return `<label class="vw-check" title="외움 표시">
      <input type="checkbox" class="vw-memo" ${x.memorized ? 'checked' : ''} aria-label="외움">
      <span>외움</span>
    </label>`;
  }
  return `<span class="vw-check vw-check-ro${x.memorized ? ' on' : ''}" title="단어 시험에서 맞히면 외움으로 표시됩니다">${x.memorized ? '✅ 외움' : '외우는 중'}</span>`;
}
function _vpRowHtml(x) {
  const w = String(x.word || '');
  const open = VP.open === w.toLowerCase();
  return `
  <div class="vw-row${x.memorized ? ' done' : ''}${open ? ' open' : ''}" data-word="${_escAttr(w)}">
    <div class="vw-num">${AV.on ? `<label class="av-pick" title="선택"><input type="checkbox" class="av-pick-cb"${AV.picked.has(w.toLowerCase()) ? ' checked' : ''} aria-label="${_escAttr(w)} 선택"></label>` : ''}${escapeHTML(String(x.number || ''))}</div>
    <div class="vw-main">
      <div class="vw-word" title="눌러서 펼치기">${escapeHTML(w)} ${ttsBtnHtml(w)}</div>
      <div class="vw-meaning">${escapeHTML(String(x.meaning || ''))}</div>
    </div>
    ${_vpMemoHtml(x)}
    ${open ? _vpDetailHtml(x) : ''}
  </div>`;
}
function _vpDetailHtml(x) {
  const d = x && (AV.on || SV.on) && avDatesReady() ? avDateOf(x) : '';
  return `
    <div class="vw-detail">
      ${d ? `<div class="vw-saved">${d.slice(5).replace('-', '/')} 저장</div>` : ''}
      <div class="vw-actions">
        <button type="button" class="vw-btn vw-btn-dict" data-act="dict">📘 네이버 사전</button>
        <button type="button" class="vw-btn" data-act="syn">유의어</button>
        <button type="button" class="vw-btn" data-act="ant">반의어</button>
        <button type="button" class="vw-btn" data-act="der">파생어</button>
        <button type="button" class="vw-btn" data-act="trg">혼동어휘</button>
        <button type="button" class="vw-btn vw-btn-edit" data-act="edit">수정</button>
        ${_vpCanToggleMemo() ? '<button type="button" class="vw-btn vw-btn-del" data-act="delete">삭제</button>' : ''}
      </div>
      <div class="vw-related"></div>
      <div class="vw-editbox"></div>
    </div>`;
}

function _vpUpdateCounts(data) {
  const done = data.filter(x => x.memorized).length;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('vpCntAll', data.length); set('vpCntLearning', data.length - done); set('vpCntDone', done);
  if (AV.on || SV.on) set('vpCntWeek', avDatesReady() ? data.filter(avIsThisWeek).length : '…');
}

function renderVocabPage(keepShown) {
  const box = document.getElementById('wordList');
  if (!box) return;
  _vpBindOnce();
  _vpSyncControls();
  box.classList.toggle('vp-hide-meaning', VP.hideMeaning);
  box.classList.toggle('vp-hide-word', VP.hideWord);

  const data = VOCAB_CACHE;
  if (data && data.error) { box.innerHTML = '<div class="vw-empty">⚠️ ' + escapeHTML(data.error) + '</div>'; return; }
  if (!Array.isArray(data)) return;
  _vpUpdateCounts(data);
  if (!keepShown) VP.shown = VP_PAGE;

  const list = _vpFiltered(data);
  if (!list.length) {
    box.innerHTML = data.length === 0
      ? (SV.on && !AV.on ? '<div class="vw-empty">아직 모은 단어가 없어요.<br><span>아래 검색 칸에 영어 단어나 뜻을 치면 바로 넣을 수 있어요. 문제 풀 때 지문의 단어를 두 번 눌러도 모입니다.</span></div>' : '<div class="vw-empty">아직 저장한 단어가 없습니다.<br><span>[+ 단어 추가] 또는 문제 풀이 중 지문의 단어를 더블클릭해서 모아 보십시오.</span></div>')
      : (SV.on && !AV.on && VP.query ? `<div class="vw-empty">내 단어장에는 "${escapeHTML(VP.query)}"${/[ㄱ-ㅎ가-힣]/.test(VP.query) ? ' 뜻의 단어가' : '이(가)'} 없어요.<br><span>아래 초록 카드에서 바로 넣을 수 있어요.</span></div>` : '<div class="vw-empty">조건에 맞는 단어가 없습니다.</div>');
  } else {
    const rows = avRowsHtml(list, list.slice(0, VP.shown));
    const rest = list.length - VP.shown;
    const headFirst = AV.on ? `<label class="av-pick" title="보이는 단어 모두 선택"><input type="checkbox" class="av-pick-all"${list.length && list.every(x => AV.picked.has(String(x.word || '').toLowerCase())) ? ' checked' : ''} aria-label="보이는 단어 모두 선택"></label>` : '';
    box.innerHTML = `<div class="vw-head"><span>${headFirst}</span><span>영어</span><span>뜻</span><span>외움</span></div>` + rows +
      (rest > 0 ? `<button type="button" class="vw-more vw-btn" data-act="more">더 보기 (${rest}개 남음)</button>` : '');
  }
  box.style.display = 'block';
  const elQuiz = document.getElementById('quiz'); if (elQuiz) elQuiz.innerHTML = '';
  const elScore = document.getElementById('score'); if (elScore) elScore.innerText = '';
  const elShowBtn = document.getElementById('showListBtn'); if (elShowBtn) elShowBtn.style.display = 'none';
  _vpObserveMore();
  if (AV.on) { avRenderHead(); avRenderSelBar(); }
  else if (SV.on) svRenderHome();
}

// 기존 호출부 호환: 데이터 인자는 무시하고 VOCAB_CACHE 기준으로 다시 그립니다.
function renderVocabTableFromData() { renderVocabPage(false); }

// '더 보기' 버튼이 화면에 들어오면 자동으로 이어서 표시
function _vpObserveMore() {
  if (!('IntersectionObserver' in window)) return;
  if (_vpObserver) _vpObserver.disconnect();
  const more = document.querySelector('#wordList .vw-more');
  if (!more) return;
  _vpObserver = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) { VP.shown += VP_PAGE; renderVocabPage(true); }
  }, { rootMargin: '300px 0px' });
  _vpObserver.observe(more);
}

let _vocabSearchTimer = null;
function vocabOnSearchInput(el) {
  clearTimeout(_vocabSearchTimer);
  _vocabSearchTimer = setTimeout(() => {
    VP.query = el.value.trim().toLowerCase();
    renderVocabPage(false);
  }, 200);
  svLookup(el.value);
}

function _vpFindItem(word) {
  const lower = String(word || '').toLowerCase();
  return Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE.find(x => String(x.word || '').toLowerCase() === lower) : null;
}

function _vpSetMemorized(row, checked) {
  if (!_vpCanToggleMemo()) return; // 학생은 목록에서 외움을 바꿀 수 없음
  const targetUser = getActiveVocabUser();
  const item = _vpFindItem(row.dataset.word);
  if (!targetUser || !item) return;
  item.memorized = checked;
  row.classList.toggle('done', checked);
  _vpUpdateCounts(VOCAB_CACHE);
  if (checked) { const el = document.getElementById('todayMemorized'); if (el) el.textContent = (parseInt(el.textContent, 10) || 0) + 1; }
  google.script.run
    .withFailureHandler(err => showToast('외움 표시 저장 실패: ' + escapeHTML(String(err)), 'error'))
    .setWordMemorized(targetUser, item.word, checked);
}

let _vpCfLoading = false;
function _vpHandleAction(row, btn) {
  const word = row.dataset.word;
  const related = row.querySelector('.vw-related');   // 유의어·반의어·혼동어휘 결과
  const editBox = row.querySelector('.vw-editbox');   // 수정 입력칸 (늦게 오는 검색 결과가 덮어쓰지 않도록 분리)
  const act = btn.dataset.act;
  if (act === 'dict') { openDictionary(word); return; }
  if (act === 'syn' || act === 'ant' || act === 'der' || act === 'trg') {
    // 학원 사전(해커스 보카) 기준. 없으면 유의어·반의어는 인터넷 사전에서 찾을 수 있게 버튼을 줍니다.
    related.style.display = 'block';
    row.querySelectorAll('.vw-actions .vw-btn[data-act]').forEach(b => b.classList.toggle('on', b === btn));
    related.innerHTML = '<span class="vr-wait">찾는 중...</span>';
    Promise.all([vocabRelated(word), vocabRelIndex()]).then(([rel, ix]) => {
      let list = (act === 'trg' ? rel.cf : rel[act]) || [];
      // 혼동어휘: 학원 사전에서 찾은 것 + 선생님이 시트에 정리한 혼동어휘 묶음
      if (act === 'trg' && Array.isArray(CONFUSING_WORDS_DB)) {
        const lw = String(word).toLowerCase();
        const g = CONFUSING_WORDS_DB.find(gr => gr.some(x => String(x).toLowerCase() === lw || String(x).toLowerCase() === rel.word));
        if (g) list = Array.from(new Set(g.map(x => String(x).toLowerCase()).filter(x => x !== lw && x !== rel.word).concat(list)));
      }
      const label = { syn: '유의어', ant: '반의어', der: '파생어', trg: '혼동어휘' }[act];
      const head = rel.word !== String(word).toLowerCase() ? `<div class="vr-note">원형 <b>${escapeHTML(rel.word)}</b> 기준</div>` : '';
      if (list.length) {
        related.innerHTML = head + `<div class="vr-chips">${_vrChipsHtml(ix, list, act)}</div><div class="vr-note">학원 단어장(해커스 보카) 기준 · 누르면 단어 카드로 열려 바로 저장할 수 있습니다.</div>`;
      } else {
        related.innerHTML = head + `<div class="vr-note">학원 단어장(해커스 보카)에서 ${label}를 찾지 못했습니다.${act !== 'der' ? ' <button type="button" class="vr-web" data-act="web-' + act + '">인터넷 사전에서 찾기</button>' : ''}</div>`;
      }
      if (act === 'trg' && (!CONFUSING_WORDS_DB || !CONFUSING_WORDS_DB.length) && typeof hasGsRun === 'function' && hasGsRun() && !_vpCfLoading) {
        // 시트의 혼동어휘 묶음은 처음 한 번만 받아 두고 다시 그립니다.
        _vpCfLoading = true;
        google.script.run.withSuccessHandler(data => { CONFUSING_WORDS_DB = data || []; if (CONFUSING_WORDS_DB.length) _vpHandleAction(row, btn); }).getConfusingWordsFromSheet();
      }
    });
    return;
  }
  if (act === 'web-syn' || act === 'web-ant' || act === 'web-trg') {
    related.style.display = 'flex';
    // 고른 연관어는 단어 카드로 열어 바로 저장할 수 있게
    fetchDatamuse(act.slice(4), true, { word: word, resultEl: related, onPick: (w, chip) => showWordPopover(w, chip) });
    return;
  }
  if (act === 'edit') {
    const item = _vpFindItem(word) || { word: word, meaning: '' };
    editBox.innerHTML = `
      <div class="vw-edit">
        <input type="text" class="vw-edit-word" value="${_escAttr(item.word)}" aria-label="단어">
        <input type="text" class="vw-edit-meaning" value="${_escAttr(item.meaning)}" aria-label="뜻">
        <div class="vw-edit-actions">
          <button type="button" class="vw-btn vw-btn-primary" data-act="save">저장</button>
          <button type="button" class="vw-btn" data-act="cancel">취소</button>
        </div>
      </div>`;
    editBox.querySelector('.vw-edit-meaning').focus();
    return;
  }
  if (act === 'cancel') { editBox.innerHTML = ''; return; }
  if (act === 'delete') {
    if (!_vpCanToggleMemo()) return;
    const item = _vpFindItem(word);
    if (!item) return;
    showCustomConfirm(`'${escapeHTML(item.word)}' 단어를 이 학생의 단어장에서 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`, () => vocabDeleteWord(item.word));
    return;
  }
  if (act === 'save') {
    const nw = row.querySelector('.vw-edit-word').value;
    const nm = row.querySelector('.vw-edit-meaning').value;
    if (!vocabQuickEdit(String(word).toLowerCase(), nw, nm)) { showToast('단어와 뜻을 모두 입력해 주십시오.', 'error'); return; }
    VP.open = String(nw).trim().toLowerCase();
    showToast('단어를 수정했습니다.', 'info');
  }
}

function _vpBindOnce() {
  if (_vpBound) return;
  _vpBound = true;
  _vpLoadPrefs();
  const sIn = document.getElementById('vocabSearchInput');
  if (sIn) sIn.addEventListener('keydown', e => {
    if (!SV.on || AV.on) return;
    if (e.key === 'Enter') { e.preventDefault(); if (_svCardMeaning()) svNewSave(); }
    else if (e.key === 'Escape') { sIn.value = ''; vocabOnSearchInput(sIn); }
  });
  const sClr = document.getElementById('svDockClear');
  if (sClr) sClr.addEventListener('click', () => { if (sIn) { sIn.value = ''; vocabOnSearchInput(sIn); sIn.focus(); } });
  const box = document.getElementById('wordList');
  box.addEventListener('change', e => {
    if (e.target.classList.contains('vw-memo')) _vpSetMemorized(e.target.closest('.vw-row'), e.target.checked);
    if (e.target.classList.contains('av-pick-cb')) {
      const k = String(e.target.closest('.vw-row').dataset.word || '').toLowerCase();
      if (e.target.checked) AV.picked.add(k); else AV.picked.delete(k);
      avRenderSelBar();
    }
    if (e.target.classList.contains('av-pick-all')) {
      _vpFiltered(Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : []).forEach(x => {
        const k = String(x.word || '').toLowerCase();
        if (e.target.checked) AV.picked.add(k); else AV.picked.delete(k);
      });
      renderVocabPage(true);
    }
  });
  box.addEventListener('click', e => {
    const more = e.target.closest('[data-act="more"]');
    if (more) { VP.shown += VP_PAGE; renderVocabPage(true); return; }
    const dayBtn = e.target.closest('[data-sv-day]');
    if (dayBtn) { svStartDay(dayBtn.dataset.svDay); return; }
    const row = e.target.closest('.vw-row');
    if (!row || e.target.closest('.vw-check') || e.target.closest('.av-pick')) return;
    const vr = e.target.closest('[data-vr]');
    if (vr) { showWordPopover(vr.dataset.vr, vr); return; }   // 유의어·반의어·파생어 칩 → 단어 카드
    const btn = e.target.closest('button[data-act]');
    if (btn) { _vpHandleAction(row, btn); return; }
    if (e.target.closest('.vw-detail')) return;
    // 가린 칸은 누르면 보이기
    const masked = e.target.closest(box.classList.contains('vp-hide-meaning') ? '.vw-meaning' : '.vw-none') ||
                   e.target.closest(box.classList.contains('vp-hide-word') ? '.vw-word' : '.vw-none');
    if (masked && !masked.classList.contains('revealed')) { masked.classList.add('revealed'); return; }
    // 그 외: 펼치기/접기
    const key = String(row.dataset.word || '').toLowerCase();
    const wasOpen = row.classList.contains('open');
    document.querySelectorAll('#wordList .vw-row.open').forEach(r => {
      r.classList.remove('open'); const d = r.querySelector('.vw-detail'); if (d) d.remove();
    });
    VP.open = wasOpen ? null : key;
    if (!wasOpen) { row.classList.add('open'); row.insertAdjacentHTML('beforeend', _vpDetailHtml(_vpFindItem(row.dataset.word))); }
  });

  document.querySelectorAll('#vpTabs .vp-tab').forEach(b => b.addEventListener('click', () => {
    VP.filter = b.dataset.filter; _vpSavePrefs(); renderVocabPage(false);
  }));
  const sort = document.getElementById('vpSort');
  if (sort) sort.addEventListener('change', () => { VP.sort = sort.value; _vpSavePrefs(); renderVocabPage(false); });
  document.querySelectorAll('#vocabPage .vp-toggle').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.hide === 'meaning') { VP.hideMeaning = !VP.hideMeaning; if (VP.hideMeaning) VP.hideWord = false; }
    else { VP.hideWord = !VP.hideWord; if (VP.hideWord) VP.hideMeaning = false; }
    _vpSavePrefs(); renderVocabPage(true);
  }));
  const addBtn = document.getElementById('btnVocabAdd');
  if (addBtn) addBtn.addEventListener('click', () => {
    if (CURRENT_USER && CURRENT_USER.role === 'manager' && !ADMIN_TARGET_VOCAB_USER) { showCustomAlert('단어를 추가할 학생을 먼저 선택해 주십시오.'); return; }
    showWordPopover('', addBtn);
  });
  // 단어 카드·미니 단어장에서 저장/수정되면 목록 갱신 (현재 보던 개수 유지)
  document.addEventListener('vocab:changed', () => {
    const page = document.getElementById('vocabPage');
    if (page && page.classList.contains('active')) renderVocabPage(true);
  });
}


/* =====================================================================
 * 단어 시험 (설정 → 한 문제씩 → 결과)
 * 방식: card(카드 넘기기) / choice(객관식 4지선다) / write(주관식)
 * 방향: e2k(영어 → 뜻) / k2e(뜻 → 영어)
 * 객관식 오답 보기는 학생 본인 단어장의 다른 단어에서 뽑습니다.
 * ===================================================================== */
const VT = { items: [], idx: 0, mode: 'choice', dir: 'e2k', correct: 0, wrong: [], answered: false, choices: [] };
const VT_DEFAULT = { scope: 'recent', recentN: 30, rangeFrom: 1, rangeTo: 50, count: 10, mode: 'choice', dir: 'e2k', skipDone: true };

function _vtPrefsKey() { return 'k2_vocab_test:' + ((CURRENT_USER && CURRENT_USER.id) || 'guest'); }
function _vtLoadPrefs() {
  try { return Object.assign({}, VT_DEFAULT, JSON.parse(localStorage.getItem(_vtPrefsKey()) || '{}')); }
  catch (e) { return Object.assign({}, VT_DEFAULT); }
}
function _vtSavePrefs(p) { try { localStorage.setItem(_vtPrefsKey(), JSON.stringify(p)); } catch (e) {} }
function _shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function _vtBox() { return document.getElementById('vocabStudy'); }

// 시험 화면 ↔ 목록 화면 전환
function _vtShowStudy(on) {
  const box = _vtBox();
  const controls = document.getElementById('vocabAddWordSection');
  const list = document.getElementById('wordList');
  if (box) box.style.display = on ? 'block' : 'none';
  if (controls) controls.classList.toggle('vt-hidden', on);
  if (list) list.classList.toggle('vt-hidden', on);
  ['svHome', 'svStudy', 'svDock', 'avHead', 'avSelBar'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.toggle('vt-hidden', on); });
  if (on) { window.scrollTo({ top: 0, behavior: 'smooth' }); const m = AV.on && document.querySelector('#vocabPage .av-main'); if (m) m.scrollTop = 0; }
}
function vocabStudyExit() {
  _vtShowStudy(false);
  const box = _vtBox(); if (box) box.innerHTML = '';
  renderVocabPage(true);
}

// 범위에 맞는 단어 모음
function _vtPool(p) {
  const data = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE.filter(x => String(x.word || '').trim() && String(x.meaning || '').trim()) : [];
  const num = x => Number(x.number) || 0;
  if (p.scope === 'learning') return data.filter(x => !x.memorized);
  if (p.scope === 'picked') {
    const picked = data.filter(x => AV.picked.has(String(x.word || '').toLowerCase()));
    return p.skipDone ? picked.filter(x => !x.memorized) : picked;
  }
  if (p.scope === 'range') {
    // 단어 번호 n번 ~ m번 (앞뒤를 거꾸로 넣어도 동작)
    const lo = Math.min(p.rangeFrom | 0, p.rangeTo | 0), hi = Math.max(p.rangeFrom | 0, p.rangeTo | 0);
    const inRange = data.filter(x => num(x) >= lo && num(x) <= hi);
    return (p.skipDone ? inRange.filter(x => !x.memorized) : inRange).sort((a, b) => num(a) - num(b));
  }
  if (p.scope === 'visible') {
    const visible = _vpFiltered(data);
    return p.skipDone ? visible.filter(x => !x.memorized) : visible;
  }
  const base = p.skipDone ? data.filter(x => !x.memorized) : data;
  return base.slice().sort((a, b) => num(b) - num(a)).slice(0, Math.max(1, p.recentN | 0));
}

function vocabStudyOpenSetup(opts) {
  if (CURRENT_USER && CURRENT_USER.role === 'manager' && !ADMIN_TARGET_VOCAB_USER) { showCustomAlert('학생을 먼저 선택해 주십시오.'); return; }
  if (!Array.isArray(VOCAB_CACHE)) { showToast('단어장을 불러오는 중입니다. 잠시 후 다시 눌러 주십시오.', 'info'); return; }
  const p = _vtLoadPrefs();
  const box = _vtBox();
  const isMgr = !!(CURRENT_USER && CURRENT_USER.role === 'manager');   // 인쇄 버튼은 관리자에게만
  const nPicked = isMgr && AV.on ? AV.picked.size : 0;
  if (nPicked && opts && opts.picked) { p.scope = 'picked'; p.skipDone = false; }
  else if (p.scope === 'picked' && !nPicked) p.scope = 'recent';
  const maxNo = (Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : []).reduce((m, x) => Math.max(m, Number(x.number) || 0), 0);
  const radio = (name, val, label, cur) => `<label class="vt-opt"><input type="radio" name="${name}" value="${val}" ${cur === val ? 'checked' : ''}><span>${label}</span></label>`;
  box.innerHTML = `
    <div class="vt-card vt-setup">
      <div class="vt-setup-head"><b>📝 단어 시험</b><button type="button" class="vt-btn" data-vt="exit">닫기</button></div>
      <div class="vt-field">
        <div class="vt-label">범위</div>
        <div class="vt-opts">
          ${radio('vtScope', 'recent', `최근 추가 <input type="number" id="vtRecentN" min="1" value="${p.recentN}">개`, p.scope)}
          ${radio('vtScope', 'range', `번호 <input type="number" id="vtRangeFrom" min="1" value="${p.rangeFrom}">번 ~ <input type="number" id="vtRangeTo" min="1" value="${p.rangeTo}">번 <span class="vt-pool-info">(1 ~ ${maxNo}번까지 있습니다)</span>`, p.scope)}
          ${radio('vtScope', 'learning', '외우는 중인 단어 전체', p.scope)}
          ${radio('vtScope', 'visible', '지금 목록에 보이는 단어 (검색·탭 기준)', p.scope)}
          ${nPicked ? radio('vtScope', 'picked', `선택한 단어 ${nPicked}개`, p.scope) : ''}
        </div>
        <label class="vt-check"><input type="checkbox" id="vtSkipDone" ${p.skipDone ? 'checked' : ''}> 외운 단어는 빼기</label>
      </div>
      <div class="vt-field">
        <div class="vt-label">방식</div>
        <div class="vt-opts vt-row">
          ${radio('vtMode', 'card', '카드 넘기기', p.mode)}
          ${radio('vtMode', 'choice', '객관식', p.mode)}
          ${radio('vtMode', 'write', '주관식', p.mode)}
        </div>
      </div>
      <div class="vt-field">
        <div class="vt-label">방향</div>
        <div class="vt-opts vt-row">
          ${radio('vtDir', 'e2k', '영어 → 뜻', p.dir)}
          ${radio('vtDir', 'k2e', '뜻 → 영어', p.dir)}
        </div>
      </div>
      <div class="vt-field vt-inline">
        <div class="vt-label">문제 수</div>
        <input type="number" id="vtCount" min="1" value="${p.count}"> <span class="vt-pool-info" id="vtPoolInfo"></span>
      </div>
      <div class="vt-known-opt" style="display:none; font-size:12px; color:#64748b;">카드 넘기기는 연습용입니다. 외움 표시는 객관식·주관식 시험에서 맞혀야 바뀝니다.</div>
      <div class="vt-start-row">
        <button type="button" class="vt-btn vt-btn-primary vt-start" data-vt="start">시작하기</button>
        ${isMgr ? `<button type="button" class="vt-btn vt-print" data-vt="print">🖨️ 시험지 인쇄</button>
        <button type="button" class="vt-btn vt-print" data-vt="list">📖 단어장 인쇄</button>` : ''}
      </div>
      <div class="vt-print-note" style="${isMgr ? '' : 'display:none;'}">시험지 인쇄: 문제지와 정답지가 함께 인쇄됩니다. 카드 넘기기는 인쇄할 수 없습니다.<br>단어장 인쇄: 범위 안 단어 전체를 번호순으로, 한 쪽에 2단 100개씩 인쇄합니다. (문제 수와 관계없음)</div>
    </div>`;
  const readPrefs = () => ({
    scope: (box.querySelector('input[name="vtScope"]:checked') || {}).value || 'recent',
    recentN: Math.max(1, parseInt(box.querySelector('#vtRecentN').value, 10) || VT_DEFAULT.recentN),
    rangeFrom: Math.max(1, parseInt(box.querySelector('#vtRangeFrom').value, 10) || 1),
    rangeTo: Math.max(1, parseInt(box.querySelector('#vtRangeTo').value, 10) || 1),
    count: Math.max(1, parseInt(box.querySelector('#vtCount').value, 10) || VT_DEFAULT.count),
    mode: (box.querySelector('input[name="vtMode"]:checked') || {}).value || 'choice',
    dir: (box.querySelector('input[name="vtDir"]:checked') || {}).value || 'e2k',
    skipDone: box.querySelector('#vtSkipDone').checked
  });
  const refresh = () => {
    const pr = readPrefs();
    const n = _vtPool(pr).length;
    box.querySelector('#vtPoolInfo').textContent = `(범위 안 단어 ${n}개 중 ${Math.min(n, pr.count)}문제)`;
    box.querySelector('.vt-known-opt').style.display = pr.mode === 'card' ? 'block' : 'none';
    // 카드 넘기기는 인쇄 불가: 인쇄 버튼을 흐리게 막아 둡니다.
    const printBtn = box.querySelector('[data-vt="print"]');
    if (printBtn) printBtn.disabled = pr.mode === 'card';
    if (printBtn) printBtn.classList.toggle('vt-print-off', pr.mode === 'card');
    if (printBtn) printBtn.title = pr.mode === 'card' ? '카드 넘기기는 인쇄할 수 없습니다. 객관식이나 주관식을 골라 주십시오.' : '';
    box.querySelector('#vtSkipDone').closest('.vt-check').style.display = pr.scope === 'learning' ? 'none' : 'flex';
  };
  box.querySelectorAll('input').forEach(el => { el.addEventListener('change', refresh); el.addEventListener('input', refresh); });
  // 범위 칸 안의 숫자 입력을 누르면 그 범위를 선택
  box.querySelector('#vtRecentN').addEventListener('focus', () => { box.querySelector('input[name="vtScope"][value="recent"]').checked = true; refresh(); });
  ['#vtRangeFrom', '#vtRangeTo'].forEach(sel => box.querySelector(sel).addEventListener('focus', () => { box.querySelector('input[name="vtScope"][value="range"]').checked = true; refresh(); }));
  box.onclick = e => {
    const b = e.target.closest('[data-vt]'); if (!b) return;
    if (b.dataset.vt === 'exit') vocabStudyExit();
    if (b.dataset.vt === 'start') { const pr = readPrefs(); _vtSavePrefs(pr); vocabStudyStart(pr); }
    if (b.dataset.vt === 'print') { if (b.disabled) return; const pr = readPrefs(); _vtSavePrefs(pr); vocabStudyPrint(pr); }
    if (b.dataset.vt === 'list') { const pr = readPrefs(); _vtSavePrefs(pr); vocabListPrint(pr); }
  };
  refresh();
  _vtShowStudy(true);
}

function vocabStudyStart(p, itemsOverride) {
  const pool = itemsOverride || _vtPool(p);
  if (!pool.length) { showToast('범위 안에 시험 볼 단어가 없습니다.', 'error'); return; }
  const all = Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : [];
  if (p.mode === 'choice') {
    const keyOf = x => String(p.dir === 'e2k' ? x.meaning : x.word).trim().toLowerCase();
    if (new Set(all.map(keyOf)).size < 4) { showToast('객관식은 서로 다른 단어가 4개 이상 있어야 합니다.', 'error'); return; }
  }
  Object.assign(VT, {
    items: itemsOverride ? _shuffle(pool) : _shuffle(pool).slice(0, p.count),
    idx: 0, mode: p.mode, dir: p.dir, correct: 0, wrong: [], right: [], unmarked: [], answered: false, prefs: p
  });
  _vtShowStudy(true);
  _vtRenderQuestion();
}

function _vtPrompt(item, dir) { return (dir || VT.dir) === 'e2k' ? item.word : item.meaning; }
function _vtAnswer(item, dir) { return (dir || VT.dir) === 'e2k' ? item.meaning : item.word; }
// 정답 1개 + 학생 단어장의 다른 단어 3개로 4지선다 보기 생성 (같은 뜻/철자는 중복 제외)
function _vtMakeChoices(item, dir) {
  const ans = String(_vtAnswer(item, dir)).trim();
  const used = new Set([ans.toLowerCase()]);
  const distract = [];
  _shuffle(Array.isArray(VOCAB_CACHE) ? VOCAB_CACHE : []).forEach(x => {
    const t = String(_vtAnswer(x, dir) || '').trim();
    const k = t.toLowerCase();
    if (distract.length < 3 && t && !used.has(k)) { used.add(k); distract.push(t); }
  });
  return _shuffle([ans].concat(distract));
}

function _vtRenderQuestion() {
  const box = _vtBox();
  const item = VT.items[VT.idx];
  VT.answered = false;
  const total = VT.items.length;
  const head = `
    <div class="vt-progress">
      <span>${VT.idx + 1} / ${total}</span>
      <span class="vt-score">맞힘 ${VT.correct}</span>
      <button type="button" class="vt-btn" data-vt="quit">그만하기</button>
    </div>
    <div class="vt-bar"><div style="width:${Math.round(VT.idx / total * 100)}%"></div></div>`;
  const promptCls = VT.dir === 'e2k' ? 'vt-prompt en' : 'vt-prompt ko';
  // 영→한이면 문제 단어 옆에 🔊 (한→영은 답이 영어라 미리 들려주지 않고, 답을 본 뒤에 보여 줍니다)
  const promptHtml = `<div class="${promptCls}">${escapeHTML(_vtPrompt(item))}${VT.dir === 'e2k' ? ' ' + ttsBtnHtml(item.word, 'vt-tts') : ''}</div>`;
  let body = '';
  if (VT.mode === 'card') {
    body = `
      ${promptHtml}
      <div class="vt-reveal" hidden>${escapeHTML(_vtAnswer(item))}${VT.dir === 'k2e' ? ' ' + ttsBtnHtml(item.word, 'vt-tts') : ''}</div>
      <button type="button" class="vt-btn vt-btn-primary vt-wide" data-vt="flip">${VT.dir === 'e2k' ? '뜻 보기' : '단어 보기'}</button>
      <div class="vt-judge" hidden>
        <button type="button" class="vt-btn vt-btn-no" data-vt="dontknow">몰라요</button>
        <button type="button" class="vt-btn vt-btn-yes" data-vt="know">알아요</button>
      </div>`;
  } else if (VT.mode === 'choice') {
    VT.choices = _vtMakeChoices(item, VT.dir);
    body = `
      ${promptHtml}
      <div class="vt-choices">
        ${VT.choices.map((c, i) => `<button type="button" class="vt-choice" data-vt="choose" data-i="${i}"><span>${'①②③④'[i]}</span>${escapeHTML(c)}</button>`).join('')}
      </div>
      <div class="vt-feedback"></div>`;
  } else {
    body = `
      ${promptHtml}
      <div class="vt-write">
        <input type="text" id="vtInput" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${VT.dir === 'e2k' ? '뜻을 입력하십시오' : '영어 단어를 입력하십시오'}">
        <button type="button" class="vt-btn vt-btn-primary" data-vt="check">확인</button>
      </div>
      <div class="vt-feedback"></div>`;
  }
  box.innerHTML = `<div class="vt-card vt-run">${head}${body}</div>`;
  box.onclick = _vtOnClick;
  const inp = box.querySelector('#vtInput');
  if (inp) {
    inp.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (VT.answered) _vtNext(); else _vtCheckWrite();
    });
    setTimeout(() => inp.focus(), 50);
  }
}

function _vtOnClick(e) {
  const b = e.target.closest('[data-vt]'); if (!b) return;
  const act = b.dataset.vt;
  const box = _vtBox();
  if (act === 'quit') { _vtFinish(true); return; }
  if (act === 'next') { _vtNext(); return; }
  if (act === 'flip') {
    box.querySelector('.vt-reveal').hidden = false;
    box.querySelector('.vt-judge').hidden = false;
    b.hidden = true;
    return;
  }
  if (act === 'know' || act === 'dontknow') {
    if (VT.answered) return;
    VT.answered = true;
    const item = VT.items[VT.idx];
    // 카드 넘기기는 스스로 답하는 연습이라 외움 표시를 바꾸지 않습니다. (몰라요 = '다시 풀기' 목록에만 추가)
    if (act === 'know') VT.correct++;
    else VT.wrong.push(item);
    _vtNext();
    return;
  }
  if (act === 'choose') {
    if (VT.answered) { _vtNext(); return; }
    VT.answered = true;
    const item = VT.items[VT.idx];
    const ansKey = String(_vtAnswer(item)).trim().toLowerCase();
    const picked = VT.choices[+b.dataset.i];
    const ok = String(picked).trim().toLowerCase() === ansKey;
    box.querySelectorAll('.vt-choice').forEach((c, i) => {
      if (String(VT.choices[i]).trim().toLowerCase() === ansKey) c.classList.add('correct');
      else if (c === b) c.classList.add('wrong');
      c.classList.add('done');
    });
    _vtFeedback(ok, item);
    return;
  }
  if (act === 'check') { if (VT.answered) _vtNext(); else _vtCheckWrite(); }
}

// 주관식 채점: 영어→뜻은 여러 뜻 중 하나와 맞거나 포함하면 정답, 뜻→영어는 철자가 같아야 정답
function _vtCheckWrite() {
  const box = _vtBox();
  const inp = box.querySelector('#vtInput');
  const ans = String(inp.value || '').trim().toLowerCase();
  if (!ans) { inp.focus(); return; }
  VT.answered = true;
  const item = VT.items[VT.idx];
  let ok;
  if (VT.dir === 'e2k') {
    const ms = String(item.meaning || '').toLowerCase().split(',').map(m => m.trim()).filter(Boolean);
    ok = ms.some(m => m === ans || m.includes(ans) || ans.includes(m));
  } else {
    ok = ans === String(item.word || '').trim().toLowerCase();
  }
  inp.disabled = true;
  inp.classList.add(ok ? 'correct' : 'wrong');
  _vtFeedback(ok, item);
}

function _vtFeedback(ok, item) {
  const box = _vtBox();
  if (ok) { VT.correct++; VT.right.push(item); } else _vtRecordWrong(item);
  const fb = box.querySelector('.vt-feedback');
  const btn = box.querySelector('[data-vt="check"]');
  if (btn) btn.textContent = '다음';
  fb.innerHTML = ok
    ? '<div class="vt-ok">⭕ 정답!</div>'
    : `<div class="vt-no">❌ 정답: <b>${escapeHTML(_vtAnswer(item))}</b>${VT.dir === 'k2e' ? ' ' + ttsBtnHtml(item.word, 'vt-tts') : ''}</div><button type="button" class="vt-btn vt-btn-primary vt-wide" data-vt="next">다음</button>`;
  box.querySelector('.vt-score').textContent = '맞힘 ' + VT.correct;
  if (ok) setTimeout(() => { if (VT.answered && VT.items[VT.idx] === item) _vtNext(); }, 700);
  else { const nb = fb.querySelector('[data-vt="next"]'); if (nb) nb.focus(); }
}

function _vtNext() {
  if (VT.idx + 1 >= VT.items.length) { _vtFinish(false); return; }
  VT.idx++;
  _vtRenderQuestion();
}

// 틀린 단어 기록. 외움으로 표시돼 있던 단어를 틀리면 '외우는 중'으로 되돌립니다(저장은 시험 끝날 때 한 번에).
function _vtRecordWrong(item) {
  VT.wrong.push(item);
  if (item.memorized) {
    item.memorized = false;
    if (!VT.unmarked.includes(item)) VT.unmarked.push(item);
  }
}

// 여러 단어 외움 표시를 한 번에 저장 (GS가 옛 버전이면 한 단어씩 저장)
function _vtSaveMemorized(items, memorized) {
  const targetUser = getActiveVocabUser();
  const words = items.map(x => x.word).filter(Boolean);
  if (!targetUser || !words.length) return Promise.resolve();
  return gsCall('setWordsMemorized', [targetUser, words, memorized]).then(res => {
    if (res && res.success === false) throw new Error(res.error || '저장 실패');
  }).catch(err => {
    if (!isMissingServerFunction(err)) throw err;
    return Promise.all(words.map(w => gsCall('setWordMemorized', [targetUser, w, memorized])));
  });
}

function _vtFinish(quit) {
  const box = _vtBox();
  const solved = quit ? VT.idx + (VT.answered ? 1 : 0) : VT.items.length;
  if (solved > 0) vocabUpdateQuizStats(VT.correct, solved);
  if (solved > 0) svLogTest(solved);
  const pct = solved ? Math.round(VT.correct / solved * 100) : 0;

  // ③ 외움이었는데 틀린 단어 → '외우는 중'으로 저장
  const unmarked = VT.unmarked.slice();
  VT.unmarked = [];
  if (unmarked.length) {
    _vtSaveMemorized(unmarked, false).catch(err => {
      unmarked.forEach(x => { x.memorized = true; });
      document.dispatchEvent(new CustomEvent('vocab:changed', { detail: {} }));
      showToast('외움 해제 저장 실패: ' + escapeHTML(String(err && err.message || err)), 'error');
    });
  }
  // ① 맞혔지만 아직 외움이 아닌 단어 (같은 단어 중복 제거)
  const toMark = [...new Set(VT.right)].filter(x => !x.memorized && !VT.wrong.includes(x));
  const unmarkNote = unmarked.length
    ? `<div class="vt-unmark-note">↩️ 외움이었지만 틀린 단어 <b>${unmarked.length}개</b>를 다시 '외우는 중'으로 돌렸습니다.</div>` : '';
  const markBox = toMark.length
    ? `<div class="vt-mark-box"><button type="button" class="vt-btn vt-btn-mark" data-vt="markRight">✅ 맞힌 단어 ${toMark.length}개 외움으로 표시</button></div>` : '';
  const wrongList = VT.wrong.length
    ? `<div class="vt-wrong-title">틀린 단어 ${VT.wrong.length}개</div>
       <div class="vt-wrong-list">${VT.wrong.map(x => `<div class="vt-wrong-item"><b>${escapeHTML(x.word)}</b><span>${escapeHTML(x.meaning)}</span></div>`).join('')}</div>`
    : (solved ? '<div class="vt-perfect">🎉 모두 맞혔습니다!</div>' : '');
  box.innerHTML = `
    <div class="vt-card vt-result">
      <div class="vt-result-score">${VT.correct} / ${solved}<small>${solved ? pct + '점' : ''}</small></div>
      ${unmarkNote}
      ${markBox}
      ${wrongList}
      <div class="vt-result-actions">
        ${VT.wrong.length ? '<button type="button" class="vt-btn vt-btn-primary" data-vt="retryWrong">틀린 단어 다시 풀기</button>' : ''}
        <button type="button" class="vt-btn" data-vt="again">새로 시험 보기</button>
        <button type="button" class="vt-btn" data-vt="exit">단어 목록으로</button>
      </div>
    </div>`;
  box.onclick = e => {
    const b = e.target.closest('[data-vt]'); if (!b) return;
    if (b.dataset.vt === 'markRight') {
      if (b.disabled) return;
      b.disabled = true;
      b.textContent = '저장 중...';
      toMark.forEach(x => { x.memorized = true; });
      _vtSaveMemorized(toMark, true).then(() => {
        b.closest('.vt-mark-box').innerHTML = `<div class="vt-mark-done">✅ ${toMark.length}개를 외움으로 표시했습니다.</div>`;
        document.dispatchEvent(new CustomEvent('vocab:changed', { detail: {} }));
      }).catch(err => {
        toMark.forEach(x => { x.memorized = false; });
        b.disabled = false;
        b.textContent = `✅ 맞힌 단어 ${toMark.length}개 외움으로 표시`;
        showToast('외움 표시 저장 실패: ' + escapeHTML(String(err && err.message || err)), 'error');
      });
      return;
    }
    if (b.dataset.vt === 'retryWrong') vocabStudyStart(Object.assign({}, VT.prefs), VT.wrong.slice());
    if (b.dataset.vt === 'again') vocabStudyOpenSetup();
    if (b.dataset.vt === 'exit') vocabStudyExit();
  };
  document.dispatchEvent(new CustomEvent('vocab:changed', { detail: {} }));
}

(function bindVocabStudy() {
  const btn = document.getElementById('btnVocabStudy');
  if (btn) btn.addEventListener('click', () => {
    const box = _vtBox();
    if (box && box.style.display !== 'none') vocabStudyExit(); else vocabStudyOpenSetup();
  });
})();


/* =====================================================================
 * 단어 시험지 인쇄 (A4, 2단) — 기존 문제지 인쇄와 같은 미리보기 방식(#printSection)
 * 객관식: 4지선다 / 주관식: 빈칸에 쓰기. 문제지와 정답지를 한 번에 인쇄(정답지는 새 쪽에서 시작).
 * 카드 넘기기는 인쇄하지 않습니다.
 * ===================================================================== */
let VT_PRINT = null;

function vocabStudyPrint(p) {
  if (!(CURRENT_USER && CURRENT_USER.role === 'manager')) return;
  if (p.mode === 'card') { showToast('카드 넘기기는 인쇄할 수 없습니다. 객관식이나 주관식을 골라 주십시오.', 'error'); return; }
  const pool = _vtPool(p);
  if (!pool.length) { showToast('범위 안에 시험지로 만들 단어가 없습니다.', 'error'); return; }
  const mode = p.mode === 'choice' ? 'choice' : 'write';
  if (mode === 'choice') {
    const keyOf = x => String(_vtAnswer(x, p.dir)).trim().toLowerCase();
    if (new Set((VOCAB_CACHE || []).map(keyOf)).size < 4) { showToast('객관식은 서로 다른 단어가 4개 이상 있어야 합니다.', 'error'); return; }
  }
  const items = _shuffle(pool).slice(0, p.count).map(it => ({
    item: it, choices: mode === 'choice' ? _vtMakeChoices(it, p.dir) : null
  }));
  const user = getActiveVocabUser() || {};
  const d = new Date();
  VT_PRINT = { items: items, mode: mode, dir: p.dir, name: user.name || '', date: `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.` };
  _vtRenderPrint('both');
}

function _vtPrintStyle() {
  return `<style>
    .vsheet { font-family: "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; color: #000; max-width: 190mm; margin: 0 auto; padding: 8mm 0 0; }
    .vs-head { border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 10px; }
    .vs-title { text-align: center; font-size: 22px; font-weight: 800; letter-spacing: 2px; margin-bottom: 8px; }
    .vs-info { width: 100%; border-collapse: collapse; font-size: 13px; }
    .vs-info td { border: 1px solid #000; padding: 5px 8px; }
    .vs-info td.k { width: 1%; white-space: nowrap; font-weight: bold; background: #f3f4f6; text-align: center; }
    .vs-guide { font-size: 13px; margin-top: 8px; font-weight: bold; }
    .vs-cols { column-count: 2; column-gap: 10mm; column-rule: 0.5px solid #bbb; }
    .vs-item { break-inside: avoid; page-break-inside: avoid; display: flex; align-items: flex-end; gap: 6px; font-size: 14px; padding: 7px 0 5px; }
    .vs-no { flex: 0 0 auto; width: 2.2em; font-weight: bold; }
    .vs-q { flex: 0 1 auto; max-width: 58%; word-break: keep-all; overflow-wrap: break-word; }
    .vs-q.en { font-family: "Times New Roman", serif; font-size: 15px; font-weight: bold; }
    .vs-line { flex: 1 1 auto; min-width: 25mm; border-bottom: 1px solid #000; height: 1.2em; }
    .vs-item.ch { display: block; padding: 6px 0 7px; }
    .vs-item.ch .vs-qrow { display: flex; gap: 6px; align-items: baseline; }
    .vs-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 10px; margin: 4px 0 0 2.2em; font-size: 12.5px; }
    .vs-opts.en { font-family: "Times New Roman", serif; font-size: 13.5px; }
    .vs-key { column-count: 2; column-gap: 10mm; column-rule: 0.5px solid #bbb; font-size: 14px; }
    .vs-key div { break-inside: avoid; page-break-inside: avoid; padding: 6px 0; border-bottom: 0.5px dotted #999; }
    .vs-key b { display: inline-block; width: 2.4em; }
    .vs-line.vs-ans { height: auto; min-height: 1.2em; padding: 0 2px; font-weight: bold; color: #b91c1c; font-size: 14px; line-height: 1.2; word-break: keep-all; overflow-wrap: break-word; }
    .vs-line.vs-ans.en { font-family: "Times New Roman", serif; font-size: 15px; }
    .vsheet + .vsheet { break-before: page; page-break-before: always; margin-top: 0; }
    @media screen { .vsheet + .vsheet { margin-top: 14mm; padding-top: 14mm; border-top: 2px dashed #9ca3af; } }
  </style>`;
}

function _vtSheetHtml(withKey) {
  const P = VT_PRINT;
  const n = P.items.length;
  const guide = P.mode === 'choice'
    ? (P.dir === 'e2k' ? '※ 영어 단어의 뜻으로 알맞은 것을 고르시오.' : '※ 우리말 뜻에 알맞은 영어 단어를 고르시오.')
    : (P.dir === 'e2k' ? '※ 영어 단어의 뜻을 쓰시오.' : '※ 우리말 뜻에 알맞은 영어 단어를 쓰시오.');
  const promptCls = P.dir === 'e2k' ? 'vs-q en' : 'vs-q';
  const optCls = P.dir === 'e2k' ? 'vs-opts' : 'vs-opts en';
  const head = `
    <div class="vs-head">
      <div class="vs-title">${withKey ? '영어 단어 시험 · 정답' : '영어 단어 시험'}</div>
      <table class="vs-info"><tr>
        <td class="k">이름</td><td>${escapeHTML(P.name)}</td>
        <td class="k">날짜</td><td>${escapeHTML(P.date)}</td>
        <td class="k">점수</td><td style="text-align:right; width:22%;">/ ${n}</td>
      </tr></table>
      ${withKey ? '' : `<div class="vs-guide">${guide}</div>`}
    </div>`;
  // 주관식 정답지: 문제지와 같은 모양에 빈칸 대신 정답을 적어 줍니다.
  if (withKey && P.mode !== 'choice') {
    const ansCls = P.dir === 'e2k' ? 'vs-line vs-ans' : 'vs-line vs-ans en';
    const body = P.items.map((x, i) => `<div class="vs-item"><span class="vs-no">${i + 1}.</span><span class="${promptCls}">${escapeHTML(_vtPrompt(x.item, P.dir))}</span><span class="${ansCls}">${escapeHTML(_vtAnswer(x.item, P.dir))}</span></div>`).join('');
    return `<div class="vsheet">${head}<div class="vs-cols">${body}</div></div>`;
  }
  if (withKey) {
    const keys = P.items.map((x, i) => {
      const ans = _vtAnswer(x.item, P.dir);
      const mark = x.choices ? '①②③④'[x.choices.indexOf(String(ans).trim())] + ' ' : '';
      return `<div><b>${i + 1}.</b>${mark}${escapeHTML(ans)}</div>`;
    }).join('');
    return `<div class="vsheet">${head}<div class="vs-key">${keys}</div></div>`;
  }
  const body = P.items.map((x, i) => {
    const q = escapeHTML(_vtPrompt(x.item, P.dir));
    if (x.choices) {
      return `<div class="vs-item ch"><div class="vs-qrow"><span class="vs-no">${i + 1}.</span><span class="${promptCls}">${q}</span></div>
        <div class="${optCls}">${x.choices.map((c, k) => `<span>${'①②③④'[k]} ${escapeHTML(c)}</span>`).join('')}</div></div>`;
    }
    return `<div class="vs-item"><span class="vs-no">${i + 1}.</span><span class="${promptCls}">${q}</span><span class="vs-line"></span></div>`;
  }).join('');
  return `<div class="vsheet">${head}<div class="vs-cols">${body}</div></div>`;
}

function _vtRenderPrint(view) {
  if (!VT_PRINT) return;
  const zone = document.getElementById('printSection');
  zone.style.cssText = "display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:#fff; z-index:9999; overflow-y:auto;";
  const btn = 'border:none; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:14px; white-space:nowrap; color:#fff; width:auto;';
  if (['both', 'sheet', 'key'].indexOf(view) === -1) view = 'both';
  const viewOpt = (v, label) => `<option value="${v}" ${view === v ? 'selected' : ''}>${label}</option>`;
  const sheets = (view !== 'key' ? _vtSheetHtml(false) : '') + (view !== 'sheet' ? _vtSheetHtml(true) : '');
  zone.innerHTML = `
    <div class="print-controls no-print" style="position:fixed; top:0; left:0; right:0; background:#374151; color:#fff; padding:12px 20px; display:flex; justify-content:space-between; align-items:center; z-index:10000; box-shadow:0 2px 10px rgba(0,0,0,0.2); gap:10px; flex-wrap:wrap;">
      <div style="font-size:16px; font-weight:bold;">🖥️ 단어 시험지 미리보기 (${VT_PRINT.items.length}문항)</div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <select id="vsView" style="width:auto; margin:0; padding:7px 10px; border-radius:6px; border:none; font-size:14px; font-weight:bold; color:#111827;">
          ${viewOpt('both', '문제지 + 정답지')}${viewOpt('sheet', '문제지만')}${viewOpt('key', '정답지만')}
        </select>
        <button type="button" id="vsReshuffle" style="background:#7c3aed; ${btn}">🔀 다시 섞기</button>
        <button type="button" id="vsPrint" style="background:#0a7bb0; ${btn}">🖨️ 인쇄하기</button>
        <button type="button" id="vsClose" style="background:#dc2626; ${btn}">닫기</button>
      </div>
    </div>
    <div class="print-controls no-print" style="height:64px;"></div>
    ${_vtPrintStyle()}
    ${sheets}`;
  zone.querySelector('#vsView').onchange = e => _vtRenderPrint(e.target.value);
  zone.querySelector('#vsReshuffle').onclick = () => {
    VT_PRINT.items = _shuffle(VT_PRINT.items).map(x => ({ item: x.item, choices: x.choices ? _vtMakeChoices(x.item, VT_PRINT.dir) : null }));
    _vtRenderPrint(view);
  };
  zone.querySelector('#vsPrint').onclick = () => window.print();
  zone.querySelector('#vsClose').onclick = () => closePrintPreview();
}


/* =====================================================================
 * 외우기용 단어장 인쇄 (A4, 2단, 한 단 최대 50개 → 한 쪽 최대 100개)
 * 시험 설정의 '범위'를 그대로 쓰고, 번호순으로 범위 안 단어를 모두 인쇄합니다.
 * 한 줄에 다 들어가지 않는 긴 뜻은 글자를 줄이고, 그래도 넘치면 … 으로 줄입니다.
 * ===================================================================== */
const VL_PER_COL = 50;
let VL_PRINT = null;

function _vlScopeLabel(p) {
  if (p.scope === 'range') {
    const lo = Math.min(p.rangeFrom, p.rangeTo), hi = Math.max(p.rangeFrom, p.rangeTo);
    return `${lo}번 ~ ${hi}번`;
  }
  if (p.scope === 'recent') return `최근 추가 ${p.recentN}개`;
  if (p.scope === 'learning') return '외우는 중인 단어';
  return '목록에 보이는 단어';
}

function vocabListPrint(p) {
  if (!(CURRENT_USER && CURRENT_USER.role === 'manager')) return;
  const num = x => Number(x.number) || 0;
  const words = _vtPool(p).slice().sort((a, b) => num(a) - num(b));
  if (!words.length) { showToast('범위 안에 인쇄할 단어가 없습니다.', 'error'); return; }
  const user = getActiveVocabUser() || {};
  const d = new Date();
  VL_PRINT = { words: words, name: user.name || '', scope: _vlScopeLabel(p), date: `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`, hide: 'none' };
  _vlRender();
}

function _vlStyle() {
  return `<style>
    .vlist-page { font-family: "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; color: #000; max-width: 180mm; margin: 0 auto; padding: 4mm 0 0; }
    .vlist-page + .vlist-page { break-before: page; page-break-before: always; }
    @media screen { .vlist-page + .vlist-page { margin-top: 12mm; padding-top: 12mm; border-top: 2px dashed #9ca3af; } }
    .vl-head { display: flex; align-items: flex-end; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 3px; margin-bottom: 3mm; }
    .vl-title { font-size: 17px; font-weight: 800; letter-spacing: 1px; }
    .vl-meta { font-size: 11px; }
    .vl-meta b { margin-left: 8px; }
    .vl-cols { display: flex; gap: 6mm; align-items: flex-start; }
    .vl-col { flex: 1 1 0; min-width: 0; }
    .vl-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .vl-table th { font-size: 10px; background: #f3f4f6; border-top: 1px solid #000; border-bottom: 1px solid #000; height: 5mm; padding: 0 3px; }
    .vl-table td { height: 4.75mm; padding: 0 3px; border-bottom: 0.5px solid #c8c8c8; font-size: 11.5px; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; vertical-align: middle; }
    .vl-table tr:nth-child(5n) td { border-bottom: 0.8px solid #777; }
    .vl-no { width: 8mm; text-align: right; color: #555; font-size: 10px !important; }
    .vl-chk { width: 4mm; text-align: center; }
    .vl-chk i { display: inline-block; width: 2.6mm; height: 2.6mm; border: 0.8px solid #555; }
    .vl-w { width: 33%; font-family: "Times New Roman", serif; font-weight: bold; font-size: 13px !important; }
    .vl-m { width: auto; }
    .vl-sm { font-size: 10px !important; letter-spacing: -0.3px; }
    .vl-xs { font-size: 8.5px !important; letter-spacing: -0.4px; }
    #printSection .vl-hidden { color: transparent !important; }
  </style>`;
}

function _vlFit(text, base) {
  // 칸 너비에 맞게 긴 글자는 작게 (대략 기준)
  const t = String(text || '');
  if (t.length > base * 1.6) return ' vl-xs';
  if (t.length > base) return ' vl-sm';
  return '';
}

function _vlPagesHtml() {
  const P = VL_PRINT;
  const perPage = VL_PER_COL * 2;
  const pages = [];
  for (let i = 0; i < P.words.length; i += perPage) pages.push(P.words.slice(i, i + perPage));
  const hideW = P.hide === 'word', hideM = P.hide === 'meaning';
  const col = list => `
    <div class="vl-col"><table class="vl-table">
      <thead><tr><th class="vl-no">번호</th><th class="vl-chk"></th><th class="vl-w">단어</th><th class="vl-m">뜻</th></tr></thead>
      <tbody>${list.map(x => `<tr>
        <td class="vl-no">${escapeHTML(String(x.number || ''))}</td>
        <td class="vl-chk"><i></i></td>
        <td class="vl-w${_vlFit(x.word, 14)}${hideW ? ' vl-hidden' : ''}">${escapeHTML(x.word)}</td>
        <td class="vl-m${_vlFit(x.meaning, 14)}${hideM ? ' vl-hidden' : ''}">${escapeHTML(x.meaning)}</td></tr>`).join('')}</tbody>
    </table></div>`;
  return pages.map((pg, i) => `
    <div class="vlist-page">
      <div class="vl-head">
        <div class="vl-title">영어 단어장</div>
        <div class="vl-meta"><b>이름</b> ${escapeHTML(P.name)} <b>범위</b> ${escapeHTML(P.scope)} (${P.words.length}개) <b>날짜</b> ${escapeHTML(P.date)}${pages.length > 1 ? ` <b>${i + 1} / ${pages.length}</b>` : ''}</div>
      </div>
      <div class="vl-cols">${col(pg.slice(0, VL_PER_COL))}${pg.length > VL_PER_COL ? col(pg.slice(VL_PER_COL)) : '<div class="vl-col"></div>'}</div>
    </div>`).join('');
}

function _vlRender() {
  if (!VL_PRINT) return;
  const zone = document.getElementById('printSection');
  zone.style.cssText = "display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:#fff; z-index:9999; overflow-y:auto;";
  const btn = 'border:none; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:14px; white-space:nowrap; color:#fff; width:auto;';
  const opt = (v, label) => `<option value="${v}" ${VL_PRINT.hide === v ? 'selected' : ''}>${label}</option>`;
  const pageCount = Math.ceil(VL_PRINT.words.length / (VL_PER_COL * 2));
  zone.innerHTML = `
    <div class="print-controls no-print" style="position:fixed; top:0; left:0; right:0; background:#374151; color:#fff; padding:12px 20px; display:flex; justify-content:space-between; align-items:center; z-index:10000; box-shadow:0 2px 10px rgba(0,0,0,0.2); gap:10px; flex-wrap:wrap;">
      <div style="font-size:16px; font-weight:bold;">📖 단어장 미리보기 (${VL_PRINT.words.length}개 · ${pageCount}쪽)</div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <select id="vlHide" style="width:auto; margin:0; padding:7px 10px; border-radius:6px; border:none; font-size:14px; font-weight:bold; color:#111827;">
          ${opt('none', '단어 + 뜻 모두')}${opt('meaning', '뜻 가리기 (빈칸)')}${opt('word', '단어 가리기 (빈칸)')}
        </select>
        <button type="button" id="vlPrint" style="background:#0a7bb0; ${btn}">🖨️ 인쇄하기</button>
        <button type="button" id="vlClose" style="background:#dc2626; ${btn}">닫기</button>
      </div>
    </div>
    <div class="print-controls no-print" style="height:64px;"></div>
    ${_vlStyle()}
    ${_vlPagesHtml()}`;
  zone.querySelector('#vlHide').onchange = e => { VL_PRINT.hide = e.target.value; _vlRender(); };
  zone.querySelector('#vlPrint').onclick = () => window.print();
  zone.querySelector('#vlClose').onclick = () => closePrintPreview();
}
window.vocabListPrint = vocabListPrint;

/* ===================== 발음 듣기 (TTS) =====================
 * 브라우저에 들어 있는 음성 합성(Web Speech API)으로 영어 단어를 읽어 줍니다. 서버·요금 없음.
 * 미국 영어 음성을 우선으로 고르고, 없으면 기기의 기본 영어 음성을 씁니다.
 * 카카오톡 등 일부 앱 안 브라우저는 지원하지 않을 수 있어, 그때는 안내만 띄웁니다.
 */
let _ttsVoiceCache = null;
function _ttsPickVoice() {
  if (_ttsVoiceCache) return _ttsVoiceCache;
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const en = vs.filter(v => /^en[-_]/i.test(v.lang || ''));
  const us = en.filter(v => /en[-_]US/i.test(v.lang));
  const prefer = /Google US English|Samantha|Aria|Jenny|Ava|Allison|Zira|Natural/i;
  _ttsVoiceCache = us.find(v => prefer.test(v.name)) || us.find(v => v.localService) || us[0] || en[0] || null;
  return _ttsVoiceCache;
}
if (window.speechSynthesis && 'onvoiceschanged' in speechSynthesis) {
  speechSynthesis.addEventListener('voiceschanged', () => { _ttsVoiceCache = null; });
}
function speakWord(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return;
  if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
    if (typeof showToast === 'function') showToast('이 브라우저에서는 발음 듣기를 쓸 수 없습니다. 크롬이나 사파리에서 열어 주세요.', 'error');
    return;
  }
  const synth = window.speechSynthesis;
  const go = () => {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'en-US';
    const v = _ttsPickVoice();
    if (v) u.voice = v;
    u.rate = 0.9;
    synth.speak(u);
  };
  if (synth.speaking || synth.pending) { synth.cancel(); setTimeout(go, 60); } else go();
}
function ttsBtnHtml(word, extraClass) {
  const w = String(word || '');
  return `<button type="button" class="tts-btn${extraClass ? ' ' + extraClass : ''}" data-speak="${escapeHTML(w).replace(/"/g, '&quot;')}" aria-label="${escapeHTML(w).replace(/"/g, '&quot;')} 발음 듣기" title="발음 듣기">🔊</button>`;
}
// 화면 어디서든 data-speak 버튼을 누르면 읽어 줍니다(단어장 목록·드로어·단어 카드 공통).
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-speak]');
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  speakWord(b.dataset.speak || (b.dataset.speakFrom && (document.getElementById(b.dataset.speakFrom) || {}).value));
}, true);
