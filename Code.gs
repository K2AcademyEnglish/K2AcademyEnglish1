
// ★ 새 사이트(깃헙) 주소. 옛 구글 스크립트 주소로 들어온 학생을 이 주소로 보냅니다.
const NEW_SITE_URL = 'https://k2academyenglish.github.io/K2AcademyEnglish1/';

// 옛 화면(index/list)은 더 이상 열지 않습니다. 새 주소 안내만 보여 줍니다.
// (옛 화면에서는 비밀번호·포인트·공지 기능이 없고, 관리자 보호를 우회할 수 있어서 막았습니다)
function doGet(e) {
  const url = String(NEW_SITE_URL || '').trim();
  const safe = /^https:\/\/[^"'<>\s]+$/.test(url) ? url : '';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  body{margin:0;font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif;background:#f3f4f6;display:flex;align-items:center;justify-content:center;min-height:100vh;}
  .box{background:#fff;border-radius:16px;padding:32px 24px;max-width:420px;width:90%;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.08);}
  h1{font-size:20px;margin:0 0 12px;color:#111827;} p{font-size:15px;color:#4b5563;line-height:1.6;margin:0 0 20px;}
  a.go{display:block;background:#2b6cb0;color:#fff;text-decoration:none;font-weight:bold;font-size:17px;padding:14px;border-radius:10px;}
  .url{margin-top:12px;font-size:12px;color:#9ca3af;word-break:break-all;}
</style></head><body><div class="box">
  <h1>🏫 케이투학원 주소가 바뀌었습니다</h1>
  <p>새 주소로 자동으로 이동합니다...<br>이동하지 않으면 아래 버튼을 눌러 주십시오.<br>새 주소에서 <b>즐겨찾기(홈 화면 추가)</b>를 새로 해 주십시오.</p>
  ${safe ? `<a class="go" href="${safe}" target="_top">새 주소로 가기</a><div class="url">${safe}</div>` : '<p><b>선생님께 새 주소를 물어봐 주십시오.</b></p>'}
</div>
${safe ? `<script>
  // 구글 스크립트 화면은 틀(iframe) 안에서 열리므로, 바깥 창(top)을 새 주소로 보냅니다.
  (function () {
    var url = ${JSON.stringify(safe)};
    try { window.top.location.replace(url); return; } catch (e) {}
    try { window.open(url, '_top'); } catch (e) {}
  })();
</script>` : ''}
</body></html>`;
  return HtmlService.createHtmlOutput(html)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setTitle('케이투학원 - 주소 변경 안내');
}

// 외부(GitHub) 프론트엔드에서 호출 가능한 함수 목록. 새 서버 함수를 화면에서 쓰려면 여기에 추가해야 합니다.
// (관리자 전용 함수는 여기와 아래 ADMIN_API_ 두 곳 모두에 넣어야 합니다. 한쪽만 넣으면 화면에서 거절되거나 누구나 부를 수 있게 됩니다.)
const PUBLIC_API_ = new Set([
  'doLogin', 'getManagedStudents',
  'getStudentBootstrap',
  // 서버 깨우기 (가장 가벼운 요청)
  'ping',
  // 단어장
  'getVocabulary', 'addWordToFormAndSheet', 'editWord', 'deleteWord', 'setWordMemorized', 'setWordsMemorized',
  'getTypoCorrections', 'getWordTranslation', 'suggestEnglishWords', 'getDailyLogs', 'getConfusingWordsFromSheet', 'getVocabOverview', 'logVocabTest',
  // 문제 풀이 / 오답 / 과제(학생)
  'getSourceFiltersAndTypes', 'getQuestionsByFilter', 'getQuestionsByQids', 'fillQuestionCopies', 'logAttempt',
  'getWrongStats', 'getWrongNote', 'getAllMyAssignments', 'loadRetryData', 'getAssignmentResult',
  // 관리자
  'getAdminQuestionInventory', 'createAssignment', 'createBulkAssignments',
  'getAllAssignmentsForAdmin', 'getRecentAssignmentsForStudent',
  'loadWeeklyStudentBundle', 'updateMasterIndex', 'getWeeklyReportData',
  'getQuestionMetaIndex', 'getStudentQuestionStats', 'loadWeeklyStudentStats',
  // 알림 · 포인트 · 교환권 (학생)
  'getStudentHome', 'markNoticesRead', 'getMyPoints', 'requestPointExchange', 'cancelPointExchange',
  // 미니게임: 오늘의 타로 · 단어 퀴즈 (학생)
  'getTarotStatus', 'drawTarot', 'getWordQuizStatus', 'startWordQuiz', 'finishWordQuiz',
  // 휴대폰 알림(푸시): 설정값(공개) · 이 기기 등록/해제 (학생)
  'getPushConfig', 'pushRegister', 'pushUnregister',
  // [속도] Firestore 읽기용 복사본: 학생 읽기 권한(1시간짜리 표) 받기
  'getFsToken', 'getFsTokenAdmin',
  // 설정: 내 PIN 바꾸기 (학생)
  'changeMyPin',
  // 단어장: 사진에서 글자 읽기 (구글 드라이브 글자 인식)
  'ocrImage',
  // 알림 · 포인트 · 교환권 (관리자: 비밀번호 인증 필요)
  'adminGetPoints', 'adminPointsBadge', 'adminAdjustPoints', 'adminCancelPointEntry', 'adminResolveExchange',
  'adminSendNotice', 'adminListNotices', 'adminDeleteNotice',
  // 속도 기록 (관리자)
  'adminGetPerf',
  'adminCheckVocabDuplicates',
  'adminDeductVocabExcess',
  'adminDiagnoseVocabPoints',
  'adminRunPointsQueue',
  // 문제은행 편집기 (관리자)
  'qbListSheets', 'qbLoadSheet', 'qbWriteQuestions', 'qbCreateSheet', 'qbSetHidden', 'qbMoveColumns', 'qbMoveQuestions', 'qbDeleteStagingCols',
  'qbGetBooks', 'qbSaveBooks',
  // 과제 삭제·완료 처리 (관리자 · 배부기록)
  'deleteAssignments', 'adminCompleteAssignments',
  // 자동 포인트: 제출 직후 화면이 부르는 처리 신호
  'pointsKick',
  // 학생 관리 (관리자: 비밀번호 인증 필요)
  'adminListStudents', 'adminAddStudents', 'adminUpdateStudent', 'adminUpdateStudents', 'adminStudentDataSummary', 'adminDeleteStudent',
  'adminResetStudentPin', 'adminStudentDetail',
  // 등원 전 과제 알림: 출석부 시간표 저장·보기 (관리자)
  'adminSaveAttendSchedule', 'adminGetAttendSchedule'
]);

// 관리자만 쓸 수 있는 기존 기능: 요청에 담긴 관리자 인증(auth)을 확인한 뒤에만 실행합니다.
// (화면 쪽 api-utils.js가 로그인한 관리자의 인증 정보를 자동으로 함께 보냅니다)
const ADMIN_API_ = new Set([
  'getManagedStudents', 'getAdminQuestionInventory', 'createAssignment', 'createBulkAssignments',
  'getAllAssignmentsForAdmin', 'getRecentAssignmentsForStudent',
  'loadWeeklyStudentBundle', 'updateMasterIndex', 'getWeeklyReportData',
  'getQuestionMetaIndex', 'getStudentQuestionStats', 'loadWeeklyStudentStats', 'getAssignmentResult',
  'deleteWord', 'getVocabOverview',
  'qbListSheets', 'qbLoadSheet', 'qbWriteQuestions', 'qbCreateSheet', 'qbSetHidden', 'qbMoveColumns', 'qbMoveQuestions', 'qbDeleteStagingCols',
  'qbGetBooks', 'qbSaveBooks',
  'deleteAssignments', 'adminCompleteAssignments',
  'getFsTokenAdmin'
]);

// 학생 기능: 로그인 토큰이 있어야 하고, 학생이면 요청 속 학생 ID(아래 함수로 꺼냄)가 로그인한 ID와 같아야 합니다.
const _ARG0_ = a => a[0];
const STUDENT_API_ = {
  getStudentBootstrap: _ARG0_,
  getVocabulary: _ARG0_, addWordToFormAndSheet: _ARG0_, editWord: _ARG0_, setWordMemorized: _ARG0_, setWordsMemorized: _ARG0_,
  getDailyLogs: _ARG0_, logVocabTest: _ARG0_,
  logAttempt: a => (a[0] && a[0].user), getWrongStats: _ARG0_, getWrongNote: _ARG0_, getAllMyAssignments: _ARG0_, loadRetryData: _ARG0_,
  getStudentHome: _ARG0_, markNoticesRead: _ARG0_, getMyPoints: _ARG0_, requestPointExchange: _ARG0_, cancelPointExchange: _ARG0_,
  getTarotStatus: _ARG0_, drawTarot: _ARG0_, getWordQuizStatus: _ARG0_, startWordQuiz: _ARG0_, finishWordQuiz: _ARG0_,
  pushRegister: _ARG0_, pushUnregister: _ARG0_, getFsToken: _ARG0_,
  changeMyPin: _ARG0_,
  ocrImage: _ARG0_
};
// 로그인만 되어 있으면 되는 기능 (문제·사전 조회)
const LOGIN_API_ = new Set([
  'getSourceFiltersAndTypes', 'getQuestionsByFilter', 'getQuestionsByQids', 'fillQuestionCopies',
  'getTypoCorrections', 'getWordTranslation', 'suggestEnglishWords', 'getConfusingWordsFromSheet'
]);

// doPost(깃헙 화면)로 들어온 요청인지 표시. 관리자 기능은 이 길로만 열립니다.
let _VIA_POST_ = false;

// 관리자 기능 직접 호출 차단: 구글 스크립트 페이지(google.script.run) 등 doPost를 거치지 않은 호출은
// 스크립트 주인이 편집기에서 직접 실행한 경우만 허용합니다.
function _guardDirect_() {
  if (_VIA_POST_) return;
  let active = '', owner = '';
  try { active = Session.getActiveUser().getEmail(); owner = Session.getEffectiveUser().getEmail(); } catch (err) {}
  if (!active || active !== owner) throw new Error('허용되지 않은 접근입니다. 새 주소에서 이용해 주십시오.');
}

/* ===================== [속도 기록] =====================
 * 서버 함수마다 걸린 시간(구글 서버 안에서의 처리 시간)을 최근 400건까지 6시간 동안 기억합니다.
 * 관리자 화면 [📢 공지·포인트] → [⏱ 속도] 탭에서 볼 수 있습니다.
 * (학생 기기 ↔ 구글 사이의 기본 연결 시간 1~2초는 여기에 포함되지 않습니다)
 */
const PERF_KEY = 'PERF_LOG_V1', PERF_MAX = 400;
let _PERF_T0_ = 0, _PERF_FUNC_ = '';
// [속도 기록 보관] 한 시간 동안의 기능별 요약을 기억했다가, 시간이 바뀌면 '속도기록' 시트에 한 줄씩 남깁니다.
// (예전에는 6시간 뒤 사라져서 수업 시간끼리 비교하기 어려웠음) 시트는 60일이 지난 줄을 지웁니다.
// [속도] 시트에 옮겨 적는 일은 아무도 기다리지 않는 요청(ping · 포인트 처리 · 10분 예약 실행)이 합니다.
// (예전에는 시간이 바뀐 뒤 첫 요청이 맡아서, 그게 로그인이면 로그인이 그만큼 느려졌습니다)
const PERF_SHEET = '속도기록';
let _PERF_BUF_ = [];   // 이번 요청에서 잰 시간들. 요청 끝에 한 번만 저장합니다.
function _perfParse_(s) { try { return JSON.parse(s || 'null'); } catch (e) { return null; } }
function _perfHour_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH'); }
function _perfLog_(func, ms, ok) {
  if (func === 'ping') return;
  if (func === 'adminGetPerf') { _PERF_BUF_ = []; return; }   // 속도 화면을 보는 것 자체는 기록하지 않음
  _PERF_BUF_.push([Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MM-dd HH:mm:ss'), func, ms, ok ? 1 : 0]);
  if (!_VIA_POST_) _perfFlush_();   // 예약 실행·편집기 실행은 doPost를 거치지 않으므로 바로 저장
}
// 모아 둔 시간을 캐시에 한 번에 저장합니다(doPost가 요청 끝에 부름).
function _perfFlush_() {
  const buf = _PERF_BUF_;
  _PERF_BUF_ = [];
  if (!buf.length) return;
  try {
    const cache = CacheService.getScriptCache(), hour = _perfHour_();
    const got = cache.getAll([PERF_KEY, 'PERF_HOUR']), put = {};
    const list = (_perfParse_(got[PERF_KEY]) || []).concat(buf);
    put[PERF_KEY] = JSON.stringify(list.slice(-PERF_MAX));
    let agg = _perfParse_(got.PERF_HOUR);
    if (agg && agg.h !== hour) {
      // 지난 시간 요약은 따로 치워 두기만 합니다. 시트에는 _perfSave_가 적습니다.
      const hold = _perfParse_(cache.get('PERF_HOLD')) || {};
      if (!hold[agg.h]) hold[agg.h] = agg.f;
      put.PERF_HOLD = JSON.stringify(hold);
      agg = null;
    }
    if (!agg) agg = { h: hour, f: {} };
    buf.forEach(r => {
      const v = agg.f[r[1]] || (agg.f[r[1]] = [0, 0, 0, 0]);
      v[0]++; v[1] += r[2]; if (r[2] > v[2]) v[2] = r[2]; if (!r[3]) v[3]++;
    });
    put.PERF_HOUR = JSON.stringify(agg);
    cache.putAll(put, 21600);
  } catch (e) {}
}
// 끝난 시간의 요약을 '속도기록' 시트에 적습니다. 적을 것이 없으면 캐시만 한 번 보고 끝납니다.
function _perfSave_() {
  try {
    const cache = CacheService.getScriptCache(), hour = _perfHour_();
    const look = () => {
      const got = cache.getAll(['PERF_HOLD', 'PERF_HOUR', 'PERF_SAVED']);
      const cur = _perfParse_(got.PERF_HOUR);
      return { hold: _perfParse_(got.PERF_HOLD), cur: (cur && cur.h < hour) ? cur : null, saved: got.PERF_SAVED || '' };
    };
    const first = look();
    if (!first.hold && !first.cur) return;
    _withLock_(() => {
      const g = look();   // 다른 요청이 이미 적었으면 남은 것이 없음
      const hold = g.hold || {};
      if (g.cur && !hold[g.cur.h]) hold[g.cur.h] = g.cur.f;
      const hours = Object.keys(hold).filter(h => h > g.saved && h < hour).sort();   // saved: 이미 적은 시간은 다시 적지 않음
      const rows = [];
      hours.forEach(h => Object.keys(hold[h]).forEach(k => { const v = hold[h][k]; rows.push([h + ':00', k, v[0], Math.round(v[1] / v[0]), v[2], v[3]]); }));
      if (rows.length) {
        const sh = _npSheet_(PERF_SHEET, ['시각', '기능', '횟수', '평균ms', '최대ms', '실패']);
        _npAppend_(sh, rows);
        cache.put('PERF_SAVED', hours[hours.length - 1], 21600);
        // 60일 지난 줄 정리 (위쪽이 오래된 줄)
        const last = sh.getLastRow();
        if (last > 3000) {
          const cut = Utilities.formatDate(new Date(Date.now() - 60 * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd');
          const col = sh.getRange(2, 1, last - 1, 1).getValues();
          let n = 0; while (n < col.length && String(col[n][0]).slice(0, 10) < cut) n++;
          if (n > 0 && n < col.length) sh.deleteRows(2, n);
        }
      }
      cache.remove('PERF_HOLD');
      if (g.cur) cache.remove('PERF_HOUR');
    }, 3000);
  } catch (e) {}
}
function adminGetPerf(auth, clear) {
  _requireManager_(auth);
  const cache = CacheService.getScriptCache();
  if (clear) { cache.remove(PERF_KEY); return { summary: [], recent: [], total: 0 }; }
  let list = [];
  try { list = JSON.parse(cache.get(PERF_KEY) || '[]'); } catch (e) { list = []; }
  const by = {};
  list.forEach(r => { (by[r[1]] = by[r[1]] || []).push(r); });
  const summary = Object.keys(by).map(f => {
    const ms = by[f].map(r => Number(r[2]) || 0).sort((a, b) => a - b);
    const avg = Math.round(ms.reduce((a, b) => a + b, 0) / ms.length);
    return { func: f, count: ms.length, avg: avg, median: ms[Math.floor(ms.length / 2)], max: ms[ms.length - 1],
             fails: by[f].filter(r => !r[3]).length };
  }).sort((a, b) => b.avg * b.count - a.avg * a.count);
  // 지난 7일: 날짜·기능별 요약 ('속도기록' 시트)
  const daily = [];
  try {
    const sh = _logSS().getSheetByName(PERF_SHEET);
    if (sh && sh.getLastRow() > 1) {
      const since = Utilities.formatDate(new Date(Date.now() - 7 * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd');
      const map = {};
      sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(r => {
        const day = String(r[0]).slice(0, 10);
        if (day < since) return;
        const k = day + '|' + r[1], m = map[k] || (map[k] = { day: day, func: String(r[1]), count: 0, sum: 0, max: 0, fails: 0 });
        const c = Number(r[2]) || 0;
        m.count += c; m.sum += (Number(r[3]) || 0) * c; m.max = Math.max(m.max, Number(r[4]) || 0); m.fails += Number(r[5]) || 0;
      });
      Object.keys(map).forEach(k => { const m = map[k]; daily.push({ day: m.day, func: m.func, count: m.count, avg: m.count ? Math.round(m.sum / m.count) : 0, max: m.max, fails: m.fails }); });
      daily.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.count * b.avg - a.count * a.avg));
    }
  } catch (e) {}
  return { daily: daily, summary: summary, recent: list.slice(-60).reverse().map(r => ({ time: r[0], func: r[1], ms: r[2], ok: !!r[3] })), total: list.length };
}

/* ===================== [관리자] 단어 중복 · 중복 포인트 점검 =====================
 * 학생 단어장 시트에서 같은 단어가 두 줄 이상인 경우를 찾고,
 * '기록' 시트의 단어 추가 기록으로 포인트가 몇 번 더 적립됐는지 추정합니다. (읽기만 함)
 *  - 포인트 시작일: 포인트내역에서 가장 이른 자동 적립 날짜
 *  - 중복 포인트 = 포인트 시작 후의 단어 추가 기록 중, 그 단어의 맨 처음 추가를 뺀 횟수
 *  - 주간 한도(300pt)에 걸려 실제로는 덜 받았을 수 있으므로 '최대' 추정치입니다.
 */
function adminCheckVocabDuplicates(auth) {
  const me = _requireManager_(auth);
  const tz = Session.getScriptTimeZone();
  const day = d => d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : String(d || '').slice(0, 10);
  const stamp = d => d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd HH:mm') : String(d || '');
  const students = me.members.filter(m => m.role !== 'manager');
  const byId = {}; students.forEach(m => { byId[m.id] = m; });

  // 1) 포인트 시작일부터 '단어' 자동 적립 (학생·날짜별, 적립 때 센 횟수) + 이미 정정(차감)한 양
  let start = '';
  const ledger = {};   // id|day → { pts, add, memo, unmemo }
  const fixed = {};    // 학생ID → 이미 정정한 포인트(양수)
  let pRows = [];
  try { pRows = _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length); } catch (e) {}
  pRows.forEach(r => { const ref = _npStr_(r[10]).split('|'); if (ref[0] === 'AUTO' && ref[1] && (!start || ref[1] < start)) start = ref[1]; });
  const since = start || Utilities.formatDate(new Date(Date.now() - 21 * 86400000), tz, 'yyyy-MM-dd');
  try {
    pRows.forEach(r => {
      const raw = _npStr_(r[10]), ref = raw.split('|');
      if (ref[0] === 'FIX' && ref[1] === 'vocab' && ref[2] && _npStr_(r[11]) !== 'Y') {
        const k = _npStr_(r[2]);
        fixed[k] = (fixed[k] || 0) - _npNum_(r[4]);
        return;
      }
      if (ref[0] !== 'AUTO' || !ref[1]) return;
      if (ref[1] < since || _npStr_(r[11]) === 'Y' || (ref[2] !== '단어' && ref[2] !== '단어차감')) return;
      let c = {}; try { c = JSON.parse('{' + (raw.split('|{')[1] || '')) || {}; } catch (e) {}
      const k = _npStr_(r[2]) + '|' + ref[1];
      const L = ledger[k] = ledger[k] || { pts: 0, add: 0, memo: 0, unmemo: 0 };
      L.pts += _npNum_(r[4]);
      if (ref[2] === '단어') { L.add += Number(c.add) || 0; L.memo += Number(c.memo) || 0; } else L.unmemo += Number(c.n) || 0;
    });
  } catch (e) { console.error('vocab audit ledger', e); }

  // 2) 기록 시트: (학생, 단어)별 추가 시각
  const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
  const adds = {};   // id|word → [시각...]
  const actual = {}; // id|day → 기록 시트의 실제 추가·외움 수
  const nameToId = {}; students.forEach(m => { if (m.name && !nameToId[m.name]) nameToId[m.name] = m.id; });
  try {
    const log = _vocabLogSheet_(ss);
    const last = log.sheet.getLastRow();
    if (last > 1) {
      log.sheet.getRange(2, 1, last - 1, log.idCol).getValues().forEach(r => {
        const type = String(r[4] || '').trim();
        if (type !== 'add' && type !== 'memorize') return;
        const id = String(r[log.idCol - 1] || '').trim() || nameToId[String(r[1] || '').trim()] || '';
        const w = String(r[2] || '').trim().toLowerCase();
        if (!id || !w) return;
        const dkey = id + '|' + day(r[0]);
        if (day(r[0]) >= since) {
          const A = actual[dkey] = actual[dkey] || { add: 0, memo: 0, words: {} };
          if (type === 'add') { A.add++; A.words[w] = (A.words[w] || 0) + 1; } else A.memo++;
        }
        if (type !== 'add') return;
        (adds[id + '|' + w] = adds[id + '|' + w] || []).push(r[0]);
      });
    }
  } catch (e) { console.error('dup log', e); }

  // 3) 학생 단어장 시트 훑기
  const sheetsById = {};
  ss.getSheets().forEach(sh => {
    const m = sh.getName().match(/^(.+?)\((.*)\)$/);
    if (m && byId[m[1].trim()]) (sheetsById[m[1].trim()] = sheetsById[m[1].trim()] || []).push(sh);
  });
  const out = [], multi = [];
  Object.keys(sheetsById).forEach(id => {
    const list = sheetsById[id], mem = byId[id];
    if (list.length > 1) multi.push({ id: id, name: mem.name, sheets: list.map(sh => ({ name: sh.getName(), words: Math.max(0, sh.getLastRow() - 1) })) });
    const dup = [];
    let dupRows = 0, extraPts = 0;
    list.forEach(sh => {
      const last = sh.getLastRow();
      if (last < 2) return;
      const groups = {};
      sh.getRange(2, 1, last - 1, 2).getValues().forEach((r, i) => {
        const w = String(r[0] || '').trim().toLowerCase();
        if (!w) return;
        (groups[w] = groups[w] || []).push({ row: i + 2, meaning: String(r[1] || '').trim() });
      });
      Object.keys(groups).forEach(w => {
        const g = groups[w];
        if (g.length < 2) return;
        const times = (adds[id + '|' + w] || []).slice().sort((a, b) => new Date(a) - new Date(b));
        const extra = start ? times.slice(1).filter(t => day(t) >= start).length : 0;
        dup.push({ word: w, count: g.length, sheet: sh.getName(), rows: g.map(x => x.row), meanings: g.map(x => x.meaning),
                   adds: times.map(stamp), extraPts: extra });
        dupRows += g.length - 1; extraPts += extra;
      });
    });
    if (dup.length) {
      dup.sort((a, b) => b.extraPts - a.extraPts || b.count - a.count || (a.word < b.word ? -1 : 1));
      out.push({ id: id, name: mem.name, role: mem.role, dupWords: dup.length, dupRows: dupRows, extraPts: extraPts, words: dup });
    }
  });
  out.sort((a, b) => b.extraPts - a.extraPts || b.dupRows - a.dupRows);

  // 4) 날짜별 비교: 포인트에 적힌 '단어 추가' 수가 실제 기록보다 많으면 이상
  const daily = Object.keys(ledger).map(k => {
    const [id, d] = k.split('|'), L = ledger[k], A = actual[k] || { add: 0, memo: 0, words: {} };
    const mem = byId[id] || { name: id };
    const repeat = Object.keys(A.words).filter(w => A.words[w] > 1).length;
    const repeatAdds = Object.keys(A.words).reduce((n, w) => n + Math.max(0, A.words[w] - 1), 0);
    // 정상 포인트 = (실제 새 단어 수) + (실제 외움 수, 적립된 만큼까지) − 외움 해제
    const legit = Math.min(L.add, A.add - repeatAdds) + Math.min(L.memo, A.memo) - L.unmemo;
    const excess = Math.max(0, L.pts - legit);   // 이 날 더 받은 양(주간 한도로 덜 받은 만큼은 빼고 계산)
    return { id: id, name: mem.name, day: d, pts: L.pts, add: L.add, memo: L.memo, unmemo: L.unmemo,
             logAdd: A.add, logMemo: A.memo, repeatWords: repeat, repeatAdds: repeatAdds,
             overAdd: Math.max(0, L.add - (A.add - repeatAdds)), overMemo: Math.max(0, L.memo - A.memo),
             legit: legit, excess: excess };
  }).sort((a, b) => b.excess - a.excess || b.pts - a.pts || (a.day < b.day ? 1 : -1));
  // 학생별 차감할 양: 날짜를 모두 더해서 계산(자정 무렵 처리가 다음 날로 넘어가도 맞도록)
  const by = {};
  daily.forEach(r => {
    const e = by[r.id] = by[r.id] || { id: r.id, name: r.name, pts: 0, legit: 0, days: [] };
    e.pts += r.pts; e.legit += r.legit;
    if (r.excess > 0) e.days.push(r.day.slice(5).replace('-', '/') + ' +' + r.excess);
  });
  const deduct = Object.keys(by).map(id => {
    const e = by[id], over = Math.max(0, e.pts - e.legit), done = fixed[id] || 0;
    return { id: id, name: e.name, over: over, fixed: done, total: Math.max(0, over - done), days: e.days };
  }).filter(e => e.total > 0 || e.fixed > 0).sort((a, b) => b.total - a.total);

  return { start: start, since: since, daily: daily, deduct: deduct, checkedStudents: Object.keys(sheetsById).length, students: out, multiSheets: multi,
           totalExtra: out.reduce((a, s) => a + s.extraPts, 0), totalRows: out.reduce((a, s) => a + s.dupRows, 0) };
}

// [관리자] 단어 포인트 중복 적립분 차감. 서버에서 다시 계산해서, 고른 학생의 '아직 정정 안 한 초과분'만 뺍니다.
// 잔액(교환 신청 중인 양 제외)보다 많이 빼지는 않습니다. 날짜별로 'FIX|vocab|날짜' 기록을 남겨 두 번 빠지지 않습니다.
function adminDeductVocabExcess(auth, studentIds, notify) {
  const me = _requireManager_(auth);
  const ids = _arr(studentIds).map(x => String(x).trim()).filter(Boolean);
  if (!ids.length) throw new Error('학생을 선택하십시오.');
  const audit = adminCheckVocabDuplicates(auth);
  const plan = (audit.deduct || []).filter(e => e.total > 0 && ids.indexOf(e.id) >= 0);
  if (!plan.length) return { ok: true, results: [], message: '차감할 초과 포인트가 없습니다.' };
  return _withLock_(function () {
    const st = _pointState_();
    const now = _nowIso();
    const ledgerRows = [], noticeRows = [], results = [];
    plan.forEach(e => {
      const stu = _npStudent_(me.members, e.id);
      const avail = Math.max(0, (st.balances[e.id] || 0) - (st.pending[e.id] || 0));
      const done = Math.min(e.total, avail);
      const bal = (st.balances[e.id] || 0) - done;
      if (done > 0) ledgerRows.push([_npId_('P'), now, e.id, stu.name, -done, bal, '차감',
        '단어 포인트 중복 적립 정정' + (e.days.length ? ' (' + e.days.slice(0, 5).join(', ') + ')' : ''), me.id, me.name, 'FIX|vocab|' + _ptsDay_(), '']);
      results.push({ id: e.id, name: stu.name, want: e.total, done: done, short: e.total - done, balance: bal });
      if (done && notify !== false) noticeRows.push(_personalNoticeRow_(me, e.id, '단어 포인트 정정 ' + _fmtPt_(-done),
        '오류로 단어 포인트가 중복 적립된 부분을 정정했습니다.\n정정: ' + _fmtPt_(-done) + '\n현재 잔액: ' + bal + 'pt'));
    });
    if (ledgerRows.length) _npAppend_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), ledgerRows);
    if (noticeRows.length) _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS), noticeRows);
    return { ok: true, results: results };
  });
}

// [관리자] 학생 한 명의 단어 포인트 진단: 주간 한도, 처리 대기 중인 기록, 최근 7일 추가한 단어 중 포인트 기록이 없는 단어
function adminDiagnoseVocabPoints(auth, who) {
  const me = _requireManager_(auth);
  const q = String(who || '').trim();
  const stu = me.members.find(m => m.role !== 'manager' && (m.id === q || m.name === q));
  if (!stu) throw new Error('학생을 찾을 수 없습니다: ' + q);
  const sid = stu.id, tz = _ptsTz_();
  const week = _ptsWeekStart_(), since7 = _ptsDay_(new Date(Date.now() - 7 * 86400000));
  // 주간 한도 사용량 + 최근 단어 포인트 내역
  let earned = 0; const recent = [];
  _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length).forEach(r => {
    if (_npStr_(r[2]) !== sid || _npStr_(r[11]) === 'Y') return;
    const ref = _npStr_(r[10]).split('|');
    if (ref[0] === 'AUTO' && ref[1] >= week && PTS_CAPPED[ref[2]] && _npStr_(r[6]) === '자동') earned += _npNum_(r[4]);
    if (ref[0] === 'FIX' && ref[1] === 'vocab' && _npStr_(r[1]).slice(0, 10) >= week) earned += _npNum_(r[4]);
    earned += _wqCapNet_(r, week);
    if ((ref[0] === 'AUTO' && (ref[2] === '단어' || ref[2] === '단어차감') && ref[1] >= since7) || (ref[0] === 'FIX' && ref[1] === 'vocab'))
      recent.push({ time: _npStr_(r[1]), delta: _npNum_(r[4]), reason: _npStr_(r[7]) });
  });
  // 아직 처리 안 된 대기 기록
  const qsh = _ptsSheet_(PTS_QUEUE_SHEET, ['시각', '학생ID', '종류', '데이터']);
  const ql = qsh.getLastRow();
  const queued = ql > 1 ? qsh.getRange(2, 1, ql - 1, 3).getValues().filter(r => String(r[1]).trim() === sid).map(r => ({ time: _npStr_(r[0]), kind: _npStr_(r[2]) })) : [];
  // 포인트 상태에 있는 단어
  const wsh = _ptsSheet_(PTS_W_SHEET, ['학생ID', '단어', '등록시각', '암기인정']);
  const known = {};
  _npRows_(wsh, 4).forEach(r => { if (_npStr_(r[0]) === sid) known[_npStr_(r[1]).toLowerCase().trim()] = _npStr_(r[2]) || '(등록 전 단어)'; });
  // 최근 7일 '기록' 시트의 단어 추가
  const added = [];
  try {
    const log = _vocabLogSheet_(SpreadsheetApp.openById(VOCAB_SHEET_ID));
    const last = log.sheet.getLastRow();
    if (last > 1) log.sheet.getRange(2, 1, last - 1, log.idCol).getValues().forEach(r => {
      if (String(r[4] || '').trim() !== 'add') return;
      const id = String(r[log.idCol - 1] || '').trim() || (String(r[1] || '').trim() === stu.name ? sid : '');
      if (id !== sid) return;
      const day = r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd HH:mm') : String(r[0] || '');
      if (day.slice(0, 10) < since7) return;
      const w = String(r[2] || '').trim().toLowerCase();
      added.push({ time: day, word: w, credited: known[w] || '' });
    });
  } catch (e) { console.error('diag log', e); }
  const missing = added.filter(a => !a.credited && !queued.length);
  let lastError = '';
  try { lastError = PropertiesService.getScriptProperties().getProperty('PTS_LAST_ERROR') || ''; } catch (e) {}
  const totalQueued = Math.max(0, ql - 1);
  return { lastError: lastError, totalQueued: totalQueued, id: sid, name: stu.name, week: week, cap: POINT_WEEKLY_CAP, earned: earned, left: Math.max(0, POINT_WEEKLY_CAP - earned),
           queued: queued, recent: recent.slice(-20).reverse(), added: added.reverse(), missing: missing.length, autoOn: POINT_AUTO_ON };
}

// [속도] 화면이 서버를 깨워 두려고 보내는 요청. 화면이 답을 기다리지 않으므로,
// 한 시간에 한 번 지난 시간의 속도 요약을 시트에 옮겨 적는 일도 여기서 합니다(적을 것이 없으면 바로 답함).
function ping() { _perfSave_(); return 1; }

/* ===================== 단어장: 사진에서 글자 읽기 =====================
 * 학생이 교재 사진을 올리면 구글 드라이브 글자 인식(OCR)으로 글자를 읽어 돌려줍니다.
 * 화면은 그 글을 지문처럼 보여 주고, 학생이 단어를 드래그하면 단어 카드로 저장합니다.
 * 처음 한 번: Apps Script 편집기 왼쪽 [서비스 ＋] → Drive API 추가 → 편집기에서 ocrCheck 실행(권한 허용).
 * 사진은 이 스크립트 주인의 드라이브에 잠깐 문서로 만들었다가 글자를 읽은 뒤 바로 지웁니다.
 */
const OCR_DAILY_MAX = 40;              // 한 사람이 하루에 읽을 수 있는 사진 수
const OCR_MAX_BYTES = 6 * 1024 * 1024; // 사진 한 장 최대 크기(화면에서 줄여서 보냄)

function ocrImage(user, b64, mime) {
  const id = String(_npUserId_(user) || '').toLowerCase();
  if (!id) throw new Error('로그인 정보가 없습니다.');
  if (typeof Drive === 'undefined' || !Drive.Files) throw new Error('서버에 사진 글자 인식(Drive API)이 아직 켜지지 않았습니다. 선생님께 알려 주세요.');
  mime = String(mime || 'image/jpeg').toLowerCase();
  if (!/^image\/(jpeg|png|webp|gif|bmp)$/.test(mime)) throw new Error('사진 파일(jpg·png)만 읽을 수 있습니다.');
  const s = String(b64 || '').replace(/^data:[^,]*,/, '');
  if (!s) throw new Error('사진이 비어 있습니다.');
  if (s.length * 0.75 > OCR_MAX_BYTES) throw new Error('사진이 너무 큽니다. 다시 찍어 주세요.');

  // 하루 횟수 제한 (한국 시간 기준 날짜)
  const cache = CacheService.getScriptCache();
  const key = 'K2_OCR_' + id + '_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd');
  const used = Number(cache.get(key) || 0);
  if (used >= OCR_DAILY_MAX) throw new Error('오늘은 사진을 ' + OCR_DAILY_MAX + '장까지 읽을 수 있어요. 내일 다시 해 주세요.');
  cache.put(key, String(used + 1), 6 * 3600);

  const blob = Utilities.newBlob(Utilities.base64Decode(s), mime, 'k2-ocr');
  const name = 'k2-ocr-' + id + '-' + Date.now();
  let fileId = '';
  try {
    if (typeof Drive.Files.create === 'function') {
      // Drive API v3
      fileId = Drive.Files.create({ name: name, mimeType: MimeType.GOOGLE_DOCS }, blob, { ocrLanguage: 'en', fields: 'id' }).id;
    } else {
      // Drive API v2
      fileId = Drive.Files.insert({ title: name, mimeType: mime }, blob, { ocr: true, ocrLanguage: 'en' }).id;
    }
    const text = DocumentApp.openById(fileId).getBody().getText();
    return { text: _ocrClean_(text), left: OCR_DAILY_MAX - used - 1 };
  } finally {
    if (fileId) {
      try { Drive.Files.remove(fileId); }
      catch (e) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e2) {} }
    }
  }
}

// 글자 인식 결과 정리: 줄 끝 공백, 빈 줄 여러 개, 줄 끝 하이픈으로 끊긴 단어(exam-\nple) 잇기
function _ocrClean_(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\u00a0]+\n/g, '\n')
    .replace(/([A-Za-z])-\n([a-z])/g, '$1$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 20000);
}

// 편집기에서 한 번 실행: Drive API가 켜졌는지 확인하고 드라이브·문서 권한을 허용합니다.
function ocrCheck() {
  const out = [];
  if (typeof Drive === 'undefined' || !Drive.Files) {
    out.push('❌ Drive API가 꺼져 있어요: 편집기 왼쪽 [서비스 ＋] → Drive API → 추가');
  } else {
    out.push('✅ Drive API 켜짐 (' + (typeof Drive.Files.create === 'function' ? 'v3' : 'v2') + ')');
    const doc = DocumentApp.create('k2-ocr-check');
    const docId = doc.getId();
    try { Drive.Files.remove(docId); } catch (e) { DriveApp.getFileById(docId).setTrashed(true); }
    out.push('✅ 드라이브·문서 권한 허용됨');
  }
  Logger.log(out.join('\n'));
  return out.join('\n');
}

function doPost(e) {
  _VIA_POST_ = true;
  _PERF_T0_ = Date.now();
  try {
    const body = JSON.parse(e.postData.contents);
    const funcName = String(body.func || '');
    const args = Array.isArray(body.args) ? body.args : [];

    // 허용 목록에 있는 전역 함수만 실행
    if (!PUBLIC_API_.has(funcName) || typeof this[funcName] !== 'function') {
      return ContentService.createTextOutput(JSON.stringify({
        ok: false,
        error: '허용되지 않은 함수입니다: ' + funcName
      })).setMimeType(ContentService.MimeType.JSON);
    }

    if (ADMIN_API_.has(funcName)) _REQ_MGR_ = _requireManager_(body.auth);
    else if (STUDENT_API_[funcName] || LOGIN_API_.has(funcName)) {
      // 학생 기능: 로그인 토큰 확인. 학생은 자기 ID의 정보만, 관리자는 모든 학생의 정보를 다룰 수 있습니다.
      const who = _verifyAuth_(body.auth);
      if (!who) throw new Error(STUDENT_AUTH_ERR);
      if (who.role === 'student' && STUDENT_API_[funcName]) {
        const target = _npUserId_(STUDENT_API_[funcName](args)).toLowerCase();
        if (target !== who.id.toLowerCase()) throw new Error('다른 학생의 정보에는 접근할 수 없습니다.');
      }
    }

    _PERF_FUNC_ = funcName;
    const result = this[funcName].apply(this, args);
    _perfLog_(funcName, Date.now() - _PERF_T0_, true);
    _perfFlush_();
    _pushFlush_();   // 이번 요청에서 생긴 알림(과제·공지·포인트)을 휴대폰으로 보냄
    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      data: result
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    if (_PERF_FUNC_) _perfLog_(_PERF_FUNC_, Date.now() - _PERF_T0_, false);
    _perfFlush_();
    _pushFlush_();
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: String(err && err.message ? err.message : err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**************************************
 * 1) 단어장(Vocab) 영역
 **************************************/
const VOCAB_SHEET_ID = '1dFZ--yjQfebd-0F8IYFH6Xysnv2PXW0DChd1E0x3mLI';

function _getVocabCacheKey(user) {
  return 'VOCAB_LIST_v1_' + (user.id || user.name || 'unknown'); 
}

// 학생 단어장 시트를 고친 뒤에는 꼭 부릅니다(단어장 · 선생님 단어장조회의 단어 수 기억을 버림).
function _invalidateVocabCache(user) {
  const cache = CacheService.getScriptCache();
  cache.remove(_getVocabCacheKey(user));
  const id = (user && typeof user === 'object') ? String(user.id || '').trim() : '';
  if (!id) return;
  try { SpreadsheetApp.flush(); } catch (e) {}   // 시트에 적힌 뒤에 버전을 바꿔야, 그 사이 읽은 옛 값이 남지 않습니다
  try { cache.put('VCNT_VER_' + id, Utilities.getUuid(), 21600); } catch (e) {}
}

function getVocabulary(user) {
  // 1. 캐시 확인
  const cache = CacheService.getScriptCache();
  const cacheKey = _getVocabCacheKey(user);
  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {}
  }

  // 2. 캐시에 없으면 기존 로직 실행
  const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
  const sheetName = _makeSheetName(user);
  if (!sheetName) return { error: '잘못된 회원 정보입니다.' };

  const sheet = _vocabSheet_(ss, user);
  if (!sheet) {
    return { error: '아직 단어장이 생성되지 않았습니다. 단어를 추가하면 생성됩니다.' };
  }

  const data = sheet.getDataRange().getValues();
  const headers = data[0] || [];
  const memoColIndex = headers.indexOf('외움');
  data.shift();
  
  const result = data.map((row, i) => ({
    number: i + 1,
    word: row[0],
    meaning: row[1],
    memorized: memoColIndex !== -1 && row.length > memoColIndex && row[memoColIndex] === 'O'
  }));

  // 3. 결과 캐시에 저장 (10분간 유지)
  try {
    cache.put(cacheKey, JSON.stringify(result), 600);
  } catch (e) {}

  return result;
}

function addWordToFormAndSheet(user, word, meaning, opts) {
  // [중복 저장 방지] 같은 학생의 저장 요청이 겹치거나(여러 기기·재전송), 저장 직후 오류가 나도
  // 단어가 두 번 들어가지 않도록 '확인 → 추가'를 잠금 안에서 한 번에 처리합니다.
  // 같은 단어를 다시 보내면 항상 '이미 있음/뜻 추가'로 끝나므로 다시 보내도 안전합니다.
  try {
    opts = opts || {};
    word = String(word || '').trim().toLowerCase();
    meaning = String(meaning || '').split(',').map(m => m.trim()).filter(Boolean).join(', ');
    if (!word || !meaning) return '오류: 단어와 뜻을 모두 입력해 주십시오.';

    const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const sheetName = _makeSheetName(user);
    if (!sheetName) return '오류: 사용자 정보 없음';

    const result = _withKeyLock_('VOCAB_' + String((typeof user === 'object' ? user.id : user) || '').trim().toLowerCase(), () => {
      let sheet = _vocabSheet_(ss, user);
      if (!sheet) {
        // 5번째 위치(인덱스 4)에 시트 생성. 기존 시트가 4개 이하라면 맨 끝에 생성.
        const targetIndex = Math.min(4, ss.getNumSheets());
        sheet = ss.insertSheet(sheetName, targetIndex);
        sheet.appendRow(['단어', '뜻', '외움']);
      }
      const last = sheet.getLastRow();
      const data = last > 1 ? sheet.getRange(2, 1, last - 1, 2).getValues() : [];
      for (let i = 0; i < data.length; i++) {
        if (String(data[i][0] || '').trim().toLowerCase() !== word) continue;
        const existingMeanings = String(data[i][1] || '').split(',').map(m => m.trim()).filter(Boolean);
        const lower = existingMeanings.map(m => m.toLowerCase());
        const newMeaningsOnly = meaning.split(',').map(m => m.trim()).filter(m => m && lower.indexOf(m.toLowerCase()) < 0);
        if (!newMeaningsOnly.length) return { msg: '⚠️ 이미 존재하는 단어/뜻입니다.' };
        sheet.getRange(i + 2, 2).setValue(existingMeanings.concat(newMeaningsOnly).join(', '));
        SpreadsheetApp.flush();
        return { msg: '⚠️ 기존 단어에 새로운 뜻을 추가했습니다.' };
      }
      sheet.appendRow([word, meaning]);
      SpreadsheetApp.flush();   // 잠금을 풀기 전에 시트에 확실히 기록 → 다음 요청이 바로 봄
      return { msg: '✅ 저장 완료', added: true };
    }, 15000);

    // 아래는 저장이 끝난 뒤의 부가 작업. 여기서 문제가 생겨도 '저장 실패'로 알리지 않습니다.
    try { _invalidateVocabCache(user); } catch (e) {}
    if (result.added) {
      try { _appendVocabLog_(user, word, meaning, 'add'); } catch (e) {}
      try { _ptsEnqueue_((typeof user === 'object') ? user.id : user, 'vocab_add', { word: word }); } catch (e) {}
    }
    return result.msg;
  } catch (e) {
    return '오류 발생: ' + String(e);
  }
}

function getTypoCorrections() {
  const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
  const sheet = ss.getSheetByName('오타정정');
  if (!sheet) return {};

  const data = sheet.getDataRange().getValues();
  const typoMap = {};
  for (let i = 1; i < data.length; i++) {
    const typo = data[i][0]?.toString().trim().toLowerCase();
    const correct = data[i][1]?.toString().trim();
    if (typo && correct) typoMap[typo] = correct;
  }
  return typoMap;
}

// 단어장 검색 칸에 한글 뜻을 쳤을 때: 그 뜻의 영어 단어 추천 (구글 번역, 6시간 보관)
// 학원 사전(dict-ko.json)에서 찾은 단어는 화면에서 따로 붙이므로 여기서는 번역 결과만 돌려줍니다.
function suggestEnglishWords(ko) {
  const q = String(ko || '').trim().slice(0, 40);
  if (!q || !/[ㄱ-ㅎ가-힣]/.test(q)) return [];
  const cache = CacheService.getScriptCache();
  const key = 'k2en:' + Utilities.base64EncodeWebSafe(Utilities.newBlob(q).getBytes()).slice(0, 200);
  const hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const out = [];
  const push = t => String(t || '').split(/[,;\/]|\bor\b/).forEach(x => {
    const w = x.replace(/^\s*(to|a|an|the)\s+/i, '').replace(/[.!?"']/g, '').trim().toLowerCase();
    if (w && /^[a-z][a-z' -]{0,40}$/.test(w) && w.split(' ').length <= 4 && out.indexOf(w) < 0) out.push(w);
  });
  let failed = false;
  try { push(LanguageApp.translate(q, 'ko', 'en')); } catch (e) { failed = true; }
  // 번역이 비었을 때만, '~하다'를 붙여 동사 모양으로 한 번 더 시도합니다(명사에 엉뚱한 동사가 섞이지 않게).
  if (!out.length && q.length <= 4 && !/다$/.test(q)) { try { push(LanguageApp.translate(q + '하다', 'ko', 'en')); } catch (e) { failed = true; } }
  const res = out.slice(0, 4);
  // 번역이 실패(한도 초과 등)해서 빈 결과면 저장하지 않습니다. 저장하면 6시간 동안 추천이 안 나옵니다.
  if (res.length || !failed) { try { cache.put(key, JSON.stringify(res), 21600); } catch (e) {} }
  return res;
}

function getWordTranslation(word) {
  if (!word) return '';
  try {
    // 네이버 영한사전 자동완성 API 활용
    const url = 'https://ac.dict.naver.com/enendict/ac?st=11001&r_lt=11001&q=' + encodeURIComponent(word.toLowerCase());
    const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    
    if (response.getResponseCode() === 200) {
      const json = JSON.parse(response.getContentText());
      let rawMeanings = [];
      
      if (json.items && json.items[0] && Array.isArray(json.items[0])) {
        // 검색어와 일치하는 항목 찾기
        for (let i = 0; i < json.items[0].length; i++) {
          const entry = json.items[0][i];
          if (entry && entry[0] && String(entry[0]).toLowerCase() === word.toLowerCase()) {
            if (Array.isArray(entry[1])) {
              rawMeanings = entry[1];
              break;
            }
          }
        }
        // 정확히 일치하는 단어가 없다면 가장 첫 번째 결과 활용
        if (rawMeanings.length === 0 && json.items[0][0] && Array.isArray(json.items[0][0][1])) {
          rawMeanings = json.items[0][0][1];
        }
      }
      
      if (rawMeanings.length > 0) {
        let meanings = [];
        rawMeanings.forEach(item => {
          // 네이버 API 내부 배열 구조에 맞춰 뜻 문자열 추출
          let text = Array.isArray(item) ? String(item[0] || '') : String(item || '');
          // 괄호 및 부가 설명 제거
          text = text.replace(/\(.*?\)/g, '').trim();
          if (text) {
            text.split(/[,/]|(?:\d+\.)/).forEach(sub => {
              let cleanSub = sub.trim();
              if (cleanSub) meanings.push(cleanSub);
            });
          }
        });
        
        // 중복 제거 및 최대 6개 추출
        meanings = [...new Set(meanings)].slice(0, 6);
        if (meanings.length > 0) return meanings.join(', ');
      }
    }
    
    // 네이버 사전에 결과가 없거나 통신 실패 시 구글 기본 번역기로 우회
    return LanguageApp.translate(word, 'en', 'ko');
  } catch(e) {
    try {
      return LanguageApp.translate(word, 'en', 'ko');
    } catch(fallbackErr) {
      return '';
    }
  }
}

function setWordMemorized(user, word, memorized) {
  // 학생 본인 시트의 한 행만 수정하므로 전체 잠금을 쓰지 않습니다(다른 학생 대기 방지).
  try {
    const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const sheet = _vocabSheet_(ss, user);
    if (!sheet) return;

    const data = sheet.getDataRange().getValues();
    const header = data[0] || [];
    let memoColIndex = header.indexOf('외움');
    if (memoColIndex === -1) {
      memoColIndex = header.length;
      sheet.getRange(1, memoColIndex + 1).setValue('외움');
    }

    const tf = sheet.getRange("A:A").createTextFinder(String(word || '')).matchCase(false).matchEntireCell(true).findNext();
    if (tf) {
        sheet.getRange(tf.getRow(), memoColIndex + 1).setValue(memorized ? 'O' : '');
        if (memorized) {
          const rowVals = sheet.getRange(tf.getRow(), 1, 1, 2).getValues()[0];
          _appendVocabLog_(user, rowVals[0], rowVals[1], 'memorize');
        }
        _invalidateVocabCache(user);
    }
  } catch (e) {
    console.error(e);
  }
}

// 여러 단어의 외움 표시를 한 번에 바꿉니다. (단어 시험 결과 반영용)
// 시트를 한 번 읽고 '외움' 열만 한 번에 다시 씁니다. 외움으로 바꾼 단어는 '기록' 시트에도 남깁니다.
function setWordsMemorized(user, words, memorized) {
  const list = (Array.isArray(words) ? words : []).map(w => String(w || '').trim()).filter(Boolean);
  if (!list.length) return { success: true, count: 0 };
  try {
    const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const sheet = _vocabSheet_(ss, user);
    if (!sheet) return { success: false, error: '단어장 시트가 없습니다.' };
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return { success: true, count: 0 };
    const header = data[0] || [];
    let memoCol = header.indexOf('외움');
    if (memoCol === -1) {
      memoCol = header.length;
      sheet.getRange(1, memoCol + 1).setValue('외움');
    }
    const want = new Set(list.map(w => w.toLowerCase()));
    const mark = memorized ? 'O' : '';
    const col = [];
    const logs = [];
    let changed = 0;
    const changedWords = [];
    for (let i = 1; i < data.length; i++) {
      const cur = memoCol < data[i].length ? data[i][memoCol] : '';
      const w = String(data[i][0] || '').trim();
      if (w && want.has(w.toLowerCase()) && String(cur) !== mark) {
        col.push([mark]);
        changed++;
        changedWords.push(w);
        if (memorized) logs.push([new Date(), (typeof user === 'object') ? (user.name || '') : String(user || ''), w, String(data[i][1] || ''), 'memorize']);
      } else {
        col.push([cur]);
      }
    }
    if (changed) {
      sheet.getRange(2, memoCol + 1, col.length, 1).setValues(col);
      _invalidateVocabCache(user);
      if (logs.length) _vocabLogAppend_(ss, user, logs);
      // 자동 포인트: 시험으로 외움(+1, 등록 24시간 뒤) / 외움 해제(-1)
      _ptsEnqueue_((typeof user === 'object') ? user.id : user, memorized ? 'memo' : 'unmemo', { words: changedWords });
    }
    return { success: true, count: changed };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

function getDailyLogs(studentObjOrName, sinceDate) {
  // [속도] 학생 단어장·선생님 단어장조회가 열 때마다 부릅니다. 그 학생의 기록이 바뀌지 않았으면 기억한 결과를 씁니다.
  // (_vocabLogAppend_가 학생별 버전을, 학생 기록 삭제가 전체 버전을 바꿉니다)
  const cid = (studentObjOrName && typeof studentObjOrName === 'object') ? String(studentObjOrName.id || '').trim() : '';
  let ckey = '';
  if (cid) {
    ckey = 'DLOG_' + cid + '_' + String(sinceDate || '').trim() + '_' + _cacheVer_('VLOG_VER') + '_' + _cacheVer_('VLOG_VER_' + cid);
    if (ckey.length < 240) {
      try { const hit = CacheService.getScriptCache().get(ckey); if (hit) return JSON.parse(hit); } catch (e) {}
    } else ckey = '';
  }
  const logs = _getDailyLogsRaw_(studentObjOrName, sinceDate);
  if (ckey) { try { const js = JSON.stringify(logs); if (js.length < 95000) CacheService.getScriptCache().put(ckey, js, 21600); } catch (e) {} }
  return logs;
}
function _getDailyLogsRaw_(studentObjOrName, sinceDate) {
  const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
  const formSheet = ss.getSheetByName('기록');
  if (!formSheet) return [];
  const lastRow = formSheet.getLastRow(), lastCol = formSheet.getLastColumn();
  if (lastRow <= 1 || lastCol < 1) return [];

  const headers = formSheet.getRange(1, 1, 1, lastCol).getValues()[0] || [];
  const timestampIdx = headers.indexOf('타임스탬프');
  const nameIdx = headers.indexOf('이름');
  const wordIdx = headers.indexOf('단어');
  const meaningIdx = headers.indexOf('뜻');
  const typeIdx = headers.indexOf('기록유형');

  const isObj = !!studentObjOrName && typeof studentObjOrName === 'object';
  const targetName = isObj ? String(studentObjOrName.name || '').trim() : String(studentObjOrName || '').trim();
  const targetId = isObj ? String(studentObjOrName.id || '').trim() : '';
  const idIdx = headers.map(h => String(h || '').trim()).indexOf(VOCAB_LOG_ID_HEADER);
  const tz = Session.getScriptTimeZone();
  if (!targetName || nameIdx === -1) return [];
  const since = String(sinceDate || '').trim(); // 'yyyy-MM-dd' (선택) — 이 날짜 이후 기록만 반환

  // 시트 전체 대신 이름 열에서 해당 학생 행만 찾아 읽습니다.
  // 같은 이름의 행을 찾은 뒤, 'ID가 같은 행' 또는 'ID가 비어 있는 예전 행'만 남깁니다.
  const rowNumbers = _findRowNumbers_(formSheet, nameIdx + 1, targetName, true);
  const useId = idIdx !== -1 && !!targetId;
  if (useId) {
    // 이름을 바꾼 학생의 새 기록(ID는 같고 이름이 다른 행)도 포함
    const seen = new Set(rowNumbers);
    _findRowNumbers_(formSheet, idIdx + 1, targetId, true).forEach(n => { if (!seen.has(n)) { seen.add(n); rowNumbers.push(n); } });
    rowNumbers.sort((a, b) => a - b);
  }
  const data = _readRowNumbers_(formSheet, rowNumbers, lastCol).map(item => item.values);

  const logs = [];
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const name = String(row[nameIdx] || '').trim();
    if (useId) {
      const rowId = String(row[idIdx] == null ? '' : row[idIdx]).trim();
      if (rowId ? rowId !== targetId : name !== targetName) continue;
    } else if (name !== targetName) continue;

    const timestamp = row[timestampIdx];
    const date = (timestamp instanceof Date) ? Utilities.formatDate(timestamp, tz, 'yyyy-MM-dd') : String(timestamp || '').substring(0, 10);
    if (since && date < since) continue;

    logs.push({
      date: date,
      name: name,
      word: wordIdx !== -1 ? String(row[wordIdx] || '') : '',
      meaning: meaningIdx !== -1 ? String(row[meaningIdx] || '') : '',
      action: typeIdx !== -1 ? String(row[typeIdx] || '').trim() : 'add'
    });
  }
  return logs;
}

// 단어 시험 기록: 시험(카드 넘기기 포함)을 마칠 때마다 '기록' 시트에 한 줄을 남깁니다.
//   단어 칸 = 틀린(몰라요) 단어들을 | 로 이어 붙임, 뜻 칸 = "맞힌수/문제수 방식", 기록유형 = test
// 학생 단어장의 연속 공부 일수 · '다시 볼 단어' · 선생님 화면의 마지막 활동에 쓰입니다.
function logVocabTest(user, info) {
  try {
    if (!user || typeof user !== 'object' || !user.id) return { ok: false, msg: '로그인이 필요합니다.' };
    info = info || {};
    const total = Math.max(0, Math.min(500, parseInt(info.total, 10) || 0));
    if (!total) return { ok: false, msg: '푼 문제가 없습니다.' };
    const correct = Math.max(0, Math.min(total, parseInt(info.correct, 10) || 0));
    const mode = ['choice', 'write', 'card'].indexOf(String(info.mode)) !== -1 ? String(info.mode) : 'choice';
    let wrong = (Array.isArray(info.wrong) ? info.wrong : []).map(w => String(w || '').trim().replace(/\|/g, ' ').slice(0, 60))
      .filter(Boolean).slice(0, 100).join('|').slice(0, 3000);
    if (/^[=+\-@]/.test(wrong)) wrong = "'" + wrong;   // 시트가 수식으로 읽지 않도록
    const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const name = String(user.name || '').trim();
    _withLock_(() => _vocabLogAppend_(ss, user, [[new Date(), name, wrong, correct + '/' + total + ' ' + mode, 'test']]));
    return { ok: true };
  } catch (e) {
    return { ok: false, msg: String(e && e.message || e) };
  }
}

// [선생님] 단어장조회 왼쪽 학생 목록용 요약: 학생마다 단어 수 · 외운 수 · 마지막 활동일 · 최근 7일 추가/외움 수.
// 읽기만 합니다(시트 이름 바꾸기 등 쓰기 없음). 5분 동안 캐시합니다.
// [속도] 단어 수·외운 수는 학생별로 6시간 기억하고, 사이트에서 그 학생 단어장이 바뀌면(_invalidateVocabCache) 그 학생만 다시 읽습니다.
// (예전에는 볼 때마다 학생마다 시트를 네 번씩 읽어 10초가 넘었습니다. 단어장 시트를 직접 고친 내용은 최대 6시간 뒤에 반영)
function getVocabOverview(students) {
  _guardDirect_();
  const list = (Array.isArray(students) ? students : []).filter(s => s && s.id).slice(0, 300)
    .map(s => ({ id: String(s.id).trim(), name: String(s.name || '').trim() }));
  const cache = CacheService.getScriptCache();
  const key = 'VOCAB_OV2_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(list)));
  const hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
  const tz = Session.getScriptTimeZone();
  const out = {};
  const counts = _vocabCounts_(ss, list);
  list.forEach(st => {
    const c = counts[st.id] || [0, 0];
    out[st.id] = { words: c[0], memorized: c[1], last: '', add7: 0, memo7: 0, test7: 0, q7: 0, ok7: 0, streak: 0, d7: [] };
  });
  // 기록 시트는 한 번만 읽어 학생별로 모읍니다. (ID가 비어 있는 예전 기록은 이름으로 맞춤)
  const log = ss.getSheetByName(VOCAB_LOG_SHEET);
  if (log && log.getLastRow() > 1) {
    const lastCol = log.getLastColumn();
    const h = log.getRange(1, 1, 1, lastCol).getValues()[0].map(x => String(x || '').trim());
    const ti = h.indexOf('타임스탬프'), ni = h.indexOf('이름'), yi = h.indexOf('기록유형'), ii = h.indexOf(VOCAB_LOG_ID_HEADER), mi = h.indexOf('뜻');
    if (ti !== -1 && ni !== -1) {
      const ids = new Set(list.map(s => s.id));
      const nameToId = new Map();
      list.forEach(s => { if (s.name && !nameToId.has(s.name)) nameToId.set(s.name, s.id); });
      // [속도] 날짜 글자로 바꾸기(formatDate)는 느려서, 같은 15분 안의 시각은 한 번만 바꿉니다.
      const now = Date.now(), days = new Map();
      const dayText = ms => {
        const k = Math.floor(ms / 900000);
        let v = days.get(k);
        if (v === undefined) { v = Utilities.formatDate(new Date(ms), tz, 'yyyy-MM-dd'); days.set(k, v); }
        return v;
      };
      const dayOf = n => dayText(now - n * 86400000);
      const since = dayOf(6);
      const active = {};   // 학생 ID → { 날짜: true } (추가·외움·시험 기록이 있는 날)
      const week = {};     // 학생 ID → { 날짜: {a, m, t} } (최근 7일)
      log.getRange(2, 1, log.getLastRow() - 1, lastCol).getValues().forEach(row => {
        const rid = ii !== -1 ? String(row[ii] == null ? '' : row[ii]).trim() : '';
        const id = rid ? (ids.has(rid) ? rid : '') : (nameToId.get(String(row[ni] || '').trim()) || '');
        if (!id) return;
        const t = row[ti];
        const d = t instanceof Date ? dayText(t.getTime()) : String(t || '').substring(0, 10);
        if (!d) return;
        const r = out[id];
        if (d > r.last) r.last = d;
        (active[id] = active[id] || {})[d] = true;
        if (d >= since) {
          const a = yi !== -1 ? String(row[yi] || '').trim() : 'add';
          const w = (week[id] = week[id] || {});
          const v = (w[d] = w[d] || { a: 0, m: 0, t: 0 });
          if (a === 'add') { r.add7++; v.a++; }
          else if (a === 'memorize') { r.memo7++; v.m++; }
          else if (a === 'test') {
            r.test7++; v.t++;
            const sc = String(mi !== -1 ? row[mi] : '').match(/(\d+)\s*\/\s*(\d+)/);
            if (sc) { r.ok7 += +sc[1]; r.q7 += +sc[2]; }
          }
        }
      });
      // 연속 공부 일수(오늘 안 했으면 어제부터 셈) · 최근 7일 칸 (오래된 날 → 오늘)
      const today = dayOf(0);
      list.forEach(st => {
        const r = out[st.id], act = active[st.id] || {}, w = week[st.id] || {};
        let i = act[today] ? 0 : 1;
        while (act[dayOf(i)] && i < 400) { r.streak++; i++; }
        for (let k = 6; k >= 0; k--) { const v = w[dayOf(k)]; r.d7.push(v ? [v.a, v.m, v.t] : 0); }
      });
    }
  }
  const res = { ok: true, at: Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm'), students: out };
  try { cache.put(key, JSON.stringify(res), 300); } catch (e) {}
  return res;
}

// 학생별 [단어 수, 외운 수]. 기억한 것이 없는 학생의 시트만, 한 명에 한 번씩 읽습니다. → { 학생ID: [단어 수, 외운 수] }
function _vocabCounts_(ss, list) {
  const out = {}, cache = CacheService.getScriptCache();
  const verKey = id => 'VCNT_VER_' + id, cntKey = st => 'VCNT_' + st.id;
  // 버전은 시트를 읽기 '전'에 받습니다. 읽는 사이에 단어장이 바뀌면 기억한 것이 저절로 무효가 됩니다.
  let got = {};
  const made = {}, ver = {};
  try { got = cache.getAll([].concat(...list.map(st => [verKey(st.id), cntKey(st)]))) || {}; } catch (e) { got = {}; }
  list.forEach(st => { const k = verKey(st.id); ver[st.id] = got[k] || made[k] || (made[k] = Utilities.getUuid()); });
  try { if (Object.keys(made).length) cache.putAll(made, 21600); } catch (e) {}
  const need = list.filter(st => {
    try {
      const v = JSON.parse(got[cntKey(st)] || 'null');
      if (v && v.v === ver[st.id] && v.n === st.name) { out[st.id] = v.c; return false; }
    } catch (e) {}
    return true;
  });
  if (!need.length) return out;
  const sheets = ss.getSheets().map(sh => ({ sh: sh, name: sh.getName() }));
  const byName = new Map(sheets.map(x => [x.name, x.sh]));
  const put = {};
  need.forEach(st => {
    let sh = byName.get(st.id + '(' + st.name + ')');
    if (!sh) {   // 이름을 바꾼 학생: "ID(" 로 시작하는 옛 시트 중 가장 긴 것
      const pre = st.id + '(';
      const old = sheets.filter(x => x.name.indexOf(pre) === 0 && x.name.charAt(x.name.length - 1) === ')').map(x => x.sh);
      if (old.length > 1) old.sort((a, b) => b.getLastRow() - a.getLastRow());
      sh = old[0];
    }
    const c = [0, 0];
    if (sh) {
      const data = sh.getDataRange().getValues();
      if (data.length > 1) {
        c[0] = data.length - 1;
        const m = data[0].indexOf('외움');
        if (m !== -1) for (let i = 1; i < data.length; i++) if (data[i][m] === 'O') c[1]++;
      }
    }
    out[st.id] = c;
    put[cntKey(st)] = JSON.stringify({ v: ver[st.id], n: st.name, c: c });
  });
  try { cache.putAll(put, 21600); } catch (e) {}
  return out;
}

// 단어 삭제 (선생님 전용: 단어장조회 화면에서 학생의 단어를 지울 때). user = 대상 학생 {id, name}
function deleteWord(user, word) {
  _guardDirect_();
  try {
    const target = String(word || '').trim();
    if (!target) return { error: '삭제할 단어가 없습니다.' };
    const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const sheet = _vocabSheet_(ss, user);
    if (!sheet) return { error: '단어장을 찾을 수 없습니다.' };
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return { error: '해당 단어를 찾을 수 없습니다.' };
    // 머리줄(1행)은 건드리지 않도록 2행부터 찾습니다.
    const tf = sheet.getRange(2, 1, lastRow - 1, 1).createTextFinder(target).matchCase(false).matchEntireCell(true).findNext();
    if (!tf) return { error: '해당 단어를 찾을 수 없습니다.' };
    sheet.deleteRow(tf.getRow());
    _invalidateVocabCache(user);
    return { success: true };
  } catch (e) {
    return { error: String(e && e.message ? e.message : e) };
  }
}

function editWord(user, oldWord, newWord, newMeaning) {
  // 학생 본인 시트의 한 행만 수정하므로 전체 잠금을 쓰지 않습니다(다른 학생 대기 방지).
  try {
    const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const sheet = _vocabSheet_(ss, user);
    if (!sheet) return {error: '단어장을 찾을 수 없습니다.'};

    const targetWord = String(oldWord||'').toLowerCase();
    const tf = sheet.getRange("A:A").createTextFinder(targetWord).matchCase(false).matchEntireCell(true).findNext();
    if (tf) {
        const row = tf.getRow();
        sheet.getRange(row, 1).setValue(newWord);
        sheet.getRange(row, 2).setValue(newMeaning);
        _invalidateVocabCache(user);
        return {success: true};
    }
    return {error: '해당 단어를 찾을 수 없습니다.'};
  } catch (e) {
    return {error: String(e)};
  }
}

/**************************************
 * 2) 고등영어 문제은행(QBank) 영역
 **************************************/
const QBANK_SHEET_ID = '1Mdwr2g7fVwOcg3KS2Lh76vrKeQYZNTdabslQnThJzmY';
const QBANK_LOG_BOOK_ID = '1BOaNO-vxlMT_8mZziZYdoxH9cc1QRBcrPURX-rZ0tPk';
const QBANK_MASTER_LOG_SHEET = 'StudentLogs';

let SS_CONTENTS, SS_LOG;
function _contentsSS(){ return SS_CONTENTS || (SS_CONTENTS = SpreadsheetApp.openById(QBANK_SHEET_ID)); }
function _logSS(){ return SS_LOG || (SS_LOG = SpreadsheetApp.openById(QBANK_LOG_BOOK_ID)); }

function _S(v){ return (v == null ? '' : String(v)); }
function _arr(x){
  if (Array.isArray(x)) return x.filter(s => String(s||'').trim() !== '').map(String);
  if (x == null || x === '') return [];
  return [String(x)];
}
function _nowIso(){ return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'); }
function _uuid(){ return Utilities.getUuid(); }

/** 출처 파서 (유동적 파싱) */
function parseSource_(src) {
  src = String(src || '').replace(/\s+/g, ' ').trim();
  const parts = src.split(' ');

  let grade = '';
  let year = '';
  let leftovers = []; 

  parts.forEach(part => {
    if (/^(고[1-3]|중[1-3]|m[1-3]|h[1-3])$/i.test(part)) {
      let pLower = part.toLowerCase();
      if (pLower.startsWith('m')) {
          grade = '중' + pLower.replace('m', '');
      } else if (pLower.startsWith('h')) {
          grade = '고' + pLower.replace('h', '');
      } else {
          grade = part;
      }
      return; 
    }
    const yMatch = part.match(/^(\d{4}|\d{2})(?:년|학년도)?$/);
    if (yMatch) {
      let y = yMatch[1];
      year = (y.length === 2) ? '20' + y : y;
      return;
    }
    leftovers.push(part);
  });
  const monthOrBook = leftovers.length > 0 ? leftovers[0] : '';
  const detailInfo = leftovers.length > 1 ? leftovers.slice(1).join(' ') : '';
  return { grade, year, month: monthOrBook, detail: detailInfo };
}

/** Cache */
const CACHE_NS = 'QBANK_V1';
const CACHE_TTL = 60 * 60 * 6; 
function _cache(){ return CacheService.getScriptCache(); }
function invalidateCache(){
  _cache().remove(CACHE_NS);
  _cache().remove(CACHE_NS + '_chunks'); // [추가] 분할 캐시 키도 삭제
  _cache().remove('QBANK_MASTER_META_V3_count');
  return {ok:true, msg:'cache invalidated'};
}

// 문항 메타 목록은 아래 MasterIndex 기반 gatherAllCols_()에서 제공합니다.
// (본문/보기/해설은 getQuestionsByQids()로 필요한 문항만 읽습니다.)

function getSourceFiltersAndTypes() {
  // 원본 시트 전체 순회 대신 캐시/인덱스(gatherAllCols_)를 즉시 활용
  const allRows = gatherAllCols_();
  
  const grades = new Set();
  const yearsByGrade = { 'm1': new Set(), 'm2': new Set(), 'm3': new Set(), 'h1': new Set(), 'h2': new Set(), 'h3': new Set() };
  const monthsByGrade = { 'm1': new Set(), 'm2': new Set(), 'm3': new Set(), 'h1': new Set(), 'h2': new Set(), 'h3': new Set() };
  const detailsByGrade = { 'm1': new Set(), 'm2': new Set(), 'm3': new Set(), 'h1': new Set(), 'h2': new Set(), 'h3': new Set() };
  const types = new Set();
  const difficulties = new Set();

  allRows.forEach(r => {
    const g = String(r.grade || '').trim();
    const typ = String(r.type || '').trim();
    const dif = String(r.difficulty || '').trim();

    if (g) {
      grades.add(g);
      let gradeId = g;
      if (g.startsWith('중')) gradeId = 'm' + g.replace('중', '');
      if (g.startsWith('고')) gradeId = 'h' + g.replace('고', '');
      if (yearsByGrade[gradeId]) {
        if (r.year) yearsByGrade[gradeId].add(String(r.year));
        if (r.month) monthsByGrade[gradeId].add(r.month);
        if (r.detail) detailsByGrade[gradeId].add(r.detail);
      }
    }

    if (typ && typ.length < 15 && !typ.includes('_')) {
      types.add(typ);
    }
    if (dif) difficulties.add(dif);
  });

  const resultYears = {};
  const resultMonths = {};
  const resultDetails = {};
  for (const g in yearsByGrade) { resultYears[g] = [...yearsByGrade[g]].sort(); }
  for (const g in monthsByGrade) { resultMonths[g] = [...monthsByGrade[g]].sort(); }
  for (const g in detailsByGrade) { resultDetails[g] = [...detailsByGrade[g]].sort(); }

  return { 
    grades: [...grades].sort(), 
    yearsByGrade: resultYears, 
    monthsByGrade: resultMonths,
    detailsByGrade: resultDetails,
    types: [...types].sort(),
    difficulties: [...difficulties].sort((a,b)=>Number(a)-Number(b))
  };
}

function _filterRows(rows, filters){
  // 1. 공통 필터 (유형 등)
  const wantT = new Set(_arr(filters && (filters.types || filters.type)));
  const wantD = new Set(_arr(filters && filters.difficulties));
  
  // 2. 복합 필터 (Composite Filters) 존재 여부 확인
  const composites = filters && filters.composite;
  const hasComposite = Array.isArray(composites) && composites.length > 0;

  // 3. 기존 레거시 필터 (단일 필터)
  const wantG = new Set(_arr(filters && (filters.grades || filters.grade)));
  const wantY = new Set(_arr(filters && (filters.years  || filters.year  )).map(String));
  const wantM = new Set(_arr(filters && (filters.months || filters.month )));

  return rows.filter(r => {
    // (A) 유형(Type) 체크 (공통)
    if (wantT.size && !wantT.has(r.type)) return false;
    if (wantD.size && !wantD.has(String(r.difficulty))) return false;

    // (B) 학년/년도/월 체크
    if (hasComposite) {
        // [신규 로직] 학년별 개별 설정 (OR Logic)
        let matchAnyGroup = false;
        
        for (let i = 0; i < composites.length; i++) {
            const c = composites[i];
            const gSet = new Set(_arr(c.grade));
            const ySet = new Set(_arr(c.years).map(String));
            const mSet = new Set(_arr(c.months));
            
            const matchG = !gSet.size || gSet.has(r.grade);
            const matchY = !ySet.size || ySet.has(String(r.year));
            const matchM = !mSet.size || mSet.has(r.month);
            const dSet = new Set(_arr(c.details));
            const matchD = !dSet.size || dSet.has(r.detail);

            if (matchG && matchY && matchM && matchD) {
                matchAnyGroup = true;
                break;
            }
        }
        if (!matchAnyGroup) return false;

    } else {
        // [기존 로직] 전체 교집합 (AND Logic)
        if (wantG.size && !wantG.has(r.grade)) return false;
        if (wantY.size && !wantY.has(String(r.year))) return false;
        if (wantM.size && !wantM.has(r.month)) return false;
        const wantDetail = new Set(_arr(filters && (filters.details || filters.detail)));
        if (wantDetail.size && !wantDetail.has(r.detail)) return false;
    }

    return true;
  });
}

function getQuestionsByFilter(filters, count, options) {
  options = options || {};
  
  // 1. 기본 필터링 및 안 푼 문제 제외 로직 (기존 유지)
  let rows = _filterRows(gatherAllCols_(), filters || {});
  if (options.excludeSolved && filters.username) {
    try {
      const targetId = String(filters.username.id || filters.username).trim().toLowerCase();
      const solvedQids = new Set();

      // 로그 전체 대신 해당 학생 ID가 있는 행만 찾아 읽습니다.
      _logSheets_().forEach(sh => {
        _studentLogRows_(sh, targetId).forEach(r => {
          // C열: 학생 ID, O열: 정답여부
          if (String(r[2]).trim().toLowerCase() === targetId && r[14] === true) solvedQids.add(String(r[3]));
        });
      });

      if (solvedQids.size > 0) rows = rows.filter(r => !solvedQids.has(String(r.qid)));
    } catch (e) { console.error(e); }
  }

  // 2. 모의고사 모드: 메타로 순서를 정한 뒤 본문을 한 번에 읽습니다.
  if (options.mockMode) return getQuestionsByQids(_generateMockExam(rows));

  // 3. 지문(꾸러미) 단위로 그룹화 (화면 그룹핑과 같은 연계ID → 문제ID → QID 순)
  const groups = {};
  rows.forEach(row => {
    const key = _bundleKey_(row);
    if (!groups[key]) groups[key] = [];
    groups[key].push(row);
  });

  let groupKeys = Object.keys(groups);

  // 4. [수정] 지문 세트 단위로 무작위 셔플 (기존과 동일)
  if (options.allInOrder !== true) {
    for (let i = groupKeys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [groupKeys[i], groupKeys[j]] = [groupKeys[j], groupKeys[i]];
    }
  }

  // 5. [핵심 수정] count를 '지문 세트 개수'로 해석하여 추출
  const reqBundleCount = (Number(count) === 0) ? groupKeys.length : Math.max(1, Number(count || 5));
  const selectedKeys = groupKeys.slice(0, reqBundleCount);

  let finalPool = [];
  selectedKeys.forEach(key => {
    const bundle = groups[key];
    bundle.sort((a,b) => Number(a.col) - Number(b.col)); // 세트 내부 문항 순서 정렬
    finalPool = finalPool.concat(bundle);
  });

  // 6. 최종 출력은 시트/열 순서대로 정렬
  finalPool.sort((a,b) => {
    if (a.sheet !== b.sheet) return String(a.sheet).localeCompare(String(b.sheet));
    return Number(a.col) - Number(b.col);
  });

  // 7. MasterIndex에는 본문이 없으므로 선택된 문항만 원본 시트에서 읽어 반환
  return getQuestionsByQids(finalPool.map(q => q.qid));
}

function _bundleKey_(row) {
  return String(row.linkedId || '').trim() || String(row.extId || '').trim() || String(row.qid);
}

// 문서에서 복사해 온 '특수 하이픈'을 보통 하이픈(-)으로 바꿉니다. (화면 api-utils.js의 normalizeHyphens와 같은 규칙)
// 소프트 하이픈(U+00AD)은 화면에서 안 보여 "red-eye"가 "redeye"처럼 보이고, 서술형 정답 비교도 어긋납니다.
function _fixHyphens_(v) {
  return (v == null ? '' : String(v)).replace(/[\u00AD\u2010\u2011\u2012]/g, '-').replace(/\u2015/g, '\u2014');
}

function _mapOutput(q){
  ['question', 'answer', 'box1', 'box2', 'box3', 'box4', 'explanation'].forEach(k => { if (q[k] != null) q[k] = _fixHyphens_(q[k]); });
  if (Array.isArray(q.options)) q.options = q.options.map(_fixHyphens_);
  const out = {
    qid: q.qid,
    extId: q.extId || '',
    source: q.source,
    type: q.type,
    grade: q.grade,
    year: q.year,
    month: q.month,
    detail: q.detail,
    difficulty: q.difficulty || '-',
    question: q.question,
    answer: String(q.answer).trim()
  };

  out.groupHash = q.linkedId ? String(q.linkedId).trim() : (q.extId ? String(q.extId).trim() : q.qid);
  
  // 데이터가 존재하는 경우에만 속성 추가 (페이로드 최소화)
  if (q.box1) out.box1 = q.box1;
  if (q.box2) out.box2 = q.box2;
  if (q.box3) out.box3 = q.box3;
  if (q.box4) out.box4 = q.box4;
  
  // 보기가 배열이고 유효한 값이 하나라도 있을 때만 전송
  if (q.options && Array.isArray(q.options) && q.options.some(opt => String(opt||'').trim() !== '')) {
    out.options = q.options;
  }
  
  if (q.explanation) out.explanation = q.explanation;
  
  return out;
}

function _generateMockExam(rows) {
  const groups = {};
  rows.forEach(r => {
    const k = _bundleKey_(r);
    if(!groups[k]) groups[k] = [];
    groups[k].push(r);
  });
  const bundles = Object.values(groups);

  const pool = {};
  const addToPool = (type, bundle) => {
    if(!type) type = '기타';
    if(!pool[type]) pool[type] = [];
    pool[type].push(bundle);
  };
  bundles.forEach(b => {
    const t = String(b[0].type || '').trim();
    addToPool(t, b);
  });

  const popBundle = (keywords, minSize) => {
    const availableTypes = Object.keys(pool);
    const matches = availableTypes.filter(t => keywords.some(k => t.includes(k)));
    if(matches.length === 0) return null;

    const targetType = matches[Math.floor(Math.random() * matches.length)];
    let list = pool[targetType];

    if(!list || list.length === 0) return null;

    let candidates = list;
    if(minSize > 1) {
       candidates = list.filter(b => b.length >= minSize);
    }
    
    if(candidates.length === 0) return null;

    const idx = Math.floor(Math.random() * candidates.length);
    const selectedBundle = candidates[idx];

    const originalIdx = list.indexOf(selectedBundle);
    if (originalIdx > -1) list.splice(originalIdx, 1);
    if (list.length === 0) delete pool[targetType];

    return selectedBundle;
  };

  const SEQUENCE = [
    { keys:['목적'] },               
    { keys:['심경','분위기'] },      
    { keys:['주장'] },               
    { keys:['함축','밑줄'] },         
    { keys:['요지'] },               
    { keys:['주제'] },               
    { keys:['제목'] },               
    { keys:['도표'] },               
    { keys:['설명문','일치','불일치','지칭'] },
    { keys:['실용문','안내문'] },      
    { keys:['실용문','안내문'] },      
    { keys:['어법'] },               
    { keys:['어휘','영영풀이'] },               
    { keys:['빈칸'], count: 4 },     
    { keys:['흐름','무관'] },         
    { keys:['순서'], count: 2 },     
    { keys:['삽입','끼워'], count: 2 },
    { keys:['요약'] },               
    { keys:['41','42','장문'], isSet: true, minSize: 2 }, 
    { keys:['43','45','장문'], isSet: true, minSize: 3 }  
  ];

  let result = [];
  SEQUENCE.forEach(step => {
    const loop = step.count || 1;
    for(let i=0; i<loop; i++){
      const bundle = popBundle(step.keys, step.minSize || 1);
      if(bundle) {
        bundle.sort((a,b) => Number(a.col) - Number(b.col));
        result = result.concat(bundle);
      }
    }
  });
  // QID 순서만 반환하고 본문은 호출부에서 getQuestionsByQids로 읽습니다.
  return result.map(q => q.qid);
}


// 떨어진 행/열을 묶어 읽기 횟수와 불필요한 셀 읽기를 함께 줄입니다.
function _compactSpans_(numbers) {
  const sorted = [...new Set(numbers)].sort((a,b) => a-b);
  const spans = [];
  sorted.forEach(n => {
    const last = spans[spans.length - 1];
    if (last && n - last.end <= 16) last.end = n;
    else spans.push({start:n, end:n});
  });
  // getValues 개별 호출이 늘지 않도록 가까운 구간부터 최대 8개로 묶습니다.
  while (spans.length > 8) {
    let best=0, gap=Infinity;
    for(let i=0;i<spans.length-1;i++) {
      const distance=spans[i+1].start-spans[i].end;
      if(distance<gap) {gap=distance;best=i;}
    }
    spans[best].end=spans[best+1].end;
    spans.splice(best+1,1);
  }
  return spans;
}

function _findRowNumbers_(sheet, column, value, caseSensitive) {
  const text=String(value == null ? '' : value).trim();
  const lastRow=sheet.getLastRow();
  if(!text || lastRow < 2) return [];
  const escaped=text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sheet.getRange(2,column,lastRow-1,1)
    .createTextFinder('^\\s*'+escaped+'\\s*$').useRegularExpression(true)
    .matchEntireCell(true).matchCase(caseSensitive === true).findAll()
    .map(cell=>cell.getRow()).sort((a,b)=>a-b);
}

function _readRowNumbers_(sheet, numbers, width) {
  const wanted=new Set(numbers), result=[];
  let spans=_compactSpans_(numbers);
  // 대상 행이 넓게 퍼진 경우 과도한 왕복 대신 한 구간으로 읽습니다.
  if(spans.length>1) {
    const first=spans[0].start, last=spans[spans.length-1].end;
    const covered=spans.reduce((sum,span)=>sum+span.end-span.start+1,0);
    if(covered>=(last-first+1)*0.6) spans=[{start:first,end:last}];
  }
  spans.forEach(span=>{
    const data=sheet.getRange(span.start,1,span.end-span.start+1,width).getValues();
    data.forEach((values,i)=>{
      const rowNumber=span.start+i;
      if(wanted.has(rowNumber)) result.push({rowNumber,values});
    });
  });
  return result;
}

function _logSheets_() {
  return _logSS().getSheets().filter(sh => {
    const n = sh.getName();
    return n === QBANK_MASTER_LOG_SHEET || n.indexOf('Logs_') === 0;
  });
}

/* ===================== [속도] 풀이 기록 검색 범위 줄이기 =====================
 * 답안은 제출 시각의 분기 시트(Logs_2026_4Q 등)에 쌓이고, 과제 답안은 배부일 이후에만 생깁니다.
 * 그래서 배부일 기준 한 분기 전부터의 로그 시트만 검색합니다. (배부일을 나중에 고친 경우를 대비한 여유)
 * 예전 통합 로그(StudentLogs)는 마지막 기록이 배부일보다 이르면 건너뜁니다.
 * 배부일을 알 수 없는 세션(자유 풀이 등)은 예전처럼 모든 로그 시트를 봅니다.
 */
function _assignmentFloor_(sessionId) {
  const id=String(sessionId||'').trim();
  if(!id || id.length>200) return null;
  const cache=CacheService.getScriptCache(), key='ASGN_FLOOR_v1_'+id;
  const hit=cache.get(key);
  if(hit) { try { return JSON.parse(hit); } catch(e) {} }
  const sheet=_logSS().getSheetByName('과제');
  if(!sheet) return null;
  const rows=_findRowNumbers_(sheet,1,id,true);
  if(!rows.length) return null;
  const raw=sheet.getRange(rows[0],2).getValue();
  const tz=Session.getScriptTimeZone();
  let year, month, time;
  const local=typeof raw==='string' ? raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) : null;
  if(local) { year=Number(local[1]); month=Number(local[2]); time=new Date(year,month-1,Number(local[3])).getTime(); }
  else {
    const d=raw instanceof Date?raw:new Date(raw);
    if(isNaN(d.getTime())) return null;
    year=Number(Utilities.formatDate(d,tz,'yyyy')); month=Number(Utilities.formatDate(d,tz,'M')); time=d.getTime();
  }
  if(!(month>=1 && month<=12)) return null;
  const floor={y:year,q:Math.ceil(month/3),t:time};
  try { cache.put(key,JSON.stringify(floor),21600); } catch(e) {}
  return floor;
}

function _historySheets_(ss, sessionId) {
  const all=ss.getSheets().filter(sh=>sh.getName()===QBANK_MASTER_LOG_SHEET || sh.getName().indexOf('Logs_')===0);
  const floor=_assignmentFloor_(sessionId);
  if(!floor) return all;
  const minIdx=floor.y*4+floor.q-1-1;          // 한 분기 여유
  const minTime=floor.t-100*86400000;           // 통합 로그: 100일 여유
  return all.filter(sh=>{
    const name=sh.getName();
    const m=name.match(/^Logs_(\d{4})_([1-4])Q$/);
    if(m) return Number(m[1])*4+Number(m[2])-1>=minIdx;
    if(name===QBANK_MASTER_LOG_SHEET) {
      const last=_masterLogLastTime_(sh);
      return last===null || last>=minTime;
    }
    return true;   // 이름 규칙이 다른 시트는 안전하게 포함
  });
}

// 통합 로그의 마지막 기록 시각 (새 답안은 분기 시트에만 쌓이므로 1시간 기억)
function _masterLogLastTime_(sheet) {
  const cache=CacheService.getScriptCache(), key='MASTER_LOG_LAST_v1';
  const hit=cache.get(key);
  if(hit!==null) return hit==='' ? null : Number(hit);
  let t=null;
  try {
    const last=sheet.getLastRow();
    if(last>=2) { const v=sheet.getRange(last,1).getValue(); const n=(v instanceof Date?v:new Date(v)).getTime(); t=isNaN(n)?null:n; }
    else t=0;
  } catch(e) { t=null; }
  try { cache.put(key,t===null?'':String(t),3600); } catch(e) {}
  return t;
}

function _studentLogRows_(sheet, studentId) {
  return _readRowNumbers_(sheet,_findRowNumbers_(sheet,3,studentId,false),15)
    .map(item=>item.values);
}

/* ===================== [속도] 문항 내용 1시간 기억 =====================
 * 같은 문항을 여러 학생이 열 때 문제 시트를 매번 열지 않습니다.
 * 관리자 화면의 [🔄 문제 목록 인덱스 갱신] 버튼을 누르면 기억한 내용을 모두 버리고 새로 읽습니다.
 */
const QCACHE_TTL = 3600;
let _QCACHE_VER_ = null;
function _qcacheVer_() {
  if (_QCACHE_VER_ !== null) return _QCACHE_VER_;
  let v = '';
  try { v = PropertiesService.getScriptProperties().getProperty('QCACHE_VER') || ''; } catch (e) {}
  if (!v) { v = '1'; try { PropertiesService.getScriptProperties().setProperty('QCACHE_VER', v); } catch (e) {} }
  return (_QCACHE_VER_ = v);
}
function _bumpQcacheVer_() {
  const v = String(Date.now());
  try { PropertiesService.getScriptProperties().setProperty('QCACHE_VER', v); } catch (e) {}
  _QCACHE_VER_ = v;
}

// [화면이 기다리지 않는 요청] Firestore에 없거나 오래된 시트의 문항 복사본을 새로 써 둡니다.
// 화면(fs.js refill)이 문항 본문을 받은 '뒤에' 따로 부릅니다. (예전에는 본문을 보내기 전에 써서 그만큼 늦었습니다)
function fillQuestionCopies(qids) {
  _fsQbFill_(_arr(qids).map(String));
  return { ok: true };
}

// fsFill === true: 새로고침하지 않은 예전 화면만 보냅니다(지금 화면은 fillQuestionCopies를 따로 부름).
function getQuestionsByQids(qids, omrOnly, fsFill) {
  const want = _arr(qids).map(String);
  if (!want.length) return [];
  if (fsFill === true && !omrOnly) _fsQbFill_(want);
  const mode = omrOnly === true ? 'L' : (omrOnly === 'result' ? 'R' : 'F');
  const uniq = [...new Set(want)];
  const keyOf = qid => (qid.length <= 180) ? 'QC_' + _qcacheVer_() + '_' + mode + '_' + qid : null;
  const found = new Map();
  let cache = null;
  try { cache = CacheService.getScriptCache(); } catch (e) {}
  if (cache) {
    const keys = uniq.map(keyOf).filter(Boolean);
    let hits = {};
    try { hits = keys.length ? cache.getAll(keys) : {}; } catch (e) { hits = {}; }
    uniq.forEach(qid => {
      const k = keyOf(qid);
      if (k && hits[k]) { try { found.set(qid, JSON.parse(hits[k])); } catch (e) {} }
    });
  }
  // [속도] 채점용('R')은 OMR용('L')·전체('F')로 이미 기억한 문항에서 꺼냅니다(학생이 방금 연 과제를 제출할 때 문제은행을 다시 열지 않음).
  // 여기서 꺼낸 것은 'R'로 다시 기억하지 않습니다(기억 기간이 1시간보다 길어지지 않게).
  if (cache && mode === 'R') {
    const rest = uniq.filter(qid => !found.has(qid) && keyOf(qid));
    if (rest.length) {
      const alt = (qid, m) => 'QC_' + _qcacheVer_() + '_' + m + '_' + qid;
      let hits = {};
      try { hits = cache.getAll(rest.map(qid => alt(qid, 'L')).concat(rest.map(qid => alt(qid, 'F')))) || {}; } catch (e) { hits = {}; }
      rest.forEach(qid => {
        const v = hits[alt(qid, 'L')] || hits[alt(qid, 'F')];
        if (v) { try { found.set(qid, _qResultOf_(JSON.parse(v))); } catch (e) {} }
      });
    }
  }
  const missing = uniq.filter(qid => !found.has(qid));
  if (missing.length) {
    const loaded = _loadQuestionsByQids_(missing, omrOnly);
    const toPut = {};
    loaded.forEach(q => {
      found.set(String(q.qid), q);
      const k = keyOf(String(q.qid));
      if (k) { const v = JSON.stringify(q); if (v.length < 90000) toPut[k] = v; }
    });
    if (cache && Object.keys(toPut).length) { try { cache.putAll(toPut, QCACHE_TTL); } catch (e) {} }
  }
  // 호출한 쪽이 문항 객체를 고쳐도 서로 영향이 없도록 복사본을 돌려줍니다.
  return want.map(qid => found.get(qid)).filter(Boolean).map(q => JSON.parse(JSON.stringify(q)));
}

// OMR용·전체 문항 → 채점용('result')과 같은 모양 (발문·지문·보기·해설 없음)
function _qResultOf_(q) {
  return { qid: q.qid, extId: q.extId, source: q.source, type: q.type, grade: q.grade, year: q.year, month: q.month,
    detail: q.detail, difficulty: q.difficulty, question: '', answer: q.answer, groupHash: q.groupHash };
}

function _loadQuestionsByQids_(qids, omrOnly) {
  const want=_arr(qids);
  const slim = omrOnly === true || omrOnly === 'result';
  if(!want.length) return [];
  // QID 자체가 "시트명!0기준열"이므로 전체 MasterIndex 조회가 필요하지 않습니다.
  const groups=Object.create(null);
  [...new Set(want)].forEach(qid=>{
    const match=String(qid).match(/^(.+)!([0-9]+)$/);
    if(!match) throw new Error('잘못된 문항 ID: '+qid);
    const col=Number(match[2]);
    if(!Number.isSafeInteger(col) || col<1) throw new Error('잘못된 문항 열: '+qid);
    if(!groups[match[1]]) groups[match[1]]=[];
    groups[match[1]].push({qid:String(qid),col});
  });
  const ss=_contentsSS(), found=new Map();
  Object.keys(groups).forEach(name=>{
    const sheet=ss.getSheetByName(name);
    if(!sheet) throw new Error('문항 시트를 찾을 수 없습니다: '+name);
    const metas=groups[name], lastCol=sheet.getLastColumn();
    if(metas.some(m=>m.col+1>lastCol)) throw new Error('문항 열 범위를 확인하십시오: '+name);
    _compactSpans_(metas.map(m=>m.col)).forEach(span=>{
      const width=span.end-span.start+1;
      const top=sheet.getRange(1,span.start+1,slim ? (omrOnly === 'result' ? 5 : 6) : 17,width).getValues();
      const answers=slim?sheet.getRange(16,span.start+1,1,width).getValues()[0]:null;
      metas.filter(m=>m.col>=span.start && m.col<=span.end).forEach(m=>{
        const offset=m.col-span.start, data=top.map(row=>row[offset]);
        if(!slim) { found.set(m.qid,_qFull_(m.qid,data)); return; }
        const source=_S(data[1]), parsed=parseSource_(source);
        const q={qid:m.qid, extId:_S(data[0]), source, type:_S(data[2]),
          linkedId:_S(data[3]).trim(), difficulty:_S(data[4]), question:_S(data[5]),
          grade:parsed.grade,year:parsed.year,month:parsed.month,detail:parsed.detail,
          answer:slim?_S(answers[offset]).trim():_S(data[15]).trim()};
        if(!slim) {
          q.box1=_S(data[6]);q.box2=_S(data[7]);q.box3=_S(data[8]);q.box4=_S(data[9]);
          q.options=data.slice(10,15).map(_S);q.explanation=_S(data[16]);
        }
        const out=_mapOutput(q);
        if(omrOnly===true) out._omrLite=true;
        found.set(m.qid,out);
      });
    });
  });
  return want.map(qid=>found.get(String(qid))).filter(Boolean);
}

// 문제 시트 한 열(17행 값) → 화면에 보내는 전체 문항 객체
function _qFull_(qid, data) {
  const source=_S(data[1]), parsed=parseSource_(source);
  const q={qid:qid, extId:_S(data[0]), source, type:_S(data[2]),
    linkedId:_S(data[3]).trim(), difficulty:_S(data[4]), question:_S(data[5]),
    grade:parsed.grade,year:parsed.year,month:parsed.month,detail:parsed.detail,
    answer:_S(data[15]).trim()};
  q.box1=_S(data[6]);q.box2=_S(data[7]);q.box3=_S(data[8]);q.box4=_S(data[9]);
  q.options=data.slice(10,15).map(_S);q.explanation=_S(data[16]);
  return _mapOutput(q);
}

function ensureSheetIn_(fileId, sheetName, headers) {
  const ss = (fileId === QBANK_LOG_BOOK_ID) ? _logSS() : SpreadsheetApp.openById(fileId);
  let sh = ss.getSheetByName(sheetName);
  if (!sh) {
    sh = ss.insertSheet(sheetName);
    if (headers && headers.length) {
      sh.getRange(1,1,1,headers.length).setValues([headers]);
      sh.setFrozenRows(1);
    }
  }
  return sh;
}


function gatherAllCols_(force) {
  const cacheKey = 'QBANK_MASTER_META_V3';
  if (!force) {
    const hit = _getLargeCache(cacheKey);
    if (hit) {
      try { const rows = JSON.parse(hit); if (Array.isArray(rows)) return rows; } catch(e) {}
    }
  }
  const ss = _contentsSS();
  let indexSheet = ss.getSheetByName('MasterIndex');
  if (!indexSheet) {
    _updateMasterIndex_();
    indexSheet = ss.getSheetByName('MasterIndex');
    if (!indexSheet) return [];
  }
  const lastRow = indexSheet.getLastRow();
  const data = lastRow > 1 ? indexSheet.getRange(2, 1, lastRow - 1, 12).getValues() : [];
  const result = data.map(row => ({
    qid: row[0], grade: row[1], year: row[2], month: row[3],
    type: row[4], difficulty: row[5], linkedId: row[6], extId: row[7],
    source: row[8], sheet: row[9], col: row[10], detail: row[11]
  }));
  // 최초 조회 및 시간 트리거 강제 갱신 모두 실제 캐시 저장까지 수행합니다.
  try { _putLargeCache(cacheKey, JSON.stringify(result)); } catch(e) {}
  return result;
}

/** 2. 인덱스 갱신 및 대용량 분할 캐싱 함수 */
function updateMasterIndex() {
  _guardDirect_();
  return _updateMasterIndex_();
}
function _updateMasterIndex_() {
  _bumpQcacheVer_();   // 문항 기억(1시간 캐시)을 버리고 새로 읽게 합니다.
  _fsQbBumpVer_();     // Firestore 문항 복사본도 모두 '오래됨' → 학생이 열 때 새로 씀 (시트를 직접 고친 뒤 이 버튼)
  const ss = _contentsSS();
  let indexSheet = ss.getSheetByName('MasterIndex') || ss.insertSheet('MasterIndex');
  indexSheet.clear().appendRow(['QID', 'Grade', 'Year', 'Month', 'Type', 'Difficulty', 'LinkedId', 'ExtId', 'Source', 'SheetName', 'ColIndex', 'Detail']);
  const allMeta = [];
  const cacheBucket = { 'm1':[], 'm2':[], 'm3':[], 'h1':[], 'h2':[], 'h3':[] };
  ss.getSheets().forEach(sh => {
    const name = sh.getName();
    if (['양식', 'MasterIndex'].includes(name) || _qbIsStaging_(name)) return;
    const data = sh.getRange(1, 1, 6, sh.getLastColumn()).getValues(); 
    
    for (let col = 1; col < data[1].length; col++) {
      const source = String(data[1][col] || '').trim();
      if (!source) continue;
      const p = parseSource_(source);
      const qid = name + '!' + col;
      const rowArr = [qid, p.grade, p.year, p.month, String(data[2][col]||''), String(data[4][col]||''), 
String(data[3][col]||''), String(data[0][col]||''), source, name, col, p.detail];
      allMeta.push(rowArr);
      
      let gKey = p.grade;
      if (gKey.startsWith('중')) gKey = 'm' + gKey.replace('중', '');
      if (gKey.startsWith('고')) gKey = 'h' + gKey.replace('고', '');
      
      if (cacheBucket[gKey]) {
        cacheBucket[gKey].push({ qid, grade: p.grade, year: p.year, month: p.month, detail: p.detail, type: rowArr[4], difficulty: rowArr[5], linkedId: rowArr[6], extId: rowArr[7], source, sheet: name, col });
      }
    }
  });

  if (allMeta.length > 0) indexSheet.getRange(2, 1, allMeta.length, allMeta[0].length).setValues(allMeta);
  
  // 학년별로 데이터를 JSON으로 만든 뒤, 용량이 크면 쪼개서 캐시에 저장합니다.
  for (let g in cacheBucket) {
    const jsonStr = JSON.stringify(cacheBucket[g]);
    _putLargeCache('QBANK_V2_DATA_' + g, jsonStr);
  }
  
  const fullMeta = allMeta.map(row => ({
    qid:row[0],grade:row[1],year:row[2],month:row[3],type:row[4],difficulty:row[5],
    linkedId:row[6],extId:row[7],source:row[8],sheet:row[9],col:row[10],detail:row[11]
  }));
  try { _putLargeCache('QBANK_MASTER_META_V3', JSON.stringify(fullMeta)); } catch(e) {}
  // 관리자 브라우저에 저장된 문항 목록이 새로 받도록 버전을 올립니다.
  try { PropertiesService.getScriptProperties().setProperty('QBANK_INDEX_VERSION', 'v' + Date.now()); } catch(e) {}
  return { success: true };
}

/** [추가] 대용량 캐시 저장을 위한 보조 함수 (쪼개기) */
function _putLargeCache(baseKey, dataStr) {
  const cache = CacheService.getScriptCache();
  const chunkSize = 24000; // 한글 포함 UTF-8 100KB 한도 내에서 분할
  const chunks = Math.ceil(dataStr.length / chunkSize);
  // 조각을 한 번에 저장합니다. 개수(_count)는 조각 저장이 끝난 뒤 기록합니다.
  const parts = {};
  for (let i = 0; i < chunks; i++) {
    parts[baseKey + '_' + i] = dataStr.substring(i * chunkSize, (i + 1) * chunkSize);
  }
  cache.putAll(parts, 21600);
  cache.put(baseKey + '_count', String(chunks), 21600);
}

/** [추가] 대용량 캐시 조립을 위한 보조 함수 (합치기) */
function _getLargeCache(baseKey) {
  const cache = CacheService.getScriptCache();
  const countStr = cache.get(baseKey + '_count');
  if (!countStr) return null;
  
  const count = parseInt(countStr, 10);
  if (!(count > 0)) return null;
  // 조각마다 cache.get을 부르지 않고 getAll 한 번으로 읽습니다.
  const keys = [];
  for (let i = 0; i < count; i++) keys.push(baseKey + '_' + i);
  const parts = cache.getAll(keys);
  let fullData = '';
  for (let i = 0; i < keys.length; i++) {
    const part = parts[keys[i]];
    if (part == null) return null;
    fullData += part;
  }
  return fullData;
}



/**************************************
 * 과제별 최신 결과: 배부 분기별 저장
 * 원본 Logs_*는 기존처럼 제출 분기에 계속 누적합니다.
 **************************************/
const ASSIGNMENT_RESULT_HEADERS = ['과제ID','학생ID','학생이름','문항순서','문항QID','문제ID','문제유형','난이도','정답','최신학생답','현재정답여부','누적오답횟수','오답이력여부','최종제출시각'];
const ASSIGNMENT_RESULT_INDEX_HEADERS = ['조회키','학생ID','과제ID','결과시트','시작행','문항수','갱신상태','갱신시각'];

function _resultContext_(userOrId, assignmentId) {
  const id = String(typeof userOrId === 'object' ? userOrId.id || '' : userOrId || '').trim();
  const aId = String(assignmentId || '').trim();
  if (!id || !aId) return null;
  const sheet = _logSS().getSheetByName('과제');
  if (!sheet) return null;
  // [속도] 과제 행 번호를 6시간 기억합니다. 읽은 행의 과제ID가 다르면(행 삭제 등) 예전처럼 다시 찾습니다.
  const cache = CacheService.getScriptCache(), ck = aId.length <= 200 ? 'ASGN_ROW_v1_' + aId : '';
  let rowNumber = 0, row = null;
  if (ck) {
    const hit = Number(cache.get(ck) || 0);
    if (hit >= 2) {
      const r = sheet.getRange(hit,1,1,9).getValues()[0];
      if (String(r[0]).trim() === aId) { rowNumber = hit; row = r; }
    }
  }
  if (!row) {
    const matches = _findRowNumbers_(sheet, 1, aId, true);
    if (!matches.length) return null;
    rowNumber = matches[0]; row = sheet.getRange(rowNumber,1,1,9).getValues()[0];
    if (ck) { try { cache.put(ck, String(rowNumber), 21600); } catch(e) {} }
  }
  const owner = String(row[7] || '').trim();
  if (owner && owner.toLowerCase() !== id.toLowerCase()) throw new Error('학생과 과제가 일치하지 않습니다.');
  let qids;
  try { qids = Array.isArray(row[5]) ? row[5] : JSON.parse(row[5]); } catch(e) { throw new Error('과제 문항 목록을 확인하십시오.'); }
  if (!Array.isArray(qids)) throw new Error('과제 문항 목록이 배열이 아닙니다.');
  const tz = Session.getScriptTimeZone();
  const localDate = typeof row[1] === 'string' && !/(?:Z|[+-]\d{2}:?\d{2})$/.test(row[1])
    ? row[1].match(/^(\d{4})-(\d{1,2})-\d{1,2}(?:[ T]|$)/) : null;
  let year, month, ymd = 0;
  if (localDate) {
    year=localDate[1]; month=Number(localDate[2]);
    const d3 = String(row[1]).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (d3) ymd = Number(d3[1]) * 10000 + Number(d3[2]) * 100 + Number(d3[3]);
  }
  else {
    const date=row[1] instanceof Date?row[1]:new Date(row[1]);
    if(isNaN(date.getTime())) throw new Error('과제 배부일을 확인하십시오.');
    year=Utilities.formatDate(date,tz,'yyyy');month=Number(Utilities.formatDate(date,tz,'M'));
    ymd = Number(Utilities.formatDate(date,tz,'yyyyMMdd'));
  }
  if(month<1 || month>12) throw new Error('과제 배부월을 확인하십시오.');
  const quarter=Math.ceil(month/3);
  return { id: owner || id, name: String(row[2] || ''), assignmentId: aId,
    qids: qids.map(String), assignmentSheet: sheet, assignmentRow: rowNumber,
    totalCount: parseInt(row[4],10) || 0, assignedYmd: ymd,
    resultSheetName: '과제결과_' + year + '_' + quarter + 'Q',
    key: JSON.stringify([(owner || id).toLowerCase(), aId]) };
}

// 시트 끝에 행을 추가하는 순간처럼 꼭 필요한 구간만 잠급니다. (학생끼리 오래 기다리지 않도록)
// 학생 한 명 단위의 가벼운 잠금(캐시 표식). 같은 학생의 요청끼리만 차례를 지키고, 다른 학생·답안 제출은 막지 않습니다.
// 정해진 시간 안에 못 잡으면 그냥 진행합니다(이 잠금은 '같은 단어 두 번 저장'을 줄이는 용도).
function _withKeyLock_(key, fn, waitMs) {
  const cache = CacheService.getScriptCache(), k = 'KLOCK_' + key, me = Utilities.getUuid();
  const until = Date.now() + (waitMs || 8000);
  let got = false;
  while (Date.now() < until) {
    if (!cache.get(k)) {
      cache.put(k, me, 30);
      Utilities.sleep(40);
      if (cache.get(k) === me) { got = true; break; }
    }
    Utilities.sleep(120 + Math.floor(Math.random() * 120));
  }
  try { return fn(); } finally { if (got && cache.get(k) === me) cache.remove(k); }
}
function _withLock_(fn, waitMs) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(waitMs || 20000)) throw new Error('저장 요청이 몰려 있습니다. 잠시 후 다시 시도하십시오.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function _resultIndexCacheKey_(ctx) {
  return ctx.key.length <= 200 ? 'RIDX_ROW_v1_' + ctx.key : '';
}
function _resultIndexFindIn_(ctx, sheet) {
  const cache = CacheService.getScriptCache(), ck = _resultIndexCacheKey_(ctx);
  if (ck) {
    const hit = Number(cache.get(ck) || 0);
    if (hit >= 2) {
      const v = sheet.getRange(hit,1,1,8).getValues()[0];
      if (String(v[0]).trim() === ctx.key) return {sheet,rowNumber:hit,values:v};
    }
  }
  const matches = _findRowNumbers_(sheet,1,ctx.key,true);
  if (!matches.length) return null;
  const rowNumber=matches[0];
  if (ck) { try { cache.put(ck, String(rowNumber), 21600); } catch(e) {} }
  return {sheet,rowNumber,values:sheet.getRange(rowNumber,1,1,8).getValues()[0]};
}
// 색인 행이 있으면 돌려주고, 없으면 null (새로 만들지 않음 — 읽기 전용 경로용)
function _resultIndexFind_(ctx) {
  const sheet = _logSS().getSheetByName('과제결과_색인');
  return sheet ? _resultIndexFindIn_(ctx, sheet) : null;
}
function _resultIndex_(ctx) {
  const find = sheet => _resultIndexFindIn_(ctx, sheet);
  const found = _resultIndexFind_(ctx);
  if (found) return found;
  // 새 색인 행 추가만 잠금 안에서 처리 (다른 요청이 먼저 만들었는지 다시 확인)
  return _withLock_(() => {
    const sheet = ensureSheetIn_(QBANK_LOG_BOOK_ID,'과제결과_색인',ASSIGNMENT_RESULT_INDEX_HEADERS);
    const again = find(sheet);
    if (again) return again;
    const rowNumber=sheet.getLastRow()+1;
    const values=[ctx.key,ctx.id,ctx.assignmentId,ctx.resultSheetName,0,0,'DIRTY',''];
    sheet.getRange(rowNumber,1,1,8).setValues([values]);
    const ck=_resultIndexCacheKey_(ctx);
    if (ck) { try { CacheService.getScriptCache().put(ck, String(rowNumber), 21600); } catch(e) {} }
    return {sheet,rowNumber,values};
  });
}

// DIRTY 표시와 함께 고유 표식을 남기고 돌려줍니다. 더 늦게 들어온 갱신이 있으면 표식이 바뀝니다.
function _markResultDirty_(entry) {
  const stamp=_nowIso()+'#'+_uuid().slice(0,8);
  entry.values[6]='DIRTY';entry.values[7]=stamp;
  entry.sheet.getRange(entry.rowNumber,7,1,2).setValues([['DIRTY',stamp]]);
  return stamp;
}

function _storedResultRows_(ctx,entry) {
  const v=entry.values;
  if (String(v[3])!==ctx.resultSheetName || Number(v[5])!==ctx.qids.length) return null;
  if (!ctx.qids.length) return [];
  if (Number(v[4])<2) return null;
  const sheet=_logSS().getSheetByName(ctx.resultSheetName);
  if (!sheet) return null;
  const rows=sheet.getRange(Number(v[4]),1,ctx.qids.length,14).getValues();
  const valid=rows.every((row,i)=>String(row[0])===ctx.assignmentId &&
    String(row[1]).toLowerCase()===ctx.id.toLowerCase() && String(row[4])===ctx.qids[i]);
  return valid?rows:null;
}

function _writeAssignmentResult_(ctx,entry,history,stamp,knownRows) {
  const existing=knownRows || _storedResultRows_(ctx,entry);
  let questions;
  if (existing) {
    questions=existing.map(row=>({qid:String(row[4]),extId:String(row[5]),type:String(row[6]),difficulty:String(row[7]),answer:String(row[8])}));
  } else {
    questions=getQuestionsByQids(ctx.qids,'result');
    if (questions.length!==ctx.qids.length) throw new Error('일부 문항 정보를 찾을 수 없습니다.');
  }
  const rows=questions.map((q,i)=>{
    const h=history[q.qid] || {};
    const submitted=h.empty===false && String(h.selected||'').trim()!=='';
    return [ctx.assignmentId,ctx.id,ctx.name,i+1,q.qid,String(q.extId||''),String(q.type||''),String(q.difficulty||''),
      String(q.answer||''),submitted?String(h.selected):'',submitted?h.isCorrect===true:'',Number(h.wrongCount)||0,
      h.wasWrong===true,submitted?String(h.lastSubmittedAt||''):''];
  });
  const reusable=existing && Number(entry.values[4])>=2;
  let start=0;
  if (rows.length && reusable) {
    // 이 과제 전용 구역을 덮어쓰므로 잠금이 필요 없습니다.
    start=Number(entry.values[4]);
    _logSS().getSheetByName(ctx.resultSheetName).getRange(start,1,rows.length,14).setValues(rows);
  } else if (rows.length) {
    // 시트 끝에 새 구역을 잡는 순간만 잠급니다.
    start=_withLock_(() => {
      const sheet=ensureSheetIn_(QBANK_LOG_BOOK_ID,ctx.resultSheetName,ASSIGNMENT_RESULT_HEADERS);
      const at=sheet.getLastRow()+1;
      sheet.getRange(at,1,rows.length,14).setValues(rows);
      return at;
    });
  }
  // 그 사이 새 제출이 DIRTY 표식을 바꿨다면 READY로 만들지 않습니다(다음 조회 때 최신 기록으로 재계산).
  _withLock_(() => {
    const current=entry.sheet.getRange(entry.rowNumber,1,1,8).getValues()[0];
    if (stamp && String(current[7])!==String(stamp)) return;
    entry.values=[ctx.key,ctx.id,ctx.assignmentId,ctx.resultSheetName,start,rows.length,'READY',_nowIso()];
    entry.sheet.getRange(entry.rowNumber,1,1,8).setValues([entry.values]);
  }, 10000);
  return rows;
}

// 과제 완료 기준: 모든 문항의 '가장 최근 답'이 정답일 때만 '완료'.
// (예전에는 모든 문항에 답만 하면 완료로 잠겨서, 오답을 고치지 못하는 문제가 있었습니다.)
// 오답이 남아 있는데 '완료'로 잠겨 있던 과제는 '미완료'로 되돌려 다시 풀 수 있게 합니다.
// forceComplete(브라우저가 보낸 값)는 더 이상 쓰지 않고, 서버 기록만으로 판단합니다.
function _syncResultSummary_(ctx,history,forceComplete) {
  let answered=0,strict=0,correctNow=0;
  Object.values(history).forEach(h=>{
    if(h && !h.empty && String(h.selected||'').trim()!=='') {
      answered++;
      if(h.isCorrect===true) correctNow++;
      if(h.isCorrect===true && !h.wasWrong) strict++;
    }
  });
  const total=(ctx.qids && ctx.qids.length) || ctx.totalCount || 0;
  const allCorrect=total>0 && correctNow>=total;
  const statusCell=ctx.assignmentSheet.getRange(ctx.assignmentRow,7);
  const current=String(statusCell.getValue()||'').trim();
  // 선생님이 '완료 처리'한 과제(L열 'Y')는 다시 제출해도 완료로 둡니다.
  const manual=String(ctx.assignmentSheet.getRange(ctx.assignmentRow,12).getValue()||'').trim()==='Y';
  const next=(allCorrect||manual)?'완료':'미완료';
  if(current!==next) statusCell.setValue(next);
  if(next==='완료' && current!=='완료') {
    let weekly=false;
    try { weekly=String(ctx.assignmentSheet.getRange(ctx.assignmentRow,9).getValue()||'').toUpperCase()==='TRUE'; } catch(e) {}
    _ptsEnqueue_(ctx.id,'asg_done',{asg:ctx.assignmentId,total:total,weekly:weekly});
  }
  ctx.assignmentSheet.getRange(ctx.assignmentRow,10,1,2).setValues([[answered,strict]]);
}

/* [한 번만 실행] 오답이 남았는데 '완료'로 잠긴 과제를 '미완료'로 되돌립니다.
 * GS 편집기에서 함수 목록의 fixWronglyCompletedAssignments 를 고르고 ▶실행 하세요.
 * 최근 days일(기본 120일) 안에 배부된 '완료' 과제만 검사합니다. 결과는 실행 로그에 나옵니다.
 */
function fixWronglyCompletedAssignments(days) {
  const limitDays=Number(days)||120;
  const sheet=_logSS().getSheetByName('과제');
  if(!sheet) return 'no sheet';
  const data=sheet.getDataRange().getValues();
  const since=Date.now()-limitDays*86400000;
  const started=Date.now();
  let checked=0,reopened=0,stopped=false;
  for(let i=1;i<data.length;i++){
    if(Date.now()-started>300000){stopped=true;break;} // 5분 넘으면 멈춤(다시 실행하면 이어서 검사)
    const row=data[i];
    if(String(row[6]||'').trim()!=='완료') continue;
    const t=new Date(row[1]).getTime();
    if(!isNaN(t) && t<since) continue;
    const sid=String(row[7]||'').trim(); if(!sid) continue;
    let qids=[];try{qids=Array.isArray(row[5])?row[5]:JSON.parse(row[5]);}catch(e){continue;}
    if(!Array.isArray(qids)||!qids.length) continue;
    checked++;
    const history=getAssignmentHistory(sid,qids.map(String),String(row[0]));
    const allCorrect=qids.every(q=>history[String(q)] && history[String(q)].isCorrect===true);
    if(!allCorrect){
      sheet.getRange(i+1,7).setValue('미완료');
      reopened++;
      console.log('미완료로 되돌림: '+row[2]+' / '+row[3]);
    }
  }
  const msg='검사 '+checked+'건, 되돌림 '+reopened+'건'+(stopped?' (시간 초과로 중간에 멈춤 → 한 번 더 실행하십시오)':'');
  console.log(msg);
  return msg;
}

function _resultResponse_(rows) {
  const qs=[],history={};
  rows.forEach(row=>{
    const qid=String(row[4]),selected=String(row[9]||'');
    qs.push({qid,extId:String(row[5]),type:String(row[6]),difficulty:String(row[7]),answer:String(row[8])});
    history[qid]={empty:selected.trim()==='',selected,isCorrect:row[10]===true,
      wrongCount:Number(row[11])||0,wasWrong:row[12]===true,correctAnswer:String(row[8])};
  });
  return {qs,history};
}

/* [속도] 과제결과 시트(READY)에 저장된 문항별 최신 답으로 풀이 기록을 만듭니다.
 * 전체 로그 시트를 검색하는 getAssignmentHistory와 같은 모양을 돌려줍니다.
 */
function _historyFromResultRows_(rows, qids) {
  const history={};
  _arr(qids).forEach(qid=>{history[qid]={empty:true,wrongCount:0,wasWrong:false,isCorrect:false,selected:'',correctAnswer:''};});
  rows.forEach(row=>{
    const qid=String(row[4]);
    if(!Object.prototype.hasOwnProperty.call(history,qid)) return;
    const selected=String(row[9]||'').trim();
    const wrongCount=Number(row[11])||0;
    if(selected==='' && !wrongCount) return;
    history[qid]={empty:false,selected,isCorrect:row[10]===true,wrongCount,wasWrong:row[12]===true,
      correctAnswer:String(row[8]||''),lastSubmittedAt:String(row[13]||'')};
  });
  return history;
}

// 최근 과제 상세와 배부기록 결과표 전용. 본문·보기·해설을 읽지 않습니다.
function getAssignmentResult(userOrId, ignoredQids, assignmentId) {
  _guardDirect_();
  // 읽기 전용 경로는 잠그지 않습니다. 재계산이 필요할 때도 행 추가 순간만 잠깁니다.
  const ctx=_resultContext_(userOrId,assignmentId);
  if (!ctx) throw new Error('과제를 찾을 수 없습니다. 목록을 새로고침하십시오.');
  const entry=_resultIndex_(ctx);
  let rows=entry.values[6]==='READY'?_storedResultRows_(ctx,entry):null;
  if (!rows) {
    const stamp=_markResultDirty_(entry);
    const history=getAssignmentHistory({id:ctx.id},ctx.qids,ctx.assignmentId,true);
    _syncResultSummary_(ctx,history,false);
    rows=_writeAssignmentResult_(ctx,entry,history,stamp);
  }
  return _resultResponse_(rows);
}

function logAttempt(payload) {
  let logCommitted=false,sessionId='',count=0;
  try {
    payload=payload||{};
    const user=payload.user;
    if (!user || !user.id) return {ok:false,msg:'Login required'};
    sessionId=_S(payload.sessionId)||_uuid();
    // 같은 제출이 재전송되어도 로그가 두 번 쌓이지 않도록 6시간 동안 기억합니다.
    const attemptKey=payload.attemptId?'ATTEMPT_'+String(payload.attemptId).slice(0,80):'';
    const cache=CacheService.getScriptCache();
    if (attemptKey) {
      const done=cache.get(attemptKey);
      if (done) return {ok:true,sessionId,count:Number(done)||0,duplicate:true};
    }
    const ts=_nowIso();
    const answers=(payload.answers||[]).filter(a=>a.selected && String(a.selected).trim()!=='');
    let ctx=null;
    try { ctx=payload.sessionId?_resultContext_(user,sessionId):null; } catch(e) { ctx=null; }
    const entry=ctx?_resultIndex_(ctx):null;
    const now=new Date(),tz=Session.getScriptTimeZone();
    const year=Utilities.formatDate(now,tz,'yyyy');
    const quarter=Math.ceil(Number(Utilities.formatDate(now,tz,'M'))/3);
    const rows=answers.map(a=>[ts,sessionId,String(user.id).trim(),_S(a.qid),String(_S(a.qid).split('!')[1]||''),
      _S(a.extId||''),_S(a.source),_S(a.type),_S(a.grade),_S(a.year),_S(a.month),_S(a.question).slice(0,200),
      _S(a.correctAnswer),_S(a.selected),a.isCorrect===true]);
    // 결과표 상태 확인 · DIRTY 표시 · 로그 추가를 한 잠금 안에서 처리합니다.
    // (동시에 들어온 제출이 서로의 답안을 빠뜨리지 않도록 순서를 고정)
    let stamp='', wasReady=false, firstEver=false;
    _withLock_(() => {
      if (entry) {
        entry.values=entry.sheet.getRange(entry.rowNumber,1,1,8).getValues()[0];
        wasReady=String(entry.values[6])==='READY';
        // [속도] 색인 줄이 막 만들어진 그대로(갱신 표식 없음 · 결과 자리 없음)면 이 과제에 답을 낸 적이 없습니다.
        // 잠금 안에서 보므로, 다른 기기의 제출이 먼저 들어왔다면 표식이 남아 있어 아래의 로그 검색으로 갑니다.
        firstEver=ctx.assignedYmd>=RIDX_RELIABLE_FROM && String(entry.values[6])==='DIRTY'
          && String(entry.values[7]||'')==='' && !(Number(entry.values[4])>0);
        stamp=_markResultDirty_(entry);
      }
      if(rows.length) {
        const currentLog=ensureSheetIn_(QBANK_LOG_BOOK_ID,`Logs_${year}_${quarter}Q`,[
          'Timestamp','SessionId','Name','QID','SheetCol','ExtID','Source','Type','Grade','Year','Month','Question','CorrectAnswer','Selected','IsCorrect'
        ]);
        currentLog.getRange(currentLog.getLastRow()+1,1,rows.length,15).setValues(rows);
      }
    }, 30000);
    logCommitted=true;count=rows.length;
    // [Firestore] 풀이 기록이 바뀌었으므로 이 과제의 OMR 복사본을 지웁니다(다음에 열 때 새로 씀).
    if (ctx && rows.length) _fsDeleteOMR_(user.id, ctx.assignmentId);
    if (rows.length) _qsTouch_(user.id);
    if (attemptKey) { try { cache.put(attemptKey,String(count),21600); } catch(e) {} }
    // 자동 포인트: 답안만 대기열에 적습니다(채점은 서버가 다시 함 → pointsProcessQueue)
    if (rows.length) {
      let weekly=false;
      try { if (ctx) weekly=String(ctx.assignmentSheet.getRange(ctx.assignmentRow,9).getValue()||'').toUpperCase()==='TRUE'; } catch(e) {}
      _ptsEnqueue_(user.id,'attempt',{asg:ctx?ctx.assignmentId:'',weekly:weekly,total:ctx?(ctx.qids.length||ctx.totalCount):0,
        answers:answers.map(a=>({qid:_S(a.qid),sel:String(a.selected)}))});
    }
    if(ctx) {
      // [속도] 직전 결과표가 최신(READY)이면 그 위에, 첫 제출이면 빈 기록 위에 이번 답안만 더합니다.
      // 전체 로그 검색은 둘 다 아닐 때만(갱신 중 DIRTY, 예전 과제).
      const stored=wasReady?_storedResultRows_(ctx,entry):null;
      let history;
      if (stored || firstEver) {
        history=stored?_historyFromResultRows_(stored,ctx.qids):_emptyHistory_(ctx.qids);
        answers.forEach(a=>{
          const qid=_S(a.qid);
          if(!Object.prototype.hasOwnProperty.call(history,qid)) return;
          const h=history[qid], correct=a.isCorrect===true;
          h.empty=false;
          if(!correct) {h.wrongCount++;h.wasWrong=true;}
          h.selected=String(a.selected).trim();h.isCorrect=correct;
          h.correctAnswer=_S(a.correctAnswer);h.lastSubmittedAt=ts;
        });
      } else {
        history=getAssignmentHistory({id:ctx.id},ctx.qids,sessionId,true);
      }
      _syncResultSummary_(ctx,history,payload.isComplete);
      _writeAssignmentResult_(ctx,entry,history,stamp,stored);
    }
    return {ok:true,sessionId,count};
  } catch(e) {
    // 원본 로그가 저장됐다면 재제출을 유도하지 않습니다. DIRTY 결과는 다음 조회에서 복구됩니다.
    if(logCommitted) return {ok:true,sessionId,count,resultPending:true,msg:String(e)};
    return {ok:false,msg:String(e)};
  }
}

/* [신규] 문제와 풀이 기록을 한 번에 로딩하는 통합 함수 */
// 이 날짜 이후 배부한 과제는, 답안을 한 번이라도 내면 '과제결과_색인'에 반드시 한 줄이 생깁니다(logAttempt).
// 그래서 색인에 줄이 없으면 아직 안 푼 과제이므로 로그 시트 검색을 건너뜁니다. (색인 기능 도입 2026-11-14 + 여유)
const RIDX_RELIABLE_FROM = 20261120;

function loadRetryData(user, qids, assignmentId, viewMode, fsHash) {
  let t = Date.now();
  const lap = name => { const n = Date.now(); _perfLog_('omr:' + name, n - t, true); t = n; };
  // 1. 문제 정보 가져오기 (1시간 캐시)
  const qs = getQuestionsByQids(qids, viewMode === 'omr');
  lap('questions');

  // 2. 풀이 기록: [속도] 과제결과 시트에 최신 결과(READY)가 있으면 그것을 씁니다.
  //    색인에 줄이 아예 없는 최근 과제는 '아직 안 푼 과제'로 보고 빈 기록을 돌려줍니다.
  //    그 밖(갱신 중 DIRTY, 예전 과제)은 예전처럼 로그 시트를 검색합니다.
  let history = null;
  try {
    const ctx = _resultContext_(user, assignmentId);
    const entry = ctx ? _resultIndexFind_(ctx) : null;
    if (entry && String(entry.values[6]) === 'READY') {
      const rows = _storedResultRows_(ctx, entry);
      if (rows) history = _historyFromResultRows_(rows, qids);
    } else if (ctx && !entry && ctx.assignedYmd >= RIDX_RELIABLE_FROM) {
      history = _emptyHistory_(qids);
    }
  } catch (e) { history = null; }
  if (!history) { history = getAssignmentHistory(user, qids, assignmentId); lap('history-logs'); }
  else lap('history');

  const out = { qs: qs, history: history };
  // [Firestore] 새 화면은 지금 보고 있는 복사본의 표식(fsHash)을 보냅니다. 내용이 다르면 복사본을 새로 씁니다.
  if (viewMode === 'omr' && fsHash !== undefined && fsHash !== null) {
    try {
      if (_fsOn_()) {
        const w = _fsOmrWrite_(user && user.id, assignmentId, out);
        if (w) {
          if (w.h !== String(fsHash || '')) { _fsCommit_([w.w]); lap('fs-write'); }
          out.h = w.h;
        }
      }
    } catch (e) { _fsErr_(e); }
  }
  return out;
}
function _emptyHistory_(qids) {
  const history = {};
  _arr(qids).forEach(qid => { history[qid] = { empty: true, wrongCount: 0, wasWrong: false, isCorrect: false, selected: '', correctAnswer: '' }; });
  return history;
}

function getWrongStats(user, sinceDays){
  const ss = _logSS();
  // user 객체에서 ID를 추출 (문자열로 넘어올 경우 대비)
  const targetId = (typeof user === 'object') ? String(user.id || '').trim().toLowerCase() : String(user || '').trim().toLowerCase();
  
  // 전체 시트 중 로그 시트만 필터링
  const logSheets = ss.getSheets().filter(sh => {
    const n = sh.getName();
    return n === QBANK_MASTER_LOG_SHEET || n.indexOf('Logs_') === 0;
  });

  if (logSheets.length === 0) return [];

  const tz = Session.getScriptTimeZone();
  const minTime = (sinceDays && sinceDays > 0) ? new Date(Date.now() - sinceDays * 24 * 3600 * 1000) : null;
  const agg = new Map();

  // 모든 로그 시트에서 대상 학생의 행만 찾아 읽습니다.
  logSheets.forEach(sheet => {
    const data = [[]].concat(_studentLogRows_(sheet, targetId));
    for (let i = 1; i < data.length; i++) {
      const r = data[i];
      const rowUserId = String(r[2] || '').trim().toLowerCase();
      
      // 해당 학생의 기록이 아니면 건너뜀
      if (rowUserId !== targetId) continue;

      const tsStr = String(r[0] || '');
      const ts = new Date(tsStr);
      if (minTime && ts < minTime) continue;

      const qid = String(r[3] || '');
      if (!qid) continue;

      const isCorrect = (r[14] === true);
      const selected = String(r[13] || '').trim();
      
      // 풀지 않은 빈 답안 제출은 오답 통계에서 제외
      if (!isCorrect && selected === '') continue;

      const sheetCol = String(r[4] || '');
      const extId = String(r[5] || '');
      const source = String(r[6] || '');
      const type = String(r[7] || '');
      const grade = String(r[8] || '');
      const year = String(r[9] || '');
      const month = String(r[10] || '');

      if (!agg.has(qid)) {
        let numFromExt = ''; 
        const m = extId.match(/(\d+)\s*$/); 
        if (m) numFromExt = m[1];
        const number = numFromExt || sheetCol;
        
        agg.set(qid, {
          qid, grade, year, month, type, source, number, 
          wrongCount: isCorrect ? 0 : 1,
          lastTs: ts, 
          lastIsCorrect: isCorrect
        });
      } else {
        const it = agg.get(qid);
        if (!isCorrect) it.wrongCount += 1;
        
        // 더 나중에 푼 기록이 있으면 최종 상태 갱신
        if (ts > it.lastTs) { 
          it.lastTs = ts; 
          it.lastIsCorrect = isCorrect; 
        }
      }
    }
  });

  // 오답 이력이 있는(wrongCount > 0) 항목만 배열로 변환
  const out = Array.from(agg.values())
    .filter(it => it.wrongCount > 0)
    .map(it => ({
      ...it,
      fixed: it.lastIsCorrect === true,
      lastTs: Utilities.formatDate(it.lastTs, tz, 'yyyy-MM-dd HH:mm:ss')
    }));

  // 정렬: 최신 풀이일 역순 -> 학년 -> 년도 -> 월 -> 번호
  out.sort((a,b)=>{
    if (b.lastTs.localeCompare(a.lastTs) !== 0) return b.lastTs.localeCompare(a.lastTs);
    if ((a.grade||'').localeCompare(b.grade||'') !== 0) return (a.grade||'').localeCompare(b.grade||'');
    if ((b.year||'').localeCompare(a.year||'') !== 0) return (b.year||'').localeCompare(a.year||'');
    if ((a.month||'').localeCompare(b.month||'') !== 0) return (a.month||'').localeCompare(b.month||'');
    const an = Number(a.number||0), bn = Number(b.number||0);
    return (isNaN(an)||isNaN(bn)) ? String(a.number||'').localeCompare(String(b.number||'')) : (an - bn);
  });
  
  return out;
}

/* [오답노트 v2] 학생이 푼 모든 문항의 '과제(세션)별 첫 시도' 기록을 돌려줍니다.
 * - 같은 과제에서 여러 번 다시 풀어도 한 번만 셉니다. (과제출제·주간평가 통계와 같은 기준)
 * - 기간(7일/30일/전체)·유형·난이도별 정답률은 브라우저에서 계산합니다.
 * - 고침 여부는 어디서 풀었든 '가장 마지막 시도'가 정답인지로 정합니다.
 * 반환: { v:2, items:[{ qid, grade, year, month, detail, type, number, difficulty, last, lastCorrect, a:[[초, 정답1/0], ...] }] }
 */
// [속도] 답안 기록 시트를 매번 훑지 않고 '풀이요약'(_dgLoad_)에서 꺼냅니다. 그 학생이 새로 답을 낼 때까지 서버가 기억합니다(6시간).
function getWrongNote(user) {
  const targetId = (typeof user === 'object') ? String((user && user.id) || '').trim().toLowerCase() : String(user || '').trim().toLowerCase();
  if (!targetId) return { v: 2, items: [] };

  const ver = _qsVersions_(targetId);   // 기록을 읽기 전에 정합니다(읽는 사이 낸 답이 빠진 채 기억되지 않도록)
  const notes = _qsCached_(ver && ('WNOTE1_' + targetId + '_' + ver['QS_VER'] + '_' + ver['QS_VER_' + targetId]),
                           () => _dgNotes_(_dgGet_(targetId)));

  // 학년·유형·난이도는 문항 목록에서 새로 붙입니다(선생님이 고친 것이 바로 보이도록). 목록에 없는 문항만 답안 기록의 값을 씁니다.
  const meta = new Map();
  try { gatherAllCols_().forEach(q => meta.set(String(q.qid), q)); } catch (e) { console.error('오답노트 메타 읽기 실패', e); }
  const items = notes.map(n => {
    const m = meta.get(n.qid) || {}, f = n.f || [];
    const mm = String(n.ext || '').match(/(\d+)\s*$/);
    return {
      qid: n.qid,
      grade: String(m.grade || f[0] || ''),
      year: String(m.year || f[1] || ''),
      month: String(m.month || f[2] || ''),
      detail: String(m.detail || ''),
      type: String(m.type || f[3] || ''),
      number: mm ? mm[1] : String(f[4] || ''),
      difficulty: String(m.difficulty == null ? '' : m.difficulty),
      last: n.last, lastCorrect: n.ok, a: n.a
    };
  });
  return { v: 2, items: items };
}

/**************************************
 * 3) 과제(Assignment) 배부 및 관리 시스템
 **************************************/

// 과제 데이터 저장 (관리자가 출력 시 실행)
function createAssignment(targetUserObj, filterSummary, qids, isWeekly) {
  _guardDirect_();
  try {
    const assignmentId = Utilities.getUuid();
    const date = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    const qidString = JSON.stringify(qids);
    const count = qids.length;
    
    const title = filterSummary || '선택 출제 과제';
    const weeklyTag = isWeekly ? 'TRUE' : '';
    // 잠금은 '과제' 시트에 행을 붙이는 순간에만 잡습니다. (잠금을 못 잡으면 오류로 알려 줍니다)
    _withLock_(() => {
      const sheet = _assignmentSheet_();
      // J/K열(제출 수, 정답 수)을 0으로 기록해 두면 배부기록 조회 때 로그를 다시 계산하지 않습니다.
      sheet.appendRow([
          assignmentId, date, targetUserObj.name, title, count, 
          qidString, '미완료', targetUserObj.id, weeklyTag, 0, 0
      ]);
    }, 30000);

    // 주간평가는 수업 시간에 종이로 보므로 휴대폰 알림을 보내지 않습니다.
    if (!isWeekly) _pushAssignment_([targetUserObj && targetUserObj.id], title, count);
    _fsPrewriteOMR_([{ sid: targetUserObj && targetUserObj.id, aid: assignmentId }], qids);
    // 인쇄용 문항 본문은 잠금을 푼 뒤 읽어 함께 전달 (1-Trip 유지)
    const qs = getQuestionsByQids(qids);
    _qaTouch_([targetUserObj && targetUserObj.id]);   // 이 학생의 배부 기록만 새로 읽게 함 (다른 학생·풀이 통계는 그대로)
    return { success: true, assignmentId: assignmentId, qs: qs, title: title };
  } catch (e) {
    return { error: String(e && e.message ? e.message : e) };
  }
}

// '과제' 시트를 돌려줍니다(없으면 만듭니다). 잠금 안에서 호출합니다.
function _assignmentSheet_() {
  const ss = _logSS();
  let sheet = ss.getSheetByName('과제');
  if (!sheet) {
    sheet = ss.insertSheet('과제');
    sheet.appendRow(['ID', '배부일', '학생이름', '과제명', '문항수', '문항목록(JSON)', '상태', '학생ID', '주간평가여부']);
  }
  return sheet;
}

/* [추가] 여러 학생에게 동일한 과제를 일괄 생성 (순서 보장) */
function createBulkAssignments(userList, title, qids) {
  _guardDirect_();
  try {
    const date = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    const qidString = JSON.stringify(qids);
    const count = qids.length;

    // 학생 수만큼 appendRow를 반복하지 않고 한 번에 기록합니다.
    const newRows = userList.map(user => [
      Utilities.getUuid(), date, user.name, title, count,
      qidString, '미완료', user.id, '', 0, 0
    ]);
    if (newRows.length) {
      _withLock_(() => {
        const sheet = _assignmentSheet_();
        sheet.getRange(sheet.getLastRow() + 1, 1, newRows.length, 11).setValues(newRows);
      }, 30000);
      _pushAssignment_(userList.map(u => u && u.id), title, count);
      _fsPrewriteOMR_(newRows.map(r => ({ sid: r[7], aid: r[0] })), qids);
    }

    const qs = getQuestionsByQids(qids);
    _qaTouch_(userList.map(u => u && u.id));
    return { success: true, count: userList.length, qs: qs };
  } catch (e) {
    return { error: String(e && e.message ? e.message : e) };
  }
}


// 학생용: 과제 완료 처리 (채점 후 호출)
function getAdminQuestionInventory(studentIdInput) {
  _guardDirect_();
  const allQuestions = gatherAllCols_();
  const questionStats = {}; 
  const ss = _logSS();
  
  let targetId = String(studentIdInput).trim().toLowerCase();

  // 1. 모든 로그 시트 찾기 (StudentLogs + Logs_로 시작하는 모든 시트)
  const logSheets = ss.getSheets().filter(sh => {
    const name = sh.getName();
    return name === QBANK_MASTER_LOG_SHEET || name.indexOf('Logs_') === 0;
  });

  const sessionStats = {};

  // 2. 모든 로그 시트 순회
  logSheets.forEach(sh => {
    const data = [[]].concat(_studentLogRows_(sh, targetId));
    for (let i = 1; i < data.length; i++) {
      // 데이터 예시 기준: C열(index 2)이 학생 ID(Name)
      const rowUserId = String(data[i][2] || '').trim().toLowerCase();
      if (rowUserId !== targetId) continue;

      const rowTs = new Date(data[i][0]);
      const sessionId = String(data[i][1] || '').trim(); // B열: 과제ID
      const qid = String(data[i][3] || '').trim();      // D열: QID
      const extId = String(data[i][5] || '').trim();    // F열: ExtID
      const isCorrect = data[i][14];                    // O열: 정답여부
      const selected = String(data[i][13] || '').trim(); // N열: 학생답

      const key = extId || qid; 
      if (!key) continue;

      if (!sessionStats[key]) sessionStats[key] = {};
      if (!sessionStats[key][sessionId]) {
        sessionStats[key][sessionId] = { isSolved: false, wrongCount: 0, lastTs: rowTs };
      }

      const curr = sessionStats[key][sessionId];
      if (rowTs > curr.lastTs) curr.lastTs = rowTs;
      if (isCorrect === true) curr.isSolved = true;
      else if (isCorrect === false && selected !== '') curr.wrongCount++;
    }
  });

  // 3. 가장 최근 세션의 기록만 추출
  for (const key in sessionStats) {
    let latestSess = null;
    let maxTs = -1;
    for (const sId in sessionStats[key]) {
      const ts = (sessionStats[key][sId].lastTs instanceof Date) ? sessionStats[key][sId].lastTs.getTime() : 0;
      if (ts > maxTs) { maxTs = ts; latestSess = sessionStats[key][sId]; }
    }
    if (latestSess) {
      questionStats[key] = { isSolved: latestSess.isSolved, wrongCount: latestSess.wrongCount, lastTs: latestSess.lastTs };
    }
  }

  // 4. 인벤토리 매핑 (학년 통합 인덱스 기반)
  return allQuestions.map(q => {
    const qExt = String(q.extId || '').trim();
    const stat = questionStats[qExt] || questionStats[q.qid] || { isSolved: false, wrongCount: 0 };
    return {
      qid: q.qid, grade: q.grade, year: q.year, month: q.month, detail: q.detail, type: q.type, difficulty: q.difficulty,
      number: q.extId || '', isSolved: stat.isSolved, wrongCount: stat.wrongCount,
      lastTs: stat.lastTs ? Utilities.formatDate(stat.lastTs, Session.getScriptTimeZone(), "yyyy-MM-dd") : null,
      groupHash: q.linkedId || q.extId || q.qid
    };
  });
}



// ★ [최적화] 미완료 및 완료 과제를 한 번에 묶어서 반환하는 통합 함수 (시트 1회 단일 스캔)
function getAllMyAssignments(user) {
  const ss = _logSS();
  const sheet = ss.getSheetByName('과제');
  if (!sheet) return { active: [], completed: [] };

  const active = [];
  const completed = [];

  const targetId = (typeof user === 'object') ? String(user.id || '').trim() : '';
  const targetName = (typeof user === 'object') ? String(user.name || '').trim() : String(user || '').trim();

  // 과제 시트 전체(모든 학생의 문항 JSON 포함) 대신 H열(학생ID)·C열(이름)이 일치하는 행만 읽습니다.
  // 이름 검색은 학생ID가 없는 구형 과제용이며, 아래 isMatch에서 동명이인을 다시 걸러냅니다.
  const rowNumbers = targetId ? _findRowNumbers_(sheet, 8, targetId, true) : [];
  if (targetName) rowNumbers.push(..._findRowNumbers_(sheet, 3, targetName, true));
  const width = Math.min(11, sheet.getMaxColumns());
  const data = [[]].concat(_readRowNumbers_(sheet, rowNumbers, width)
    .sort((a, b) => a.rowNumber - b.rowNumber).map(item => item.values));

  const d = new Date();
  d.setMonth(d.getMonth() - 3);
  const thresholdTime = d.getTime();
  const tz = Session.getScriptTimeZone();

  // 최신순 탐색
  for (let i = data.length - 1; i >= 1; i--) {
    const row = data[i];
    const rowId = String(row[7] || '').trim();
    const rowName = String(row[2] || '').trim();
    const status = String(row[6] || '').trim();

    const isMatch = (rowId && targetId) ? (rowId === targetId) : (rowName === targetName);
    if (!isMatch) continue;

    let dateValue = row[1];
    let rowTime = 0;
    if (dateValue instanceof Date) {
      rowTime = dateValue.getTime();
      try { dateValue = Utilities.formatDate(dateValue, tz, 'yyyy-MM-dd HH:mm'); } catch(e) { dateValue = String(dateValue); }
    } else {
      rowTime = new Date(dateValue).getTime();
    }

    if (status === '미완료') {
      active.push({
        id: row[0],
        date: dateValue,
        title: row[3],
        count: row[4],
        qids: row[5],
        isWeekly: String(row[8] || '').trim().toUpperCase() === 'TRUE'
      });
    } else if (status === '완료') {
      if (thresholdTime > 0 && !isNaN(rowTime) && rowTime < thresholdTime) continue;
      completed.push({
        id: row[0],
        date: dateValue,
        student: rowName,
        title: row[3],
        count: row[4],
        qids: row[5],
        status: status,
        isWeekly: String(row[8] || '').trim().toUpperCase() === 'TRUE',
        studentId: rowId
      });
    }
  }
  return { active: active, completed: completed };
}

// 2. 특정 과제 문항들의 과거 풀이 기록(정답 여부) 가져오기
function getAssignmentHistory(userOrId, qids, targetSessionId, includeTimestamp) {
  const ss=_logSS();
  const targetId=String(typeof userOrId==='object'?userOrId.id:userOrId).trim().toLowerCase();
  const sessionId=String(targetSessionId||'').trim();
  const history={}, latest={};
  _arr(qids).forEach(qid=>{history[qid]={empty:true,wrongCount:0,wasWrong:false,isCorrect:false,selected:'',correctAnswer:''};});
  if(!targetId || !sessionId || !Object.keys(history).length) return history;
  // [속도] 이 과제의 답안이 들어 있을 수 있는 로그 시트만 봅니다. (배부일 이전 분기 시트는 건너뜀)
  const sheets=_historySheets_(ss,sessionId);
  sheets.forEach(sheet=>{
    const numbers=_findRowNumbers_(sheet,2,sessionId,true);
    // 해당 과제의 행만 묶어서 읽고 타 학생 기록은 다시 검증합니다.
    _readRowNumbers_(sheet,numbers,15).forEach(item=>{
      const row=item.values, qid=String(row[3]);
      if(String(row[2]).trim().toLowerCase()!==targetId || !Object.prototype.hasOwnProperty.call(history,qid)) return;
      const entry=history[qid], selected=String(row[13]).trim(), correct=row[14]===true;
      entry.empty=false;
      if(!correct && selected!=='') {entry.wrongCount++;entry.wasWrong=true;}
      const time=new Date(row[0]).getTime();
      // 분기 시트 순서와 무관하게 가장 최근 답안을 복원합니다.
      const stamp=isNaN(time)?0:time;
      if(latest[qid]===undefined || stamp>=latest[qid]) {
        latest[qid]=stamp;entry.selected=selected;entry.isCorrect=correct;entry.correctAnswer=String(row[12]);
        if (includeTimestamp) entry.lastSubmittedAt = row[0] instanceof Date
          ? Utilities.formatDate(row[0],Session.getScriptTimeZone(),'yyyy-MM-dd HH:mm:ss') : String(row[0]);
      }
    });
  });
  return history;
}

// [GS 파일 하단에 추가] 관리자용: 전체 과제 기록 초고속 조회 (로그 스캔 제거 + 과거 과제 자동 동기화)
function getAllAssignmentsForAdmin(searchName, loadAll) {
  _guardDirect_();
  const t0 = Date.now();
  const ss = _logSS();
  const sheet = ss.getSheetByName('과제');
  if (!sheet) return [];

  const rawList = [];
  const query = String(searchName || '').trim().toLowerCase();
  // 선생님은 담당 학생 과제만, 원장은 전부(+ 담당 선생님 표시)
  const me = _REQ_MGR_;
  const scope = _mgrScopeIds_(me);
  const scopeNames = scope ? new Set(me.members.filter(m => m.role !== 'manager').map(m => m.name)) : null;
  let mgrOf = null;
  if (me && me.dir) {
    mgrOf = {};
    const mgrName = {};
    me.members.forEach(m => { if (m.role === 'manager') mgrName[m.id] = m.name; });
    me.members.forEach(m => { if (m.role !== 'manager') mgrOf[m.id.toLowerCase()] = { id: m.d, name: mgrName[m.d] || '' }; });
  }

  let thresholdTime = 0;
  if (loadAll !== true) {
    const d = new Date();
    d.setMonth(d.getMonth() - 3);
    thresholdTime = d.getTime();
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  // 과제는 배부 순서대로 쌓이므로, B열(배부일)만 먼저 읽어 기간 안의 첫 행부터만 본문을 읽습니다.
  let firstRow = 2;
  if (thresholdTime > 0) {
    const dates = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    let found = -1;
    for (let k = 0; k < dates.length; k++) {
      const t = new Date(dates[k][0]).getTime();
      if (!isNaN(t) && t >= thresholdTime) { found = k; break; }
    }
    if (found === -1) return [];
    firstRow = 2 + found;
  }
  const body = sheet.getRange(firstRow, 1, lastRow - firstRow + 1, Math.min(11, sheet.getMaxColumns())).getValues();
  _perfLog_('hist:read', Date.now() - t0, true);   // [속도 기록] 시트 읽기까지 걸린 시간
  // 기존 루프(행번호 = i + 1)를 그대로 쓰기 위해 앞쪽을 빈 배열로 채웁니다.
  const data = new Array(firstRow - 1).fill(null).concat(body);

  // 1. 기본 과제 정보 수집 (최신순 탐색)
  for (let i = data.length - 1; i >= firstRow - 1; i--) {
    const row = data[i];
    let dateValue = row[1];
    if (!dateValue) continue;

    const rowTime = new Date(dateValue).getTime();
    if (thresholdTime > 0 && !isNaN(rowTime) && rowTime < thresholdTime) {
      continue; 
    }

    const studentName = String(row[2] || '');
    if (query && !studentName.toLowerCase().includes(query)) continue;
    const rowSid = String(row[7] || '').trim();
    if (scope && (rowSid ? !scope.has(rowSid.toLowerCase()) : !scopeNames.has(studentName.trim()))) continue;

    try { 
      dateValue = Utilities.formatDate(new Date(dateValue), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm'); 
    } catch(e) { dateValue = String(dateValue); }

    // J열(index 9)과 K열(index 10)에 이미 기록된 숫자가 있는지 확인
    const hasJ = row.length > 9 && row[9] !== '';
    const hasK = row.length > 10 && row[10] !== '';

    rawList.push({
      id: String(row[0]), // SessionId
      date: dateValue,
      student: studentName,
      title: String(row[3]),
      totalCount: parseInt(row[4], 10) || 0,
      qids: row[5],
      status: String(row[6]),
      isWeekly: String(row[8] || '').trim().toUpperCase() === 'TRUE',
      studentId: String(row[7] || '').trim(),
      rowIndex: i + 1, // 시트 행 번호
      answeredCount: hasJ ? parseInt(row[9], 10) : null,
      strictCorrectCount: hasK ? parseInt(row[10], 10) : null
    });
  }

  if (rawList.length === 0) return [];

  // ★ 2. 과거 과제 자동 동기화 (J, K열이 비어있는 행만 딱 1회 계산 후 영구 저장)
  const needBackfill = rawList.filter(r => r.answeredCount === null || r.strictCorrectCount === null);

  // 새 과제는 생성 시 0으로 기록되므로 보통 비어 있지 않습니다. 소수만 비었으면 과제별로 해당 행만 조회합니다.
  if (needBackfill.length > 0 && needBackfill.length <= 15 && needBackfill.every(r => r.studentId)) {
    needBackfill.forEach(item => {
      let qids = [];
      try { qids = Array.isArray(item.qids) ? item.qids : JSON.parse(item.qids); } catch(e) {}
      const history = getAssignmentHistory(item.studentId, qids, item.id);
      let answered = 0, strict = 0;
      Object.values(history).forEach(h => {
        if (h && !h.empty && String(h.selected || '').trim() !== '') {
          answered++;
          if (h.isCorrect === true && !h.wasWrong) strict++;
        }
      });
      item.answeredCount = answered;
      item.strictCorrectCount = strict;
      try { sheet.getRange(item.rowIndex, 10, 1, 2).setValues([[answered, strict]]); } catch(e) {}
    });
  } else if (needBackfill.length > 0) {
    // 과거 데이터가 많이 비어 있는 첫 1회만 로그 전체를 훑어 채웁니다(이후에는 시트에 저장된 값 사용).
    const logSheets = ss.getSheets().filter(sh => {
      const n = sh.getName();
      return n === QBANK_MASTER_LOG_SHEET || n.indexOf('Logs_') === 0;
    });

    const needSessionIds = new Set(needBackfill.map(r => r.id));
    const statsMap = {}; 

    logSheets.forEach(sh => {
      const logData = sh.getDataRange().getValues();
      for (let j = 1; j < logData.length; j++) {
        const sId = String(logData[j][1]).trim();
        if (!needSessionIds.has(sId)) continue;

        if (!statsMap[sId]) {
          statsMap[sId] = { answered: new Set(), everWrong: new Set(), correct: new Set() };
        }

        const qid = String(logData[j][3]);
        const isCorrect = logData[j][14] === true;
        const selected = String(logData[j][13]).trim();

        if (selected !== "") {
          statsMap[sId].answered.add(qid);
          if (!isCorrect) statsMap[sId].everWrong.add(qid);
          if (isCorrect) statsMap[sId].correct.add(qid);
          else statsMap[sId].correct.delete(qid);
        }
      }
    });

    // 계산된 과거 과제 수치를 시트 J열, K열에 즉시 영구 기록
    needBackfill.forEach(item => {
      const stats = statsMap[item.id] || { answered: new Set(), everWrong: new Set(), correct: new Set() };
      item.answeredCount = stats.answered.size;
      let strictCorrect = 0;
      stats.correct.forEach(qid => {
        if (!stats.everWrong.has(qid)) strictCorrect++;
      });
      item.strictCorrectCount = strictCorrect;

      try {
        sheet.getRange(item.rowIndex, 10, 1, 2).setValues([[item.answeredCount, item.strictCorrectCount]]);
      } catch(e) {}
    });
  }

  // ★ 3. E열(총문항)과 J열(푼개수)을 비교하여 상태 판정 (로그 스캔 완전 생략)
  return rawList.map(item => {
    const answeredCount = item.answeredCount || 0;
    const strictCorrectCount = item.strictCorrectCount || 0;

    // '완료'는 모든 문항을 맞혔을 때(과제 시트 G열)만. 다 풀었지만 오답이 남았으면 '오답 수정 중'
    let displayStatus = "";
    if (String(item.status).trim() === '완료') {
      displayStatus = "완료";
    } else if (answeredCount === 0) {
      displayStatus = "미완료";
    } else if (answeredCount < item.totalCount) {
      displayStatus = "진행 중";
    } else {
      displayStatus = "오답 수정 중";
    }

    return {
      id: item.id,
      date: item.date,
      student: item.student,
      title: item.title,
      totalCount: item.totalCount,
      qids: item.qids,
      status: item.status,
      isWeekly: item.isWeekly,
      studentId: item.studentId,
      displayStatus: displayStatus,
      answeredCount: answeredCount,
      strictCorrectCount: strictCorrectCount,
      mgr: mgrOf ? (mgrOf[String(item.studentId).toLowerCase()] || { id: '', name: '' }) : undefined   // 원장 화면: 담당 선생님
    };
  });
}


function getRecentAssignmentsForStudent(user, limit) {
  _guardDirect_();
  if(!user || !user.id) return [];
  const sheet=_logSS().getSheetByName('과제');
  if(!sheet) return [];
  const studentId=String(user.id).trim(), name=String(user.name||'').trim();
  const numbers=_findRowNumbers_(sheet,8,studentId,true);
  // 구형 과제(ID 미저장)는 이름으로만 보완하고, 다른 ID의 동명이인은 제외
  if(name) numbers.push(..._findRowNumbers_(sheet,3,name,true));
  const rows=_readRowNumbers_(sheet,numbers,11)
    .filter(item=>{const row=item.values,id=String(row[7]||'').trim();return id?id===studentId:String(row[2]||'').trim()===name;})
    .sort((a,b)=>b.rowNumber-a.rowNumber);
  const d=new Date();d.setMonth(d.getMonth()-3);
  const selected=rows.filter(item=>{
    const value=item.values[1];if(!value) return false;
    const time=new Date(value).getTime();return isNaN(time)||time>=d.getTime();
  }).slice(0,Math.max(1,Math.min(Number(limit)||5,20)));
  const tz=Session.getScriptTimeZone();
  return selected.map(item=>{
    const row=item.values;
    let answered=row[9]!=='' && row[9]!=null?Number(row[9]):null;
    let strict=row[10]!=='' && row[10]!=null?Number(row[10]):null;
    if(answered===null || strict===null) {
      let qids=[];try{qids=Array.isArray(row[5])?row[5]:JSON.parse(row[5]);}catch(e){}
      const history=getAssignmentHistory(user,qids,row[0]);
      const entries=Object.values(history).filter(h=>!h.empty && String(h.selected||'').trim()!=='');
      answered=entries.length;strict=entries.filter(h=>h.isCorrect && !h.wasWrong).length;
    }
    const totalCount=parseInt(row[4],10)||0;
    let date=row[1];try{date=Utilities.formatDate(new Date(date),tz,'yyyy-MM-dd HH:mm');}catch(e){date=String(date);}
    return {id:String(row[0]),date,student:String(row[2]),title:String(row[3]),totalCount,qids:row[5],
      status:String(row[6]),isWeekly:String(row[8]||'').trim().toUpperCase()==='TRUE',studentId:String(row[7]||'').trim(),
      answeredCount:answered||0,strictCorrectCount:strict||0,
      displayStatus:String(row[6]).trim()==='완료'?'완료':!answered?'미완료':answered<totalCount?'진행 중':'오답 수정 중'};
  });
}

// opts(새 화면만 보냄): { register: 처음 비밀번호·PIN 만들기 창에서 온 요청, boot: 학생 첫 화면 데이터도 함께 받기,
//   noHome: 공지·포인트는 빼기(첫 화면이 뜬 뒤 화면이 getStudentHome으로 따로 받음) }
function doLogin(inputId, includeManagedStudents, password, opts) {
  opts = (opts && typeof opts === 'object') ? opts : null;
  // [속도 기록] 부분마다 걸린 시간을 '속도' 화면에 따로 남깁니다(어디가 느린지 보려고).
  let t = Date.now();
  const lap = name => { const n = Date.now(); _perfLog_('login:' + name, n - t, true); t = n; };
  const memVer = _cacheVer_('MEM_VER');   // 시트를 읽기 전의 멤버 버전 (_loginRemember_에서 씀)
  const ss = _logSS();                    // 이번 요청의 다른 부분(과제·공지)도 같이 써서 파일을 한 번만 엽니다.
  const sheet = ss.getSheetByName('멤버');
  if (!sheet) return { error: '멤버 시트가 없습니다. 관리자에게 문의하십시오.' };

  const lastRow = sheet.getLastRow();
  const data = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 4).getValues() : [];
  lap('members');
  // 멤버 A:D만 읽고 헤더(1행)를 제외하여 검색
  // A열:ID, B열:이름, C열:권한(관리자/학생), D열:담당자ID
  const cleanId = String(inputId || '').trim();
  
  for (let i = 0; i < data.length; i++) {
    const rowId = String(data[i][0] || '').trim(); // A열
    if (rowId === cleanId) {
      
      // ★ [수정] 한글 '관리자'를 영문 'manager'로 변환하는 로직 추가
      const rawRole = String(data[i][2] || '').trim(); // C열
      let roleCode = 'student'; // 기본값
      
      if (rawRole === '관리자' || rawRole.toLowerCase() === 'manager' || _isDirRaw_(rawRole)) {
        roleCode = 'manager';
      }
      if (rawRole === '휴원') return { error: '휴원 중인 계정입니다. 선생님께 문의해 주십시오.' };

      const result = {
        success: true,
        id: rowId,
        name: String(data[i][1] || '').trim(), // B열
        role: roleCode,                        // 변환된 권한 코드 (manager/student)
        // D열: 학생은 담당 관리자 ID, 관리자는 비밀번호(화면으로 내보내지 않음)
        managerId: roleCode === 'manager' ? '' : String(data[i][3] || '').trim()
      };
      if (_isDirRaw_(rawRole)) result.director = true;   // 원장: 전체 학생을 보는 관리자
      if (roleCode === 'manager') {
        // 관리자는 비밀번호 확인을 통과해야 로그인됩니다. (최초 로그인 시 D열에 등록)
        const auth = _managerLogin_(sheet, i + 2, rowId, password, opts);
        lap('auth');
        if (auth.response) return auth.response;
        result.token = auth.token;
        _loginRemember_(memVer, data, rowId, { role: 'manager', d: auth.stored, pin: '' });
        if (auth.firstTime) result.passwordCreated = true;
      } else {
        // 학생은 PIN(숫자 4~6자리)을 확인합니다. (최초 로그인 시 PIN 열에 등록)
        const auth = _studentLogin_(sheet, i + 2, rowId, password, opts);
        lap('auth');
        if (auth.response) return auth.response;
        result.token = auth.token;
        _loginRemember_(memVer, data, rowId, { role: 'student', d: result.managerId, pin: auth.stored });
        if (auth.firstTime) result.pinCreated = true;
      }
      if (includeManagedStudents === true && roleCode === 'manager') {
        result.managedStudents = _managedStudentsFromRows_(data, rowId);
      }
      if (roleCode !== 'manager') {
        // [속도] 새 화면(noHome)은 공지·포인트를 첫 화면이 뜬 뒤 따로 받습니다. 예전 화면에는 지금처럼 같이 보냅니다.
        if (!(opts && opts.noHome)) {
          try { result.home = getStudentHome(rowId); } catch (e) { /* 공지를 못 읽어도 로그인은 진행 */ }
          lap('home');
        }
        // [속도] 첫 화면에 꼭 필요한 과제 목록도 같이 보내 요청 한 번을 줄입니다.
        if (opts && opts.boot) {
          try { result.boot = getStudentBootstrap({ id: rowId, name: result.name }); } catch (e) { /* 화면이 따로 다시 받음 */ }
        }
      }
      return result;
    }
  }
  return { error: 'ID를 찾을 수 없습니다.' };
}

/* ===================== [속도] 학생 로그인 묶음 =====================
 * 로그인 직후 화면이 따로따로 묻던 것(과제 목록·문제 필터·단어장·맨 위 과제 OMR)을 한 번에 돌려줍니다.
 * 하나가 실패해도 나머지는 보내고, 화면은 빠진 것만 예전 방식으로 다시 묻습니다.
 */
function getStudentBootstrap(user) {
  if (!user || !user.id) return {};
  const out = {};
  // [속도 기록] 부분마다 걸린 시간을 '속도' 화면에 따로 남깁니다(어디가 느린지 보려고).
  let t = Date.now();
  const lap = name => { const n = Date.now(); _perfLog_('boot:' + name, n - t, true); t = n; };
  // [속도] 로그인을 기다리게 하는 것은 첫 화면에 꼭 필요한 과제 목록뿐입니다.
  // 문제 범위·단어장은 첫 화면이 뜬 뒤 화면이 따로 받고, 과제 OMR은 학생이 과제를 누를 때 받습니다.
  // (예전에는 여기서 맨 위 과제 OMR까지 받아 로그인이 평균 9초 넘게 걸렸습니다)
  try { out.assignments = getAllMyAssignments(user); } catch (e) { out.assignments = null; }
  lap('assignments');
  return out;
}

// 관리자가 담당하는 학생 목록 가져오기
function getManagedStudents(managerId) {
  _guardDirect_();
  // [속도] 관리자 인증을 확인하면서 이미 받은 멤버 목록을 씁니다(시트를 다시 읽지 않음).
  if (_REQ_MGR_) {
    const mgrId = String(managerId || '').trim();
    return _REQ_MGR_.allMembers.filter(m => m.st && m.d === mgrId).map(m => ({ id: m.id, name: m.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  const sheet = _logSS().getSheetByName('멤버');
  if (!sheet) return [];

  const lastRow = sheet.getLastRow();
  const data = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 4).getValues() : [];
  return _managedStudentsFromRows_(data, managerId);
}

// 로그인에서 이미 읽은 멤버 A:D 배열을 재사용합니다. 헤더는 제외한 배열입니다.
function _managedStudentsFromRows_(data, managerId) {
  const mgrId = String(managerId || '').trim();
  return data.filter(row => {
    const role = String(row[2] || '').trim();
    return (role === 'student' || role === '학생') &&
      String(row[3] || '').trim() === mgrId;
  }).map(row => ({
    id: String(row[0]),
    name: String(row[1])
  })).sort((a, b) => a.name.localeCompare(b.name));
}

// [공통 헬퍼] 시트 이름 생성 규칙: "ID(이름)"
function _makeSheetName(userObj) {
  if (!userObj || !userObj.id || !userObj.name) return null;
  return String(userObj.id).trim() + '(' + String(userObj.name).trim() + ')';
}

// 학생 단어장 시트 찾기. 먼저 "ID(이름)"으로 찾고, 없으면(멤버 시트에서 이름을 바꾼 경우)
// "ID("로 시작하는 기존 시트를 찾아 새 이름으로 바꿔서 그대로 이어 씁니다.
function _vocabSheet_(ss, user) {
  const name = _makeSheetName(user);
  if (!name) return null;
  const exact = ss.getSheetByName(name);
  if (exact) return exact;
  const prefix = String(user.id).trim() + '(';
  const old = ss.getSheets().filter(s => {
    const n = s.getName();
    return n.indexOf(prefix) === 0 && n.charAt(n.length - 1) === ')';
  });
  if (!old.length) return null;
  // 같은 ID의 옛 시트가 여러 개면(이름을 여러 번 바꾼 경우) 단어가 가장 많은 시트를 이어 씁니다.
  // (예전에는 이때 새 빈 시트를 만들어 단어가 다른 시트로 흩어졌습니다)
  old.sort((a, b) => b.getLastRow() - a.getLastRow());
  try { old[0].setName(name); } catch (e) {}
  return old[0];
}

/* ---------- 단어 '기록' 시트 ----------
 * 예전 기록은 이름만 적혀 있습니다. 새 기록부터는 '학생ID' 열에 ID도 함께 적어
 * 이름이 같은 학생의 기록이 섞이지 않게 합니다. (ID가 비어 있는 예전 기록은 이전처럼 이름으로 찾습니다)
 */
const VOCAB_LOG_SHEET = '기록';
const VOCAB_LOG_ID_HEADER = '학생ID';
function _vocabLogSheet_(ss) {
  let sheet = ss.getSheetByName(VOCAB_LOG_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(VOCAB_LOG_SHEET);
    sheet.appendRow(['타임스탬프', '이름', '단어', '뜻', '기록유형', VOCAB_LOG_ID_HEADER]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 6, sheet.getMaxRows(), 1).setNumberFormat('@');
    return { sheet: sheet, idCol: 6 };
  }
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  let idCol = headers.indexOf(VOCAB_LOG_ID_HEADER) + 1;
  if (!idCol) {
    idCol = Math.max(lastCol, 5) + 1;   // 기존 열(타임스탬프~기록유형) 뒤에 추가
    if (sheet.getMaxColumns() < idCol) sheet.insertColumnsAfter(sheet.getMaxColumns(), idCol - sheet.getMaxColumns());
    sheet.getRange(1, idCol, sheet.getMaxRows(), 1).setNumberFormat('@');
    sheet.getRange(1, idCol).setValue(VOCAB_LOG_ID_HEADER);
  }
  return { sheet: sheet, idCol: idCol };
}
// rows: [[시각, 이름, 단어, 뜻, 기록유형], ...]  → '학생ID' 열까지 채워 한 번에 붙입니다.
function _vocabLogAppend_(ss, user, rows) {
  if (!rows.length) return;
  const log = _vocabLogSheet_(ss);
  const id = (user && typeof user === 'object') ? String(user.id || '').trim() : '';
  const out = rows.map(r => {
    const row = r.slice(0, 5);
    while (row.length < log.idCol) row.push('');
    row[log.idCol - 1] = id;
    return row;
  });
  const start = log.sheet.getLastRow() + 1;
  log.sheet.getRange(start, log.idCol, out.length, 1).setNumberFormat('@');
  log.sheet.getRange(start, 1, out.length, log.idCol).setValues(out);
  // getDailyLogs 기억 무효화 (이 학생 것만)
  try { if (id) CacheService.getScriptCache().put('VLOG_VER_' + id, Utilities.getUuid(), 21600); } catch (e) {}
}

/**************************************
 * 4) 캐시 최적화 (Pre-warming) 스케줄러
 **************************************/
// 관리자가 Apps Script 편집기에서 이 함수를 딱 한 번만 수동 실행하면 됩니다.
function setupCacheWarmingTrigger() {
  const funcName = 'refreshCacheWorker';
  
  // 기존에 중복 등록된 동일 트리거가 있다면 삭제
  const triggers = ScriptApp.getProjectTriggers();
  for (let i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === funcName) {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  
  // 매 1시간마다 백그라운드에서 캐시를 갱신하도록 설정
  ScriptApp.newTrigger(funcName)
    .timeBased()
    .everyHours(1)
    .create();
}

// 트리거에 의해 백그라운드에서 실행될 실제 작업 함수
function refreshCacheWorker() {
  try {
    // gatherAllCols_ 내부의 force 매개변수를 활용하여 강제 갱신 유도
    gatherAllCols_(true);
  } catch(e) {
    // 백그라운드 실행이므로 실패 시 조용히 넘어갑니다.
  }
}

// [신규] 주간평가 리포트용 데이터 생성 함수
function getWeeklyReportData(assignmentId) {
  _guardDirect_();
  const ssLog = _logSS();
  const assignSheet = ssLog.getSheetByName('과제');
  if (!assignSheet) return { error: '과제 시트가 없습니다.' };

  const width = Math.min(11, assignSheet.getMaxColumns());
  // 1. 현재 과제 정보 찾기 (A열 과제ID 검색 — 시트 전체를 읽지 않음)
  const hit = _findRowNumbers_(assignSheet, 1, String(assignmentId), true);
  if (!hit.length) return { error: '과제를 찾을 수 없습니다.' };
  const currentRow = assignSheet.getRange(hit[0], 1, 1, width).getValues()[0];

  const targetId = String(currentRow[7]); // 학생ID
  // 같은 학생(H열)의 과제 행만 읽습니다. (아래 루프는 1번 인덱스부터 보므로 앞에 빈 행을 둡니다)
  const data = [[]].concat(targetId.trim()
    ? _readRowNumbers_(assignSheet, _findRowNumbers_(assignSheet, 8, targetId.trim(), true), width).map(item => item.values)
    : [currentRow]);
  const targetName = String(currentRow[2]); // 학생이름
  const currentQidsStr = String(currentRow[5]);
  const currentDate = currentRow[1]; // 날짜

  // 2. 학생의 과거 주간평가 기록 찾기 (최근 5회)
  // (같은 학생 & 주간평가=TRUE 인 것들을 날짜 역순으로 수집)
  const historyList = [];
  for (let i = 1; i < data.length; i++) {
      const rId = String(data[i][7]); // 학생ID
      const rWeekly = String(data[i][8]).toUpperCase() === 'TRUE';
      
      if (rId === targetId && rWeekly) {
          historyList.push({
              id: String(data[i][0]),
              date: data[i][1],
              title: String(data[i][3]),
              qids: String(data[i][5]),
              // K열: 한 번에 맞힌 문항 수 (제출 시 자동 기록)
              strict: (data[i][10] !== '' && data[i][10] != null) ? Number(data[i][10]) : null
          });
      }
  }
  // 날짜 내림차순 정렬 후 최근 5개만 남김 (오래된 순으로 재정렬하여 그래프용 데이터 생성)
  historyList.sort((a,b) => new Date(b.date) - new Date(a.date));
  const recent5 = historyList.slice(0, 5).reverse(); 

 // 3. 점수 계산 헬퍼
  const calcScore = (aId, qidsJson) => {
      let qids = [];
      try { qids = JSON.parse(qidsJson); } catch(e) {}
      if (!qids.length) return 0;
      // 풀이 기록 조회 (기존 함수 재활용)
      const hist = getAssignmentHistory({id:targetId, name:targetName}, qids, aId);
      let correct = 0;
      // [수정] 오답 이력이 없고(wasWrong !== true), 현재 정답인 경우만 점수 인정
      Object.values(hist).forEach(h => { 
          if(h && !h.empty && h.isCorrect === true && h.wasWrong !== true) correct++; 
      });
      return Math.round((correct / qids.length) * 100);
  };

  // 4. 과거 성적 추이 데이터 생성 (K열 저장값 사용, 없을 때만 로그에서 계산)
  const scoreFromSheet = h => {
      let n = 0;
      try { n = JSON.parse(h.qids).length; } catch(e) {}
      if (h.strict === null || isNaN(h.strict) || !n) return null;
      return Math.round((h.strict / n) * 100);
  };
  const trendData = recent5.map(h => {
      // 제목에서 난이도(Lv.N) 추출
      const levelMatch = String(h.title).match(/Lv\.(\d+)/i);
      const levelStr = levelMatch ? `Lv.${levelMatch[1]}` : '-';
      
      return {
          // 배열로 넘겨주면 Chart.js가 알아서 예쁘게 두 줄로 자동 렌더링함
          label: [
              Utilities.formatDate(new Date(h.date), Session.getScriptTimeZone(), 'MM/dd'),
              levelStr
          ],
          // 이번 과제는 아래에서 최신 기록으로 계산한 점수로 교체합니다.
          score: (h.id === String(assignmentId)) ? null : (() => { const v = scoreFromSheet(h); return v === null ? calcScore(h.id, h.qids) : v; })(),
          _id: h.id
      };
  });

  // 5. 이번 시험 상세 분석 (5대 영역 및 문항 리스트)
  let currentQids = [];
  try { currentQids = JSON.parse(currentQidsStr); } catch(e){}
  
  // 리포트에는 유형·출처·난이도만 필요하므로 본문/보기/해설은 읽지 않습니다.
  const qs = getQuestionsByQids(currentQids, 'result');
  const currentHist = getAssignmentHistory({id:targetId, name:targetName}, currentQids, assignmentId);

  // 5대 영역 정의
  const categories = {
      '빈칸/추론': { total:0, correct:0 },
      '논리/흐름': { total:0, correct:0 },
      '대의파악': { total:0, correct:0 },
      '어법/어휘': { total:0, correct:0 },
      '세부/장문': { total:0, correct:0 }
  };

  // 문항별 분석 리스트
  const questionList = qs.map((q, idx) => {
      const h = currentHist[q.qid] || {};
      // [수정] 고쳐서 맞은 문제도 무조건 X로 처리하기 위한 엄격한 정답 판별
      const isStrictCorrect = (h && !h.empty && h.isCorrect === true && h.wasWrong !== true);
      const type = String(q.type || '').trim();
      
      // 카테고리 분류
      let cat = '세부/장문'; // 기본값
      if (/빈칸|함축|요약/.test(type)) cat = '빈칸/추론';
      else if (/순서|삽입|흐름|무관/.test(type)) cat = '논리/흐름';
      else if (/주제|제목|요지|주장|목적|심경/.test(type)) cat = '대의파악';
      else if (/어법|어휘/.test(type)) cat = '어법/어휘';
      
      categories[cat].total++;
      if (isStrictCorrect) categories[cat].correct++;

      // 리포트는 학부모가 보므로 문항 출처(학년·연도·회차)는 보내지 않습니다.
      return {
          no: idx + 1,
          type: type,
          difficulty: q.difficulty || '-', // 요청하신 1~15 난이도 그대로 사용
          result: isStrictCorrect ? 'O' : 'X',
          isCorrect: isStrictCorrect
      };
  });

  // 카테고리별 점수 배열 (순서대로)
  const radarData = [
      Math.round(categories['빈칸/추론'].total ? (categories['빈칸/추론'].correct/categories['빈칸/추론'].total)*100 : 0),
      Math.round(categories['논리/흐름'].total ? (categories['논리/흐름'].correct/categories['논리/흐름'].total)*100 : 0),
      Math.round(categories['대의파악'].total ? (categories['대의파악'].correct/categories['대의파악'].total)*100 : 0),
      Math.round(categories['어법/어휘'].total ? (categories['어법/어휘'].correct/categories['어법/어휘'].total)*100 : 0),
      Math.round(categories['세부/장문'].total ? (categories['세부/장문'].correct/categories['세부/장문'].total)*100 : 0)
  ];

  // 문항 유형별 정답 수 (리포트의 유형별 정답률 그래프용)
  const typeStats = {};
  questionList.forEach(x => {
      const t = x.type || '기타';
      if (!typeStats[t]) typeStats[t] = { total: 0, correct: 0 };
      typeStats[t].total++;
      if (x.isCorrect) typeStats[t].correct++;
  });

  // 지난 주간평가들(같은 학생, 이번 시험보다 앞, 최대 4회)의 유형별 결과를 모아
  //  - prev: 바로 앞 평가 (점수 비교용)
  //  - typeCum: 이번 평가 포함 최근 5회의 유형별 누적 정답 수
  const curIdx = historyList.findIndex(h => h.id === String(assignmentId));
  const olderList = (curIdx >= 0 ? historyList.slice(curIdx + 1)
                                 : historyList.filter(h => new Date(h.date) < new Date(currentDate))).slice(0, 4);
  const typeCum = {};
  const addCum = (t, ok) => { if (!typeCum[t]) typeCum[t] = { total: 0, correct: 0 }; typeCum[t].total++; if (ok) typeCum[t].correct++; };
  questionList.forEach(x => addCum(x.type || '기타', x.isCorrect));
  let cumCount = 1;
  let prev = null;
  olderList.forEach((older, k) => {
      try {
          let pq = [];
          try { pq = JSON.parse(older.qids) || []; } catch (e) {}
          if (!pq.length) return;
          const pqs = getQuestionsByQids(pq, 'result');
          const ph = getAssignmentHistory({ id: targetId, name: targetName }, pq, older.id);
          const pts = {};
          let pc = 0;
          pqs.forEach(q => {
              const h = ph[q.qid] || {};
              const ok = (h && !h.empty && h.isCorrect === true && h.wasWrong !== true);
              const t = String(q.type || '').trim() || '기타';
              if (!pts[t]) pts[t] = { total: 0, correct: 0 };
              pts[t].total++;
              if (ok) { pts[t].correct++; pc++; }
              addCum(t, ok);
          });
          cumCount++;
          if (k === 0) {
              const lv = String(older.title).match(/Lv\.(\d+)/i);
              prev = {
                  date: Utilities.formatDate(new Date(older.date), Session.getScriptTimeZone(), 'MM/dd'),
                  level: lv ? Number(lv[1]) : null,
                  score: pq.length ? Math.round((pc / pq.length) * 100) : 0,
                  correctCount: pc,
                  totalCount: pq.length,
                  typeStats: pts
              };
          }
      } catch (e) { /* 그 회차는 건너뜀 */ }
  });

  // 총점 계산 (위에서 읽은 이번 과제 기록을 재사용 — 로그 재조회 없음)
  const correctCnt = questionList.filter(x=>x.isCorrect).length;
  const myScore = currentQids.length ? Math.round((correctCnt / currentQids.length) * 100) : 0;
  trendData.forEach(t => { if (t._id === String(assignmentId)) t.score = myScore; delete t._id; });

  return {
      success: true,
      meta: {
          name: targetName,
          title: String(currentRow[3]),
          date: Utilities.formatDate(new Date(currentDate), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
          score: myScore,
          correctCount: correctCnt,
          totalCount: currentQids.length
      },
      radar: radarData,
      typeStats: typeStats,
      typeCum: typeCum,
      cumCount: cumCount,
      prev: prev,
      trend: trendData,
      questions: questionList
  };
}


/**
 * 스프레드시트 '혼동어휘' 시트에서 데이터를 읽어와 2차원 배열로 반환
 */
function getConfusingWordsFromSheet() {
  const ssId = "1dFZ--yjQfebd-0F8IYFH6Xysnv2PXW0DChd1E0x3mLI";
  const sheetName = "혼동어휘";
  
  try {
    const ss = SpreadsheetApp.openById(ssId);
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];
    
    const values = sheet.getDataRange().getValues();
    
    // 행별로 순회하며 빈 칸 제거 및 유효한 단어 세트만 추출
    return values.map(row => 
      row.map(cell => String(cell).trim()).filter(cell => cell !== "")
    ).filter(group => group.length > 0);
    
  }
  catch (e) {
    console.error("혼동어휘 로드 오류: " + e.toString());
    return [];
  }
}

/**
 * [최적화] 주간평가용 학생 취약유형 통계 + 문제 인벤토리를 로그 시트 1회 스캔으로 통합 반환
 */
function loadWeeklyStudentBundle(studentIdInput, days) {
  _guardDirect_();
  const allQuestions = gatherAllCols_();
  const questionStats = {};
  const ss = _logSS();
  const targetId = String(studentIdInput || '').trim().toLowerCase();

  const logSheets = ss.getSheets().filter(sh => {
    const n = sh.getName();
    return n === QBANK_MASTER_LOG_SHEET || n.indexOf('Logs_') === 0;
  });

  const minTime = (days && days > 0) ? new Date(Date.now() - days * 24 * 3600 * 1000) : null;
  const attemptMap = new Map();
  const sessionStats = {};

  // 모든 로그 시트를 단 1회만 순회하며 두 가지 데이터 동시 집계
  logSheets.forEach(sh => {
    const data = [[]].concat(_studentLogRows_(sh, targetId));
    for (let i = 1; i < data.length; i++) {
      const rowUserId = String(data[i][2] || '').trim().toLowerCase();
      if (rowUserId !== targetId) continue;

      const rowTs = new Date(data[i][0]);
      const sessionId = String(data[i][1] || '').trim();
      const qid = String(data[i][3] || '').trim();
      const extId = String(data[i][5] || '').trim();
      const type = String(data[i][7] || '').trim();
      const selected = String(data[i][13] || '').trim();
      const isCorrect = (data[i][14] === true);

      // 1) 인벤토리용 최신 세션 통계 집계
      const key = extId || qid;
      if (key) {
        if (!sessionStats[key]) sessionStats[key] = {};
        if (!sessionStats[key][sessionId]) {
          sessionStats[key][sessionId] = { isSolved: false, wrongCount: 0, lastTs: rowTs };
        }
        const curr = sessionStats[key][sessionId];
        if (rowTs > curr.lastTs) curr.lastTs = rowTs;
        if (isCorrect === true) curr.isSolved = true;
        else if (isCorrect === false && selected !== '') curr.wrongCount++;
      }

      // 2) 취약 유형 통계 집계 (days 기간 필터 적용)
      if (selected !== '' && qid && type) {
        if (!minTime || rowTs >= minTime) {
          const attemptKey = sessionId + '_' + qid;
          if (!attemptMap.has(attemptKey)) {
            attemptMap.set(attemptKey, { ts: rowTs, isCorrect: isCorrect, type: type });
          } else {
            const existing = attemptMap.get(attemptKey);
            if (rowTs < existing.ts) {
              existing.ts = rowTs;
              existing.isCorrect = isCorrect;
            }
          }
        }
      }
    }
  });

  // 인벤토리 최신 세션 매핑
  for (const key in sessionStats) {
    let latestSess = null;
    let maxTs = -1;
    for (const sId in sessionStats[key]) {
      const ts = (sessionStats[key][sId].lastTs instanceof Date) ? sessionStats[key][sId].lastTs.getTime() : 0;
      if (ts > maxTs) { maxTs = ts; latestSess = sessionStats[key][sId]; }
    }
    if (latestSess) {
      questionStats[key] = { isSolved: latestSess.isSolved, wrongCount: latestSess.wrongCount, lastTs: latestSess.lastTs };
    }
  }

  const tz = Session.getScriptTimeZone();
  const inventory = allQuestions.map(q => {
    const qExt = String(q.extId || '').trim();
    const stat = questionStats[qExt] || questionStats[q.qid] || { isSolved: false, wrongCount: 0 };
    return {
      qid: q.qid, grade: q.grade, year: q.year, month: q.month, detail: q.detail, type: q.type, difficulty: q.difficulty,
      number: q.extId || '', isSolved: stat.isSolved, wrongCount: stat.wrongCount,
      lastTs: stat.lastTs ? Utilities.formatDate(stat.lastTs, tz, "yyyy-MM-dd") : null,
      groupHash: q.linkedId || q.extId || q.qid
    };
  });

  // 취약 유형 Top 10 계산
  const typeStats = new Map();
  attemptMap.forEach(val => {
    if (!typeStats.has(val.type)) {
      typeStats.set(val.type, { type: val.type, total: 0, correct: 0 });
    }
    const stat = typeStats.get(val.type);
    stat.total += 1;
    if (val.isCorrect) stat.correct += 1;
  });

  let statsResult = Array.from(typeStats.values());
  statsResult.forEach(r => {
    r.rate = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;
    r.wrong = r.total - r.correct;
  });
  statsResult.sort((a, b) => {
    if (a.rate !== b.rate) return a.rate - b.rate;
    return b.total - a.total;
  });

  return {
    stats: statsResult.slice(0, 10),
    inventory: inventory
  };
}

/**
 * [추가] 단어 추가/암기 시 '기록' 시트에 타임스탬프/이름/단어/뜻/기록유형 로그 남기기
 */
function _appendVocabLog_(user, word, meaning, actionType) {
  try {
    const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const nameStr = (user && typeof user === 'object') ? (user.name || '') : String(user || '');
    _vocabLogAppend_(ss, user, [[new Date(), nameStr, String(word || ''), String(meaning || ''), String(actionType || 'add')]]);
  } catch (e) {
    console.error("기록 시트 로깅 오류: " + e.toString());
  }
}

/**************************************
 * 5) 관리자 인벤토리 분리: 문항 목록(공통, 브라우저 저장) + 학생 풀이 통계(학생별, 작음)
 **************************************/
function _qbankIndexVersion_() {
  const props = PropertiesService.getScriptProperties();
  let v = props.getProperty('QBANK_INDEX_VERSION');
  if (!v) { v = 'v' + Date.now(); props.setProperty('QBANK_INDEX_VERSION', v); }
  return v;
}

/**
 * 문항 메타 목록. 브라우저가 가진 버전(knownVersion)과 같으면 목록을 보내지 않습니다.
 * rows: [qid, grade, year, month, detail, type, difficulty, extId, linkedId]
 */
function getQuestionMetaIndex(knownVersion) {
  _guardDirect_();
  const version = _qbankIndexVersion_();
  if (knownVersion && String(knownVersion) === version) return { version: version, unchanged: true };
  const rows = gatherAllCols_().map(q => [
    q.qid, q.grade, q.year, q.month, q.detail || '', q.type, q.difficulty, q.extId || '', q.linkedId || ''
  ]);
  return { version: version, rows: rows };
}

// 학생 로그를 한 번만 훑어 (1) 문항별 최근 과제 기준 풀이 상태 (2) 유형별 정답률을 함께 계산합니다.
/* [속도] 학생 풀이 통계 기억 — 두 부분을 따로 기억합니다.
 *  (1) 풀이 통계(답안 기록을 훑는 무거운 부분): 그 학생이 새로 답을 내거나(QS_VER_학생), 과제를 지우거나(QS_VER 전체),
 *      날짜가 바뀔 때(7일·30일 기준이 달라짐)만 다시 계산합니다.
 *  (2) 배부 기록(과제 시트만 보는 가벼운 부분): 그 학생에게 과제를 새로 낼 때(QA_VER_학생), 과제를 지울 때(QS_VER 전체)만 다시 읽습니다.
 * 과제를 낼 때 다른 학생의 기억과 그 학생의 풀이 통계는 버리지 않습니다(예전에는 한 번 낼 때마다 모든 학생을 처음부터 다시 계산). */
function _qsTouch_(studentId) {
  try {
    const c = CacheService.getScriptCache();
    if (studentId) c.put('QS_VER_' + String(studentId).trim().toLowerCase(), Utilities.getUuid(), 21600);
    else c.put('QS_VER', Utilities.getUuid(), 21600);
  } catch (e) {}
}
// 배부 기록만 새로 읽게 합니다(학생 ID 목록). 누구 것인지 모르면 전체를 버립니다.
function _qaTouch_(studentIds) {
  try {
    const put = {};
    (Array.isArray(studentIds) ? studentIds : [studentIds]).forEach(id => {
      const sid = String(id || '').trim().toLowerCase();
      if (sid) put['QA_VER_' + sid] = Utilities.getUuid();
    });
    if (Object.keys(put).length) CacheService.getScriptCache().putAll(put, 21600);
    else _qsTouch_();
  } catch (e) { _qsTouch_(); }
}
// 버전 3개를 한 번에 읽습니다(없는 것은 새로 만듦). 못 읽으면 null → 기억을 쓰지 않습니다.
function _qsVersions_(sid) {
  if (!sid) return null;
  try {
    const ver = {}, made = {};
    const c = CacheService.getScriptCache();
    const names = ['QS_VER', 'QS_VER_' + sid, 'QA_VER_' + sid];
    const got = c.getAll(names) || {};
    names.forEach(n => { ver[n] = got[n] || (made[n] = Utilities.getUuid()); });
    if (Object.keys(made).length) c.putAll(made, 21600);
    return ver;
  } catch (e) { return null; }
}
// key로 기억한 것이 있으면 그것을, 없으면 make()로 만들어 기억합니다(key가 없거나 너무 길면 기억하지 않음).
function _qsCached_(key, make) {
  if (!key || key.length > 200) return make();
  try { const hit = _getLargeCache(key); if (hit) return JSON.parse(hit); } catch (e) {}
  const v = make();
  try { _putLargeCache(key, JSON.stringify(v)); } catch (e) {}
  return v;
}
function _studentQuestionStats_(studentIdInput, days) {
  const sid = String(studentIdInput || '').trim().toLowerCase();
  const ver = _qsVersions_(sid);
  const read = (key, make) => _qsCached_(ver && key(), make);
  const day = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');
  const r = read(() => 'QSTAT3_' + sid + '_' + (Number(days) || 0) + '_' + day + '_' + ver['QS_VER'] + '_' + ver['QS_VER_' + sid],
                 () => _studentQuestionStatsRaw_(studentIdInput, days));
  const asg = read(() => 'QASG_' + sid + '_' + ver['QS_VER'] + '_' + ver['QA_VER_' + sid],
                   () => { const a = _studentAssignInfo_(studentIdInput); return { counts: a.counts, last: a.last }; });
  return { qstats: r.qstats, stats: r.stats, stats7: r.stats7, stats35: r.stats35, qrecent: r.qrecent, acounts: asg.counts, alast: asg.last };
}
function _studentQuestionStatsRaw_(studentIdInput, days) {
  return _dgStats_(_dgGet_(String(studentIdInput || '').trim().toLowerCase()), Number(days) || 0);
}
// 이 학생의 풀이 요약. 저장본을 못 쓰거나 꺼 두었으면(QDG_OFF) 전체를 훑습니다.
function _dgGet_(sid) {
  if (sid && _pushProp_('QDG_OFF') !== '1') {
    try { return _dgLoad_(sid); } catch (e) { console.warn('[풀이요약] 저장본을 쓰지 못해 전체를 훑습니다: ' + e); }
  }
  return _dgBuildAll_(sid, null);
}

/* ===================== [속도] 학생별 풀이 요약 (기록부의 '풀이요약' 시트) =====================
 * 예전에는 학생 기록을 볼 때마다 답안 기록 시트(StudentLogs, Logs_*) 전부에서 그 학생의 줄을 찾아 읽었습니다(기록이 쌓일수록 느려짐).
 * 이제 한 번 읽은 내용을 학생마다 한 줄로 줄여 '풀이요약' 시트에 저장해 두고, 다음부터는 그 뒤에 새로 쌓인 줄만 읽어 이어 붙입니다.
 *
 *  - 요약 내용: (과제, 문항)마다 [첫 시도 시각·정답 여부·유형, 마지막 풀이 시각, 맞힌 적 있는지, 틀린 횟수]. 기간(7·30·35일)은 꺼낼 때 계산합니다.
 *  - 어디까지 읽었는지: 시트마다 [읽은 마지막 줄 번호, 그 줄의 표식]. 답안은 제출한 때의 분기 시트 맨 아래에만 쌓이므로,
 *    지난 분기 시트는 다시 열지 않고 이번 분기 시트의 새 줄만 읽습니다.
 *  - 틀어짐 방지: 읽은 마지막 줄의 표식이 달라졌거나 줄 수가 줄었으면(누가 줄을 지움) 그 학생 것을 처음부터 다시 만듭니다.
 *    사이트에서 답안 기록을 지우면(학생 삭제·과제 삭제) 모든 학생 것을 다시 만들게 합니다(QDG_EPOCH). 30일마다도 한 번 다시 만듭니다.
 *  - 어떤 이유로든 저장본을 못 쓰면 예전처럼 전체를 훑습니다. 끄려면 스크립트 속성 QDG_OFF = 1.
 *  - '풀이요약' 시트는 자동으로 만들어지고 숨겨집니다. 내용은 압축된 글자라 사람이 읽을 수 없습니다. 지워도 다시 만들어집니다.
 *
 * 요약 모양: { S:[과제(세션)ID], Q:[[QID, 문제ID, [학년, 연도, 월, 유형, 열번호]]], T:[유형],
 *   R:[[S번호, Q번호, 첫시도(초), 첫시도 정답(1/0, 없으면 -1), T번호, 마지막(초), 맞힘(1/0), 틀린 횟수,
 *       (오답노트용) 답을 고른 첫 시각, 그때 정답(1/0), 답을 고른 마지막 시각, 그때 정답(1/0)]],   ← 답을 고른 적이 없으면 0
 *   B:[[Q번호, 시각(초), 정답(1/0)]] }   ← 과제ID가 없는 옛 답안(오답노트는 시각마다 따로 셈)
 */
const DG_SHEET = '풀이요약';
const DG_V = 2;               // 요약 모양이 바뀌면 올립니다(학생마다 다음에 볼 때 처음부터 다시 만듦)
const DG_CHUNK = 45000;        // 칸 하나에 넣는 글자 수(구글 시트 한도 50,000)
const DG_MAX_CHUNKS = 20;      // 이보다 크면 저장하지 않고 매번 전체를 훑습니다
const DG_W = 3 + DG_MAX_CHUNKS;
const DG_REBUILD_DAYS = 30;
const DG_BLOCK_ROWS = 1500;    // 새로 쌓인 줄이 이보다 적으면 찾지 않고 통째로 읽습니다
const DG_ADVANCE_ROWS = 3000;  // 이 학생의 새 줄이 없어도, 읽을 줄이 이만큼 쌓였으면 '어디까지 읽었는지'를 옮겨 적습니다

function _dgEpoch_() { return _pushProp_('QDG_EPOCH') || '0'; }
// 답안 기록의 줄을 지웠을 때 부릅니다(줄 번호가 밀려 모든 학생의 '어디까지 읽었는지'가 틀어짐).
function _dgBumpEpoch_() {
  try { PropertiesService.getScriptProperties().setProperty('QDG_EPOCH', String(Date.now())); } catch (e) {}
}
function _dgNew_() { return { S: [], Q: [], T: [], R: [], B: [] }; }

// 답안 기록 한 줄(15칸)을 요약에 더하는 함수를 만듭니다. 더했으면 1, 아니면 0.
function _dgAdder_(dg) {
  const sMap = new Map(dg.S.map((v, i) => [v, i]));
  const qMap = new Map(dg.Q.map((v, i) => [v[0] + '\u0001' + v[1], i]));
  const tMap = new Map(dg.T.map((v, i) => [v, i]));
  const rMap = new Map(dg.R.map(rec => [rec[0] + '_' + rec[1], rec]));
  const bSet = new Set(dg.B.map(b => b[0] + '_' + b[1]));
  const idx = (map, list, key, val) => {
    let i = map.get(key);
    if (i === undefined) { i = list.length; list.push(val); map.set(key, i); }
    return i;
  };
  return function (r, sid) {
    if (String(r[2] || '').trim().toLowerCase() !== sid) return 0;
    const qid = String(r[3] || '').trim();
    const extId = String(r[5] || '').trim();
    if (!qid && !extId) return 0;
    let ts = Math.floor((r[0] instanceof Date ? r[0] : new Date(r[0])).getTime() / 1000);
    if (!(ts > 0)) ts = 0;
    const sessionId = String(r[1] || '').trim();
    const type = String(r[7] || '').trim();
    const selected = String(r[13] || '').trim();
    const rawCorrect = r[14];
    const s = idx(sMap, dg.S, sessionId, sessionId);
    const q = idx(qMap, dg.Q, qid + '\u0001' + extId, [qid, extId, [8, 9, 10, 7, 4].map(c => String(r[c] || ''))]);
    let rec = rMap.get(s + '_' + q);
    if (!rec) { rec = [s, q, 0, -1, 0, ts, 0, 0, 0, 0, 0, 0]; dg.R.push(rec); rMap.set(s + '_' + q, rec); }
    if (ts > rec[5]) rec[5] = ts;
    if (rawCorrect === true) rec[6] = 1;
    else if (rawCorrect === false && selected !== '') rec[7]++;
    // 첫 시도: 답을 고른 줄 가운데 가장 이른 것
    if (selected !== '' && qid && type && (rec[3] === -1 || ts < rec[2])) {
      if (rec[3] === -1) rec[4] = idx(tMap, dg.T, type, type);
      rec[2] = ts;
      rec[3] = rawCorrect === true ? 1 : 0;
    }
    // 오답노트용: 답을 고른 첫 시도와 마지막 시도 (유형이 비어 있어도 셈)
    if (selected !== '' && qid && ts) {
      const ok = rawCorrect === true ? 1 : 0;
      if (!rec[8] || ts < rec[8]) { rec[8] = ts; rec[9] = ok; }
      if (ts >= rec[10]) { rec[10] = ts; rec[11] = ok; }
      if (!sessionId && !bSet.has(q + '_' + ts)) { bSet.add(q + '_' + ts); dg.B.push([q, ts, ok]); }
    }
    return 1;
  };
}

// 요약에서 오답노트를 꺼냅니다: 문항(QID)마다 과제별 첫 시도와 마지막 시도.
// → [{ qid, ext(문제ID), f:[학년, 연도, 월, 유형, 열번호], last(초), ok(마지막이 정답 1/0), a:[[초, 정답1/0], ...] }]
function _dgNotes_(dg) {
  const by = new Map();
  dg.R.forEach(rec => {
    if (!rec[8]) return;   // 답을 고른 적 없음
    const q = dg.Q[rec[1]];
    let it = by.get(q[0]);
    if (!it) by.set(q[0], it = { qid: q[0], ext: q[1], f: q[2] || [], last: 0, ok: 0, sess: new Map() });
    if (dg.S[rec[0]] !== '') {
      const prev = it.sess.get(rec[0]);
      if (!prev || rec[8] < prev[0]) it.sess.set(rec[0], [rec[8], rec[9]]);
    }
    if (rec[10] >= it.last) { it.last = rec[10]; it.ok = rec[11]; }
  });
  dg.B.forEach(b => {
    const it = by.get(dg.Q[b[0]][0]), k = '_' + b[1];
    if (it && !it.sess.has(k)) it.sess.set(k, [b[1], b[2]]);
  });
  return Array.from(by.values()).map(it => ({
    qid: it.qid, ext: it.ext, f: it.f, last: it.last, ok: it.ok,
    a: Array.from(it.sess.values()).sort((x, y) => x[0] - y[0])
  }));
}

// 요약에서 화면이 쓰는 통계를 꺼냅니다. days: 유형별 정답률·문항별 첫 시도를 볼 기간(0이면 전체).
// 기간은 '과제별 첫 시도를 한 날'로 따집니다(학생 오답노트와 같은 기준).
function _dgStats_(dg, days) {
  const tz = Session.getScriptTimeZone();

  // (1) 문항별 풀이 상태: 문제ID(없으면 QID)별로 가장 최근 과제의 것만. 값: [푼여부(1/0), 오답횟수, 최근풀이일]
  const bySess = new Map();
  dg.R.forEach(rec => {
    const q = dg.Q[rec[1]];
    const key = q[1] || q[0];
    if (!key) return;
    const k = key + '\u0001' + rec[0];
    const a = bySess.get(k);
    if (!a) bySess.set(k, [key, rec[5], rec[6], rec[7]]);
    else { if (rec[5] > a[1]) a[1] = rec[5]; if (rec[6]) a[2] = 1; a[3] += rec[7]; }
  });
  const latest = new Map();
  bySess.forEach(a => { const cur = latest.get(a[0]); if (!cur || a[1] > cur[1]) latest.set(a[0], a); });
  const dayOf = new Map();   // 시(hour) → 날짜 글자 (formatDate를 문항 수만큼 부르지 않도록)
  const qstats = {};
  latest.forEach((a, key) => {
    let d = null;
    if (a[1] > 0) {
      const h = Math.floor(a[1] / 3600);
      d = dayOf.get(h);
      if (!d) { d = Utilities.formatDate(new Date(a[1] * 1000), tz, 'yyyy-MM-dd'); dayOf.set(h, d); }
    }
    qstats[key] = [a[2], a[3], d];
  });

  // (2) 과제별 첫 시도 (같은 과제에서 다시 풀어도 한 번만 셈)
  const attempts = new Map();
  dg.R.forEach(rec => {
    if (rec[3] === -1) return;
    const qid = dg.Q[rec[1]][0];
    if (!qid) return;
    const k = rec[0] + '_' + qid;
    const cur = attempts.get(k);
    if (!cur || rec[2] < cur.ts) attempts.set(k, { ts: rec[2], ok: rec[3] === 1, type: dg.T[rec[4]], qid: qid });
  });
  const nowSec = Math.floor(Date.now() / 1000);
  const since = n => nowSec - n * 86400;
  const minTs = days > 0 ? since(days) : null;
  const typeStatsOf = from => {
    const typeStats = new Map();
    attempts.forEach(val => {
      if (from !== null && !(val.ts >= from)) return;
      if (!typeStats.has(val.type)) typeStats.set(val.type, { type: val.type, total: 0, correct: 0 });
      const st = typeStats.get(val.type);
      st.total += 1;
      if (val.ok) st.correct += 1;
    });
    return Array.from(typeStats.values()).map(r => {
      r.rate = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;
      r.wrong = r.total - r.correct;
      return r;
    }).sort((a, b) => (a.rate !== b.rate) ? a.rate - b.rate : (b.total !== a.total) ? b.total - a.total : (a.type < b.type ? -1 : a.type > b.type ? 1 : 0)).slice(0, 10);
  };

  // 기간 안 문항별 첫 시도 결과 [시도 수, 정답 수, 7일 시도 수, 7일 정답 수] → 브라우저에서 난이도별·문항별 정답률 계산용
  const since7 = since(7);
  const qrecent = {};
  attempts.forEach(val => {
    if (minTs !== null && !(val.ts >= minTs)) return;
    const q = qrecent[val.qid] || (qrecent[val.qid] = [0, 0, 0, 0]);
    q[0] += 1;
    if (val.ok) q[1] += 1;
    if (val.ts >= since7) { q[2] += 1; if (val.ok) q[3] += 1; }
  });

  // stats7(과제출제의 7일 보기)·stats35(주간평가의 취약 유형)도 함께 — 두 화면이 서버를 한 번만 부르고 같은 기억을 쓰도록.
  return { qstats: qstats, stats: typeStatsOf(minTs), stats7: typeStatsOf(since7), stats35: typeStatsOf(since(35)), qrecent: qrecent };
}

// 시트의 fromRow~toRow 줄 가운데 이 학생의 줄(15칸)만 돌려줍니다.
function _dgScanRows_(sheet, sid, fromRow, toRow) {
  fromRow = Math.max(2, fromRow);
  const n = toRow - fromRow + 1;
  if (n <= 0) return [];
  if (n <= DG_BLOCK_ROWS) {
    return sheet.getRange(fromRow, 1, n, 15).getValues().filter(r => String(r[2] || '').trim().toLowerCase() === sid);
  }
  const escaped = sid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const numbers = sheet.getRange(fromRow, 3, n, 1)
    .createTextFinder('^\\s*' + escaped + '\\s*$').useRegularExpression(true)
    .matchEntireCell(true).matchCase(false).findAll()
    .map(cell => cell.getRow()).sort((a, b) => a - b);
  return _readRowNumbers_(sheet, numbers, 15).map(item => item.values);
}
// 줄의 표식(시각·과제·문항). 줄이 지워져 번호가 밀렸는지 알아보는 데 씁니다.
function _dgFp_(v) {
  return (v[0] instanceof Date ? v[0].getTime() : String(v[0])) + '|' + String(v[1]) + '|' + String(v[3]);
}
function _dgFpAt_(sheet, row) {
  return row < 2 ? 'H' : _dgFp_(sheet.getRange(row, 1, 1, 4).getValues()[0]);
}

// 모든 답안 기록 시트를 훑어 요약을 새로 만듭니다. marks를 주면 시트마다 어디까지 읽었는지 적어 줍니다.
function _dgBuildAll_(sid, marks) {
  const dg = _dgNew_(), add = _dgAdder_(dg);
  _logSheets_().forEach(sh => {
    const last = sh.getLastRow();   // 줄 수를 먼저 정하고 거기까지만 읽습니다(읽는 사이 쌓인 줄을 두 번 세지 않도록)
    _dgScanRows_(sh, sid, 2, last).forEach(r => add(r, sid));
    if (marks) marks[sh.getName()] = [last, _dgFpAt_(sh, last)];
  });
  return dg;
}

// 분기 번호(년×4 + 분기-1). 시각(ms) 또는 시트 이름(Logs_2026_4Q)에서.
function _dgQuarterOfTime_(ms) {
  const tz = Session.getScriptTimeZone(), d = new Date(ms);
  return Number(Utilities.formatDate(d, tz, 'yyyy')) * 4 + Math.ceil(Number(Utilities.formatDate(d, tz, 'M')) / 3) - 1;
}

// 저장본 뒤에 새로 쌓인 줄만 읽어 이어 붙입니다. 반환: true(바뀜 → 저장), false(그대로), null(틀어짐 → 처음부터 다시)
function _dgCatchUp_(dg, meta, sid) {
  const add = _dgAdder_(dg);
  // 마지막으로 저장한 때보다 앞 분기의 시트에는 더 쌓이지 않습니다(분기가 바뀌는 순간을 생각해 하루 여유).
  const openFrom = _dgQuarterOfTime_((Number(meta.upd) || 0) - 86400000);
  let dirty = false;
  const sheets = _logSheets_();
  for (let i = 0; i < sheets.length; i++) {
    const sh = sheets[i], name = sh.getName();
    const mark = meta.marks[name];
    const m = name.match(/^Logs_(\d{4})_([1-4])Q$/);
    if (mark && m && Number(m[1]) * 4 + Number(m[2]) - 1 < openFrom) continue;
    const last = sh.getLastRow();
    if (!mark) {   // 새로 생긴 시트
      _dgScanRows_(sh, sid, 2, last).forEach(r => add(r, sid));
      meta.marks[name] = [last, _dgFpAt_(sh, last)];
      dirty = true;
      continue;
    }
    const from = Number(mark[0]) || 0;
    if (last < from) return null;
    if (last === from) {
      if (_dgFpAt_(sh, from) !== mark[1]) return null;
      continue;
    }
    const n = last - from;   // 새로 쌓인 줄 수
    let rows, fpLast = null;
    if (from >= 2 && n < DG_BLOCK_ROWS) {
      const block = sh.getRange(from, 1, n + 1, 15).getValues();   // 표식 줄부터 한 번에
      if (_dgFp_(block[0]) !== mark[1]) return null;
      fpLast = _dgFp_(block[n]);
      rows = block.slice(1);
    } else {
      if (_dgFpAt_(sh, from) !== mark[1]) return null;
      rows = _dgScanRows_(sh, sid, from + 1, last);
    }
    let got = 0;
    rows.forEach(r => { got += add(r, sid); });
    if (got || n >= DG_ADVANCE_ROWS) {
      meta.marks[name] = [last, fpLast !== null ? fpLast : _dgFpAt_(sh, last)];
      dirty = true;
    }
  }
  return dirty;
}

function _dgSheet_(create) {
  const ss = _logSS();
  let sh = ss.getSheetByName(DG_SHEET);
  if (!sh && create) {
    sh = ss.insertSheet(DG_SHEET);
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');   // 모두 글자로(학생 ID 0123, '='로 시작하는 조각 보호)
    sh.getRange(1, 1, 1, 4).setValues([['학생ID', '갱신시각', '정보', '요약 (자동으로 만들어집니다. 고치지 마십시오. 지워도 다시 만들어집니다.)']]);
    sh.setFrozenRows(1);
    try { sh.hideSheet(); } catch (e) {}
  }
  return sh;
}
function _dgFindRow_(sh, sid) {
  const rows = _findRowNumbers_(sh, 1, sid, false);
  return rows.length ? rows[0] : 0;
}

// 저장본 읽기 → { meta, dg } 또는 null
function _dgRead_(sid) {
  const sh = _dgSheet_(false);
  if (!sh) return null;
  const cache = CacheService.getScriptCache(), rowKey = 'QDG_ROW_' + sid;
  let vals = null;
  const row0 = rowKey.length <= 200 ? Number(cache.get(rowKey)) || 0 : 0;
  if (row0 >= 2) {
    try {
      vals = sh.getRange(row0, 1, 1, DG_W).getValues()[0];
      if (String(vals[0] || '').trim().toLowerCase() !== sid) vals = null;
    } catch (e) { vals = null; }
  }
  if (!vals) {
    const row = _dgFindRow_(sh, sid);
    if (!row) return null;
    vals = sh.getRange(row, 1, 1, DG_W).getValues()[0];
    if (rowKey.length <= 200) { try { cache.put(rowKey, String(row), 21600); } catch (e) {} }
  }
  const meta = JSON.parse(String(vals[2] || 'null'));
  if (!meta || !meta.marks) return null;
  let b64 = '';
  for (let i = 3; i < vals.length; i++) {
    const c = String(vals[i] || '');
    if (!c) break;
    b64 += c.slice(2);   // 조각 앞의 'z:' 떼기
  }
  if (!b64) return null;
  const json = Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b64), 'application/x-gzip')).getDataAsString();
  const dg = JSON.parse(json);
  if (!dg || !Array.isArray(dg.S) || !Array.isArray(dg.Q) || !Array.isArray(dg.T) || !Array.isArray(dg.R)) return null;
  if (!Array.isArray(dg.B)) dg.B = [];   // 예전 모양(DG_V 1) — 버전이 달라 어차피 다시 만듭니다
  return { meta: meta, dg: dg };
}

// 저장 (너무 크면 저장하지 않음 → false)
function _dgWrite_(sid, meta, dg) {
  const b64 = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(dg), 'text/plain')).getBytes());
  const n = Math.ceil(b64.length / DG_CHUNK);
  if (n > DG_MAX_CHUNKS) return false;
  const vals = [sid, _nowIso(), JSON.stringify(meta)];
  for (let i = 0; i < n; i++) vals.push('z:' + b64.substring(i * DG_CHUNK, (i + 1) * DG_CHUNK));
  while (vals.length < DG_W) vals.push('');
  _withLock_(() => {
    const sh = _dgSheet_(true);
    const row = _dgFindRow_(sh, sid) || (sh.getLastRow() + 1);
    sh.getRange(row, 1, 1, DG_W).setNumberFormat('@').setValues([vals]);
    try { CacheService.getScriptCache().put('QDG_ROW_' + sid, String(row), 21600); } catch (e) {}
  }, 5000);
  return true;
}

// 이 학생의 최신 요약. 저장본이 있으면 새 줄만 이어 붙이고, 없거나 틀어졌으면 처음부터 만들어 저장합니다.
function _dgLoad_(sid) {
  const epoch = _dgEpoch_(), now = Date.now();   // epoch는 읽기 전에 정합니다(읽는 사이 줄이 지워지면 다음에 다시 만들게)
  let saved = null;
  try { saved = _dgRead_(sid); } catch (e) { console.warn('[풀이요약] 저장본 읽기 실패(' + sid + '): ' + e); saved = null; }
  let dg = null, meta = null, dirty = false;
  if (saved && saved.meta.v === DG_V && saved.meta.epoch === epoch && now - (Number(saved.meta.built) || 0) < DG_REBUILD_DAYS * 86400000) {
    const r = _dgCatchUp_(saved.dg, saved.meta, sid);
    if (r !== null) { dg = saved.dg; meta = saved.meta; dirty = r; }
  }
  if (!dg) {
    meta = { v: DG_V, epoch: epoch, built: now, upd: now, marks: {} };
    dg = _dgBuildAll_(sid, meta.marks);
    dirty = true;
  }
  if (dirty) {
    meta.upd = now;
    try { _dgWrite_(sid, meta, dg); } catch (e) { console.warn('[풀이요약] 저장 실패(' + sid + '): ' + e); }
  }
  return dg;
}

/* ---- 편집기에서 직접 실행하는 점검용 ----
 * checkStudentDigest('학생ID'): 저장한 요약으로 낸 통계·오답노트와 전체를 훑어 낸 통계가 같은지 봅니다(실행 기록에 결과).
 * resetStudentDigests(): 모든 학생의 요약을 다음에 볼 때 처음부터 다시 만들게 합니다(기록 시트를 손으로 고친 뒤 등). */
function checkStudentDigest(studentId) {
  _guardDirect_();
  const sid = String(studentId || '').trim().toLowerCase();
  if (!sid) return '학생 ID를 넣어 주십시오. 예: checkStudentDigest("hong1")';
  const norm = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
  const t0 = Date.now();
  const da = _dgLoad_(sid), a = _dgStats_(da, 30);
  const t1 = Date.now();
  const db = _dgBuildAll_(sid, null), b = _dgStats_(db, 30);
  const t2 = Date.now();
  const notes = dg => { const o = {}; _dgNotes_(dg).forEach(n => { o[n.qid] = [n.last, n.ok, n.a]; }); return norm(o); };
  const same = notes(da) === notes(db) && norm(a.qstats) === norm(b.qstats) && norm(a.qrecent) === norm(b.qrecent) &&
    JSON.stringify([a.stats, a.stats7, a.stats35]) === JSON.stringify([b.stats, b.stats7, b.stats35]);
  const msg = (same ? '✅ 같습니다' : '❌ 다릅니다 → resetStudentDigests()를 실행해 주십시오') +
    ' · 문항 ' + Object.keys(b.qstats).length + '개 · 요약 ' + (t1 - t0) + 'ms / 전체 훑기 ' + (t2 - t1) + 'ms';
  Logger.log(msg);
  return msg;
}
function resetStudentDigests() {
  _guardDirect_();
  _dgBumpEpoch_();
  _qsTouch_();
  return '모든 학생의 풀이 요약을 다음에 볼 때 새로 만듭니다.';
}

// 학생에게 배부된 횟수와 마지막 배부 시각 (문항 QID별).
// 과제 시트에서 그 학생(H열) 행만 찾아 F열(문항 목록)과 B열(배부일)을 봅니다.
function _studentAssignInfo_(studentIdInput) {
  const id = String(studentIdInput || '').trim();
  const counts = {}, last = {};
  const out = { counts: counts, last: last };
  if (!id) return out;
  const sheet = _logSS().getSheetByName('과제');
  if (!sheet) return out;
  const rows = _readRowNumbers_(sheet, _findRowNumbers_(sheet, 8, id, false), 8);
  rows.forEach(item => {
    if (String(item.values[7] || '').trim().toLowerCase() !== id.toLowerCase()) return;
    let qids = [];
    try { qids = JSON.parse(item.values[5] || '[]'); } catch (e) {}
    const raw = item.values[1];
    let ts = (raw instanceof Date) ? raw.getTime() : new Date(String(raw || '').replace(' ', 'T')).getTime();
    if (isNaN(ts)) ts = 0;
    new Set(Array.isArray(qids) ? qids : []).forEach(q => {
      q = String(q);
      counts[q] = (counts[q] || 0) + 1;
      if (ts > (last[q] || 0)) last[q] = ts;
    });
  });
  return out;
}

// 관리자 '불러오기': 문항 목록 없이 학생 풀이 상태만 반환
// 과제출제 '불러오기': 문항별 풀이 상태 + 최근 days일 취약 유형/난이도용 기록
function getStudentQuestionStats(studentIdInput, days) {
  _guardDirect_();
  const r = _studentQuestionStats_(studentIdInput, Number(days) || 0);
  return { qstats: r.qstats, acounts: r.acounts, alast: r.alast, stats: r.stats, stats7: r.stats7, stats35: r.stats35, qrecent: r.qrecent };
}

// 주간평가 '학생 데이터 로드': 취약 유형 Top10 + 문항별 풀이 상태 (문항 목록은 브라우저 저장본 사용)
function loadWeeklyStudentStats(studentIdInput, days) {
  _guardDirect_();
  return _studentQuestionStats_(studentIdInput, days);
}


/**************************************
 * 5) 관리자 비밀번호 · 알림(공지) · 포인트 · 교환권
 *
 *  - 시트는 로그북(QBANK_LOG_BOOK_ID)에 자동으로 만들어집니다: 알림 / 알림_읽음 / 포인트내역 / 교환신청
 *  - 관리자 비밀번호는 '멤버' 시트 D열(관리자 행)에 암호화되어 저장됩니다.
 *    비밀번호를 잊었으면 그 칸을 지우세요. 다음 로그인 때 새로 정하게 됩니다.
 **************************************/
const NP_NOTICE_SHEET = '알림';
const NP_READ_SHEET = '알림_읽음';
const NP_POINT_SHEET = '포인트내역';
const NP_EXCHANGE_SHEET = '교환신청';

const NP_NOTICE_HEADERS = ['알림ID','작성시각','작성자ID','작성자이름','종류','대상구분','대상ID','제목','내용','중요','만료일','상태'];
const NP_READ_HEADERS = ['알림ID','사용자ID','읽은시각'];
const NP_POINT_HEADERS = ['내역ID','시각','학생ID','학생이름','증감','잔액','구분','사유','처리자ID','처리자이름','관련ID','취소여부'];
const NP_EXCHANGE_HEADERS = ['신청ID','신청시각','학생ID','학생이름','포인트','상태','처리자ID','처리자이름','처리시각','메모'];

const POINT_EXCHANGE_UNIT = 100;   // 교환권 1장 = 100pt
const NOTICE_DEFAULT_DAYS = 7;     // 공지 기본 게시 기간(일)
const POINT_NOTICE_DAYS = 30;      // 포인트 자동 알림이 보이는 기간(일)
const MANAGER_PW_MIN = 4;          // 관리자 비밀번호 최소 길이

/* ---------- 시트 공통 ---------- */
function _npSheet_(name, headers) {
  const ss = _logSS();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    // 날짜·숫자 자동 변환을 막기 위해 전부 '일반 텍스트'로 둡니다.
    sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  }
  return sh;
}
function _npRows_(sh, width) {
  const last = sh.getLastRow();
  return last > 1 ? sh.getRange(2, 1, last - 1, width).getValues() : [];
}
function _npCell_(v) {
  // '='로 시작하면 수식으로 해석되므로 앞에 공백을 붙여 글자로 저장합니다.
  const s = (v == null) ? '' : String(v);
  return s.charAt(0) === '=' ? ' ' + s : s;
}
function _npAppend_(sh, rows) {
  if (!rows.length) return;
  _npTouchFor_(sh);
  _pushFromNoticeRows_(sh, rows);   // '알림' 시트에 적는 줄은 휴대폰 알림으로도 보냄(요청 끝에 한꺼번에)
  const start = sh.getLastRow() + 1;
  const need = start + rows.length - 1 - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need);
  const range = sh.getRange(start, 1, rows.length, rows[0].length);
  range.setNumberFormat('@');
  range.setValues(rows.map(r => r.map(_npCell_)));
}
function _npStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  return (v == null ? '' : String(v)).trim();
}
function _npNum_(v) { const n = Number(_npStr_(v)); return isFinite(n) ? n : 0; }
function _npDay_(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + (offsetDays || 0));
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
function _npId_(prefix) { return prefix + Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function _npUserId_(user) {
  return String((user && typeof user === 'object') ? (user.id || '') : (user || '')).trim();
}

/* ---------- 멤버 ---------- */
function _npMembers_() {
  const sheet = _logSS().getSheetByName('멤버');
  if (!sheet) throw new Error('멤버 시트가 없습니다. 관리자에게 문의하십시오.');
  const last = sheet.getLastRow();
  const data = last > 1 ? sheet.getRange(2, 1, last - 1, 4).getValues() : [];
  return { sheet: sheet, list: _membersFromRows_(data) };
}
// 멤버 A:D 줄(머리글 제외) → 목록
function _membersFromRows_(data) {
  const list = [];
  data.forEach((r, i) => {
    const id = String(r[0] || '').trim();
    if (!id) return;
    const raw = String(r[2] || '').trim();
    const isMgr = (raw === '관리자' || raw.toLowerCase() === 'manager' || _isDirRaw_(raw));
    list.push({
      row: i + 2, id: id, name: String(r[1] || '').trim(),
      role: isMgr ? 'manager' : raw === '휴원' ? 'inactive' : 'student', dir: _isDirRaw_(raw),
      st: raw === 'student' || raw === '학생',   // C열에 '학생'이라고 적힌 줄 (담당 학생 목록용)
      d: String(r[3] || '').trim()   // 학생: 담당 관리자 ID / 관리자: 비밀번호(암호화)
    });
  });
  return list;
}

/* ---------- [속도] 멤버 목록 5분 기억 ----------
 * 관리자 요청은 매번 인증하느라 멤버 시트를 읽었고, 기록부 파일을 처음 여는 데만 2~3초가 걸렸습니다.
 * 이제 인증(_requireManager_)과 학생 홈(getStudentHome)은 5분 동안 기억한 목록을 씁니다.
 *  - 사이트에서 학생을 추가·수정·삭제하거나 비밀번호를 등록하면 버전(MEM_VER)을 바꿔 바로 새로 읽습니다.
 *    → 멤버 시트 A~D열을 고치는 서버 코드를 새로 만들면 끝에 _membersTouch_()를 불러야 합니다.
 *  - 시트에서 직접 고친 내용은 최대 5분 뒤에 반영됩니다(그 사람이 다시 로그인하면 바로).
 *  - 시트에 쓰는 작업(포인트 지급 등)이 잠금 안에서 확인하는 _npMembers_()는 예전처럼 항상 시트를 읽습니다.
 */
const MEM_KEY = 'MEM_LIST_V1';
function _membersTouch_() {
  try { SpreadsheetApp.flush(); } catch (e) {}
  try { CacheService.getScriptCache().put('MEM_VER', Utilities.getUuid(), 21600); } catch (e) {}
}
function _membersPack_(ver, list) {
  const js = JSON.stringify({ ver: ver, list: list });
  return js.length < 60000 ? js : '';   // 캐시 한 칸 한도(100KB)를 넘길 만큼 크면 기억하지 않음
}
function _membersCached_() {
  const cache = CacheService.getScriptCache();
  const ver = _cacheVer_('MEM_VER');    // 시트를 읽기 '전'의 버전. 읽는 사이에 바뀌었으면 기억한 것이 저절로 무효가 됩니다.
  try { const hit = JSON.parse(cache.get(MEM_KEY) || 'null'); if (hit && hit.ver === ver && Array.isArray(hit.list)) return hit.list; } catch (e) {}
  const t = Date.now();
  const list = _npMembers_().list;
  _perfLog_('auth:members', Date.now() - t, true);
  try { const js = _membersPack_(ver, list); if (js) cache.put(MEM_KEY, js, AUTH_CACHE_SEC); } catch (e) {}
  return list;
}
// 로그인하면서 읽은 멤버 정보를 기억해 둡니다. 로그인 직후의 요청들(공지·단어장·관리자 화면)이 인증하느라 시트를 또 읽지 않습니다.
function _loginRemember_(ver, data, id, member) {
  try {
    const put = {};
    if (member.role === 'manager' ? member.d : member.pin) put[_authCacheKey_(id)] = JSON.stringify(member);
    const js = _membersPack_(ver, _membersFromRows_(data));
    if (js) put[MEM_KEY] = js;
    CacheService.getScriptCache().putAll(put, AUTH_CACHE_SEC);
  } catch (e) {}
}
function _npStudent_(members, id) {
  const me = members.find(m => m.id === id && m.role === 'student');
  if (!me) throw new Error('학생 정보를 찾을 수 없습니다. 다시 로그인해 주십시오.');
  return me;
}

/* ---------- 관리자 비밀번호 / 인증 ---------- */
function _authSecret_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('K2_AUTH_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('K2_AUTH_SECRET', s);
  }
  return s;
}
function _hashPw_(id, pw) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    id + '|' + pw + '|' + _authSecret_(), Utilities.Charset.UTF_8);
  return 'pw$' + Utilities.base64EncodeWebSafe(bytes);
}
function _managerToken_(id, stored) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(id + '|' + stored, _authSecret_(), Utilities.Charset.UTF_8));
}

// doLogin에서 관리자 행을 찾았을 때 호출됩니다.
// 반환: { response: 화면에 그대로 돌려줄 응답 }  또는  { token: 인증 토큰 }
// opts.register: 비밀번호 만들기 창(두 번 입력)에서 온 요청일 때만 최초 등록합니다.
// (로그인 화면의 칸에 한 번 적은 값으로는 등록하지 않음 — 오타 방지. opts가 없는 예전 화면은 그대로 등록)
function _managerLogin_(sheet, rowNum, id, password, opts) {
  const pw = (password == null) ? '' : String(password);
  const cell = sheet.getRange(rowNum, 4);
  let stored = String(cell.getValue() || '').trim();
  const mayRegister = !opts || opts.register === true;

  if (!pw || (!stored && !mayRegister)) return { response: { needPassword: true, firstTime: !stored, id: id } };

  const cache = CacheService.getScriptCache();
  const failKey = 'K2_PWFAIL_' + id;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) {
    return { response: { error: '비밀번호를 여러 번 틀렸습니다. 10분 뒤에 다시 시도하십시오.', passwordError: true } };
  }

  if (!stored) {
    // 최초 로그인: 입력한 비밀번호를 등록
    if (pw.length < MANAGER_PW_MIN) {
      return { response: { error: '비밀번호는 ' + MANAGER_PW_MIN + '자 이상으로 정해 주십시오.', passwordError: true, firstTime: true } };
    }
    return _withLock_(function () {
      const now = String(cell.getValue() || '').trim();
      if (now) return { response: { error: '방금 다른 곳에서 비밀번호가 등록되었습니다. 다시 로그인해 주십시오.', passwordError: true } };
      const hashed = _hashPw_(id, pw);
      cell.setNumberFormat('@').setValue(hashed);
      _membersTouch_();
      return { token: _managerToken_(id, hashed), stored: hashed, firstTime: true };
    });
  }

  let ok = false;
  if (stored.indexOf('pw$') === 0) {
    ok = (stored === _hashPw_(id, pw));
  } else if (stored === pw) {
    // 시트에 직접 적어 둔 비밀번호 → 암호화해서 다시 저장
    ok = true;
    stored = _hashPw_(id, pw);
    cell.setNumberFormat('@').setValue(stored);
    _membersTouch_();
  }
  if (!ok) {
    cache.put(failKey, String(fails + 1), 600);
    return { response: { error: '비밀번호가 맞지 않습니다.', passwordError: true } };
  }
  cache.remove(failKey);
  return { token: _managerToken_(id, stored), stored: stored };
}

// 관리자 전용 기능 앞에서 반드시 호출합니다. auth = { id, token }
function _requireManager_(auth) {
  const id = String((auth && auth.id) || '').trim();
  const token = String((auth && auth.token) || '');
  const members = _membersCached_();
  const me = members.find(m => m.id === id && m.role === 'manager');
  if (!me || !me.d || !token || token !== _managerToken_(id, me.d)) {
    throw new Error('관리자 인증이 만료되었습니다. 로그아웃 후 다시 로그인해 주십시오.');
  }
  // 원장은 전체 학생, 선생님은 담당 학생(멤버 D열 = 이 선생님 ID)만 members에 담습니다.
  // → 포인트·공지·관리 도구처럼 me.members를 쓰는 기능은 자동으로 담당 학생만 다룹니다.
  const dir = !!me.dir;
  return { id: id, name: me.name, dir: dir, allMembers: members,
    members: dir ? members : members.filter(m => m.role === 'manager' || m.d === id) };
}

/* ---------- 원장(총관리자) ----------
 * 멤버 시트 C열이 '원장'이면 관리자 권한 + 전체 학생 보기. 일반 선생님(관리자)은 담당 학생만 봅니다.
 * 서버 안에서는 원장도 role 'manager'이고 dir 표시만 다릅니다.
 */
let _REQ_MGR_ = null;   // doPost가 관리자 인증을 통과시킨 이번 요청의 관리자 (_requireManager_ 결과)
function _isDirRaw_(raw) {
  raw = String(raw || '').trim();
  return raw === '원장' || raw.toLowerCase() === 'director';
}
// 이 관리자가 볼 수 있는 학생 ID(소문자) 집합. 원장이거나 편집기에서 직접 실행하면 null = 전체.
function _mgrScopeIds_(me) {
  if (!me || me.dir) return null;
  const set = new Set();
  me.members.forEach(m => { if (m.role !== 'manager') set.add(String(m.id).toLowerCase()); });
  return set;
}
// 담당 학생이 아니면 막습니다(원장은 통과).
function _mgrOwns_(me, id) {
  const scope = _mgrScopeIds_(me);
  if (scope && !scope.has(String(id || '').trim().toLowerCase())) throw new Error('담당 학생이 아닙니다.');
}

/* ---------- 학생 PIN / 인증 ----------
 * 멤버 시트 머리글이 'PIN'인 열(D열 다음, E열)에 학생 PIN이 암호화되어 저장됩니다.
 *  - 열이 없으면 학생이 처음 로그인할 때 D열 뒤에 자동으로 끼워 넣습니다(메모 열은 머리글로 찾으므로 영향 없음).
 *  - 칸이 비어 있으면: 학생이 다음 로그인 때 PIN을 새로 정합니다. (선생님이 [학생관리]에서 초기화 = 칸 비우기)
 *  - 선생님이 칸에 숫자를 직접 적어 두면: 학생이 그 PIN으로 로그인하는 순간 암호화되어 다시 저장됩니다.
 * 학생은 로그인하면 토큰을 받고, 학생 기능을 부를 때마다 함께 보냅니다. 서버는 토큰의 ID와 요청 속 학생 ID가 같을 때만 실행합니다.
 */
const STUDENT_PIN_HEADER = 'PIN';
const STUDENT_PIN_RE = /^\d{4,6}$/;
const STUDENT_AUTH_ERR = '로그인이 만료되었습니다. 다시 로그인해 주십시오.';
const AUTH_CACHE_SEC = 300;   // 인증용 멤버 정보 캐시(초). PIN 초기화·휴원은 캐시를 지워 바로 반영합니다.

// PIN 열 번호(1부터). 없으면 0, create=true면 D열 뒤에 새로 만듭니다.
function _stPinCol_(sh, create) {
  const lastCol = Math.max(sh.getLastColumn(), 4);
  const head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim().toUpperCase());
  const c = head.indexOf(STUDENT_PIN_HEADER) + 1;
  if (c > 4 || !create) return c > 4 ? c : 0;
  return _withLock_(() => {
    const again = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 4)).getValues()[0].map(h => String(h || '').trim().toUpperCase());
    const c2 = again.indexOf(STUDENT_PIN_HEADER) + 1;
    if (c2 > 4) return c2;
    sh.insertColumnAfter(4);
    sh.getRange(1, 5).setValue(STUDENT_PIN_HEADER);
    sh.getRange(1, 5, sh.getMaxRows(), 1).setNumberFormat('@');
    return 5;
  }, 20000);
}
function _studentToken_(id, stored) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature('S|' + id + '|' + stored, _authSecret_(), Utilities.Charset.UTF_8));
}
function _authCacheKey_(id) { return 'K2_AUTHM_' + String(id || '').trim().toLowerCase(); }
function _authForget_(id) { try { CacheService.getScriptCache().remove(_authCacheKey_(id)); } catch (e) {} }

// doLogin에서 학생 행을 찾았을 때 호출됩니다. 반환: { response } 또는 { token, firstTime? }
function _studentLogin_(sheet, rowNum, id, pinInput, opts) {
  const pin = (pinInput == null) ? '' : String(pinInput).trim();
  const col = _stPinCol_(sheet, true);
  const cell = sheet.getRange(rowNum, col);
  let stored = String(cell.getDisplayValue() || '').trim();
  const mayRegister = !opts || opts.register === true;   // _managerLogin_ 설명 참고

  if (!pin || (!stored && !mayRegister)) return { response: { needPin: true, firstTime: !stored, id: id } };

  const cache = CacheService.getScriptCache();
  const failKey = 'K2_PINFAIL_' + id;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) {
    return { response: { error: 'PIN을 여러 번 틀렸습니다. 10분 뒤에 다시 시도하거나 선생님께 말씀해 주십시오.', pinError: true } };
  }
  if (!STUDENT_PIN_RE.test(pin)) {
    return { response: { error: 'PIN은 숫자 4~6자리입니다.', pinError: true, firstTime: !stored } };
  }

  if (!stored) {
    // 최초 로그인: 입력한 PIN을 등록
    return _withLock_(function () {
      const now = String(cell.getDisplayValue() || '').trim();
      if (now) return { response: { error: '방금 다른 곳에서 PIN이 등록되었습니다. 다시 로그인해 주십시오.', pinError: true } };
      const hashed = _hashPw_(id, pin);
      cell.setNumberFormat('@').setValue(hashed);
      _authForget_(id);
      return { token: _studentToken_(id, hashed), stored: hashed, firstTime: true };
    });
  }

  let ok = false;
  if (stored.indexOf('pw$') === 0) {
    ok = (stored === _hashPw_(id, pin));
  } else if (stored === pin) {
    // 선생님이 시트에 직접 적어 둔 PIN → 암호화해서 다시 저장
    ok = true;
    stored = _hashPw_(id, pin);
    cell.setNumberFormat('@').setValue(stored);
    _authForget_(id);
  }
  if (!ok) {
    cache.put(failKey, String(fails + 1), 600);
    return { response: { error: 'PIN이 맞지 않습니다.', pinError: true } };
  }
  cache.remove(failKey);
  return { token: _studentToken_(id, stored), stored: stored };
}

// [학생 설정] 내 PIN 바꾸기: 지금 PIN을 확인한 뒤 새 PIN으로 바꿉니다.
// PIN이 바뀌면 로그인 인증값도 바뀌므로, 새 인증값(token)을 돌려줘 이 기기는 로그인이 유지되고 다른 기기는 다시 로그인하게 됩니다.
function changeMyPin(user, oldPin, newPin) {
  const id = _npUserId_(user);
  const oldP = String(oldPin == null ? '' : oldPin).trim(), newP = String(newPin == null ? '' : newPin).trim();
  if (!id) throw new Error('로그인 정보가 없습니다.');
  if (!STUDENT_PIN_RE.test(newP)) throw new Error('새 PIN은 숫자 4~6자리입니다.');
  if (oldP === newP) throw new Error('지금 PIN과 새 PIN이 같습니다.');
  const cache = CacheService.getScriptCache();
  const failKey = 'K2_PINFAIL_' + id;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) throw new Error('PIN을 여러 번 틀렸습니다. 10분 뒤에 다시 시도하거나 선생님께 말씀해 주십시오.');
  return _withLock_(() => {
    const sh = _stMemberSheet_();
    const col = _stPinCol_(sh, false);
    const last = sh.getLastRow();
    if (!col || last < 2) throw new Error('PIN 정보를 찾을 수 없습니다.');
    const rows = sh.getRange(2, 1, last - 1, 3).getDisplayValues();
    const idx = rows.findIndex(r => String(r[0] || '').trim() === id);
    if (idx < 0) throw new Error('학생 정보를 찾을 수 없습니다.');
    if (_stRole_(rows[idx][2]) === 'manager') throw new Error('관리자는 여기서 비밀번호를 바꿀 수 없습니다.');
    const cell = sh.getRange(idx + 2, col);
    const stored = String(cell.getDisplayValue() || '').trim();
    if (!stored) throw new Error('아직 PIN이 없습니다. 로그아웃한 뒤 다시 로그인하면서 PIN을 정해 주십시오.');
    const ok = stored.indexOf('pw$') === 0 ? stored === _hashPw_(id, oldP) : stored === oldP;
    if (!ok) { cache.put(failKey, String(fails + 1), 600); throw new Error('지금 PIN이 맞지 않습니다.'); }
    cache.remove(failKey);
    const hashed = _hashPw_(id, newP);
    cell.setNumberFormat('@').setValue(hashed);
    _authForget_(id);
    return { ok: true, token: _studentToken_(id, hashed) };
  }, 20000);
}

// 인증 확인용 멤버 정보 (5분 캐시): { role, d(관리자 비밀번호), pin }
function _authMember_(id) {
  const cache = CacheService.getScriptCache();
  const key = _authCacheKey_(id);
  try { const hit = cache.get(key); if (hit) return JSON.parse(hit); } catch (e) {}
  const t = Date.now();
  const sh = _stMemberSheet_();
  const last = sh.getLastRow();
  if (last < 2) return null;
  const pinCol = _stPinCol_(sh, false);
  const width = Math.max(4, pinCol);
  const want = String(id).trim();
  const row = sh.getRange(2, 1, last - 1, width).getDisplayValues().find(r => String(r[0] || '').trim() === want);
  _perfLog_('auth:members', Date.now() - t, true);
  if (!row) return null;
  const v = { role: _stRole_(row[2]), d: String(row[3] || '').trim(), pin: pinCol ? String(row[pinCol - 1] || '').trim() : '' };
  try { cache.put(key, JSON.stringify(v), AUTH_CACHE_SEC); } catch (e) {}
  return v;
}

// 요청에 담긴 인증(auth = {id, token})을 확인합니다. 맞으면 { id, role }, 아니면 null.
function _verifyAuth_(auth) {
  const id = String((auth && auth.id) || '').trim();
  const token = String((auth && auth.token) || '');
  if (!id || !token) return null;
  const m = _authMember_(id);
  if (!m) return null;
  if (m.role === 'manager') return (m.d && token === _managerToken_(id, m.d)) ? { id: id, role: 'manager' } : null;
  if (m.role === 'student') return (m.pin && m.pin.indexOf('pw$') === 0 && token === _studentToken_(id, m.pin)) ? { id: id, role: 'student' } : null;
  return null;   // 휴원 등
}

// 학생 PIN 초기화 (관리자). 학생은 다음 로그인 때 PIN을 새로 정하고, 다른 기기의 로그인은 풀립니다.
function adminResetStudentPin(auth, id) {
  const me = _requireManager_(auth);
  id = String(id || '').trim();
  _mgrOwns_(me, id);
  return _withLock_(() => {
    const sh = _stMemberSheet_();
    const m = _stReadMembers_(sh).find(x => x.id === id && x.role !== 'manager');
    if (!m) throw new Error('학생을 찾을 수 없습니다.');
    const col = _stPinCol_(sh, false);
    if (col) sh.getRange(m.row, col).clearContent();
    _authForget_(id);
    try { CacheService.getScriptCache().remove('K2_PINFAIL_' + id); } catch (e) {}
    return { ok: true };
  }, 20000);
}

/* ---------- 알림 내부 ---------- */
function _noticeObj_(r) {
  return {
    id: _npStr_(r[0]), time: _npStr_(r[1]), authorId: _npStr_(r[2]), author: _npStr_(r[3]),
    kind: _npStr_(r[4]), targetType: _npStr_(r[5]), targetIds: _npStr_(r[6]),
    title: _npStr_(r[7]), body: _npStr_(r[8]), important: _npStr_(r[9]) === 'Y',
    expiry: _npStr_(r[10]).slice(0, 10), status: _npStr_(r[11])
  };
}
function _noticeTargets_(n, members) {
  const students = members.filter(m => m.role === 'student');
  if (n.targetType === '전체') return students;
  if (n.targetType === '담당') return students.filter(s => s.d === n.targetIds);
  const ids = n.targetIds.split(',').map(s => s.trim()).filter(Boolean);
  return students.filter(s => ids.indexOf(s.id) !== -1);
}
function _noticeVisibleTo_(n, student, today) {
  if (n.status === '삭제') return false;
  if (n.expiry && n.expiry < today) return false;
  if (n.targetType === '전체') return true;
  if (n.targetType === '담당') return !!student.d && n.targetIds === student.d;
  return (',' + n.targetIds + ',').indexOf(',' + student.id + ',') !== -1;
}
// 학생 한 명에게 가는 자동 알림(포인트 적립·교환 결과 등)
function _personalNoticeRow_(actor, studentId, title, body) {
  return [_npId_('N'), _nowIso(), actor.id, actor.name, '포인트', '지정', studentId, title, body, '', _npDay_(POINT_NOTICE_DAYS), '정상'];
}

/* ---------- 포인트 내부 ---------- */
/* ===================== [속도] 포인트·알림 요약 기억 =====================
 * 학생 홈은 3분마다 열립니다. 그때마다 포인트내역·알림 시트 전체를 읽지 않도록 요약을 기억해 둡니다.
 * 포인트·교환·알림·읽음 시트에 무엇이든 쓰면 '버전'이 바뀌어, 다음 요청에서 새로 계산합니다.
 * (잔액을 깎는 작업(타로·교환·차감)은 정확해야 하므로 기억한 값이 아니라 항상 시트를 직접 읽습니다)
 */
function _ptsTouch_() { try { CacheService.getScriptCache().put('PTS_VER', Utilities.getUuid(), 21600); } catch (e) {} }
function _npTouch_() { try { CacheService.getScriptCache().put('NP_VER', Utilities.getUuid(), 21600); } catch (e) {} }
function _npTouchFor_(sh) {
  try {
    const n = sh.getName();
    if (n === NP_POINT_SHEET || n === NP_EXCHANGE_SHEET) _ptsTouch_();
    else if (n === NP_NOTICE_SHEET || n === NP_READ_SHEET) _npTouch_();
  } catch (e) {}
}
function _cacheVer_(key) {
  const cache = CacheService.getScriptCache();
  let v = cache.get(key);
  if (!v) { v = Utilities.getUuid(); cache.put(key, v, 21600); }
  return v;
}
// 학생별 잔액·교환 대기·이번 주 받은 양 (읽기 전용 화면용, 최대 10분 기억)
function _ptsSummary_() {
  const cache = CacheService.getScriptCache();
  const ver = _cacheVer_('PTS_VER'), week = _ptsWeekStart_();
  try {
    const hit = JSON.parse(cache.get('PTS_SUM') || 'null');
    if (hit && hit.ver === ver && hit.week === week) return hit;
  } catch (e) {}
  const bal = {}, pending = {}, earned = {}, weekly = {};
  _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length).forEach(r => {
    const sid = _npStr_(r[2]);
    if (!sid) return;
    const d = _npNum_(r[4]);
    bal[sid] = (bal[sid] || 0) + d;
    if (_npStr_(r[11]) === 'Y') return;
    const ref = _npStr_(r[10]).split('|');
    if (ref[0] === 'AUTO' && ref[1] >= week) {
      if (PTS_CAPPED[ref[2]]) earned[sid] = (earned[sid] || 0) + d;
      else if (ref[2] === '주간평가') weekly[sid] = (weekly[sid] || 0) + d;
    }
    if (ref[0] === 'FIX' && ref[1] === 'vocab' && _npStr_(r[1]).slice(0, 10) >= week) earned[sid] = (earned[sid] || 0) + d;
    if (ref[0] === 'wqr') earned[sid] = (earned[sid] || 0) + _wqCapNet_(r, week);   // 단어 퀴즈 순이익
  });
  _npRows_(_npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS), NP_EXCHANGE_HEADERS.length).forEach(r => {
    const sid = _npStr_(r[2]);
    if (sid && _npStr_(r[5]) === '대기') pending[sid] = (pending[sid] || 0) + _npNum_(r[4]);
  });
  const out = { ver: ver, week: week, bal: bal, pending: pending, earned: earned, weekly: weekly };
  try { const js = JSON.stringify(out); if (js.length < 95000) cache.put('PTS_SUM', js, 600); } catch (e) {}
  return out;
}

function _pointState_() {
  const balances = {}, pending = {};
  _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length).forEach(r => {
    const sid = _npStr_(r[2]);
    if (sid) balances[sid] = (balances[sid] || 0) + _npNum_(r[4]);
  });
  _npRows_(_npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS), NP_EXCHANGE_HEADERS.length).forEach(r => {
    const sid = _npStr_(r[2]);
    if (sid && _npStr_(r[5]) === '대기') pending[sid] = (pending[sid] || 0) + _npNum_(r[4]);
  });
  return { balances: balances, pending: pending };
}
function _ledgerObj_(r) {
  return {
    id: _npStr_(r[0]), time: _npStr_(r[1]), studentId: _npStr_(r[2]), studentName: _npStr_(r[3]),
    delta: _npNum_(r[4]), balance: _npNum_(r[5]), kind: _npStr_(r[6]), reason: _npStr_(r[7]),
    actor: _npStr_(r[9]), refId: _npStr_(r[10]), cancelled: _npStr_(r[11]) === 'Y'
  };
}
function _exchangeObj_(r) {
  return {
    id: _npStr_(r[0]), time: _npStr_(r[1]), studentId: _npStr_(r[2]), studentName: _npStr_(r[3]),
    points: _npNum_(r[4]), status: _npStr_(r[5]), actor: _npStr_(r[7]), doneTime: _npStr_(r[8]), memo: _npStr_(r[9])
  };
}
function _fmtPt_(n) { return (n > 0 ? '+' : '') + n + 'pt'; }

/**
 * [자동 적립용 자리] 나중에 "과제 완료 시 +10" 같은 규칙을 붙일 때 이 함수를 호출하면 됩니다.
 * refKey가 같은 적립은 한 번만 들어갑니다(중복 적립 방지). 예: 'auto:과제완료:' + 과제ID
 */
function _awardPointsAuto_(studentId, delta, reason, refKey) {
  delta = Math.round(Number(delta) || 0);
  if (!delta) return false;
  return _withLock_(function () {
    const student = _npStudent_(_npMembers_().list, String(studentId).trim());
    const sh = _npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS);
    if (refKey && _npRows_(sh, NP_POINT_HEADERS.length).some(r => _npStr_(r[10]) === refKey)) return false;
    const bal = (_pointState_().balances[student.id] || 0) + delta;
    const actor = { id: 'system', name: '자동' };
    _npAppend_(sh, [[_npId_('P'), _nowIso(), student.id, student.name, delta, bal, '자동', reason, actor.id, actor.name, refKey || '', '']]);
    _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS),
      [_personalNoticeRow_(actor, student.id, '포인트 ' + _fmtPt_(delta), reason + '\n현재 잔액: ' + bal + 'pt')]);
    return true;
  });
}

/* ================= 학생용 API ================= */

// 로그인 직후·종 아이콘을 열 때: 알림 목록 + 포인트 잔액을 한 번에
function getStudentHome(user) {
  const members = _membersCached_();
  const me = _npStudent_(members, _npUserId_(user));
  const today = _npDay_(0);
  // [속도] 알림 목록은 학생별로 '알림 버전'이 같으면 기억한 것을 씁니다(3분마다 오는 확인 요청용).
  // 포인트는 모든 학생이 함께 쓰는 요약(_ptsSummary_)에서 꺼냅니다. 예전에는 포인트가 한 번만 바뀌어도
  // (답안 제출마다 자동 적립) 모든 학생의 기억이 버려져, 학생마다 알림 시트 전체를 다시 읽었습니다.
  const cache = CacheService.getScriptCache();
  const nkey = 'HOMEN_' + me.id + '_' + today + '_' + _cacheVer_('NP_VER');
  let notices = null;
  if (nkey.length < 240) {
    try { const hit = cache.get(nkey); if (hit) notices = JSON.parse(hit); } catch (e) { notices = null; }
  }
  if (!notices) {
  const readSet = {};
  _npRows_(_npSheet_(NP_READ_SHEET, NP_READ_HEADERS), 2).forEach(r => {
    if (_npStr_(r[1]) === me.id) readSet[_npStr_(r[0])] = true;
  });

  notices = _npRows_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS), NP_NOTICE_HEADERS.length)
    .map(_noticeObj_)
    .filter(n => n.id && _noticeVisibleTo_(n, me, today))
    .map(n => ({ id: n.id, time: n.time, author: n.author, kind: n.kind, title: n.title, body: n.body,
                 important: n.important, read: !!readSet[n.id] }))
    .sort((a, b) => a.time < b.time ? 1 : (a.time > b.time ? -1 : 0))
    .slice(0, 60);
  if (nkey.length < 240) { try { const js = JSON.stringify(notices); if (js.length < 95000) cache.put(nkey, js, 600); } catch (e) {} }
  }

  const sum = _ptsSummary_();
  const home = {
    notices: notices,
    unread: notices.filter(n => !n.read).length,
    points: { balance: sum.bal[me.id] || 0, pending: sum.pending[me.id] || 0, unit: POINT_EXCHANGE_UNIT },
    week: _ptsWeekInfo_(me.id),
    tarot: { on: TAROT_ON, cost: TAROT_COST },
    wordQuiz: { on: WQ_ON, cost: WQ_COST }
  };
  return home;
}

function markNoticesRead(user, noticeIds) {
  const id = _npUserId_(user);
  const ids = _arr(noticeIds).map(String).filter(Boolean).slice(0, 100);
  if (!id || !ids.length) return { ok: true };
  return _withLock_(function () {
    const sh = _npSheet_(NP_READ_SHEET, NP_READ_HEADERS);
    const have = {};
    _npRows_(sh, 2).forEach(r => { if (_npStr_(r[1]) === id) have[_npStr_(r[0])] = true; });
    const now = _nowIso();
    _npAppend_(sh, ids.filter(n => !have[n]).map(n => [n, id, now]));
    return { ok: true };
  });
}

function getMyPoints(user) {
  const me = _npStudent_(_npMembers_().list, _npUserId_(user));
  const st = _pointState_();
  const history = _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length)
    .filter(r => _npStr_(r[2]) === me.id).map(_ledgerObj_).reverse().slice(0, 100);
  const requests = _npRows_(_npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS), NP_EXCHANGE_HEADERS.length)
    .filter(r => _npStr_(r[2]) === me.id).map(_exchangeObj_).reverse().slice(0, 20);
  return {
    points: { balance: st.balances[me.id] || 0, pending: st.pending[me.id] || 0, unit: POINT_EXCHANGE_UNIT },
    week: _ptsWeekInfo_(me.id),
    history: history, requests: requests
  };
}

// 교환권 신청: tickets = 장 수 (1장 = 100pt). 선생님이 승인해야 차감됩니다.
function requestPointExchange(user, tickets) {
  const n = Math.floor(Number(tickets));
  if (!(n >= 1 && n <= 50)) throw new Error('교환권 장 수를 다시 확인해 주십시오.');
  const pts = n * POINT_EXCHANGE_UNIT;
  return _withLock_(function () {
    const me = _npStudent_(_npMembers_().list, _npUserId_(user));
    const st = _pointState_();
    const balance = st.balances[me.id] || 0, pending = st.pending[me.id] || 0;
    if (balance - pending < pts) {
      throw new Error('포인트가 부족합니다. (신청 가능: ' + Math.max(0, balance - pending) + 'pt)');
    }
    _npAppend_(_npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS),
      [[_npId_('X'), _nowIso(), me.id, me.name, pts, '대기', '', '', '', '']]);
    return { ok: true, points: { balance: balance, pending: pending + pts, unit: POINT_EXCHANGE_UNIT } };
  });
}

function cancelPointExchange(user, requestId) {
  const id = _npUserId_(user);
  return _withLock_(function () {
    const sh = _npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS);
    const rows = _npRows_(sh, NP_EXCHANGE_HEADERS.length);
    const idx = rows.findIndex(r => _npStr_(r[0]) === String(requestId) && _npStr_(r[2]) === id);
    if (idx < 0) throw new Error('신청 내역을 찾을 수 없습니다.');
    if (_npStr_(rows[idx][5]) !== '대기') throw new Error('이미 처리된 신청입니다.');
    sh.getRange(idx + 2, 6, 1, 5).setNumberFormat('@').setValues([['취소', id, '본인', _nowIso(), '']]);
    _ptsTouch_();
    return { ok: true };
  });
}

/* ================= 미니게임: 오늘의 타로 =================
 * 학생이 포인트를 써서 카드 1장을 뽑습니다. 결과는 메시지뿐이고 포인트를 돌려주지 않습니다.
 * 카드 그림·해석 문구는 화면 파일(tarot.js)에 있고, 서버는 '몇 번 카드·어떤 행운 아이템'만 정합니다.
 * 포인트내역 시트에 구분 '타로'로 한 줄 남깁니다. (관리자 포인트 화면에서 보이고, 취소하면 환불)
 */
const TAROT_ON = true;            // false로 바꾸면 학생 화면에서 타로 버튼이 사라집니다
const TAROT_COST = 10;            // 한 번 뽑는 데 드는 포인트
const TAROT_DAILY = 3;            // 하루에 뽑을 수 있는 횟수
const TAROT_TOPICS = ['today', 'study', 'friend', 'love', 'money'];   // 'love'(연애운)를 빼면 그 주제가 사라집니다
const TAROT_CARD_COUNT = 22;      // 메이저 아르카나 22장 (tarot.js와 같아야 함)
const TAROT_COLOR_COUNT = 10;     // 행운의 색 개수 (tarot.js와 같아야 함)
const TAROT_ITEM_COUNT = 12;      // 행운 아이템 개수 (tarot.js와 같아야 함)

function _tarotToday_(rows, studentId) {
  const today = _npDay_(0);
  return rows.filter(r => _npStr_(r[2]) === studentId && _npStr_(r[6]) === '타로'
                          && _npStr_(r[1]).indexOf(today) === 0 && _npStr_(r[11]) !== 'Y');
}
function _tarotParse_(r) {
  // 관련ID: tarot|카드|주제|색|숫자|아이템
  const p = _npStr_(r[10]).split('|');
  if (p[0] !== 'tarot') return null;
  return { card: Number(p[1]), topic: p[2], color: Number(p[3]), number: Number(p[4]), item: Number(p[5]), time: _npStr_(r[1]) };
}
// 타로 버튼을 눌렀을 때: 가격·남은 횟수·오늘 이미 뽑은 결과
function getTarotStatus(user) {
  const me = _npStudent_(_npMembers_().list, _npUserId_(user));
  const rows = _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length);
  const used = _tarotToday_(rows, me.id);
  const st = _pointState_();
  return {
    on: TAROT_ON, cost: TAROT_COST, daily: TAROT_DAILY, topics: TAROT_TOPICS,
    left: Math.max(0, TAROT_DAILY - used.length),
    today: used.map(_tarotParse_).filter(Boolean),
    points: { balance: st.balances[me.id] || 0, pending: st.pending[me.id] || 0, unit: POINT_EXCHANGE_UNIT }
  };
}
// 카드 뽑기: 잔액·횟수 확인 → 포인트 차감 → 카드 결정을 잠금 안에서 한 번에 (새로고침·연타로 공짜 뽑기 방지)
function drawTarot(user, topic) {
  if (!TAROT_ON) throw new Error('지금은 타로를 볼 수 없습니다.');
  topic = String(topic || '');
  if (TAROT_TOPICS.indexOf(topic) === -1) throw new Error('운세 주제를 다시 골라 주세요.');
  return _withLock_(function () {
    const me = _npStudent_(_npMembers_().list, _npUserId_(user));
    const sh = _npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS);
    const rows = _npRows_(sh, NP_POINT_HEADERS.length);
    const used = _tarotToday_(rows, me.id);
    if (used.length >= TAROT_DAILY) throw new Error(TAROT_DAILY > 1 ? '오늘 ' + TAROT_DAILY + '번 모두 봤어요. 내일 다시 만나요!' : '오늘은 이미 타로를 봤어요. 내일 다시 만나요!');
    const st = _pointState_();
    const balance = st.balances[me.id] || 0, pending = st.pending[me.id] || 0;
    if (balance - pending < TAROT_COST) throw new Error('포인트가 부족해요. (필요 ' + TAROT_COST + 'pt · 사용 가능 ' + Math.max(0, balance - pending) + 'pt)');
    const pick = n => Math.floor(Math.random() * n);
    const res = { card: pick(TAROT_CARD_COUNT), topic: topic, color: pick(TAROT_COLOR_COUNT), number: 1 + pick(50), item: pick(TAROT_ITEM_COUNT), time: _nowIso() };
    const topicName = { today: '오늘의 운세', study: '학업·시험운', friend: '친구운', love: '연애운', money: '용돈운' }[topic] || topic;
    const bal = balance - TAROT_COST;
    _npAppend_(sh, [[_npId_('P'), res.time, me.id, me.name, -TAROT_COST, bal, '타로', '오늘의 타로 · ' + topicName,
                     me.id, me.name, ['tarot', res.card, res.topic, res.color, res.number, res.item].join('|'), '']]);
    return { ok: true, result: res, left: Math.max(0, TAROT_DAILY - used.length - 1),
             points: { balance: bal, pending: pending, unit: POINT_EXCHANGE_UNIT } };
  });
}

/* ================= 미니게임: 단어 퀴즈 =================
 * 학생 단어장의 단어 하나를 뜻만 보고 철자로 맞힙니다. 기회 6번, 글자마다 '자리까지 맞음 / 글자는 있음 / 없음'을 보여 줍니다.
 * - 입장료(WQ_COST)를 내고 시작, 맞힌 횟수에 따라 WQ_REWARD만큼 돌려받습니다. 하루 WQ_DAILY판.
 * - 게임 기록은 기록부 '단어퀴즈' 시트에 한 판 한 줄(시작 때 '진행중', 끝나면 성공/실패/중단).
 * - 포인트내역에는 구분 '단어퀴즈'로 입장료(-) · 보상(+) 줄을 따로 남깁니다. (관리자 화면에서 취소하면 그 줄만 되돌림)
 * - 보상에서 입장료를 뺀 '순이익'만 온라인 학습 주간 한도(POINT_WEEKLY_CAP)에 들어갑니다. (관련ID 'wqr|게임ID|순이익')
 * - 실패했거나 4번 이상 걸린 단어는 단어장 '다시 볼 단어'에 들어가도록 단어장 기록에 시험 1문제(방식 quiz)로 남깁니다.
 * - 채점은 화면이 하고(그래야 바로 색이 바뀜), 끝날 때 보낸 입력들을 서버가 다시 확인해 보상을 정합니다.
 */
const WQ_ON = true;                         // false면 학생 화면에서 단어 퀴즈 버튼이 사라집니다
const WQ_COST = 10;                         // 한 판 입장료
const WQ_DAILY = 5;                         // 하루 판 수
const WQ_REWARD = [12, 10, 8, 5, 3, 1];     // 1~6번째에 맞혔을 때 받는 포인트 (실패 0)
const WQ_MIN_LEN = 3, WQ_MAX_LEN = 10;      // 출제할 단어 길이 (영문자만, 띄어쓰기·기호 있는 단어는 제외)
const WQ_MIN_WORDS = 5;                     // 단어장에 출제할 수 있는 단어가 이만큼은 있어야 시작
const WQ_REVIEW_FROM = 4;                   // 이 횟수 이상 걸렸거나 실패하면 '다시 볼 단어'로
const WQ_SHEET = '단어퀴즈';
const WQ_HEADERS = ['게임ID','시작시각','학생ID','학생이름','단어','뜻','상태','시도수','보상','입력','끝난시각'];
const WQ_SCAN_ROWS = 3000;                  // 오늘 판 수·최근 단어 확인은 시트 끝 이만큼만 읽음

function _wqRecent_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return { start: 2, rows: [] };
  const start = Math.max(2, last - WQ_SCAN_ROWS + 1);
  return { start: start, rows: sh.getRange(start, 1, last - start + 1, WQ_HEADERS.length).getValues() };
}
function _wqToday_(rows, sid) {
  const today = _npDay_(0);
  return rows.filter(r => _npStr_(r[2]) === sid && _npStr_(r[1]).indexOf(today) === 0);
}
// 포인트내역 한 줄이 단어 퀴즈 보상이면 그 순이익(주간 한도에 들어가는 양), 아니면 0
function _wqCapNet_(r, week) {
  const ref = _npStr_(r[10]).split('|');
  if (ref[0] !== 'wqr' || _npStr_(r[11]) === 'Y' || _npStr_(r[1]).slice(0, 10) < week) return 0;
  return Math.max(0, Number(ref[2]) || 0);
}
function _wqStatus_(me, rows) {
  const st = _pointState_();
  const used = _wqToday_(rows, me.id).length;
  return {
    on: WQ_ON, cost: WQ_COST, daily: WQ_DAILY, reward: WQ_REWARD, left: Math.max(0, WQ_DAILY - used),
    points: { balance: st.balances[me.id] || 0, pending: st.pending[me.id] || 0, unit: POINT_EXCHANGE_UNIT }
  };
}

// 단어 퀴즈 창을 열 때: 입장료·보상표·오늘 남은 판·내 포인트
function getWordQuizStatus(user) {
  const me = _npStudent_(_npMembers_().list, _npUserId_(user));
  return _wqStatus_(me, _wqRecent_(_npSheet_(WQ_SHEET, WQ_HEADERS)).rows);
}

// 시작: 단어 고르기 → 잠금 안에서 횟수·잔액 확인, 입장료 차감, 게임 줄 쓰기 (연타·새로고침으로 공짜 판 방지)
function startWordQuiz(user) {
  if (!WQ_ON) throw new Error('지금은 단어 퀴즈를 할 수 없어요.');
  const me = _npStudent_(_npMembers_().list, _npUserId_(user));
  const re = new RegExp('^[a-z]{' + WQ_MIN_LEN + ',' + WQ_MAX_LEN + '}$');
  const vocab = getVocabulary({ id: me.id, name: me.name });
  if (!Array.isArray(vocab)) throw new Error('단어장을 아직 만들지 않았어요. 단어를 먼저 추가해 주세요.');
  const seenW = {};
  const pool = vocab.map(v => ({ word: String(v.word || '').trim().toLowerCase(), meaning: String(v.meaning || '').trim(), memorized: !!v.memorized }))
    .filter(v => re.test(v.word) && v.meaning && !seenW[v.word] && (seenW[v.word] = true));
  if (pool.length < WQ_MIN_WORDS) {
    throw new Error('단어장에 ' + WQ_MIN_LEN + '~' + WQ_MAX_LEN + '글자 영어 단어가 ' + WQ_MIN_WORDS + '개 이상 있어야 해요. (지금 ' + pool.length + '개)');
  }
  return _withLock_(function () {
    const sh = _npSheet_(WQ_SHEET, WQ_HEADERS);
    const recent = _wqRecent_(sh);
    const today = _wqToday_(recent.rows, me.id);
    if (today.length >= WQ_DAILY) throw new Error('오늘 ' + WQ_DAILY + '판을 모두 했어요. 내일 다시 만나요!');
    const psh = _npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS);
    const st = _pointState_();
    const balance = st.balances[me.id] || 0, pending = st.pending[me.id] || 0;
    if (balance - pending < WQ_COST) throw new Error('포인트가 부족해요. (필요 ' + WQ_COST + 'pt · 사용 가능 ' + Math.max(0, balance - pending) + 'pt)');

    // 끝내지 않고 나간 판은 '중단'(실패, 보상 없음)으로 정리
    recent.rows.forEach((r, i) => {
      if (_npStr_(r[2]) === me.id && _npStr_(r[6]) === '진행중') {
        sh.getRange(recent.start + i, 7, 1, 5).setNumberFormat('@').setValues([['중단', '', '0', '', _nowIso()]]);
      }
    });

    // 최근 7일에 나온 단어는 되도록 빼고, 아직 못 외운 단어를 더 자주 냅니다.
    const since = _npDay_(-6), recentW = {};
    recent.rows.forEach(r => { if (_npStr_(r[2]) === me.id && _npStr_(r[1]).slice(0, 10) >= since) recentW[_npStr_(r[4]).toLowerCase()] = true; });
    let cand = pool.filter(v => !recentW[v.word]);
    if (!cand.length) cand = pool;
    const notMemo = cand.filter(v => !v.memorized);
    if (notMemo.length && Math.random() < 0.7) cand = notMemo;
    const pick = cand[Math.floor(Math.random() * cand.length)];

    const gid = _npId_('WQ'), now = _nowIso(), bal = balance - WQ_COST;
    _npAppend_(sh, [[gid, now, me.id, me.name, pick.word, pick.meaning, '진행중', '', '', '', '']]);
    _npAppend_(psh, [[_npId_('P'), now, me.id, me.name, -WQ_COST, bal, '단어퀴즈', '단어 퀴즈 입장', me.id, me.name, 'wq|' + gid, '']]);
    return { ok: true, game: { id: gid, word: pick.word, meaning: pick.meaning, len: pick.word.length },
             left: Math.max(0, WQ_DAILY - today.length - 1), points: { balance: bal, pending: pending, unit: POINT_EXCHANGE_UNIT } };
  });
}

// 끝: 입력한 단어들(guesses)을 받아 몇 번째에 맞혔는지 서버가 다시 확인하고 보상을 줍니다. 한 판에 한 번만.
// 다 못 풀고 창을 닫을 때도 지금까지의 입력으로 부릅니다(맞힌 게 없으면 실패).
function finishWordQuiz(user, gameId, guesses) {
  const me = _npStudent_(_npMembers_().list, _npUserId_(user));
  gameId = String(gameId || '').trim();
  const res = _withLock_(function () {
    const sh = _npSheet_(WQ_SHEET, WQ_HEADERS);
    const recent = _wqRecent_(sh);
    const idx = recent.rows.findIndex(r => _npStr_(r[0]) === gameId && _npStr_(r[2]) === me.id);
    if (idx < 0) throw new Error('게임 기록을 찾을 수 없어요.');
    const row = recent.rows[idx];
    const word = _npStr_(row[4]).toLowerCase(), meaning = _npStr_(row[5]);
    const psh = _npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS);
    const st = _pointState_();
    const points = () => ({ balance: st.balances[me.id] || 0, pending: st.pending[me.id] || 0, unit: POINT_EXCHANGE_UNIT });
    const status = _npStr_(row[6]);
    if (status !== '진행중') {
      // 이미 끝난 판(응답을 못 받아 다시 보낸 경우): 저장된 결과를 그대로 돌려줌
      const t = Number(_npStr_(row[7])) || 0, rw = Number(_npStr_(row[8])) || 0;
      return { ok: true, again: true, win: status === '성공', tries: t, reward: rw, word: word, meaning: meaning, points: points(),
               review: status !== '성공' || t >= WQ_REVIEW_FROM };
    }
    const list = (Array.isArray(guesses) ? guesses : []).slice(0, WQ_REWARD.length)
      .map(g => String(g || '').trim().toLowerCase()).filter(g => g.length === word.length && /^[a-z]+$/.test(g));
    const hit = list.indexOf(word);
    const win = hit >= 0, tries = win ? hit + 1 : list.length;
    let reward = win ? WQ_REWARD[hit] : 0, capped = false;
    if (reward > WQ_COST) {
      // 순이익은 온라인 학습 주간 한도 안에서만
      const week = _ptsWeekStart_();
      let earned = 0;
      _npRows_(psh, NP_POINT_HEADERS.length).forEach(r => {
        if (_npStr_(r[2]) !== me.id || _npStr_(r[11]) === 'Y') return;
        const ref = _npStr_(r[10]).split('|');
        if (ref[0] === 'AUTO' && ref[1] >= week && PTS_CAPPED[ref[2]] && _npStr_(r[6]) === '자동') earned += _npNum_(r[4]);
        if (ref[0] === 'FIX' && ref[1] === 'vocab' && _npStr_(r[1]).slice(0, 10) >= week) earned += _npNum_(r[4]);
        earned += _wqCapNet_(r, week);
      });
      const left = Math.max(0, POINT_WEEKLY_CAP - earned);
      if (reward - WQ_COST > left) { reward = WQ_COST + left; capped = true; }
    }
    const now = _nowIso();
    sh.getRange(recent.start + idx, 7, 1, 5).setNumberFormat('@')
      .setValues([[win ? '성공' : '실패', String(tries), String(reward), list.join(' '), now]]);
    if (reward > 0) {
      const bal = (st.balances[me.id] || 0) + reward;
      _npAppend_(psh, [[_npId_('P'), now, me.id, me.name, reward, bal, '단어퀴즈',
                        '단어 퀴즈 보상 (' + tries + '번 만에)' + (capped ? ' · 주간 한도' : ''), me.id, me.name,
                        'wqr|' + gameId + '|' + Math.max(0, reward - WQ_COST), '']]);
      st.balances[me.id] = bal;
    }
    return { ok: true, win: win, tries: tries, reward: reward, capped: capped, word: word, meaning: meaning, points: points(),
             review: !win || tries >= WQ_REVIEW_FROM };
  });
  // 단어장 기록에 '시험 1문제(quiz)'로 남김 → 연속 공부 일수, 틀렸으면 '다시 볼 단어'
  if (!res.again) {
    try {
      const ss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
      const wrong = res.review ? res.word : '';
      _withLock_(() => _vocabLogAppend_(ss, { id: me.id, name: me.name }, [[new Date(), me.name, wrong, (res.review ? 0 : 1) + '/1 quiz', 'test']]));
    } catch (e) { console.error(e); }
  }
  res.left = Math.max(0, WQ_DAILY - _wqToday_(_wqRecent_(_npSheet_(WQ_SHEET, WQ_HEADERS)).rows, me.id).length);
  return res;
}

/* ================= 관리자용 API (첫 인자 auth = {id, token}) ================= */

// 포인트 화면 + 종 아이콘(교환 신청 대기 건수)에 쓰는 데이터. scope: 'mine'(담당 학생) | 'all'(전체 학생)
function adminGetPoints(auth, scope) {
  const me = _requireManager_(auth);
  const allStudents = me.members.filter(m => m.role === 'student');
  const mine = allStudents.filter(s => s.d === me.id);
  const useAll = (scope === 'all') || !mine.length;
  const students = useAll ? allStudents : mine;
  const inScope = {};
  students.forEach(s => { inScope[s.id] = true; });

  const st = _pointState_();
  const requests = _npRows_(_npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS), NP_EXCHANGE_HEADERS.length)
    .map(_exchangeObj_).filter(x => inScope[x.studentId]);
  const ledger = _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length)
    .map(_ledgerObj_).filter(x => inScope[x.studentId]).reverse().slice(0, 100);

  return {
    scope: useAll ? 'all' : 'mine',
    hasMine: mine.length > 0, director: me.dir,
    unit: POINT_EXCHANGE_UNIT,
    students: students.map(s => ({ id: s.id, name: s.name, balance: st.balances[s.id] || 0, pending: st.pending[s.id] || 0 }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    pendingRequests: requests.filter(x => x.status === '대기').map(x => {
      x.balance = st.balances[x.studentId] || 0; return x;
    }),
    doneRequests: requests.filter(x => x.status !== '대기').reverse().slice(0, 20),
    ledger: ledger
  };
}

// [속도] 관리자 화면이 3분마다 확인하는 '교환 신청 대기' 수만 돌려줍니다(포인트내역 전체를 읽지 않음).
// 포인트 창을 열 때는 화면이 adminGetPoints로 전부 받습니다.
function adminPointsBadge(auth, scope) {
  const me = _requireManager_(auth);
  const cache = CacheService.getScriptCache();
  const key = 'PTS_BADGE_' + me.id + '_' + (scope === 'all' ? 'all' : 'mine') + '_' + _cacheVer_('PTS_VER');
  if (key.length < 240) { const hit = cache.get(key); if (hit) { try { return JSON.parse(hit); } catch (e) {} } }
  const allStudents = me.members.filter(m => m.role === 'student');
  const mine = allStudents.filter(s => s.d === me.id);
  const useAll = (scope === 'all') || !mine.length;
  const inScope = {};
  (useAll ? allStudents : mine).forEach(s => { inScope[s.id] = true; });
  let pending = 0;
  _npRows_(_npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS), NP_EXCHANGE_HEADERS.length).forEach(r => {
    if (_npStr_(r[5]) === '대기' && inScope[_npStr_(r[2])]) pending++;
  });
  const out = { pending: pending, scope: useAll ? 'all' : 'mine' };
  if (key.length < 240) { try { cache.put(key, JSON.stringify(out), 600); } catch (e) {} }
  return out;
}

// 적립/차감. payload = { studentIds:[], delta: +10 또는 -50, reason:'' }
function adminAdjustPoints(auth, payload) {
  const me = _requireManager_(auth);
  const p = payload || {};
  const delta = Math.round(Number(p.delta));
  const reason = String(p.reason || '').trim().slice(0, 100);
  const ids = _arr(p.studentIds).map(s => String(s).trim()).filter((v, i, a) => v && a.indexOf(v) === i);
  if (!ids.length) throw new Error('학생을 선택하십시오.');
  if (!isFinite(delta) || delta === 0 || Math.abs(delta) > 100000) throw new Error('포인트 값을 다시 확인하십시오.');
  if (!reason) throw new Error('사유를 입력하십시오.');

  return _withLock_(function () {
    const targets = ids.map(id => _npStudent_(me.members, id));
    const st = _pointState_();
    if (delta < 0) {
      const lack = targets.filter(s => (st.balances[s.id] || 0) - (st.pending[s.id] || 0) + delta < 0);
      if (lack.length) {
        throw new Error('잔액이 부족한 학생이 있어 처리하지 않았습니다: ' +
          lack.map(s => s.name + '(' + ((st.balances[s.id] || 0) - (st.pending[s.id] || 0)) + 'pt)').join(', '));
      }
    }
    const now = _nowIso(), kind = delta > 0 ? '적립' : '차감';
    const result = {};
    const ledgerRows = [], noticeRows = [];
    targets.forEach(s => {
      const bal = (st.balances[s.id] || 0) + delta;
      result[s.id] = bal;
      ledgerRows.push([_npId_('P'), now, s.id, s.name, delta, bal, kind, reason, me.id, me.name, '', '']);
      noticeRows.push(_personalNoticeRow_(me, s.id, '포인트 ' + _fmtPt_(delta) + ' ' + kind, reason + '\n현재 잔액: ' + bal + 'pt'));
    });
    _npAppend_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), ledgerRows);
    _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS), noticeRows);
    return { ok: true, count: targets.length, balances: result };
  });
}

// 잘못 입력한 내역 취소(반대 금액을 한 줄 더 적는 방식이라 기록이 남습니다)
function adminCancelPointEntry(auth, entryId) {
  const me = _requireManager_(auth);
  return _withLock_(function () {
    const sh = _npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS);
    const rows = _npRows_(sh, NP_POINT_HEADERS.length);
    const idx = rows.findIndex(r => _npStr_(r[0]) === String(entryId));
    if (idx < 0) throw new Error('내역을 찾을 수 없습니다.');
    const e = _ledgerObj_(rows[idx]);
    if (e.cancelled || e.kind === '취소') throw new Error('이미 취소되었거나 취소할 수 없는 내역입니다.');
    let bal = 0;
    rows.forEach(r => { if (_npStr_(r[2]) === e.studentId) bal += _npNum_(r[4]); });
    const newBal = bal - e.delta;
    if (newBal < 0) throw new Error('학생이 이미 포인트를 사용해서 취소할 수 없습니다. (현재 잔액 ' + bal + 'pt)');
    sh.getRange(idx + 2, 12).setNumberFormat('@').setValue('Y');
    _ptsTouch_();
    _npAppend_(sh, [[_npId_('P'), _nowIso(), e.studentId, e.studentName, -e.delta, newBal, '취소', '취소: ' + e.reason, me.id, me.name, e.id, '']]);
    _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS),
      [_personalNoticeRow_(me, e.studentId, '포인트 내역 취소 ' + _fmtPt_(-e.delta), '취소된 내역: ' + e.reason + '\n현재 잔액: ' + newBal + 'pt')]);
    return { ok: true, balance: newBal };
  });
}

// 교환 신청 승인/거절. 승인하면 그 자리에서 포인트가 차감됩니다.
function adminResolveExchange(auth, requestId, approve, memo) {
  const me = _requireManager_(auth);
  const note = String(memo || '').trim().slice(0, 100);
  return _withLock_(function () {
    const sh = _npSheet_(NP_EXCHANGE_SHEET, NP_EXCHANGE_HEADERS);
    const rows = _npRows_(sh, NP_EXCHANGE_HEADERS.length);
    const idx = rows.findIndex(r => _npStr_(r[0]) === String(requestId));
    if (idx < 0) throw new Error('신청 내역을 찾을 수 없습니다.');
    const x = _exchangeObj_(rows[idx]);
    if (x.status !== '대기') throw new Error('이미 처리된 신청입니다. (' + x.status + ')');
    const tickets = Math.round(x.points / POINT_EXCHANGE_UNIT);
    const now = _nowIso();
    let noticeRow, balance;

    if (approve) {
      balance = _pointState_().balances[x.studentId] || 0;
      if (balance < x.points) throw new Error('학생의 잔액이 부족합니다. (잔액 ' + balance + 'pt / 신청 ' + x.points + 'pt)');
      balance -= x.points;
      _npAppend_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS),
        [[_npId_('P'), now, x.studentId, x.studentName, -x.points, balance, '교환', '교환권 ' + tickets + '장 교환', me.id, me.name, x.id, '']]);
      noticeRow = _personalNoticeRow_(me, x.studentId, '교환권 ' + tickets + '장 승인 🎉',
        x.points + 'pt가 차감되었습니다. 선생님께 교환권을 받아 가십시오.\n현재 잔액: ' + balance + 'pt');
    } else {
      noticeRow = _personalNoticeRow_(me, x.studentId, '교환 신청이 반려되었습니다',
        '신청: 교환권 ' + tickets + '장 (' + x.points + 'pt)' + (note ? '\n사유: ' + note : '') + '\n포인트는 차감되지 않았습니다.');
    }
    sh.getRange(idx + 2, 6, 1, 5).setNumberFormat('@')
      .setValues([[approve ? '승인' : '거절', me.id, me.name, now, _npCell_(note)]]);
    _ptsTouch_();
    _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS), [noticeRow]);
    return { ok: true, approved: !!approve, balance: balance };
  });
}

// 공지·개인 알림 보내기.
// payload = { targetType:'all'|'managed'|'ids', targetIds:[], title, body, important, days }
function adminSendNotice(auth, payload) {
  const me = _requireManager_(auth);
  const p = payload || {};
  const title = String(p.title || '').trim().slice(0, 100);
  const body = String(p.body || '').trim().slice(0, 2000);
  if (!title) throw new Error('제목을 입력하십시오.');
  let days = Math.floor(Number(p.days));
  if (!(days >= 1)) days = NOTICE_DEFAULT_DAYS;
  if (days > 365) days = 365;

  let targetType, targetIds, kind = '공지';
  if (p.targetType === 'all') { targetType = '전체'; targetIds = ''; }
  else if (p.targetType === 'managed') { targetType = '담당'; targetIds = me.id; }
  else {
    const ids = _arr(p.targetIds).map(s => String(s).trim()).filter((v, i, a) => v && a.indexOf(v) === i);
    if (!ids.length) throw new Error('받는 학생을 선택하십시오.');
    ids.forEach(id => _npStudent_(me.members, id));
    targetType = '지정'; targetIds = ids.join(','); kind = '개인';
  }
  const id = _npId_('N');
  _withLock_(function () {
    _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS),
      [[id, _nowIso(), me.id, me.name, kind, targetType, targetIds, title, body, p.important ? 'Y' : '', _npDay_(days), '정상']]);
  });
  return { ok: true, id: id, expiry: _npDay_(days) };
}

// 보낸 공지 목록 + 읽음 현황
function adminListNotices(auth) {
  const me = _requireManager_(auth);
  const today = _npDay_(0);
  const notices = _npRows_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS), NP_NOTICE_HEADERS.length)
    .map(_noticeObj_)
    .filter(n => n.id && n.status !== '삭제' && (n.kind === '공지' || n.kind === '개인'))
    .reverse().slice(0, 50);
  const wanted = {};
  notices.forEach(n => { wanted[n.id] = {}; });
  _npRows_(_npSheet_(NP_READ_SHEET, NP_READ_HEADERS), 2).forEach(r => {
    const nid = _npStr_(r[0]);
    if (wanted[nid]) wanted[nid][_npStr_(r[1])] = true;
  });
  return notices.map(n => ({ n: n, targets: _noticeTargets_(n, me.members) }))
    .filter(x => me.dir || x.n.authorId === me.id || x.targets.length)   // 선생님: 내 공지 + 담당 학생이 받는 공지만
    .map(({ n, targets }) => {
    const readers = targets.filter(s => wanted[n.id][s.id]);
    const unreadNames = targets.filter(s => !wanted[n.id][s.id]).map(s => s.name);
    return {
      id: n.id, time: n.time, author: n.author, mine: n.authorId === me.id, kind: n.kind,
      targetLabel: n.targetType === '전체' ? '전체 학생' : (n.targetType === '담당' ? n.author + ' 담당 학생' : targets.map(s => s.name).join(', ')),
      title: n.title, body: n.body, important: n.important, expiry: n.expiry, expired: !!n.expiry && n.expiry < today,
      targetCount: targets.length, readCount: readers.length,
      unreadNames: unreadNames.slice(0, 80)
    };
    });
}

function adminDeleteNotice(auth, noticeId) {
  _requireManager_(auth);
  return _withLock_(function () {
    const sh = _npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS);
    const rows = _npRows_(sh, 1);
    const idx = rows.findIndex(r => _npStr_(r[0]) === String(noticeId));
    if (idx < 0) throw new Error('알림을 찾을 수 없습니다.');
    sh.getRange(idx + 2, 12).setNumberFormat('@').setValue('삭제');
    _npTouch_();
    return { ok: true };
  });
}

/**************************************
 * 문제은행 편집기 (관리자 전용)
 * 문제은행 시트는 '한 열 = 한 문항', 1~17행 = 항목(ID·출처·…·해설) 구조입니다.
 * 문항 ID(qid)가 "시트명!열번호"라서, 열을 지우거나 끼워 넣으면 그 뒤 문항의 풀이 기록·과제가 어긋납니다.
 * 그래서 편집기는 ① 열을 지우지 않고 ② 새 문항은 항상 오른쪽 끝에 붙이며 ③ 삭제 대신 '숨기기'(출처를 메모로 옮김)를 씁니다.
 **************************************/
// 18행 '시험': 학교 기출 문항이 나온 시험(예: 2024 고1 2학기 기말 광문고등학교 · YBM(박준언)). 출제 목록·학생 화면에는 쓰지 않는 기록용.
const QB_ROWS = 18;
const QB_LABELS = ['ID', '출처', '유형', '연계', '난이도', '질문', 'Box1', 'Box2', 'Box3', 'Box4', 1, 2, 3, 4, 5, '정답', '해설', '시험'];
// 예전 시트(17행)도 18행까지 쓸 수 있게 행을 늘리고 A18에 항목 이름을 적습니다.
function _qbEnsureRows_(sheet) {
  if (!sheet) return sheet;
  try {
    if (sheet.getMaxRows() < QB_ROWS) sheet.insertRowsAfter(sheet.getMaxRows(), QB_ROWS - sheet.getMaxRows());
    const a = sheet.getRange(QB_ROWS, 1);
    if (!String(a.getValue() || '').trim()) a.setValue(QB_LABELS[QB_ROWS - 1]);
  } catch (e) {}
  return sheet;
}
const QB_HIDDEN_NOTE = 'K2_HIDDEN_SOURCE:';
const QB_NOT_BANK_ = ['양식', 'MasterIndex'];

function _qbSheet_(name, mustExist) {
  name = String(name || '').trim();
  if (!name || QB_NOT_BANK_.indexOf(name) !== -1) throw new Error('문제은행 시트 이름을 확인하십시오.');
  const sheet = _contentsSS().getSheetByName(name);
  if (!sheet && mustExist !== false) throw new Error('시트를 찾을 수 없습니다: ' + name);
  return _qbEnsureRows_(sheet);
}

// 시트 목록 + 시트별 문항 수(출제 목록에 보이는 문항 기준)
function qbListSheets() {
  _guardDirect_();
  const counts = {};
  try { gatherAllCols_().forEach(r => { counts[r.sheet] = (counts[r.sheet] || 0) + 1; }); } catch (e) {}
  const out = [];
  _contentsSS().getSheets().forEach(sh => {
    const name = sh.getName();
    if (QB_NOT_BANK_.indexOf(name) !== -1) return;
    out.push({ name: name, count: counts[name] || 0 });
  });
  return { sheets: out };
}

// 시트의 모든 문항을 값과 수식으로 함께 읽습니다. (장문 연결 칸은 수식 '=Y7' 등으로 들어 있습니다)
function qbLoadSheet(name) {
  _guardDirect_();
  const sheet = _qbSheet_(name);
  return _qbReadSheet_(sheet);
}
function _qbReadSheet_(sheet) {
  _qbEnsureRows_(sheet);
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const range = sheet.getRange(1, 1, QB_ROWS, lastCol);
  const values = range.getValues(), formulas = range.getFormulas();
  const notes = sheet.getRange(2, 1, 1, lastCol).getNotes()[0];
  const tz = Session.getScriptTimeZone();
  const str = v => (v instanceof Date) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : (v == null ? '' : String(v));
  const cols = [];
  for (let c = 1; c < lastCol; c++) {
    const v = [], f = [];
    for (let r = 0; r < QB_ROWS; r++) { v.push(str(values[r][c])); f.push(formulas[r][c] || ''); }
    const note = String(notes[c] || '');
    const hiddenSource = note.indexOf(QB_HIDDEN_NOTE) === 0 ? note.slice(QB_HIDDEN_NOTE.length) : '';
    const empty = v.every(x => x === '') && f.every(x => x === '');
    cols.push({ col: c, letter: _qbColLetter_(c + 1), qid: sheet.getName() + '!' + c, v: v, f: f, hidden: !!hiddenSource, hiddenSource: hiddenSource, empty: empty });
  }
  return { name: sheet.getName(), labels: values.map(row => str(row[0])), cols: cols };
}
function _qbColLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

// 셀에 넣을 값 만들기: 수식은 그대로, 난이도·정답 숫자는 숫자로, 나머지 글자는 시트가 숫자·날짜·수식으로 바꾸지 않게 지킵니다.
function _qbCellValue_(row, cell) {
  const raw = (cell && typeof cell === 'object') ? cell.v : cell;
  const isFormula = !!(cell && typeof cell === 'object' && cell.f);
  let v = raw == null ? '' : String(raw).replace(/\r\n?/g, '\n');
  if (isFormula) {
    if (!/^=/.test(v)) throw new Error('연결(수식) 칸은 =로 시작해야 합니다: ' + v);
    return v;
  }
  if (v === '') return '';
  if ((row === 4 || row === 15) && /^\s*\d+\s*$/.test(v)) return Number(v.trim());
  // 숫자·날짜처럼 보이거나 = + - @ 로 시작하는 글자는 앞에 '를 붙여 글자 그대로 저장 (시트에는 '가 보이지 않습니다)
  if (/^[=+\-@]/.test(v) || /^[\d\s.,:\/%()-]+$/.test(v)) return "'" + v;
  return v;
}
function _qbSame_(a, b) { return String(a == null ? '' : a).replace(/\r\n?/g, '\n') === String(b == null ? '' : b).replace(/\r\n?/g, '\n'); }

/**
 * 문항 저장(여러 개 한 번에).
 * items: [{ col: 열번호(0=A열이므로 1부터) | null(새 문항: 오른쪽 끝에 추가),
 *           cells: { 행번호(0~16): {v, f} },        // 바꾼 칸만
 *           expect: { 행번호: '저장 전 값 또는 수식' } }] // 다른 사람이 그사이 고쳤는지 확인용
 * 반환: { ok, saved: [{col, qid}], conflicts: [{col, row, current}], sheet: 시트 전체(새로 읽은 값) }
 */
function qbWriteQuestions(name, items) {
  _guardDirect_();
  if (!Array.isArray(items) || !items.length) throw new Error('저장할 문항이 없습니다.');
  if (items.length > 200) throw new Error('한 번에 200문항까지 저장할 수 있습니다.');
  return _withLock_(() => {
    const sheet = _qbSheet_(name);
    let lastCol = Math.max(sheet.getLastColumn(), 1);
    const conflicts = [], saved = [];

    // 1) 기존 문항 고치기: 바꾼 칸만 씁니다. (건드리지 않은 장문 연결 수식은 그대로 남습니다)
    const edits = items.filter(it => it && it.col != null);
    if (edits.length) {
      const range = sheet.getRange(1, 1, QB_ROWS, lastCol);
      const values = range.getValues(), formulas = range.getFormulas();
      const tz = Session.getScriptTimeZone();
      const str = v => (v instanceof Date) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : (v == null ? '' : String(v));
      edits.forEach(it => {
        const c = Number(it.col);
        if (!Number.isSafeInteger(c) || c < 1 || c >= lastCol) throw new Error('문항 열을 확인하십시오: ' + it.col);
        const expect = it.expect || {};
        Object.keys(expect).forEach(k => {
          const r = Number(k), cur = formulas[r][c] || str(values[r][c]);
          if (!_qbSame_(cur, expect[k])) conflicts.push({ col: c, row: r, current: String(cur) });
        });
      });
      if (conflicts.length) return { ok: false, conflicts: conflicts, sheet: _qbReadSheet_(sheet) };
      edits.forEach(it => {
        const c = Number(it.col);
        Object.keys(it.cells || {}).forEach(k => {
          const r = Number(k);
          if (!(r >= 0 && r < QB_ROWS)) return;
          const cell = sheet.getRange(r + 1, c + 1);
          const v = _qbCellValue_(r, it.cells[k]);
          if (typeof v === 'string' && /^=/.test(v)) cell.setFormula(v); else cell.setValue(v);
        });
        saved.push({ col: c, qid: name + '!' + c });
      });
    }

    // 2) 새 문항: 오른쪽 끝 열부터 차례로 붙입니다. (한 번에 씁니다)
    const adds = items.filter(it => it && it.col == null);
    if (adds.length) {
      const block = [];
      for (let r = 0; r < QB_ROWS; r++) block.push(adds.map(it => _qbCellValue_(r, (it.cells || {})[r])));
      if (sheet.getMaxColumns() < lastCol + adds.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), lastCol + adds.length - sheet.getMaxColumns());
      sheet.getRange(1, lastCol + 1, QB_ROWS, adds.length).setValues(block);
      adds.forEach((it, i) => saved.push({ col: lastCol + i, qid: name + '!' + (lastCol + i), temp: it.temp || '' }));
      lastCol += adds.length;
    }
    SpreadsheetApp.flush();
    _qbSyncIndex_(sheet);
    return { ok: true, saved: saved, sheet: _qbReadSheet_(sheet) };
  }, 30000);
}

/**
 * 시험지 시트 순서·색 규칙 (문제은행 DB 엑셀 기준)
 *  학년(h1 → h2 → h3) 안에서
 *   1) 모의고사  h1_24_03 : 연도·월 순, 원문 → 기출(h1_24_03기출) → 변형(h1_24_03변형)
 *   2) 교재·교과서 h1_25_CE1NE(M)_1 : 학년 맨 끝, 출판사(알파벳 순) → 과정(CE1 → CE2) → 단원, 원문 → 기출 → 변형
 *  탭 색: 03월 원문은 학년 색(h1 노랑·h2 초록·h3 분홍), 기출 하늘색, 변형 파랑(교재도), 교재 원문 노랑, 나머지는 색 없음
 */
function _qbSheetKey_(name) {
  name = String(name || '').trim();
  let m = /^([A-Za-z]+)(\d+)_(.+?)_?(기출|변형)?$/.exec(name);
  if (!m) return null;
  const vr = m[4] === '기출' ? 1 : (m[4] === '변형' ? 2 : 0);
  const k = { prefix: m[1].toLowerCase(), grade: Number(m[2]), variant: vr };
  const mm = /^(\d{2}|\d{4})_(\d{1,2})$/.exec(m[3]);
  if (mm) {
    const y = Number(mm[1]);
    k.kind = 0; k.year = y < 100 ? 2000 + y : y; k.month = Number(mm[2]);
  } else {
    const mt = /^(\d{2}|\d{4})_(.+)$/.exec(m[3]);
    k.kind = 1;
    k.code = mt ? mt[2] : m[3];
    const y = mt ? Number(mt[1]) : 0;
    k.year = y && y < 100 ? 2000 + y : y;
    // 교재 코드 나누기: CE1NE(M)_1 → 과정 CE·1, 출판사 NE, 저자 (M), 단원 1
    const bk = /^([A-Za-z]*)(\d+)([A-Za-z]+)(\([^)]*\))?(?:_(\d+))?$/.exec(k.code);
    if (bk) { k.course = bk[1].toUpperCase(); k.level = Number(bk[2]); k.pub = bk[3].toUpperCase(); k.author = bk[4] || ''; k.unit = bk[5] ? Number(bk[5]) : 0; }
  }
  return k;
}
function _qbCmpKey_(a, b) {
  if (a.grade !== b.grade) return a.grade < b.grade ? -1 : 1;
  if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;           // 모의고사 먼저, 교재는 학년 끝
  if (a.kind === 0) {
    if (a.year !== b.year) return a.year < b.year ? -1 : 1;
    if (a.month !== b.month) return a.month < b.month ? -1 : 1;
  } else {
    // 교재: 출판사(알파벳 순) → 저자 → 과정(CE1 → CE2) → 단원(_1, _2 …)
    //   예) CE1NE(M) → CE2NE(M) → CE1YBM(P) → CE2YBM(P)
    const txt = (x, y) => String(x || '').localeCompare(String(y || ''), 'en', { numeric: true, sensitivity: 'base' });
    if (a.pub && b.pub) {
      const c = txt(a.pub, b.pub) || txt(a.author, b.author) || txt(a.course, b.course) || (a.level - b.level) || (a.unit - b.unit);
      if (c) return c;
    } else {
      const c = txt(a.pub || a.code, b.pub || b.code);   // 규칙이 다른 교재(예: ST)는 이름으로
      if (c) return c;
    }
    if (a.year !== b.year) return a.year < b.year ? -1 : 1;
  }
  return a.variant - b.variant;                                       // 원문 → 기출 → 변형
}
/**
 * 새 시트를 넣을 자리(0부터 세는 위치).
 * 같은 학교급(h 등) 시트를 탭 순서대로 보며 새 이름보다 앞서는 마지막 시트 바로 뒤에 넣습니다.
 * 앞서는 시트가 없으면 첫 시트 바로 앞, 규칙에 맞는 시트가 하나도 없으면 맨 끝.
 */
function _qbSheetInsertIndex_(ss, name) {
  const sheets = ss.getSheets();
  const key = _qbSheetKey_(name);
  if (!key) return sheets.length;
  const peers = sheets.map(sh => ({ sh: sh, k: _qbSheetKey_(sh.getName()) })).filter(x => x.k && x.k.prefix === key.prefix);
  if (!peers.length) return sheets.length;
  let ai = -1;
  peers.forEach((x, i) => { if (_qbCmpKey_(x.k, key) <= 0) ai = i; });
  const after = ai >= 0 ? peers[ai] : null, next = peers[ai + 1] || null;
  // 같은 학년 시트 옆에 붙입니다. (사이에 '양식' 같은 다른 시트가 끼어 있어도 학년 묶음이 갈라지지 않게)
  if (after && (after.k.grade === key.grade || !next)) return after.sh.getIndex();  // getIndex()는 1부터 → 바로 뒤
  if (next) return next.sh.getIndex() - 1;                                           // 바로 앞
  return after ? after.sh.getIndex() : sheets.length;
}
// 탭 색 (없으면 null = 색 없음)
function _qbSheetColor_(name) {
  const k = _qbSheetKey_(name);
  if (!k || k.prefix !== 'h') return null;
  if (k.variant === 1) return '#00ffff';                              // 기출: 하늘색 (교재도 같음)
  if (k.variant === 2) return '#0000ff';                              // 변형: 파랑 (교재도 같음)
  if (k.kind === 1) return '#ffff00';                                 // 교재·교과서 원문: 노랑
  if (k.month === 3) return ({ 1: '#ffff00', 2: '#00ff00', 3: '#ff00ff' })[k.grade] || null; // 학년 첫 회차(03월)
  return null;
}

/**
 * 새 시험지(시트) 만들기.
 * opts: { from, to: 번호 틀(예: 18~45, 비우면 틀 없이), types: {번호: 유형}, linkLong: 장문(41-42, 43-45) 연결 수식 넣기 }
 * 틀 칸에는 ID·유형만 넣고 출처는 비워 둡니다. → 출처를 넣고 저장하기 전까지 학생 출제 목록에 나오지 않습니다.
 */
function qbCreateSheet(name, opts) {
  _guardDirect_();
  name = String(name || '').trim();
  if (!/^[0-9A-Za-z가-힣_()\-]{3,60}$/.test(name)) throw new Error('시트 이름은 영문·숫자·한글·_ ( ) - 만 쓸 수 있습니다 (3~60자).');
  opts = opts || {};
  return _withLock_(() => {
    const ss = _contentsSS();
    if (ss.getSheetByName(name)) throw new Error('같은 이름의 시트가 이미 있습니다: ' + name);
    const tpl = ss.getSheetByName('양식');
    // 학년·연도·월 순서에 맞는 자리에 넣습니다. (예: h3_21_03 → h2_26_03 과 h3_22_03 사이) 이름 규칙이 다르면 맨 끝.
    const at = _qbSheetInsertIndex_(ss, name);
    const sheet = tpl ? ss.insertSheet(name, at, { template: tpl }) : ss.insertSheet(name, at);
    // 양식의 탭 색(빨강)이 따라오지 않게, 규칙에 맞는 색으로 바꿉니다(해당 없으면 색 없음).
    try { sheet.setTabColor(_qbSheetColor_(name)); } catch (e) {}
    _qbEnsureRows_(sheet);
    // 양식에 들어 있던 예시 문항은 지우고, A열 항목 이름을 맞춥니다.
    if (sheet.getLastColumn() > 1) sheet.getRange(1, 2, Math.max(sheet.getMaxRows(), QB_ROWS), sheet.getLastColumn() - 1).clearContent().clearNote();
    sheet.getRange(1, 1, QB_ROWS, 1).setValues(QB_LABELS.map(x => [x]));
    sheet.setFrozenColumns(1);

    const from = parseInt(opts.from, 10), to = parseInt(opts.to, 10);
    if (from > 0 && to >= from && to - from < 100) {
      const nums = []; for (let n = from; n <= to; n++) nums.push(n);
      const types = opts.types || {};
      const colOf = n => nums.indexOf(n) + 1;                 // 0=A열이므로 첫 번호가 1(B열)
      const ref = (n, row) => '=' + _qbColLetter_(colOf(n) + 1) + row;
      const block = [];
      for (let r = 0; r < QB_ROWS; r++) block.push(nums.map(() => ''));
      nums.forEach((n, i) => {
        block[0][i] = "'" + name + '_' + (n < 10 ? '0' + n : n);
        block[2][i] = types[n] || '';
      });
      if (opts.linkLong) {
        // 기존 시트와 같은 방식: 42는 41의 지문·해설, 44·45는 43의 지문(A)~(D)·해설을 가져옵니다.
        const link = (n, head, rows) => {
          if (nums.indexOf(n) === -1 || nums.indexOf(head) === -1) return;
          const i = nums.indexOf(n);
          block[3][i] = ref(head, 1);
          rows.forEach(row => { block[row - 1][i] = ref(head, row); });
        };
        link(42, 41, [7, 17]);
        link(44, 43, [7, 8, 9, 10, 17]);
        link(45, 43, [7, 8, 9, 10, 17]);
      }
      if (sheet.getMaxColumns() < nums.length + 1) sheet.insertColumnsAfter(sheet.getMaxColumns(), nums.length + 1 - sheet.getMaxColumns());
      sheet.getRange(1, 2, QB_ROWS, nums.length).setValues(block);
    }
    SpreadsheetApp.flush();
    return { ok: true, sheet: _qbReadSheet_(sheet) };
  }, 30000);
}

// 숨기기/되살리기: 출처를 칸 메모로 옮겨 두면 출제 목록에서 빠집니다. (열은 그대로라 풀이 기록이 안전합니다)
function qbSetHidden(name, col, hide) {
  _guardDirect_();
  return _withLock_(() => {
    const sheet = _qbSheet_(name);
    const c = Number(col);
    if (!Number.isSafeInteger(c) || c < 1 || c >= sheet.getLastColumn()) throw new Error('문항 열을 확인하십시오.');
    const cell = sheet.getRange(2, c + 1);
    const note = String(cell.getNote() || '');
    if (hide) {
      if (note.indexOf(QB_HIDDEN_NOTE) === 0) return { ok: true, sheet: _qbReadSheet_(sheet) };
      const src = cell.getFormula() || String(cell.getValue() || '');
      if (!src) throw new Error('출처가 비어 있는 문항은 이미 출제 목록에 나오지 않습니다.');
      cell.setNote(QB_HIDDEN_NOTE + src).clearContent();
    } else {
      if (note.indexOf(QB_HIDDEN_NOTE) !== 0) throw new Error('숨긴 문항이 아닙니다.');
      const src = note.slice(QB_HIDDEN_NOTE.length);
      if (/^=/.test(src)) cell.setFormula(src); else cell.setValue(_qbCellValue_(1, src));
      cell.clearNote();
    }
    SpreadsheetApp.flush();
    _qbSyncIndex_(sheet);
    return { ok: true, sheet: _qbReadSheet_(sheet) };
  }, 30000);
}

// 고친 시트의 MasterIndex 줄만 맞춥니다. (전체 인덱스 갱신보다 훨씬 빠릅니다)
function _qbSyncIndex_(sheet) {
  const ss = _contentsSS();
  const name = sheet.getName();
  let idx = ss.getSheetByName('MasterIndex');
  if (!idx) { _updateMasterIndex_(); return; }
  const lastCol = sheet.getLastColumn();
  const top = lastCol > 1 ? sheet.getRange(1, 1, 6, lastCol).getValues() : [];
  const want = new Map();
  for (let c = 1; c < lastCol; c++) {
    const source = String(top[1][c] || '').trim();
    if (!source || _qbIsStaging_(name)) continue;        // 분류 시트는 출제 목록에 넣지 않습니다
    const p = parseSource_(source);
    want.set(name + '!' + c, [name + '!' + c, p.grade, p.year, p.month, String(top[2][c] || ''), String(top[4][c] || ''),
      String(top[3][c] || ''), String(top[0][c] || ''), source, name, c, p.detail]);
  }
  const lastRow = idx.getLastRow();
  const cur = lastRow > 1 ? idx.getRange(2, 1, lastRow - 1, 12).getValues() : [];
  const removeRows = [];
  cur.forEach((row, i) => {
    if (String(row[9]) !== name) return;
    const qid = String(row[0]);
    const next = want.get(qid);
    if (!next) { removeRows.push(i + 2); return; }
    want.delete(qid);
    const differs = next.some((v, k) => String(v) !== String(row[k]));
    if (differs) idx.getRange(i + 2, 1, 1, 12).setValues([next]);
  });
  removeRows.reverse().forEach(r => idx.deleteRow(r));
  const adds = [...want.values()];
  if (adds.length) idx.getRange(idx.getLastRow() + 1, 1, adds.length, 12).setValues(adds);
  // 메타·문항 기억(캐시)을 버리고, 관리자 화면이 새 목록을 받도록 버전을 올립니다.
  const cache = CacheService.getScriptCache();
  try { cache.removeAll(['QBANK_MASTER_META_V3_count', 'QBANK_V2_DATA_m1_count', 'QBANK_V2_DATA_m2_count', 'QBANK_V2_DATA_m3_count',
    'QBANK_V2_DATA_h1_count', 'QBANK_V2_DATA_h2_count', 'QBANK_V2_DATA_h3_count']); } catch (e) {}
  _bumpQcacheVer_();
  try { PropertiesService.getScriptProperties().setProperty('QBANK_INDEX_VERSION', 'v' + Date.now()); } catch (e) {}
  _fsQbWriteSheets_([sheet]);   // Firestore 문항 복사본도 새로 (실패해도 저장은 그대로)
}


/* ===================== [학생 관리] (관리자) =====================
 * 멤버 시트: A ID · B 이름 · C 권한(학생/휴원/관리자) · D 담당 관리자ID · (머리글 '메모' 열)
 *  - ID는 바꾸지 않습니다. 풀이 기록·과제·포인트·단어장이 모두 ID로 이어져 있습니다.
 *  - 휴원: 로그인·출제 대상·공지 대상에서 빠지고, 기록은 그대로 둡니다.
 *  - 삭제: 멤버에서만 지우거나, 그 학생의 기록까지 모두 지웁니다(이름을 다시 입력해야 실행).
 */
const ST_MEMO_HEADER = '메모';
const ST_ID_RE = /^[0-9A-Za-z가-힣_.\-]{2,30}$/;

function _stMemberSheet_() {
  const sh = _logSS().getSheetByName('멤버');
  if (!sh) throw new Error('멤버 시트가 없습니다.');
  return sh;
}
function _stMemoCol_(sh, create) {
  const lastCol = Math.max(sh.getLastColumn(), 4);
  const head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  let c = head.indexOf(ST_MEMO_HEADER) + 1;
  if (c > 4 || !create) return c > 4 ? c : 0;
  c = lastCol + 1;
  if (sh.getMaxColumns() < c) sh.insertColumnsAfter(sh.getMaxColumns(), c - sh.getMaxColumns());
  sh.getRange(1, c).setValue(ST_MEMO_HEADER);
  return c;
}
function _stRole_(raw) {
  raw = String(raw || '').trim();
  if (raw === '관리자' || raw.toLowerCase() === 'manager' || _isDirRaw_(raw)) return 'manager';
  if (raw === '휴원') return 'inactive';
  return 'student';
}
// 멤버 전체 (메모 포함)
function _stReadMembers_(sh) {
  const last = sh.getLastRow();
  const memoCol = _stMemoCol_(sh, false);
  const pinCol = _stPinCol_(sh, false);
  const width = Math.max(4, memoCol, pinCol);
  const data = last > 1 ? sh.getRange(2, 1, last - 1, width).getValues() : [];
  const list = [];
  data.forEach((r, i) => {
    const id = String(r[0] || '').trim();
    if (!id) return;
    list.push({ row: i + 2, id: id, name: String(r[1] || '').trim(), role: _stRole_(r[2]),
      managerId: _stRole_(r[2]) === 'manager' ? '' : String(r[3] || '').trim(), dir: _isDirRaw_(r[2]),
      memo: memoCol ? String(r[memoCol - 1] || '') : '',
      hasPin: pinCol ? String(r[pinCol - 1] || '').trim() !== '' : false });
  });
  return list;
}
function _stCleanStudent_(s, members, isNew) {
  const id = String(s.id || '').trim(), name = String(s.name || '').replace(/[\r\n]+/g, ' ').trim();
  const managerId = String(s.managerId || '').trim();
  if (isNew && !ST_ID_RE.test(id)) throw new Error(`ID "${id}"는 쓸 수 없습니다. (2~30자, 한글·영문·숫자·_ . - 만)`);
  if (!name || name.length > 20) throw new Error(`이름을 1~20자로 적어 주십시오. (${id})`);
  if (managerId && !members.some(m => m.role === 'manager' && m.id === managerId)) throw new Error(`담당 선생님 ID "${managerId}"를 찾을 수 없습니다.`);
  return { id: id, name: name, managerId: managerId, status: s.status === '휴원' ? '휴원' : '학생', memo: String(s.memo == null ? '' : s.memo).slice(0, 500) };
}

// 학생 목록 + 포인트·과제 요약 + 학생 카드(details: {학생ID: adminStudentDetail과 같은 모양})
// opts.basic = true: 명단만 빨리(포인트·과제는 읽지 않음, partial: true). 화면이 명단부터 보여 줄 때 씁니다.
function adminListStudents(auth, opts) {
  const me = _requireManager_(auth);
  const basic = !!(opts && opts.basic);
  const scope = _mgrScopeIds_(me);
  const members = _stReadMembers_(_stMemberSheet_()).filter(m => m.role === 'manager' || !scope || scope.has(m.id.toLowerCase()));
  const bal = {};
  const asg = {}, details = {};
  if (!basic) {
    try { const st = _pointState_(); Object.assign(bal, st.balances); } catch (e) {}
    const tz = Session.getScriptTimeZone(), now = Date.now();
    const mine = {};
    members.forEach(m => { if (m.role !== 'manager') mine[m.id] = []; });
    _stAssignRows_().forEach(r => { const l = mine[String(r[7] || '').trim()]; if (l) l.push(r); });
    Object.keys(mine).forEach(sid => {
      const a = asg[sid] = { total: 0, done: 0, last: '' };
      let lastMs = 0;      // 날짜 글자로 바꾸기는 느려서 학생마다 마지막 날짜 한 번만
      mine[sid].forEach(r => {
        a.total++;
        if (String(r[6]).trim() === '완료') a.done++;
        if (r[1] instanceof Date) lastMs = Math.max(lastMs, r[1].getTime() || 0);
        else { const d = String(r[1] || '').slice(0, 10); if (d > a.last) a.last = d; }
      });
      if (lastMs) { const d = Utilities.formatDate(new Date(lastMs), tz, 'yyyy-MM-dd'); if (d > a.last) a.last = d; }
      details[sid] = _stDetailOf_(mine[sid], tz, now);
    });
  }
  return {
    partial: basic,
    details: basic ? null : details,
    me: { id: me.id, name: me.name, director: me.dir },
    managers: members.filter(m => m.role === 'manager' && !m.dir).map(m => ({ id: m.id, name: m.name })),
    students: members.filter(m => m.role !== 'manager').map(m => {
      const a = asg[m.id] || { total: 0, done: 0, last: '' };
      return { id: m.id, name: m.name, managerId: m.managerId, status: m.role === 'inactive' ? '휴원' : '재원', memo: m.memo, hasPin: m.hasPin,
        points: bal[m.id] || 0, asgTotal: a.total, asgDone: a.done, lastAsg: a.last };
    }).sort((x, y) => x.name.localeCompare(y.name))
  };
}

// 학생 관리 > 학생 카드: 한 학생의 최근 과제(읽기 전용). '과제' 시트 J열=푼 문항 수, K열=맞힌 문항 수.
// → { recent:[{date,title,total,answered,correct,done,weekly}] (최근 8개), week:{total,done}, weekly30, acc:{correct,total} (채점된 최근 5개) }
function adminStudentDetail(auth, id) {
  const me = _requireManager_(auth);
  id = String(id || '').trim();
  _mgrOwns_(me, id);
  if (!id) throw new Error('학생을 골라 주십시오.');
  return _stDetailOf_(_stAssignRows_().filter(r => String(r[7] || '').trim() === id), Session.getScriptTimeZone(), Date.now());
}
// '과제' 시트 전체 줄 (A~K열)
function _stAssignRows_() {
  const sh = _logSS().getSheetByName('과제');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(11, sh.getMaxColumns())).getValues();
}
// 한 학생의 과제 줄들 → 학생 카드에 쓸 요약
function _stDetailOf_(mine, tz, now) {
  const out = { recent: [], week: { total: 0, done: 0 }, weekly30: 0, acc: { correct: 0, total: 0 }, asgTotal: mine.length };
  if (!mine.length) return out;
  const wk = now - 7 * 86400000, m30 = now - 30 * 86400000;
  let graded = 0;
  mine.slice(-60).reverse().forEach(r => {
    const t = new Date(r[1]).getTime();
    const done = String(r[6]).trim() === '완료';
    const weekly = String(r[8] || '').trim().toUpperCase() === 'TRUE';
    const total = parseInt(r[4], 10) || 0;
    const answered = r.length > 9 && r[9] !== '' ? parseInt(r[9], 10) : null;
    const correct = r.length > 10 && r[10] !== '' ? parseInt(r[10], 10) : null;
    if (!isNaN(t) && t >= wk) { out.week.total++; if (done) out.week.done++; }
    if (weekly && !isNaN(t) && t >= m30) out.weekly30++;
    if (graded < 5 && correct !== null && answered) { graded++; out.acc.correct += correct; out.acc.total += total || answered; }
    if (out.recent.length < 8) {
      let d = '';
      try { d = Utilities.formatDate(new Date(r[1]), tz, 'yyyy-MM-dd'); } catch (e) { d = String(r[1] || '').slice(0, 10); }
      out.recent.push({ date: d, title: String(r[3] || ''), total: total, answered: answered, correct: correct, done: done, weekly: weekly });
    }
  });
  return out;
}

// 학생 추가(여러 명). list = [{id, name, managerId, status, memo}]  → { added:[id], skipped:[{id, reason}] }
function adminAddStudents(auth, list) {
  _requireManager_(auth);
  list = Array.isArray(list) ? list.slice(0, 300) : [];
  if (!list.length) throw new Error('추가할 학생이 없습니다.');
  return _withLock_(() => {
    const sh = _stMemberSheet_();
    const members = _stReadMembers_(sh);
    const taken = new Set(members.map(m => m.id.toLowerCase()));
    const rows = [], added = [], skipped = [];
    list.forEach(s => {
      let c;
      try { c = _stCleanStudent_(s, members, true); } catch (e) { skipped.push({ id: String(s.id || ''), reason: e.message }); return; }
      if (taken.has(c.id.toLowerCase())) { skipped.push({ id: c.id, reason: '이미 있는 ID입니다.' }); return; }
      taken.add(c.id.toLowerCase());
      rows.push(c); added.push(c.id);
    });
    if (rows.length) {
      const needMemo = rows.some(r => r.memo);
      const memoCol = _stMemoCol_(sh, needMemo);
      const width = Math.max(4, memoCol);
      const start = sh.getLastRow() + 1;
      if (sh.getMaxRows() < start + rows.length - 1) sh.insertRowsAfter(sh.getMaxRows(), start + rows.length - 1 - sh.getMaxRows());
      sh.getRange(start, 1, rows.length, 1).setNumberFormat('@');      // 0으로 시작하는 ID가 숫자로 바뀌지 않게
      sh.getRange(start, 1, rows.length, width).setValues(rows.map(r => {
        const v = [r.id, r.name, r.status, r.managerId];
        while (v.length < width) v.push('');
        if (memoCol) v[memoCol - 1] = r.memo;
        return v;
      }));
      _membersTouch_();
    }
    return { added: added, skipped: skipped };
  }, 30000);
}

// 학생 정보 변경: s = {id, name, managerId, status, memo}  (ID는 바꾸지 않습니다)
function adminUpdateStudent(auth, s) {
  const me = _requireManager_(auth);
  _mgrOwns_(me, s && s.id);
  return _withLock_(() => {
    const sh = _stMemberSheet_();
    const members = _stReadMembers_(sh);
    const m = members.find(x => x.id === String(s && s.id || '').trim() && x.role !== 'manager');
    if (!m) throw new Error('학생을 찾을 수 없습니다. 목록을 새로 고쳐 주십시오.');
    const c = _stCleanStudent_(s, members, false);
    sh.getRange(m.row, 2, 1, 3).setValues([[c.name, c.status, c.managerId]]);
    _authForget_(m.id);   // 휴원으로 바꾸면 바로 로그인이 풀리도록
    if (c.memo !== m.memo) sh.getRange(m.row, _stMemoCol_(sh, true)).setValue(c.memo);
    _membersTouch_();
    if (c.name !== m.name) { try { CacheService.getScriptCache().remove(_getVocabCacheKey({ id: m.id })); } catch (e) {} }
    return { ok: true };
  }, 20000);
}

// 여러 학생 한 번에: patch = { managerId?: '', status?: '재원'|'휴원' }
function adminUpdateStudents(auth, ids, patch) {
  const me = _requireManager_(auth);
  ids = (Array.isArray(ids) ? ids : []).map(x => String(x).trim()).filter(Boolean);
  ids.forEach(id => _mgrOwns_(me, id));
  patch = patch || {};
  if (!ids.length) throw new Error('학생을 고르십시오.');
  return _withLock_(() => {
    const sh = _stMemberSheet_();
    const members = _stReadMembers_(sh);
    if (patch.managerId != null && patch.managerId !== '' && !members.some(m => m.role === 'manager' && m.id === patch.managerId)) throw new Error('담당 선생님을 찾을 수 없습니다.');
    let n = 0;
    members.filter(m => m.role !== 'manager' && ids.indexOf(m.id) !== -1).forEach(m => {
      if (patch.managerId != null) sh.getRange(m.row, 4).setValue(String(patch.managerId));
      if (patch.status === '휴원' || patch.status === '재원') sh.getRange(m.row, 3).setValue(patch.status === '휴원' ? '휴원' : '학생');
      _authForget_(m.id);
      n++;
    });
    if (n) _membersTouch_();
    return { updated: n };
  }, 20000);
}

/* ---------- 학생 기록 찾기·지우기 ---------- */
// 학생 기록이 있는 곳: [{ss, sheet, col, kind, clear?}]  clear=true면 행을 지우지 않고 내용만 비웁니다(다른 학생 행 위치 보존).
function _stDataPlaces_() {
  const log = _logSS();
  const places = [];
  log.getSheets().forEach(sh => {
    const n = sh.getName();
    if (n === QBANK_MASTER_LOG_SHEET || n.indexOf('Logs_') === 0) places.push({ sheet: sh, col: 3, kind: 'logs' });
    else if (n === '과제') places.push({ sheet: sh, col: 8, kind: 'assignments' });
    else if (n === '과제결과_색인') places.push({ sheet: sh, col: 2, kind: 'resultIndex' });
    else if (n.indexOf('과제결과_') === 0) places.push({ sheet: sh, col: 2, kind: 'results', clear: true });
    else if (n === NP_POINT_SHEET) places.push({ sheet: sh, col: 3, kind: 'points' });
    else if (n === NP_EXCHANGE_SHEET) places.push({ sheet: sh, col: 3, kind: 'exchanges' });
    else if (n === NP_READ_SHEET) places.push({ sheet: sh, col: 2, kind: 'reads' });
  });
  try {
    const vss = SpreadsheetApp.openById(VOCAB_SHEET_ID);
    const vl = vss.getSheetByName(VOCAB_LOG_SHEET);
    if (vl) { const c = _vocabLogSheet_(vss).idCol; places.push({ sheet: vl, col: c, kind: 'vocabLogs' }); }
  } catch (e) {}
  return places;
}
function _stVocabSheets_(id) {
  try {
    return SpreadsheetApp.openById(VOCAB_SHEET_ID).getSheets().filter(sh => sh.getName().indexOf(id + '(') === 0);
  } catch (e) { return []; }
}
// 이 학생에게만 간 알림(지정) / 여러 명에게 간 알림
function _stNoticeRows_(id) {
  const sh = _logSS().getSheetByName(NP_NOTICE_SHEET);
  if (!sh || sh.getLastRow() < 2) return { sheet: sh, only: [], shared: [] };
  const vals = sh.getRange(2, 6, sh.getLastRow() - 1, 2).getValues();
  const only = [], shared = [];
  vals.forEach((r, i) => {
    if (String(r[0]).trim() !== '지정') return;
    const ids = String(r[1] || '').split(',').map(x => x.trim()).filter(Boolean);
    if (ids.indexOf(id) === -1) return;
    if (ids.length === 1) only.push(i + 2); else shared.push({ row: i + 2, ids: ids });
  });
  return { sheet: sh, only: only, shared: shared };
}
// 연속 구간으로 묶어 아래쪽부터 지웁니다. 구간이 너무 많으면 남길 행만 다시 씁니다.
function _stDeleteRows_(sheet, rows, clearOnly) {
  if (!rows.length) return 0;
  const sorted = [...new Set(rows)].sort((a, b) => a - b);
  const spans = [];
  sorted.forEach(r => { const l = spans[spans.length - 1]; if (l && r === l.end + 1) l.end = r; else spans.push({ start: r, end: r }); });
  const width = sheet.getLastColumn();
  if (clearOnly) { spans.forEach(s => sheet.getRange(s.start, 1, s.end - s.start + 1, width).clearContent()); return sorted.length; }
  if (spans.length <= 150) {
    for (let i = spans.length - 1; i >= 0; i--) sheet.deleteRows(spans[i].start, spans[i].end - spans[i].start + 1);
    return sorted.length;
  }
  const last = sheet.getLastRow();
  const rng = sheet.getRange(2, 1, last - 1, width);
  const drop = new Set(sorted);
  const keep = rng.getValues().filter((r, i) => !drop.has(i + 2));
  rng.clearContent();
  if (keep.length) sheet.getRange(2, 1, keep.length, width).setValues(keep);
  return sorted.length;
}

// 지우기 전 확인: 학생 기록이 얼마나 있는지
function adminStudentDataSummary(auth, id) {
  const me = _requireManager_(auth);
  id = String(id || '').trim();
  _mgrOwns_(me, id);
  const m = _stReadMembers_(_stMemberSheet_()).find(x => x.id === id && x.role !== 'manager');
  if (!m) throw new Error('학생을 찾을 수 없습니다.');
  const counts = { logs: 0, assignments: 0, results: 0, resultIndex: 0, points: 0, exchanges: 0, reads: 0, vocabLogs: 0, vocabWords: 0, notices: 0 };
  _stDataPlaces_().forEach(p => { counts[p.kind] += _findRowNumbers_(p.sheet, p.col, id, true).length; });
  _stVocabSheets_(id).forEach(sh => { counts.vocabWords += Math.max(0, sh.getLastRow() - 1); });
  const nt = _stNoticeRows_(id);
  counts.notices = nt.only.length + nt.shared.length;
  let balance = 0;
  try { balance = _pointState_().balances[id] || 0; } catch (e) {}
  return { id: m.id, name: m.name, counts: counts, balance: balance };
}

// 학생 삭제. opts = { withData: true|false, confirmName: '이름' }
function adminDeleteStudent(auth, id, opts) {
  const me = _requireManager_(auth);
  opts = opts || {};
  id = String(id || '').trim();
  _mgrOwns_(me, id);
  const sh = _stMemberSheet_();
  const m = _stReadMembers_(sh).find(x => x.id === id && x.role !== 'manager');
  if (!m) throw new Error('학생을 찾을 수 없습니다.');
  if (opts.withData && String(opts.confirmName || '').trim() !== m.name) throw new Error('확인용 이름이 학생 이름과 다릅니다.');
  const done = {};
  if (opts.withData) {
    // 시트마다 잠금을 따로 잡아, 다른 학생의 답안 저장이 오래 기다리지 않게 합니다.
    _stDataPlaces_().forEach(p => {
      const n = _withLock_(() => _stDeleteRows_(p.sheet, _findRowNumbers_(p.sheet, p.col, id, true), !!p.clear), 30000);
      done[p.kind] = (done[p.kind] || 0) + n;
    });
    _withLock_(() => {
      const nt = _stNoticeRows_(id);
      nt.shared.forEach(x => nt.sheet.getRange(x.row, 7).setValue(x.ids.filter(v => v !== id).join(',')));
      done.notices = _stDeleteRows_(nt.sheet, nt.only, false) + nt.shared.length;
    }, 30000);
    _ptsTouch_(); _npTouch_();
    _dgBumpEpoch_(); _qsTouch_();   // 답안 기록의 줄을 지웠으므로 풀이 요약·통계 기억을 모두 새로 만들게 함
    const vs = _stVocabSheets_(id);
    done.vocabWords = 0;
    vs.forEach(v => { done.vocabWords += Math.max(0, v.getLastRow() - 1); v.getParent().deleteSheet(v); });
    try { _invalidateVocabCache({ id: id }); } catch (e) {}
    try { CacheService.getScriptCache().put('VLOG_VER_' + id, Utilities.getUuid(), 21600); } catch (e) {}   // getDailyLogs 기억 무효화
  }
  _withLock_(() => {
    const again = _stReadMembers_(sh).find(x => x.id === id && x.role !== 'manager');
    if (again) { sh.deleteRow(again.row); _membersTouch_(); }
  }, 20000);
  _authForget_(id);
  console.log('[학생 삭제] ' + me.id + ' → ' + id + '(' + m.name + ') 기록삭제=' + !!opts.withData + ' ' + JSON.stringify(done));
  return { ok: true, withData: !!opts.withData, deleted: done };
}


/* ===================== [과제 삭제] (관리자 · 배부기록) =====================
 * ids: 과제ID(세션ID) 목록, opts.withLogs: 학생이 이 과제에서 낸 답안 기록도 지울지
 *  - 과제 시트의 행을 지웁니다.
 *  - 과제결과 표(과제결과_*): 그 과제의 결과 행은 내용만 비웁니다(다른 과제 행 위치 보존). 색인 행은 지웁니다.
 *  - withLogs: 답안 기록(StudentLogs, Logs_*)에서 세션ID가 같은 행을 지웁니다.
 *    끄면 답안 기록은 남아 학생의 오답·풀이 통계에 그대로 쓰입니다.
 */
function deleteAssignments(ids, opts) {
  _guardDirect_();
  opts = opts || {};
  ids = [...new Set((Array.isArray(ids) ? ids : [ids]).map(x => String(x || '').trim()).filter(Boolean))].slice(0, 200);
  if (!ids.length) throw new Error('지울 과제를 고르십시오.');
  const ss = _logSS();
  const done = { assignments: 0, results: 0, logs: 0 };
  // 1) 과제결과 색인 → 결과 행 비우기, 색인 행 지우기
  const idx = ss.getSheetByName('과제결과_색인');
  if (idx && idx.getLastRow() > 1) {
    _withLock_(() => {
      const rows = [];
      ids.forEach(aId => rows.push(..._findRowNumbers_(idx, 3, aId, true)));
      _readRowNumbers_(idx, rows, 8).forEach(item => {
        const v = item.values, sh = ss.getSheetByName(String(v[3] || ''));
        const start = Number(v[4]) || 0, count = Number(v[5]) || 0;
        if (sh && start >= 2 && count > 0) { sh.getRange(start, 1, count, sh.getLastColumn()).clearContent(); done.results += count; }
      });
      _stDeleteRows_(idx, rows, false);
    }, 30000);
  }
  // 2) 과제 행
  const asg = ss.getSheetByName('과제');
  if (asg) {
    _withLock_(() => {
      const rows = [];
      ids.forEach(aId => rows.push(..._findRowNumbers_(asg, 1, aId, true)));
      done.assignments = _stDeleteRows_(asg, rows, false);
    }, 30000);
  }
  // 3) 답안 기록 (선택)
  if (opts.withLogs) {
    ss.getSheets().forEach(sh => {
      const n = sh.getName();
      if (n !== QBANK_MASTER_LOG_SHEET && n.indexOf('Logs_') !== 0) return;
      done.logs += _withLock_(() => {
        const rows = [];
        ids.forEach(aId => rows.push(..._findRowNumbers_(sh, 2, aId, true)));
        return _stDeleteRows_(sh, rows, false);
      }, 30000);
    });
  }
  try { const c = CacheService.getScriptCache(); c.removeAll(ids.map(aId => 'ASGN_ROW_v1_' + aId).filter(k => k.length <= 250)); } catch (e) {}
  if (opts.withLogs) _dgBumpEpoch_();   // 답안 기록의 줄을 지웠으면 풀이 요약을 모두 새로 만들게 함(줄 번호가 밀림)
  _qsTouch_();
  return done;
}


/* ===================== [문제은행] 문항(열) 순서 바꾸기 =====================
 * order: 바뀐 뒤의 열 순서. 지금 열 번호(1=B열 …)를 새 순서대로 나열한 배열 (모든 문항 열).
 * expectIds: 화면이 알고 있는 열별 문항 ID (1행). 다르면 그 사이 시트가 바뀐 것이므로 멈춥니다.
 * QID는 "시트!열번호"라서 열이 옮겨지면 QID가 바뀝니다. 그래서 자리가 바뀌는 문항 중
 * 학생 과제(과제 시트)나 풀이 기록(StudentLogs, Logs_*)에 쓰인 것이 하나라도 있으면 옮기지 않습니다.
 * 장문 연결 수식(=CR7 등)은 구글 시트가 열 이동에 맞춰 자동으로 고칩니다.
 */
function qbMoveColumns(name, order, expectIds) {
  _guardDirect_();
  const sheet = _qbSheet_(name);
  return _withLock_(() => {
    const n = Math.max(sheet.getLastColumn(), 1) - 1;
    const changed = '시트가 그사이 바뀌었습니다. 시험지를 다시 불러온 뒤 옮겨 주십시오.';
    order = (Array.isArray(order) ? order : []).map(Number);
    if (n < 2 || order.length !== n || new Set(order).size !== n || order.some(c => !(c >= 1 && c <= n))) throw new Error(changed);
    const ids = sheet.getRange(1, 2, 1, n).getValues()[0].map(v => String(v == null ? '' : v));
    if (Array.isArray(expectIds) && (expectIds.length !== n || expectIds.some((v, i) => String(v == null ? '' : v) !== ids[i]))) throw new Error(changed);
    const moved = [];
    order.forEach((c, i) => { if (c !== i + 1) moved.push(c); });
    if (!moved.length) return _qbReadSheet_(sheet);
    const used = _qbUsedQids_(moved.map(c => sheet.getName() + '!' + c));
    if (used.length) {
      const c = Number(String(used[0]).split('!').pop());
      throw new Error(`학생 과제·풀이 기록이 있는 문항(${ids[c - 1] || used[0]})의 자리가 함께 바뀌게 되어 순서를 바꾸지 않았습니다.<br>` +
        '기록이 있는 문항은 자리를 옮기면 기록이 다른 문항을 가리키게 됩니다. 기록이 없는 문항끼리, 또는 기록이 있는 문항보다 뒤쪽에서만 옮길 수 있습니다.');
    }
    const cur = [];
    for (let c = 1; c <= n; c++) cur.push(c);
    for (let i = 0; i < n; i++) {
      if (cur[i] === order[i]) continue;
      const j = cur.indexOf(order[i]);
      const L = _qbColLetter_(j + 2);
      sheet.moveColumns(sheet.getRange(L + ':' + L), i + 2);
      cur.splice(i, 0, cur.splice(j, 1)[0]);
    }
    SpreadsheetApp.flush();
    try { _qbSyncIndex_(sheet); } catch (e) { console.warn('[qbMoveColumns] 인덱스 갱신 실패: ' + e); }
    return _qbReadSheet_(sheet);
  }, 30000);
}
// 이 QID들 중 과제 목록이나 풀이 기록에 쓰인 것 (찾은 것만, 빠르게 끝냄)
function _qbUsedQids_(qids) {
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const chunks = [];
  for (let i = 0; i < qids.length; i += 80) chunks.push(qids.slice(i, i + 80));
  const found = [];
  const places = [];
  _logSS().getSheets().forEach(sh => {
    const n = sh.getName();
    if (n === QBANK_MASTER_LOG_SHEET || n.indexOf('Logs_') === 0) places.push({ sh: sh, col: 4, whole: true });
    else if (n === '과제') places.push({ sh: sh, col: 6, whole: false });
  });
  for (const p of places) {
    const last = p.sh.getLastRow();
    if (last < 2) continue;
    const rng = p.sh.getRange(2, p.col, last - 1, 1);
    for (const ch of chunks) {
      const alt = ch.map(esc).join('|');
      const pat = p.whole ? '^\\s*(' + alt + ')\\s*$' : '"(' + alt + ')"';
      const cell = rng.createTextFinder(pat).useRegularExpression(true).matchCase(true).findNext();
      if (cell) {
        const m = String(cell.getValue()).match(new RegExp(p.whole ? '(' + alt + ')' : '"(' + alt + ')"'));
        found.push(m ? m[1] : ch[0]);
        return found;
      }
    }
  }
  return found;
}


/* ===================== [문제은행] 교재 이름표 =====================
 * 학교 기출을 시험 시트로 옮길 때 쓰는 교과서·부교재 목록. 한 번 정해 두면 다음 시험지부터 자동으로 채웁니다.
 * [{ kind: 'tb'(교과서)|'sub'(부교재), name: 대표 이름, code: 시트 이름에 들어갈 부분, label: 출처에 쓸 이름, aliases: [다른 표기] }]
 *   교과서 예: { kind:'tb', name:'NE능률(양현권)', code:'CE1NE(Y)', label:'공통영어1 NE(양)', aliases:['NE능률(양형권)'] }
 *     → 시트 h1_24_CE1NE(Y)_7기출, 출처 "고1 2024 공통영어1 NE(양) 7과 본문 기출"
 *   부교재 예: { kind:'sub', name:'올림포스 기출1', code:'올림포스기출1', label:'올림포스 기출1', aliases:['올림포스1'] }
 * 스크립트 속성에 저장합니다(값 하나 9KB 한도라 나눠서). 시트를 새로 만들지 않아 출제 목록에 섞이지 않습니다.
 */
const QB_BOOKS_KEY_ = 'QB_BOOKS_';
function _qbReadBooks_() {
  const p = PropertiesService.getScriptProperties();
  const n = Number(p.getProperty(QB_BOOKS_KEY_ + 'N') || 0);
  let s = '';
  for (let i = 0; i < n; i++) s += p.getProperty(QB_BOOKS_KEY_ + i) || '';
  try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function qbGetBooks() {
  _guardDirect_();
  return { books: _qbReadBooks_() };
}
function qbSaveBooks(books) {
  _guardDirect_();
  if (!Array.isArray(books)) throw new Error('교재 목록 형식이 맞지 않습니다.');
  const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
  const clean = books.map(b => ({
    kind: b && b.kind === 'tb' ? 'tb' : 'sub',
    name: str(b && b.name, 60),
    code: str(b && b.code, 40).replace(/[\s/\\?*\[\]:!']/g, ''),
    label: str(b && b.label, 60),
    aliases: [...new Set((b && Array.isArray(b.aliases) ? b.aliases : []).map(x => str(x, 60)).filter(Boolean))].slice(0, 30)
  })).filter(b => b.name && b.code).slice(0, 500);
  const s = JSON.stringify(clean);
  const CH = 2500;   // 한글은 3바이트라 2500자 ≈ 7.5KB (값 하나 9KB 한도 안쪽)
  return _withLock_(() => {
    const p = PropertiesService.getScriptProperties();
    const old = Number(p.getProperty(QB_BOOKS_KEY_ + 'N') || 0);
    const props = {};
    let n = 0;
    for (let i = 0; i < s.length; i += CH) props[QB_BOOKS_KEY_ + (n++)] = s.slice(i, i + CH);
    props[QB_BOOKS_KEY_ + 'N'] = String(n);
    p.setProperties(props);
    for (let i = n; i < old; i++) p.deleteProperty(QB_BOOKS_KEY_ + i);
    return { books: clean };
  });
}


/* ===================== [문제은행] 분류 시트 → 시험 시트로 옮기기 =====================
 * 분류 시트: 이름이 "분류_"로 시작. 출처가 섞인 문제(학교 내신 기출 등)를 먼저 모아 두는 곳으로,
 *   출처 칸에 원래 꼬리표(예: 25년 9월 39번, 1과)를 적어 둡니다. 출제 목록(MasterIndex)에는 들어가지 않습니다.
 * moves: [{ col, target, base, source }]
 *   col: 분류 시트의 열 번호(1=B열), target: 옮길 시트 이름, base: 새 ID 앞부분(예: h2_25_09_39_GC),
 *   source: 새 출처(예: 고2 2025 09월 기출)
 *   → 새 ID = base + 세 자리 일련번호(그 시트에 이미 있는 같은 앞부분의 다음 번호)
 * 대상 시트가 없으면 만들고(opts.create), 옮긴 열은 분류 시트에서 지웁니다.
 * 같은 묶음(장문)의 연결 수식은 함께 옮기면 새 열을 가리키게, 아니면 값으로 바꿉니다.
 */
function _qbIsStaging_(name) { return /^분류_/.test(String(name || '')); }
// 분류 시트("분류_…")의 문항 열을 정말로 지웁니다. 분류 시트는 출제 목록에 나오지 않아 풀이 기록이 없으므로 안전합니다.
// (보통 시트는 열을 지우면 뒤 문항의 QID가 밀리므로 숨기기만 씁니다.)
// 남는 문항이 지울 열을 수식(=B1 등 묶음 연결)으로 가리키면 지우지 않고 알려 줍니다.
function qbDeleteStagingCols(name, cols) {
  _guardDirect_();
  return _withLock_(() => {
    const sheet = _qbSheet_(name);
    if (!_qbIsStaging_(sheet.getName())) throw new Error('분류 시트("분류_"로 시작하는 시트)에서만 지울 수 있습니다. 보통 시트는 숨기기를 쓰십시오.');
    const last = sheet.getLastColumn();
    const del = [...new Set((Array.isArray(cols) ? cols : [cols]).map(Number))].filter(c => Number.isSafeInteger(c) && c >= 1 && c < last);
    if (!del.length) throw new Error('지울 문항을 고르십시오.');
    const delSet = new Set(del.map(c => c + 1));        // 시트 열 번호(1부터)
    const nRows = Math.max(QB_ROWS, sheet.getLastRow());
    const fm = sheet.getRange(1, 1, nRows, last).getFormulas();
    const colNum = s => s.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
    const blocked = [];
    for (let c = 2; c <= last; c++) {
      if (delSet.has(c)) continue;
      for (let r = 0; r < nRows; r++) {
        const f = fm[r][c - 1];
        if (!f) continue;
        const refs = f.toUpperCase().match(/\$?([A-Z]{1,3})\$?\d+/g) || [];
        if (refs.some(x => delSet.has(colNum(x.replace(/[^A-Z]/g, ''))))) { blocked.push(c - 1); break; }
      }
    }
    if (blocked.length) throw new Error('지울 문항의 지문을 함께 쓰는 문항이 있습니다(묶음). 그 문항도 같이 고르거나 연결을 먼저 푸십시오. (열: ' + blocked.map(c => _qbColLetter_(c + 1)).join(', ') + ')');
    del.sort((a, b) => b - a).forEach(c => sheet.deleteColumn(c + 1));
    SpreadsheetApp.flush();
    try { _qbSyncIndex_(sheet); } catch (e) { console.warn('[qbDeleteStagingCols] 인덱스 갱신 실패: ' + e); }
    return { ok: true, deleted: del.length, sheet: _qbReadSheet_(sheet) };
  });
}

function qbMoveQuestions(fromName, moves, opts) {
  _guardDirect_();
  opts = opts || {};
  const ss = _contentsSS();
  const from = _qbSheet_(fromName);
  if (!_qbIsStaging_(from.getName())) throw new Error('분류 시트("분류_"로 시작하는 시트)에서만 옮길 수 있습니다.');
  moves = (Array.isArray(moves) ? moves : []).map(m => ({ col: Number(m.col), target: String(m.target || '').trim(), base: String(m.base || '').trim(), source: String(m.source || '').trim() }));
  if (!moves.length) throw new Error('옮길 문항을 고르십시오.');
  if (new Set(moves.map(m => m.col)).size !== moves.length) throw new Error('같은 문항이 두 번 들어 있습니다.');
  moves.forEach(m => {
    if (!/^[0-9A-Za-z가-힣_()\-]{3,60}$/.test(m.target) || _qbIsStaging_(m.target) || QB_NOT_BANK_.indexOf(m.target) !== -1) throw new Error('옮길 시트 이름을 확인하십시오: ' + m.target);
    if (!m.base || !m.source) throw new Error('새 ID 앞부분과 출처를 모두 적어 주십시오. (' + m.target + ')');
  });
  // 없는 시트는 먼저 만듭니다. (잠금 밖에서: qbCreateSheet가 자체 잠금을 씁니다)
  const missing = [...new Set(moves.map(m => m.target))].filter(n => !ss.getSheetByName(n));
  if (missing.length && !opts.create) throw new Error('없는 시트가 있습니다: ' + missing.join(', '));
  missing.forEach(n => qbCreateSheet(n, {}));
  return _withLock_(() => {
    const lastFrom = from.getLastColumn();
    moves.forEach(m => { if (!Number.isSafeInteger(m.col) || m.col < 1 || m.col >= lastFrom) throw new Error('분류 시트가 그사이 바뀌었습니다. 다시 불러온 뒤 옮겨 주십시오.'); });
    const rng = from.getRange(1, 1, QB_ROWS, lastFrom);
    const vals = rng.getValues(), forms = rng.getFormulas();
    // 분류 시트 열 → (대상 시트, 새 열) : 같은 번에 옮기는 장문 연결을 고치기 위해 먼저 자리를 정합니다.
    const placed = {};
    const byTarget = {};
    moves.forEach(m => { (byTarget[m.target] = byTarget[m.target] || []).push(m); });
    const result = [];
    Object.keys(byTarget).forEach(tName => {
      const sh = _qbEnsureRows_(ss.getSheetByName(tName));
      const last = Math.max(sh.getLastColumn(), 1);
      const ids = last > 1 ? sh.getRange(1, 2, 1, last - 1).getValues()[0].map(String) : [];
      const nextSeq = {};
      byTarget[tName].forEach((m, i) => {
        if (nextSeq[m.base] == null) {
          const re = new RegExp('^' + m.base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d+)$');
          nextSeq[m.base] = ids.reduce((mx, id) => { const x = String(id).match(re); return x ? Math.max(mx, Number(x[1])) : mx; }, 0) + 1;
        }
        m.newId = m.base + String(nextSeq[m.base]++).padStart(3, '0');
        m.newCol = last + i;          // 0=A열 기준 열 번호 (1=B열)
        placed[m.col] = { target: tName, col: m.newCol };
      });
    });
    Object.keys(byTarget).forEach(tName => {
      const sh = ss.getSheetByName(tName);
      const list = byTarget[tName];
      const need = list[list.length - 1].newCol + 1;
      if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
      list.forEach(m => {
        const c = m.col;
        const cells = [];
        for (let r = 0; r < QB_ROWS; r++) {
          let f = forms[r][c] || '', v = vals[r][c];
          if (r === 0) { cells.push(["'" + m.newId]); continue; }
          if (r === 1) { cells.push([m.source]); continue; }
          if (f) {
            const ref = f.match(/^=\s*\$?([A-Z]{1,3})\$?(\d+)$/);
            const src = ref ? _qbColNum_(ref[1]) - 1 : -1;      // 0=A열 기준
            if (ref && placed[src] && placed[src].target === tName) f = '=' + _qbColLetter_(placed[src].col + 1) + ref[2];
            else f = '';
          }
          cells.push([f ? f : v]);
        }
        sh.getRange(1, m.newCol + 1, QB_ROWS, 1).setValues(cells);
        result.push({ from: c, target: tName, id: m.newId, col: m.newCol });
      });
      SpreadsheetApp.flush();
      try { _qbSyncIndex_(sh); } catch (e) { console.warn('[qbMoveQuestions] 인덱스 갱신 실패: ' + e); }
    });
    // 분류 시트에 남는 문항이 옮겨 간 열을 가리키면(=C7 등) 지운 뒤 #REF!가 되므로 값으로 바꿔 둡니다.
    const gone = new Set(moves.map(m => m.col));
    for (let c = 1; c < lastFrom; c++) {
      if (gone.has(c)) continue;
      for (let r = 0; r < QB_ROWS; r++) {
        const ref = String(forms[r][c] || '').match(/^=\s*\$?([A-Z]{1,3})\$?(\d+)$/);
        if (ref && gone.has(_qbColNum_(ref[1]) - 1)) from.getRange(r + 1, c + 1).setValue(vals[r][c]);
      }
    }
    // 분류 시트에서 옮긴 열을 지웁니다 (오른쪽부터). 모든 열을 지울 수는 없으므로 빈 열을 하나 남깁니다.
    if (from.getMaxColumns() - gone.size < 2) from.insertColumnsAfter(from.getMaxColumns(), 1);
    [...gone].sort((a, b) => b - a).forEach(c => from.deleteColumn(c + 1));
    SpreadsheetApp.flush();
    return { moved: result, created: missing, sheet: _qbReadSheet_(from) };
  }, 60000);
}
function _qbColNum_(L) { return String(L).split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0); }

/* ===================================================================================
 * 자동 포인트 (온라인 프로그램 사용 적립)                                  2026-11 추가
 * -----------------------------------------------------------------------------------
 *  단어장 등록 +1 / 암기 완료 +1 (등록 24시간 뒤 시험에서 맞혔을 때) / 암기 해제 -1
 *  문제 풀이: 첫 시도 정답 +2, 오답 수정(과제·오답노트) +1 — 같은 문제는 30일에 한 번만
 *  과제 완료 보너스: 문항 수 × 2 (최종 완료 때 과제당 한 번, 삭제돼도 회수 안 함)
 *  주간평가: 첫 제출 점수로 5 / 35 / 55 / 75 / 105 (과제당 한 번, 주간 한도와 별도)
 *  밀린 과제(POINT_ASG_FROM 전에 배부): 문제 점수·완료 보너스·주간평가 포인트 없음
 *  지연 차감: 배부 7일이 지나도 미완료면 하루 -1 (POINT_LATE_START 날부터, 휴원생·주간평가 제외)
 *            밀린 과제도 POINT_LATE_START부터 차감
 *  주간 한도: 월요일 0시 기준, '받은 양' 300pt (주간평가·차감은 한도와 무관)
 *  잔액은 0 아래로 내려가지 않습니다(차감은 잔액까지만).
 *
 *  동작 방식
 *  - 제출·단어 저장 같은 원래 기능은 '포인트_대기' 시트에 한 줄만 적고 끝납니다(속도 유지).
 *  - pointsProcessQueue()가 대기 줄을 읽어 서버에서 다시 채점하고 포인트를 계산합니다.
 *    (화면이 제출 직후 pointsKick을 부르고, 10분마다 예약 실행으로도 처리)
 *  - 포인트내역에는 학생·날짜·종류별로 한 줄씩 묶어 적습니다(관련ID 'AUTO|날짜|종류|…').
 *  - 처음 한 번 Apps Script 편집기에서 pointsSetup()을 실행해 예약 실행을 켜 주세요.
 * =================================================================================== */
const POINT_AUTO_ON = true;              // false면 자동 적립·차감을 모두 멈춤
const POINT_WEEKLY_CAP = 300;            // 주간 한도(받은 양 기준)
const POINT_DEDUP_DAYS = 30;             // 같은 문제는 이 기간에 한 번만 인정
const POINT_WORD_WAIT_HOURS = 24;        // 단어 등록 후 이 시간이 지나야 암기 포인트
const POINT_ASG_FROM = '2026-11-19';     // 이 날 전에 배부된 과제(밀린 과제)는 과제 포인트 없음
const POINT_LATE_START = '2026-12-01';   // 지연 차감을 시작하는 날 (밀린 과제 포함, 이 날 전에는 차감 없음)
const POINT_LATE_GRACE_DAYS = 7;         // 배부 후 이 기간이 지나면 하루 -1
const POINT_WEEKLY_TABLE = [[100, 105], [90, 75], [80, 55], [70, 35], [0, 5]];   // [이상 점수, 총 포인트]
const PTS_QUEUE_SHEET = '포인트_대기';
const PTS_Q_SHEET = '포인트_문항';
const PTS_W_SHEET = '포인트_단어';
const PTS_A_SHEET = '포인트_과제';
const PTS_CAPPED = { '문제': 1, '단어': 1, '과제완료': 1 };   // 주간 한도에 들어가는 종류

/* ---------- 대기열에 적기 (원래 기능 안에서 호출, 실패해도 원래 기능은 그대로) ---------- */
function _ptsEnqueue_(studentId, kind, data) {
  if (!POINT_AUTO_ON) return;
  try {
    const sid = String(studentId || '').trim();
    if (!sid) return;
    const sh = _ptsSheet_(PTS_QUEUE_SHEET, ['시각', '학생ID', '종류', '데이터']);
    sh.appendRow([_nowIso(), sid, kind, JSON.stringify(data || {})]);
  } catch (e) { console.error('point enqueue', e); }
}
function _ptsSheet_(name, headers) {
  const ss = _logSS();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  }
  return sh;
}

/* ---------- 날짜 ---------- */
function _ptsTz_() { return Session.getScriptTimeZone(); }
function _ptsDay_(d) { return Utilities.formatDate(d || new Date(), _ptsTz_(), 'yyyy-MM-dd'); }
// 이번 주 월요일(yyyy-MM-dd)
function _ptsWeekStart_(d) {
  d = d || new Date();
  const dow = Number(Utilities.formatDate(d, _ptsTz_(), 'u'));   // 1=월 … 7=일
  return _ptsDay_(new Date(d.getTime() - (dow - 1) * 86400000));
}
function _ptsParseTime_(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  // 스크립트 시간대(한국) 기준 문자열 → 시각
  return Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3] + ' ' + (m[4] || '00') + ':' + (m[5] || '00') + ':' + (m[6] || '00'), _ptsTz_(), 'yyyy-MM-dd HH:mm:ss');
}

/* ---------- 서버 채점 (화면과 같은 규칙) ---------- */
// 서술형 정답의 ( ) = 빼도 되는 말 (화면 api-utils.js essayParenOpt와 같은 규칙)
function _ptsParenOpt_(s) {
  return String(s == null ? '' : s).replace(/\(([^()\[\]]*)\)/g, (m, x) => /[A-Za-z가-힣]{2,}/.test(x) ? '[' + x.trim() + '/]' : m);
}
function _ptsBracketMatch_(input, template) {
  const pattern = String(template).toLowerCase().trim().replace(/[.,?!]/g, '')
    .replace(/\[([^\]]+)\]/g, (m, c) => '(' + c.split('/').map(s => s.trim()).join('|') + ')')
    .replace(/\s+/g, '\\s*');
  try { return new RegExp('^' + pattern + '$', 'i').test(input); }
  catch (e) { return input === String(template).toLowerCase().trim().replace(/[.,?!]/g, ''); }
}
function _ptsGrade_(q, selected) {
  const sel = String(selected == null ? '' : selected);
  if (!q || !sel.trim()) return null;
  const correct = String(q.answer || '').trim();
  if (String(q.type || '').indexOf('서술형') !== -1) {
    const answers = correct.split('||').map(s => s.trim());
    const inputs = sel.split('||');
    return answers.every((a, i) => {
      const clean = String(inputs[i] || '').toLowerCase().trim().replace(/\s+/g, ' ').replace(/[.,?!]/g, '');
      return _ptsParenOpt_(a).split(/\s*\/\s*(?![^\[]*\])/).some(t => _ptsBracketMatch_(clean, t));
    });
  }
  const norm = v => String(v).trim().replace(/[①②③④⑤]/g, c => String('①②③④⑤'.indexOf(c) + 1));
  return norm(sel) === norm(correct);
}

/* ---------- 포인트내역 (학생·날짜·종류별 한 줄) ---------- */
const PTS_REASON = {
  '문제': (c, d) => d + ' 문제 풀이 (첫 시도 정답 ' + (c.first || 0) + ' · 오답 수정 ' + (c.fix || 0) + ')',
  '단어': (c, d) => d + ' 단어장 (등록 ' + (c.add || 0) + ' · 암기 ' + (c.memo || 0) + ')',
  '단어차감': (c, d) => d + ' 단어 암기 해제 (' + (c.n || 0) + '개)',
  '과제완료': (c, d) => d + ' 과제 완료 보너스 (' + (c.n || 0) + '건)',
  '주간평가': (c, d) => d + ' 주간평가 (' + (c.score || 0) + '점)',
  '지연': (c, d) => d + ' 과제 지연 차감 (' + (c.n || 0) + '건)'
};
// 대기 줄에서 모은 적립을 잠금 안에서 한 번에 적습니다. items: [{sid, cat, delta, counts, key?}]
// 반환: 학생별 { capped: true면 이번 처리에서 주간 한도에 걸림 }
function _ptsWriteLedger_(items, members) {
  const out = {};
  if (!items.length) return out;
  _withLock_(function () {
    const sh = _npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS);
    const rows = _npRows_(sh, NP_POINT_HEADERS.length);
    const origLen = rows.length;
    const today = _ptsDay_(), week = _ptsWeekStart_(), now = _nowIso(), md = today.slice(5).replace('-', '/');
    const bal = {}, earned = {};
    rows.forEach(r => {
      const sid = _npStr_(r[2]);
      bal[sid] = (bal[sid] || 0) + _npNum_(r[4]);
      const ref = _npStr_(r[10]).split('|');
      if (ref[0] === 'AUTO' && ref[1] >= week && PTS_CAPPED[ref[2]] && _npStr_(r[11]) !== 'Y' && _npStr_(r[6]) === '자동') {
        earned[sid] = (earned[sid] || 0) + _npNum_(r[4]);
      }
      // 중복 적립 정정(차감)은 주간 한도 사용량에서도 빼 줍니다 → 정정 후에도 한도에 막히지 않음
      if (ref[0] === 'FIX' && ref[1] === 'vocab' && _npStr_(r[11]) !== 'Y' && _npStr_(r[1]).slice(0, 10) >= week) {
        earned[sid] = (earned[sid] || 0) + _npNum_(r[4]);
      }
      if (ref[0] === 'wqr') earned[sid] = (earned[sid] || 0) + _wqCapNet_(r, week);   // 단어 퀴즈 순이익도 한도에 포함
    });
    const updates = [], appends = [], notices = [];
    items.forEach(it => {
      const sid = it.sid, mem = members.find(m => m.id === sid);
      if (!mem) return;
      let delta = Math.round(it.delta || 0);
      if (PTS_CAPPED[it.cat] && delta > 0) {
        const left = Math.max(0, POINT_WEEKLY_CAP - (earned[sid] || 0));
        if (delta > left) { delta = left; if (!out[sid]) out[sid] = {}; out[sid].capped = true; }
        earned[sid] = (earned[sid] || 0) + delta;
      }
      if (delta < 0) delta = Math.max(delta, -Math.max(0, bal[sid] || 0));   // 잔액은 0까지만
      if (!delta && !it.counts) return;
      const key = 'AUTO|' + today + '|' + it.cat + (it.key ? '|' + it.key : '');
      // 같은 날·같은 종류 줄이 있으면 더합니다.
      let idx = -1;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (_npStr_(rows[i][2]) === sid && _npStr_(rows[i][11]) !== 'Y' && _npStr_(rows[i][10]).split('|{')[0] === key) { idx = i; break; }
      }
      let counts = {};
      if (idx >= 0) { try { counts = JSON.parse('{' + (_npStr_(rows[idx][10]).split('|{')[1] || '')) || {}; } catch (e) { counts = {}; } }
      Object.keys(it.counts || {}).forEach(k => {
        counts[k] = (k === 'score') ? it.counts[k] : (counts[k] || 0) + it.counts[k];
      });
      bal[sid] = (bal[sid] || 0) + delta;
      const reason = PTS_REASON[it.cat](counts, md) + (out[sid] && out[sid].capped && PTS_CAPPED[it.cat] ? ' · 주간 한도' : '');
      const ref = key + '|' + JSON.stringify(counts);
      if (idx >= 0) {
        const r = rows[idx];
        r[1] = now; r[4] = _npNum_(r[4]) + delta; r[5] = bal[sid]; r[7] = reason; r[10] = ref;
        updates.push(idx);
      } else {
        if (!delta) return;
        const row = [_npId_('P'), now, sid, mem.name, delta, bal[sid], '자동', reason, 'system', '자동', ref, ''];
        rows.push(row); appends.push(row);
      }
    });
    [...new Set(updates)].forEach(i => {
      if (i < origLen) sh.getRange(i + 2, 1, 1, NP_POINT_HEADERS.length).setNumberFormat('@').setValues([rows[i].map(_npCell_)]);
    });
    _npAppend_(sh, appends);
    if (updates.length) _ptsTouch_();
    // 주간 한도 알림: 이번 주 처음 걸렸을 때 한 번
    Object.keys(out).forEach(sid => {
      if (!out[sid].capped) return;
      const ck = 'PTS_CAPNOTE_' + week + '_' + sid;
      const props = PropertiesService.getScriptProperties();
      if (props.getProperty(ck)) return;
      props.setProperty(ck, '1');
      notices.push(_personalNoticeRow_({ id: 'system', name: '자동' }, sid, '이번 주 포인트 한도 달성 🎉',
        '이번 주 온라인 학습 포인트를 ' + POINT_WEEKLY_CAP + 'pt 모두 받았습니다. 다음 주 월요일 0시에 다시 시작됩니다.\n(주간평가 포인트는 한도와 별도로 계속 받을 수 있어요)'));
    });
    if (notices.length) _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS), notices);
  }, 30000);
  return out;
}

/* ---------- 대기열 처리 ---------- */
function pointsKick() {
  // 화면이 제출 직후 부릅니다. 결과를 기다리지 않아도 되고, 실패해도 10분 예약 실행이 다시 처리합니다.
  try { pointsProcessQueue(); } catch (e) { console.error('pointsKick', e); }
  return { ok: true };
}
let _PTS_WROTE = false;   // 이번 처리에서 시트에 쓰기 시작했는지 (실패 시 다시 넣을지 판단)
function pointsProcessQueue() {
  _perfSave_();   // 지난 시간의 속도 요약을 시트에 적기(10분 예약 실행 · 화면이 기다리지 않는 pointsKick)
  if (!POINT_AUTO_ON) return { ok: true, off: true };
  // 처리기는 한 번에 하나만(공용 잠금은 학생 제출에 쓰이므로 캐시 표식으로 따로 막습니다)
  const cache = CacheService.getScriptCache();
  const token = Utilities.getUuid();
  if (cache.get('PTS_RUNNING')) return { ok: true, busy: true };
  cache.put('PTS_RUNNING', token, 120);
  if (cache.get('PTS_RUNNING') !== token) return { ok: true, busy: true };
  let total = 0;
  try {
    for (let loop = 0; loop < 3; loop++) {
      const qsh = _ptsSheet_(PTS_QUEUE_SHEET, ['시각', '학생ID', '종류', '데이터']);
      // [중복 적립 방지] 예전에는 '읽기 → 적립 → 지우기' 순서라, 처리기 두 개가 동시에 돌거나
      // 적립 뒤 지우기가 실패하면 같은 줄을 두 번 적립했습니다. 이제 잠금 안에서 읽자마자 지웁니다.
      const raw = _withLock_(() => {
        const last = qsh.getLastRow();
        if (last < 2) return [];
        const n = Math.min(last - 1, 500);
        const rows = qsh.getRange(2, 1, n, 4).getValues();
        // 대기 줄을 전부 가져갈 때는 줄을 지우지 않고 내용만 비웁니다.
        // (시트에 빈 줄이 없으면 '고정되지 않은 행을 모두 삭제할 수 없음' 오류가 나서 처리가 멈췄습니다)
        if (n >= last - 1) qsh.getRange(2, 1, n, qsh.getLastColumn() || 4).clearContent();
        else qsh.deleteRows(2, n);
        SpreadsheetApp.flush();
        return rows;
      }, 10000);
      if (!raw.length) break;
      _PTS_WROTE = false;
      try {
        _ptsProcessEvents_(raw.map(r => ({ time: _npStr_(r[0]), sid: _npStr_(r[1]), kind: _npStr_(r[2]), data: (() => { try { return JSON.parse(r[3] || '{}'); } catch (e) { return {}; } })() })));
      } catch (e) {
        // 아무것도 적기 전에 실패했으면 다시 대기 줄에 넣어 다음에 처리합니다.
        if (!_PTS_WROTE) { try { _withLock_(() => _npAppend_(qsh, raw.map(r => r.map(v => v instanceof Date ? v : _npCell_(v))))); } catch (e2) { console.error('pts requeue', e2); } }
        throw e;
      }
      total += raw.length;
      if (raw.length < 500) break;
    }
  } catch (e) {
    // 마지막 오류를 남겨 관리자 진단 화면에서 볼 수 있게 합니다.
    try { PropertiesService.getScriptProperties().setProperty('PTS_LAST_ERROR', _nowIso() + ' ' + String(e && e.message || e).slice(0, 300)); } catch (e2) {}
    throw e;
  } finally {
    if (cache.get('PTS_RUNNING') === token) cache.remove('PTS_RUNNING');
  }
  if (total) { try { PropertiesService.getScriptProperties().deleteProperty('PTS_LAST_ERROR'); } catch (e) {} }
  _pushFlush_();   // 10분 예약 실행으로 돌 때(doPost 밖) 생긴 알림도 보냄
  return { ok: true, processed: total };
}

// [관리자] 포인트 대기 줄을 지금 바로 처리합니다(진단 화면의 [지금 처리] 버튼).
function adminRunPointsQueue(auth) {
  _requireManager_(auth);
  CacheService.getScriptCache().remove('PTS_RUNNING');
  return pointsProcessQueue();
}

function _ptsProcessEvents_(events) {
  if (!events.length) return;
  const members = _npMembers_().list.filter(m => m.role === 'student');
  const isStudent = sid => members.some(m => m.id === sid);
  const now = new Date();
  const items = [];   // 포인트내역에 적을 것
  const add = (sid, cat, delta, counts, key) => items.push({ sid: sid, cat: cat, delta: delta, counts: counts, key: key });

  // 상태 시트 읽기
  const qSh = _ptsSheet_(PTS_Q_SHEET, ['학생ID', 'QID', '첫시도시각', '인정점수', '인정시각']);
  const wSh = _ptsSheet_(PTS_W_SHEET, ['학생ID', '단어', '등록시각', '암기인정']);
  const aSh = _ptsSheet_(PTS_A_SHEET, ['과제ID', '학생ID', '종류', '포인트', '시각', '메모']);
  // [속도] 이번에 처리할 종류에 필요한 시트만 읽습니다. (단어 저장만 있으면 문항 시트는 읽지 않음)
  const has = k => events.some(e => e.kind === k);
  const needQ = events.some(e => e.kind === 'attempt' && !(e.data && e.data.weekly));
  const needW = has('vocab_add') || has('memo') || has('unmemo');
  const needA = has('attempt') || has('asg_done');
  const qRows = needQ ? _npRows_(qSh, 5) : [], wRows = needW ? _npRows_(wSh, 4) : [], aRows = needA ? _npRows_(aSh, 6) : [];
  const qIdx = {}, wIdx = {}, aIdx = {};
  qRows.forEach((r, i) => { qIdx[_npStr_(r[0]) + '\u0001' + _npStr_(r[1])] = i; });
  wRows.forEach((r, i) => { wIdx[_npStr_(r[0]) + '\u0001' + _npStr_(r[1]).toLowerCase()] = i; });
  aRows.forEach((r, i) => { aIdx[_npStr_(r[0]) + '\u0001' + _npStr_(r[2])] = i; });
  const qDirty = new Set(), wDirty = new Set(), aNew = [];
  const dedupMs = POINT_DEDUP_DAYS * 86400000;

  // 과제 배부일 (밀린 과제 판별)
  const asgDate = {};
  if (events.some(e => e.data && e.data.asg)) {
    try {
      const ash = _logSS().getSheetByName('과제');
      if (ash && ash.getLastRow() > 1) ash.getRange(2, 1, ash.getLastRow() - 1, 2).getValues().forEach(r => {
        asgDate[String(r[0] || '').trim()] = r[1] instanceof Date ? _ptsDay_(r[1]) : String(r[1] || '').slice(0, 10);
      });
    } catch (e) { console.error('pts asg dates', e); }
  }
  const isOldAsg = id => !!id && !!asgDate[id] && asgDate[id] < POINT_ASG_FROM;
  // 채점용 문항(정답·유형)
  const qids = [];
  events.forEach(e => { if (e.kind === 'attempt') (e.data.answers || []).forEach(a => qids.push(String(a.qid))); });
  const qMap = {};
  if (qids.length) {
    try { getQuestionsByQids([...new Set(qids)], 'result').forEach(q => { qMap[q.qid] = q; }); } catch (e) { console.error('pts questions', e); }
  }

  events.forEach(e => {
    const sid = e.sid;
    if (!isStudent(sid)) return;
    const d = e.data || {};
    const t = _ptsParseTime_(e.time) || now;

    if (e.kind === 'attempt') {
      if (isOldAsg(d.asg)) return;   // 밀린 과제: 포인트 없음
      const answers = (d.answers || []).filter(a => a && a.qid && String(a.sel || '').trim());
      if (d.weekly) {
        // 주간평가: 첫 제출 점수로 한 번
        const k = d.asg + '\u0001주간평가';
        if (!d.asg || aIdx[k] != null) return;
        const total = Number(d.total) || answers.length;
        if (!total) return;
        const right = answers.filter(a => _ptsGrade_(qMap[a.qid], a.sel) === true).length;
        const score = Math.round(right / total * 100);
        const pts = (POINT_WEEKLY_TABLE.find(x => score >= x[0]) || [0, 0])[1];
        aIdx[k] = aRows.length + aNew.length;
        aNew.push([d.asg, sid, '주간평가', pts, _nowIso(), score + '점']);
        add(sid, '주간평가', pts, { score: score }, d.asg);
        return;
      }
      let first = 0, fix = 0;
      answers.forEach(a => {
        const q = qMap[a.qid];
        if (!q) return;
        const ok = _ptsGrade_(q, a.sel) === true;
        const key = sid + '\u0001' + a.qid;
        const i = qIdx[key];
        const rec = i != null ? qRows[i] : null;
        const recT = rec ? _ptsParseTime_(_npStr_(rec[2])) : null;
        if (!rec || !recT || t.getTime() - recT.getTime() > dedupMs) {
          // 30일 안에 푼 적 없음 → 첫 시도
          const row = [sid, a.qid, Utilities.formatDate(t, _ptsTz_(), 'yyyy-MM-dd HH:mm:ss'), ok ? 2 : 0, ok ? _nowIso() : ''];
          if (i != null) { qRows[i] = row; qDirty.add(i); } else { qIdx[key] = qRows.length; qRows.push(row); qDirty.add(qRows.length - 1); }
          if (ok) first++;
        } else if (ok && _npNum_(rec[3]) === 0) {
          // 30일 안에 틀렸던 문제를 맞힘 → 오답 수정 (한 번만)
          rec[3] = 1; rec[4] = _nowIso(); qDirty.add(i);
          fix++;
        }
      });
      if (first || fix) add(sid, '문제', first * 2 + fix, { first: first, fix: fix });
      return;
    }

    if (e.kind === 'asg_done') {
      if (d.weekly || !d.asg || isOldAsg(d.asg)) return;
      const k = d.asg + '\u0001완료보너스';
      if (aIdx[k] != null) return;
      const pts = (Number(d.total) || 0) * 2;
      aIdx[k] = aRows.length + aNew.length;
      aNew.push([d.asg, sid, '완료보너스', pts, _nowIso(), d.manual ? '선생님 완료 처리' : '']);
      if (pts) add(sid, '과제완료', pts, { n: 1 });
      return;
    }

    if (e.kind === 'vocab_add') {
      const w = String(d.word || '').toLowerCase().trim();
      if (!w) return;
      const key = sid + '\u0001' + w, i = wIdx[key];
      // 이미 기록이 있는 단어(중복 저장·지웠다 다시 넣기)는 포인트 없음, 암기 기록도 그대로 둠
      if (i != null) return;
      wIdx[key] = wRows.length;
      wRows.push([sid, w, Utilities.formatDate(t, _ptsTz_(), 'yyyy-MM-dd HH:mm:ss'), '']);
      wDirty.add(wRows.length - 1);
      add(sid, '단어', 1, { add: 1 });
      return;
    }

    if (e.kind === 'memo' || e.kind === 'unmemo') {
      let n = 0;
      (d.words || []).forEach(raw => {
        const w = String(raw || '').toLowerCase().trim();
        if (!w) return;
        const key = sid + '\u0001' + w;
        let i = wIdx[key];
        if (e.kind === 'memo') {
          const rec = i != null ? wRows[i] : null;
          const regT = rec ? _ptsParseTime_(_npStr_(rec[2])) : null;
          // 포인트 시작 전에 등록한 단어(기록 없음)는 바로 인정
          if (regT && t.getTime() - regT.getTime() < POINT_WORD_WAIT_HOURS * 3600000) return;
          if (rec && _npStr_(rec[3]) === 'Y') return;
          if (i == null) { i = wIdx[key] = wRows.length; wRows.push([sid, w, '', '']); }
          wRows[i][3] = 'Y'; wDirty.add(i); n++;
        } else {
          if (i == null || _npStr_(wRows[i][3]) !== 'Y') return;   // 포인트를 받은 암기만 되돌림
          wRows[i][3] = ''; wDirty.add(i); n++;
        }
      });
      if (n && e.kind === 'memo') add(sid, '단어', n, { memo: n });
      if (n && e.kind === 'unmemo') add(sid, '단어차감', -n, { n: n });
      return;
    }
  });

  // 포인트내역을 먼저 씁니다. 여기서 실패(잠금 대기 초과 등)하면 아무것도 안 쓴 상태라
  // 대기 줄로 되돌려 다음에 다시 처리합니다. (예전 순서는 상태만 저장되고 포인트가 빠질 수 있었음)
  _ptsWriteLedger_(_ptsMerge_(items), _npMembers_().list);
  _PTS_WROTE = true;
  // 상태 시트 저장 (바뀐 줄만 / 새 줄은 뒤에)
  _ptsSaveRows_(qSh, qRows, qDirty, 5);
  _ptsSaveRows_(wSh, wRows, wDirty, 4);
  if (aNew.length) _npAppend_(aSh, aNew);
}
// 같은 학생·종류 적립을 합칩니다(주간평가는 과제별로 따로).
function _ptsMerge_(items) {
  const map = {}, out = [];
  items.forEach(it => {
    const k = it.sid + '|' + it.cat + '|' + (it.key || '');
    if (!map[k]) { map[k] = { sid: it.sid, cat: it.cat, key: it.key, delta: 0, counts: {} }; out.push(map[k]); }
    map[k].delta += it.delta;
    Object.keys(it.counts || {}).forEach(c => { map[k].counts[c] = (c === 'score') ? it.counts[c] : (map[k].counts[c] || 0) + it.counts[c]; });
  });
  return out;
}
function _ptsSaveRows_(sh, rows, dirty, width) {
  if (!dirty.size) return;
  const existing = sh.getLastRow() - 1;
  const idxs = [...dirty].sort((a, b) => a - b);
  const olds = idxs.filter(i => i < existing), news = idxs.filter(i => i >= existing);
  // 기존 줄: 연속 구간끼리 묶어 씁니다
  let s = 0;
  while (s < olds.length) {
    let e = s;
    while (e + 1 < olds.length && olds[e + 1] === olds[e] + 1) e++;
    const block = olds.slice(s, e + 1).map(i => rows[i].slice(0, width).map(_npCell_));
    sh.getRange(olds[s] + 2, 1, block.length, width).setNumberFormat('@').setValues(block);
    s = e + 1;
  }
  if (news.length) _npAppend_(sh, news.map(i => rows[i].slice(0, width)));
}

/* ---------- 매일 0시대 예약 실행: 지연 차감 · 오래된 기록 정리 · 월요일 주간 요약 ---------- */
function pointsDaily() {
  if (!POINT_AUTO_ON) return;
  try { pointsProcessQueue(); } catch (e) { console.error(e); }
  const today = _ptsDay_();
  const members = _npMembers_().list;
  const active = {};
  members.forEach(m => { if (m.role === 'student') active[m.id] = m; });   // 휴원('inactive')은 제외

  // 1) 지연 차감: 배부일+7일이 지났는데 '완료'가 아닌 과제 → 하루 -1 (같은 날 두 번 안 함, POINT_LATE_START부터)
  const asgSh = _logSS().getSheetByName('과제');
  const aSh = _ptsSheet_(PTS_A_SHEET, ['과제ID', '학생ID', '종류', '포인트', '시각', '메모']);
  const aRows = _npRows_(aSh, 6);
  const lateIdx = {};
  aRows.forEach((r, i) => { if (_npStr_(r[2]) === '지연') lateIdx[_npStr_(r[0])] = i; });
  const items = [], aNew = [], aUpd = [];
  if (asgSh && asgSh.getLastRow() > 1 && today >= POINT_LATE_START) {
    const rows = asgSh.getRange(2, 1, asgSh.getLastRow() - 1, 12).getValues();
    const nowT = _ptsParseTime_(today + ' 00:00:00').getTime();
    rows.forEach(r => {
      const id = String(r[0] || '').trim(), sid = String(r[7] || '').trim();
      const given = r[1] instanceof Date ? _ptsDay_(r[1]) : String(r[1] || '').slice(0, 10);
      if (!id || !active[sid] || !given) return;
      if (String(r[8] || '').toUpperCase() === 'TRUE') return;          // 주간평가 제외
      if (String(r[6] || '').trim() === '완료') return;
      const gT = _ptsParseTime_(given + ' 00:00:00');
      if (!gT || nowT - gT.getTime() <= POINT_LATE_GRACE_DAYS * 86400000) return;
      const i = lateIdx[id];
      if (i != null && _npStr_(aRows[i][5]) === today) return;            // 오늘 이미 차감
      if (i != null) { aRows[i][3] = _npNum_(aRows[i][3]) - 1; aRows[i][4] = _nowIso(); aRows[i][5] = today; aUpd.push(i); }
      else { aNew.push([id, sid, '지연', -1, _nowIso(), today]); lateIdx[id] = -1; }
      items.push({ sid: sid, cat: '지연', delta: -1, counts: { n: 1 } });
    });
  }
  aUpd.forEach(i => aSh.getRange(i + 2, 1, 1, 6).setNumberFormat('@').setValues([aRows[i].map(_npCell_)]));
  if (aNew.length) _npAppend_(aSh, aNew);
  _ptsWriteLedger_(_ptsMerge_(items), members);

  // 2) 30일 지난 문제 기록 정리 (시트가 커지지 않게)
  try {
    const qSh = _ptsSheet_(PTS_Q_SHEET, ['학생ID', 'QID', '첫시도시각', '인정점수', '인정시각']);
    const qRows = _npRows_(qSh, 5);
    const cut = Date.now() - (POINT_DEDUP_DAYS + 1) * 86400000;
    const keep = qRows.filter(r => { const t = _ptsParseTime_(_npStr_(r[2])); return t && t.getTime() >= cut; });
    if (keep.length < qRows.length) {
      _withLock_(() => {
        qSh.getRange(2, 1, qRows.length, 5).clearContent();
        if (keep.length) qSh.getRange(2, 1, keep.length, 5).setNumberFormat('@').setValues(keep.map(r => r.map(_npCell_)));
      });
    }
  } catch (e) { console.error('pts prune', e); }

  // 3) 월요일: 지난주 자동 적립 요약 알림
  if (Number(Utilities.formatDate(new Date(), _ptsTz_(), 'u')) === 1) {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty('PTS_WEEKNOTE_' + today)) return;
    props.setProperty('PTS_WEEKNOTE_' + today, '1');
    const lastStart = _ptsDay_(new Date(Date.now() - 7 * 86400000));
    const sum = {};
    _npRows_(_npSheet_(NP_POINT_SHEET, NP_POINT_HEADERS), NP_POINT_HEADERS.length).forEach(r => {
      const ref = _npStr_(r[10]).split('|');
      if (ref[0] !== 'AUTO' || ref[1] < lastStart || ref[1] >= today || _npStr_(r[11]) === 'Y') return;
      const sid = _npStr_(r[2]);
      const s = sum[sid] = sum[sid] || { plus: 0, weekly: 0, minus: 0 };
      const v = _npNum_(r[4]);
      if (ref[2] === '주간평가') s.weekly += v; else if (v < 0) s.minus += v; else s.plus += v;
    });
    const actor = { id: 'system', name: '자동' };
    const notes = Object.keys(sum).filter(sid => active[sid]).map(sid => {
      const s = sum[sid];
      const body = '온라인 학습 적립: +' + s.plus + 'pt (한도 ' + POINT_WEEKLY_CAP + 'pt)'
        + (s.weekly ? '\n주간평가: +' + s.weekly + 'pt' : '') + (s.minus ? '\n차감: ' + s.minus + 'pt' : '')
        + '\n합계: ' + _fmtPt_(s.plus + s.weekly + s.minus) + '\n이번 주 한도가 새로 시작됐어요. 화이팅!';
      return _personalNoticeRow_(actor, sid, '지난주 포인트 요약', body);
    });
    if (notes.length) _withLock_(() => _npAppend_(_npSheet_(NP_NOTICE_SHEET, NP_NOTICE_HEADERS), notes));
  }
}

/* ---------- 학생 화면용: 이번 주 받은 양 ---------- */
function _ptsWeekInfo_(studentId) {
  const sum = _ptsSummary_();
  return { on: POINT_AUTO_ON, earned: sum.earned[studentId] || 0, cap: POINT_WEEKLY_CAP, weekly: sum.weekly[studentId] || 0, weekStart: sum.week };
}

/* ---------- 관리자: 서술형 등으로 끝내 완료가 안 되는 과제를 '완료' 처리 ---------- */
function adminCompleteAssignments(ids) {
  _guardDirect_();   // 관리자 인증은 doPost(ADMIN_API_)에서 확인
  const want = new Set((Array.isArray(ids) ? ids : []).map(s => String(s || '').trim()).filter(Boolean));
  if (!want.size) throw new Error('완료 처리할 과제를 고르십시오.');
  const done = [];
  _withLock_(() => {
    const sh = _assignmentSheet_();
    const last = sh.getLastRow();
    if (last < 2) return;
    const rows = sh.getRange(2, 1, last - 1, 12).getValues();
    rows.forEach((r, i) => {
      const id = String(r[0] || '').trim();
      if (!want.has(id)) return;
      if (String(r[6] || '').trim() !== '완료') sh.getRange(i + 2, 7).setValue('완료');
      sh.getRange(i + 2, 12).setValue('Y');   // 선생님 완료 표시(다시 제출해도 '미완료'로 돌아가지 않음)
      done.push({ id: id, sid: String(r[7] || '').trim(), total: parseInt(r[4], 10) || 0, weekly: String(r[8] || '').toUpperCase() === 'TRUE' });
    });
  });
  done.forEach(a => _ptsEnqueue_(a.sid, 'asg_done', { asg: a.id, total: a.total, weekly: a.weekly, manual: true }));
  try { pointsProcessQueue(); } catch (e) { console.error(e); }
  return { ok: true, count: done.length, ids: done.map(a => a.id) };
}

/* ---------- 처음 한 번: 예약 실행 켜기 (Apps Script 편집기에서 pointsSetup 실행) ---------- */
function pointsSetup() {
  ScriptApp.getProjectTriggers().forEach(t => {
    const f = t.getHandlerFunction();
    if (f === 'pointsProcessQueue' || f === 'pointsDaily') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('pointsProcessQueue').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('pointsDaily').timeBased().atHour(0).nearMinute(5).everyDays(1).inTimezone(_ptsTz_()).create();
  return '예약 실행을 켰습니다: 10분마다 포인트 처리, 매일 0시대 지연 차감·주간 요약';
}

/* ===================== [휴대폰 알림(푸시)] Firebase(FCM)로 보내기 =====================
 * 처음 한 번 설정: Apps Script 편집기 → ⚙️ 프로젝트 설정 → 스크립트 속성에 세 가지를 넣습니다.
 *   FCM_WEB_CONFIG      : Firebase 웹 앱 설정(firebaseConfig = { ... } 의 중괄호 부분을 그대로 붙여 넣기). 공개되어도 되는 값.
 *   FCM_VAPID_KEY       : Firebase → 클라우드 메시징 → 웹 푸시 인증서의 '키 쌍' 값. 공개되어도 되는 값.
 *   FCM_SERVICE_ACCOUNT : 서비스 계정 비공개 키 JSON 파일 내용 전체. ⚠️ 비밀! 저장소·채팅에 올리지 마세요.
 * 셋 중 하나라도 없으면 푸시는 꺼진 상태로 동작합니다(학생 화면에 '알림 켜기'도 안 보임).
 * 설정 뒤 편집기에서 pushCheck 를 한 번 실행하면 설정이 맞는지 알려 줍니다.
 *
 * 보내는 것: ① 과제 배부(주간평가 제외) ② '알림' 시트에 새로 적히는 모든 줄(공지·개인 메시지·포인트 적립/차감/취소·
 *            교환권 승인/반려·주간 한도 달성 등). 요청이 끝날 때 한꺼번에 보내므로 거의 바로 도착합니다.
 * 조용한 시간: 밤 11시 ~ 아침 7시에는 자동 알림(과제·포인트)을 휴대폰으로 보내지 않습니다(앱 안 종 아이콘에는 그대로 보임).
 *            선생님이 직접 보낸 공지·개인 메시지는 시간과 관계없이 보냅니다.
 * 기기 목록: '푸시구독' 시트(기록부). 학생이 로그인 유지 상태로 앱을 쓰면 하루 한 번 '마지막확인'이 갱신되고,
 *            8일 넘게 확인이 없는 기기(로그인 만료)에는 보내지 않습니다. 없어진 기기는 보낼 때 자동으로 지웁니다.
 */
const PUSH_SUB_SHEET = '푸시구독';
const PUSH_SUB_HEADERS = ['토큰', '학생ID', '기기', '등록시각', '마지막확인'];
const PUSH_QUIET_FROM = 23, PUSH_QUIET_TO = 7;   // 이 시간대(시)에는 자동 알림을 보내지 않음
const PUSH_ALIVE_DAYS = 8;                         // 이 기간 동안 확인이 없는 기기는 보내지 않음
const PUSH_MAX_DEVICES = 5;                        // 학생 한 명당 기기 수
let _PUSH_Q_ = [];   // 이번 요청에서 보낼 알림 { ids:[학생ID], title, body, go, force }

function _pushProp_(key) { try { return String(PropertiesService.getScriptProperties().getProperty(key) || '').trim(); } catch (e) { return ''; } }
// 웹 설정은 JSON이 아니어도(콘솔에서 복사한 { apiKey: "..." } 모양) 읽습니다.
function _pushWebConfig_() {
  const raw = _pushProp_('FCM_WEB_CONFIG'), vapid = _pushProp_('FCM_VAPID_KEY');
  if (!raw || !vapid) return null;
  const c = {};
  try { Object.assign(c, JSON.parse(raw)); } catch (e) {
    const re = /["']?(\w+)["']?\s*:\s*["']([^"']*)["']/g; let m;
    while ((m = re.exec(raw))) c[m[1]] = m[2];
  }
  if (!c.apiKey || !c.projectId || !c.messagingSenderId || !c.appId) return null;
  return { apiKey: c.apiKey, authDomain: c.authDomain || '', projectId: c.projectId, messagingSenderId: c.messagingSenderId, appId: c.appId, vapidKey: vapid };
}
function _pushSA_() {
  try {
    const s = JSON.parse(_pushProp_('FCM_SERVICE_ACCOUNT') || 'null');
    if (!s || !s.client_email || !s.private_key || !s.project_id) return null;
    s.private_key = String(s.private_key).replace(/\\n/g, '\n');
    return s;
  } catch (e) { return null; }
}

// [화면] 푸시 설정값(공개값만). 설정 전이면 null → 화면은 '알림 켜기'를 숨깁니다.
function getPushConfig() {
  const c = _pushWebConfig_();
  return (c && _pushSA_()) ? c : null;
}

// [학생] 이 기기를 알림 받을 기기로 등록(이미 있으면 '마지막확인'만 갱신). 같은 기기를 다른 학생이 쓰면 그 학생으로 바뀝니다.
function pushRegister(user, token, device) {
  const sid = _npUserId_(user), tok = String(token || '').trim();
  if (!sid || !tok || tok.length > 1000 || /\s/.test(tok)) throw new Error('알림 등록 정보가 올바르지 않습니다.');
  const dev = String(device || '').trim().slice(0, 40);
  return _withLock_(() => {
    const sh = _npSheet_(PUSH_SUB_SHEET, PUSH_SUB_HEADERS);
    const rows = _npRows_(sh, PUSH_SUB_HEADERS.length), now = _nowIso();
    const i = rows.findIndex(r => _npStr_(r[0]) === tok);
    if (i >= 0) {
      sh.getRange(i + 2, 2, 1, 4).setNumberFormat('@').setValues([[sid, _npCell_(dev), _npStr_(rows[i][1]) === sid ? _npStr_(rows[i][3]) : now, now]]);
    } else {
      _npAppend_(sh, [[tok, sid, dev, now, now]]);
      rows.push([tok, sid, dev, now, now]);
    }
    // 한 학생의 기기가 너무 많으면 오래 확인 안 된 것부터 지웁니다.
    const mine = rows.map((r, k) => ({ k: k, t: _npStr_(r[4]) })).filter(x => _npStr_(rows[x.k][1]) === sid && _npStr_(rows[x.k][0]) !== tok);
    if (mine.length >= PUSH_MAX_DEVICES) {
      mine.sort((a, b) => a.t < b.t ? -1 : 1).slice(0, mine.length - PUSH_MAX_DEVICES + 1)
        .map(x => x.k).sort((a, b) => b - a).forEach(k => sh.deleteRow(k + 2));
    }
    return { ok: true };
  }, 10000);
}

// [학생] 로그아웃할 때 이 기기 등록을 지웁니다.
function pushUnregister(user, token) {
  const sid = _npUserId_(user), tok = String(token || '').trim();
  if (!sid || !tok) return { ok: true };
  return _withLock_(() => {
    const sh = _logSS().getSheetByName(PUSH_SUB_SHEET);
    if (!sh) return { ok: true };
    const rows = _npRows_(sh, 2);
    for (let k = rows.length - 1; k >= 0; k--) {
      if (_npStr_(rows[k][0]) === tok && _npStr_(rows[k][1]) === sid) sh.deleteRow(k + 2);
    }
    return { ok: true };
  }, 10000);
}

/* ---------- 보낼 알림 모으기 ---------- */
function _pushQueue_(ids, title, body, go, force) {
  ids = (ids || []).map(x => String(x || '').trim()).filter(Boolean);
  if (!ids.length || !title) return;
  _PUSH_Q_.push({ ids: ids, title: String(title).slice(0, 80), body: String(body || '').slice(0, 180), go: go || '', force: !!force });
}
function _pushAssignment_(ids, title, count) {
  try { _pushQueue_(ids, '📁 새 과제가 나왔어요', String(title || '과제') + (count ? ' · ' + count + '문항' : ''), 'assignment', false); } catch (e) {}
}
// '알림' 시트에 적는 줄 → 받을 학생을 찾아 대기열에 넣습니다.
function _pushFromNoticeRows_(sh, rows) {
  try {
    if (sh.getName() !== NP_NOTICE_SHEET) return;
    let members = null;
    rows.forEach(r => {
      const n = _noticeObj_(r);
      if (n.status === '삭제') return;
      // 포인트 알림(적립·차감·정정·한도 등)은 휴대폰으로 보내지 않습니다(앱 안 종 아이콘에는 그대로 나옴).
      // 교환권 승인·반려만 보냅니다.
      if (n.kind === '포인트' && !/^교환/.test(n.title)) return;
      let ids;
      if (n.targetType === '지정') ids = n.targetIds.split(',');
      else {
        members = members || _npMembers_().list;
        ids = _noticeTargets_(n, members).map(s => s.id);
      }
      const teacher = n.kind === '공지' || n.kind === '개인';
      const icon = n.kind === '포인트' ? '⭐ ' : n.kind === '개인' ? '✉️ ' : n.important ? '📌 ' : '📢 ';
      _pushQueue_(ids, icon + n.title, n.body.replace(/\s*\n\s*/g, ' · '), n.kind === '포인트' ? 'points' : 'notices', teacher);
    });
  } catch (e) { console.error('push queue', e); }
}

/* ---------- 보내기 ---------- */
function _pushFlush_() {
  const q = _PUSH_Q_;
  _PUSH_Q_ = [];
  if (!q.length) return;
  try {
    const sa = _pushSA_();
    if (!sa) return;
    const tz = Session.getScriptTimeZone();
    const hour = Number(Utilities.formatDate(new Date(), tz, 'H'));
    const quiet = hour >= PUSH_QUIET_FROM || hour < PUSH_QUIET_TO;
    const list = q.filter(m => m.force || !quiet);
    if (!list.length) return;
    const sh = _logSS().getSheetByName(PUSH_SUB_SHEET);
    if (!sh) return;
    const alive = Utilities.formatDate(new Date(Date.now() - PUSH_ALIVE_DAYS * 86400000), tz, 'yyyy-MM-dd HH:mm:ss');
    const subs = {};
    _npRows_(sh, PUSH_SUB_HEADERS.length).forEach(r => {
      const t = _npStr_(r[0]), s = _npStr_(r[1]);
      if (t && s && _npStr_(r[4]) >= alive) (subs[s] = subs[s] || []).push(t);
    });
    const url = 'https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(sa.project_id) + '/messages:send';
    const reqs = [], toks = [];
    let access = null;
    list.forEach(m => {
      const seen = {};
      m.ids.forEach(sid => (subs[sid] || []).forEach(t => {
        if (seen[t]) return;
        seen[t] = 1;
        access = access || _pushAccessToken_(sa);
        reqs.push({
          url: url, method: 'post', contentType: 'application/json', muteHttpExceptions: true,
          headers: { Authorization: 'Bearer ' + access },
          // 화면 쪽 sw.js가 data를 읽어 알림을 띄웁니다(제목·내용·누르면 열 화면)
          payload: JSON.stringify({ message: { token: t,
            data: { title: m.title, body: m.body, go: m.go, tag: 'k2-' + (m.go || 'n') },
            webpush: { headers: { Urgency: 'high', TTL: '86400' } } } })
        });
        toks.push(t);
      }));
    });
    if (!reqs.length) return;
    const dead = {};
    let lastErr = '', okCount = 0;
    for (let i = 0; i < reqs.length; i += 100) {
      UrlFetchApp.fetchAll(reqs.slice(i, i + 100)).forEach((res, j) => {
        const code = res.getResponseCode();
        if (code < 300) { okCount++; return; }
        const text = res.getContentText() || '';
        // 앱을 지웠거나 알림을 끈 기기: 목록에서 지움
        if (code === 404 || /UNREGISTERED|registration token/i.test(text)) dead[toks[i + j]] = 1;
        else lastErr = code + ' ' + text.slice(0, 200);
      });
    }
    try {
      const props = PropertiesService.getScriptProperties();
      // 성공하면 예전 오류는 지우고 마지막 성공 시각을 남깁니다(pushCheck에서 지금 상태를 정확히 보도록)
      if (okCount) { props.setProperty('PUSH_LAST_OK', _nowIso() + ' · ' + okCount + '대'); if (!lastErr) props.deleteProperty('PUSH_LAST_ERROR'); }
      if (lastErr) { console.error('push send', lastErr); props.setProperty('PUSH_LAST_ERROR', _nowIso() + ' ' + lastErr); }
    } catch (e) {}
    if (Object.keys(dead).length) {
      _withLock_(() => {
        const rows = _npRows_(sh, 1);
        for (let k = rows.length - 1; k >= 0; k--) if (dead[_npStr_(rows[k][0])]) sh.deleteRow(k + 2);
      }, 10000);
    }
  } catch (e) {
    console.error('push', e);
    try { PropertiesService.getScriptProperties().setProperty('PUSH_LAST_ERROR', _nowIso() + ' ' + String(e && e.message || e).slice(0, 300)); } catch (e2) {}
  }
}

// 서비스 계정으로 FCM 보내기 권한(1시간짜리)을 받습니다. 50분 동안 기억합니다.
function _pushAccessToken_(sa) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('PUSH_AT');
  if (hit) return hit;
  const now = Math.floor(Date.now() / 1000);
  const b64 = v => Utilities.base64EncodeWebSafe(v).replace(/=+$/, '');
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = b64(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key));
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }
  });
  let j = {};
  try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  if (!j.access_token) throw new Error('푸시 인증 실패(서비스 계정 키 확인): ' + String(res.getContentText() || '').slice(0, 200));
  cache.put('PUSH_AT', j.access_token, 3000);
  return j.access_token;
}

// [편집기에서 실행] 푸시 설정 점검. 결과를 실행 로그에 보여 줍니다.
function pushCheck() {
  const out = [];
  const web = _pushWebConfig_(), sa = _pushSA_();
  out.push('FCM_WEB_CONFIG + FCM_VAPID_KEY: ' + (web ? '✅ (' + web.projectId + ')' : '❌ 없음 또는 형식 오류'));
  out.push('FCM_SERVICE_ACCOUNT: ' + (sa ? '✅ (' + sa.client_email + ')' : '❌ 없음 또는 형식 오류'));
  if (web && sa && web.projectId !== sa.project_id) out.push('⚠️ 두 설정의 프로젝트가 다릅니다: ' + web.projectId + ' / ' + sa.project_id);
  if (sa) {
    try { CacheService.getScriptCache().remove('PUSH_AT'); _pushAccessToken_(sa); out.push('구글 인증: ✅'); }
    catch (e) { out.push('구글 인증: ❌ ' + e.message); }
  }
  const sh = _logSS().getSheetByName(PUSH_SUB_SHEET);
  out.push('등록된 기기: ' + (sh ? Math.max(0, sh.getLastRow() - 1) : 0) + '대');
  const okAt = _pushProp_('PUSH_LAST_OK');
  out.push('마지막 보내기 성공: ' + (okAt || '아직 없음'));
  const err = _pushProp_('PUSH_LAST_ERROR');
  if (err) out.push('마지막 보내기 오류: ' + err);
  const msg = out.join('\n');
  console.log(msg);
  return msg;
}


/* ===================== [속도] Firestore 읽기용 복사본 (1단계: 과제 OMR) =====================
 * 원본은 언제나 구글 시트입니다. 학생 화면이 자주 '읽는' 것만 Firestore에 복사해 두고, 화면은 그것을 바로 읽습니다.
 *   k2s/{학생키}/omr/{과제ID}  = { j: {qs, history} JSON, h: 내용 표식(MD5), t: 쓴 시각 }
 * 쓰는 때: 과제 배부(빈 답안지 미리), 화면이 OMR을 다시 받았는데 복사본과 다를 때. 답안을 내면 그 과제 복사본을 지움.
 * 학생은 getFsToken으로 '자기 학생키만 읽을 수 있는' 1시간짜리 표를 받습니다(Firebase 사용자 지정 토큰).
 * 처음 한 번:
 *   1) Firebase 콘솔 → Firestore Database 만들기(위치 asia-northeast3 서울) → 규칙 탭에 저장소의 firestore.rules 내용 붙여 넣기
 *   2) Firebase 콘솔 → Authentication → 시작하기 (로그인 방법은 켜지 않아도 됨)
 *   3) 스크립트 속성 FS_ON = 1  (푸시용 FCM_SERVICE_ACCOUNT · FCM_WEB_CONFIG를 함께 씁니다)
 *   4) 편집기에서 fsCheck 실행 → 모두 ✅ 인지 확인
 * FS_ON을 지우거나 0으로 바꾸면 바로 예전 방식(Apps Script)으로만 동작합니다.
 */
function _fsOn_() { return _pushProp_('FS_ON') === '1' && !!_pushSA_(); }
function _fsMd5_(str) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(str), Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
// 학생 ID → 문서 경로에 쓸 수 있는 키 (영문·숫자는 그대로, 그 밖은 MD5)
function _fsSidKey_(id) {
  const s = String(id || '').trim().toLowerCase();
  return /^[a-z0-9_-]{1,60}$/.test(s) ? s : 'h' + _fsMd5_(s);
}
function _fsErr_(e) {
  try { PropertiesService.getScriptProperties().setProperty('FS_LAST_ERROR', _nowIso() + ' ' + String(e && e.message || e).slice(0, 300)); } catch (er) {}
}
// 서비스 계정으로 Firestore 쓰기 권한(1시간짜리)을 받습니다. 50분 동안 기억합니다.
function _fsAccessToken_(sa) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('FS_AT');
  if (hit) return hit;
  const now = Math.floor(Date.now() / 1000);
  const b64 = v => Utilities.base64EncodeWebSafe(v).replace(/=+$/, '');
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = b64(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key));
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }
  });
  let j = {};
  try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  if (!j.access_token) throw new Error('Firestore 인증 실패: ' + String(res.getContentText() || '').slice(0, 200));
  cache.put('FS_AT', j.access_token, 3000);
  return j.access_token;
}
function _fsBase_(sa) { return 'projects/' + sa.project_id + '/databases/(default)/documents'; }
function _fsCommit_(writes) {
  if (!writes || !writes.length) return;
  const sa = _pushSA_();
  if (!sa) return;
  for (let i = 0; i < writes.length; i += 400) {
    const res = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + _fsBase_(sa) + ':commit', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + _fsAccessToken_(sa) },
      payload: JSON.stringify({ writes: writes.slice(i, i + 400) })
    });
    if (res.getResponseCode() >= 300) throw new Error('Firestore 쓰기 실패 ' + res.getResponseCode() + ': ' + String(res.getContentText() || '').slice(0, 200));
  }
}
function _fsOmrName_(sa, sid, aid) {
  const a = String(aid || '').trim();
  if (!sid || !/^[A-Za-z0-9_-]{1,128}$/.test(a)) return '';
  return _fsBase_(sa) + '/k2s/' + _fsSidKey_(sid) + '/omr/' + a;
}
// 쓰기 묶음 하나를 만들어 돌려줍니다: { h, w } (너무 크거나 경로가 이상하면 null)
function _fsOmrWrite_(sid, aid, data) {
  const sa = _pushSA_();
  const name = sa ? _fsOmrName_(sa, sid, aid) : '';
  if (!name) return null;
  const json = JSON.stringify({ qs: data.qs, history: data.history });
  if (json.length > 900000) return null;
  const h = _fsMd5_(json);
  return { h: h, w: { update: { name: name, fields: { j: { stringValue: json }, h: { stringValue: h }, t: { integerValue: String(Date.now()) } } } } };
}
// 과제를 배부할 때 빈 답안지 OMR을 미리 써 둡니다. (실패해도 배부는 그대로 진행)
function _fsPrewriteOMR_(pairs, qids) {
  try {
    if (!_fsOn_() || !pairs || !pairs.length || !Array.isArray(qids) || !qids.length) return;
    const t = Date.now();
    const data = { qs: getQuestionsByQids(qids, true), history: _emptyHistory_(qids) };
    if (data.qs.length !== qids.length) return;
    _fsCommit_(pairs.map(p => _fsOmrWrite_(p.sid, p.aid, data)).filter(Boolean).map(x => x.w));
    _perfLog_('fs:prewrite', Date.now() - t, true);
  } catch (e) { _fsErr_(e); }
}
/* ---------- [Firestore 2단계] 문항 복사본 ----------
 * 문서: qb/{시트이름 UTF-8 16진수} = { j: {열번호: 전체 문항} JSON, v: 복사본 버전, t: 쓴 시각, n: 시트 이름 }
 *       너무 크면(900KB 넘음) { big: true } 만 → 화면은 그 시트를 늘 서버로 받습니다.
 *       qb/_ver = { v } : [문제 목록 인덱스 갱신]을 누르면 바뀜 → 그 전에 쓴 복사본은 모두 '오래됨'.
 * 쓰는 때: 사이트 문제은행에서 저장·순서 바꾸기·옮기기(_qbSyncIndex_) / 화면이 없거나 오래됐다고 알릴 때(fillQuestionCopies).
 * 화면은 쓴 지 6시간 넘은 복사본도 오래된 것으로 봅니다(구글 시트에서 직접 고친 내용이 늦어도 반나절 안에 반영).
 */
function _fsQbVer_() { return _pushProp_('FS_QB_VER') || ''; }
function _fsQbBumpVer_() {
  try {
    if (!_fsOn_()) return;
    const v = String(Date.now());
    PropertiesService.getScriptProperties().setProperty('FS_QB_VER', v);
    _fsCommit_([{ update: { name: _fsBase_(_pushSA_()) + '/qb/_ver', fields: { v: { stringValue: v } } } }]);
  } catch (e) { _fsErr_(e); }
}
function _fsQbKey_(name) {
  return Utilities.newBlob('').setDataFromString(String(name), 'UTF-8').getBytes().map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
// 시트들의 문항 복사본을 씁니다. (분류 시트·양식·인덱스는 건너뜀, 실패해도 조용히)
function _fsQbWriteSheets_(sheets) {
  try {
    if (!_fsOn_() || !sheets || !sheets.length) return;
    const sa = _pushSA_(), v = _fsQbVer_(), t0 = Date.now();
    const writes = [];
    sheets.forEach(sh => {
      const name = sh.getName();
      if (['양식', 'MasterIndex'].includes(name) || _qbIsStaging_(name)) return;
      const lastCol = sh.getLastColumn();
      const vals = lastCol > 1 ? sh.getRange(1, 1, QB_ROWS, lastCol).getValues() : [];
      const cols = {};
      for (let c = 1; c < lastCol; c++) {
        const data = vals.map(row => row[c]);
        if (!_S(data[1]).trim() && !_S(data[5]).trim() && !_S(data[0]).trim()) continue;   // 빈 열
        cols[c] = _qFull_(name + '!' + c, data);
      }
      const json = JSON.stringify(cols);
      const fields = { v: { stringValue: v }, t: { integerValue: String(Date.now()) }, n: { stringValue: name } };
      if (json.length > 900000) fields.big = { booleanValue: true };
      else fields.j = { stringValue: json };
      writes.push({ update: { name: _fsBase_(sa) + '/qb/' + _fsQbKey_(name), fields: fields } });
    });
    _fsCommit_(writes);
    _perfLog_('fs:qb-write', Date.now() - t0, true);
  } catch (e) { _fsErr_(e); }
}
// 화면이 알린 시트들(요청한 문항의 시트, 최대 5개)을 새로 씁니다. 같은 시트는 10분에 한 번만.
function _fsQbFill_(qids) {
  try {
    if (!_fsOn_()) return;
    const names = [...new Set(qids.map(q => { const m = String(q).match(/^(.+)!([0-9]+)$/); return m ? m[1] : ''; }).filter(Boolean))].slice(0, 5);
    const cache = CacheService.getScriptCache(), ss = _contentsSS(), todo = [];
    names.forEach(n => {
      const k = 'FSQB_FILL_' + _fsMd5_(n);
      if (cache.get(k)) return;
      const sh = ss.getSheetByName(n);
      if (!sh) return;
      cache.put(k, '1', 600);
      todo.push(sh);
    });
    if (todo.length) _fsQbWriteSheets_(todo);
  } catch (e) { _fsErr_(e); }
}
function _fsDeleteOMR_(sid, aid) {
  try {
    if (!_fsOn_()) return;
    const sa = _pushSA_(), name = _fsOmrName_(sa, sid, aid);
    if (name) _fsCommit_([{ delete: name }]);
  } catch (e) { _fsErr_(e); }
}

// [학생] Firestore 읽기 표 받기. 꺼져 있으면 null → 화면은 예전 방식만 씁니다.
function getFsToken(user) {
  if (!user || !user.id || !_fsOn_()) return null;
  const sa = _pushSA_(), web = _pushWebConfig_();
  if (!sa || !web || !web.apiKey) return null;
  const sid = _fsSidKey_(user.id);
  return { token: _fsCustomToken_(sa, 'k2_' + sid, { sid: sid }), sid: sid, apiKey: web.apiKey, projectId: sa.project_id };
}
// [관리자] Firestore 읽기 표 받기: 문제은행 문항 복사본(qb/…)만 읽을 수 있습니다(adm 표시, 학생키 없음 → k2s/… 는 못 읽음).
// 과제출제·배부기록이 문항 본문(쪽 미리보기·인쇄·문항 보기)을 복사본에서 먼저 읽는 데 씁니다.
function getFsTokenAdmin() {
  _guardDirect_();
  if (!_REQ_MGR_ || !_REQ_MGR_.id || !_fsOn_()) return null;
  const sa = _pushSA_(), web = _pushWebConfig_();
  if (!sa || !web || !web.apiKey) return null;
  return { token: _fsCustomToken_(sa, 'k2a_' + _fsSidKey_(_REQ_MGR_.id), { adm: true }), apiKey: web.apiKey, projectId: sa.project_id };
}
// Firebase 사용자 지정 토큰(1시간). 화면이 이것을 Firebase 표로 바꿔 씁니다.
function _fsCustomToken_(sa, uid, claims) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = v => Utilities.base64EncodeWebSafe(v).replace(/=+$/, '');
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64(JSON.stringify({ iss: sa.client_email, sub: sa.client_email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now, exp: now + 3600, uid: uid, claims: claims }));
  const sig = b64(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key));
  return head + '.' + claim + '.' + sig;
}

// [편집기에서 실행] Firestore 설정 점검. 결과를 실행 로그에 보여 줍니다.
function fsCheck() {
  const out = [];
  const sa = _pushSA_(), web = _pushWebConfig_();
  out.push('FS_ON: ' + (_pushProp_('FS_ON') === '1' ? '✅ 켜짐' : '❌ 꺼짐 (스크립트 속성 FS_ON = 1)'));
  out.push('서비스 계정: ' + (sa ? '✅ (' + sa.project_id + ')' : '❌ FCM_SERVICE_ACCOUNT 없음'));
  out.push('웹 설정(apiKey): ' + (web && web.apiKey ? '✅' : '❌ FCM_WEB_CONFIG 없음'));
  if (sa) {
    const name = _fsBase_(sa) + '/k2s/_check/omr/test';
    try {
      CacheService.getScriptCache().remove('FS_AT');
      const at = _fsAccessToken_(sa);
      _fsCommit_([{ update: { name: name, fields: { t: { integerValue: String(Date.now()) } } } }]);
      const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + name, { headers: { Authorization: 'Bearer ' + at }, muteHttpExceptions: true });
      out.push('Firestore 쓰기·읽기: ' + (r.getResponseCode() === 200 ? '✅' : '❌ ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)));
      _fsCommit_([{ delete: name }]);
    } catch (e) { out.push('Firestore 쓰기·읽기: ❌ ' + e.message + '  (Firestore Database를 만들었는지 확인)'); }
  }
  if (sa && web && web.apiKey) {
    try {
      const prev = _pushProp_('FS_ON');
      const tok = (prev === '1') ? getFsToken({ id: '_check' }) : null;
      if (!tok) out.push('학생 로그인 표: (FS_ON을 켠 뒤 다시 실행하면 확인합니다)');
      else {
        const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=' + encodeURIComponent(web.apiKey), {
          method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify({ token: tok.token, returnSecureToken: true }) });
        out.push('학생 로그인 표: ' + (r.getResponseCode() === 200 ? '✅' : '❌ ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200) + '  (Authentication → 시작하기를 눌렀는지 확인)'));
      }
    } catch (e) { out.push('학생 로그인 표: ❌ ' + e.message); }
  }
  const err = _pushProp_('FS_LAST_ERROR');
  if (err) out.push('마지막 Firestore 오류: ' + err);
  const msg = out.join('\n');
  console.log(msg);
  return msg;
}


/* ===================== [등원 전 과제 알림] =====================
 * 출석부(고등영어출석부)에서 내보낸 '출석부_데이터.json'의 학생별 요일·등원 시각을 '등원시간' 시트에 저장합니다.
 * 15분마다(remindTick) 오늘 등원하는 학생 중, 등원 1시간 전이 된 학생에게
 * 최근 30일 안에 배부한 안 한 과제(상태 '미완료', 주간평가 제외)가 있으면 휴대폰 알림을 한 번 보냅니다.
 * 처음 한 번: 사이트 설정 창에서 시간표를 올리면 예약 실행이 자동으로 켜집니다.
 *   (안 켜지면 Apps Script 편집기에서 remindSetup 실행)
 */
const REMIND_SHEET = '등원시간';
const REMIND_HEADERS = ['학생ID', '이름', '시간표(JSON)', '갱신시각'];
const REMIND_BEFORE_MIN = 60;    // 등원 몇 분 전에 보낼지
const REMIND_WINDOW_MIN = 30;    // 이 시간 안에 한 번(15분마다 확인하므로 여유)
const REMIND_RECENT_DAYS = 30;   // 최근 며칠 안에 배부한 과제만 셈(오래 밀린 과제는 알림에서 뺌)
const REMIND_DOWS = ['월', '화', '수', '목', '금', '토', '일'];   // 출석부 요일 번호(0=월)

function _remindSheet_() { return _npSheet_(REMIND_SHEET, REMIND_HEADERS); }
function _remindMin_(hm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
// 시간표 정리: {"0":{"in":"16:30","out":"18:30"}, ...} → 같은 모양, 잘못된 칸은 버림
function _remindCleanSched_(sc) {
  const out = {};
  if (!sc || typeof sc !== 'object') return out;
  Object.keys(sc).forEach(k => {
    const d = Number(k), v = sc[k] || {};
    if (!(d >= 0 && d <= 6) || _remindMin_(v.in) == null) return;
    out[d] = { in: String(v.in).trim(), out: _remindMin_(v.out) != null ? String(v.out).trim() : '' };
  });
  return out;
}

// 출석부 학생 목록을 받아 이름으로 사이트 학생과 짝지어 저장합니다. list: [{name, sched}]
function adminSaveAttendSchedule(auth, list) {
  _requireManager_(auth);
  if (!Array.isArray(list) || !list.length) throw new Error('출석부 학생 목록이 비어 있습니다.');
  const members = _npMembers_().list.filter(m => m.role !== 'manager');
  const byName = {};
  members.forEach(m => { (byName[m.name] = byName[m.name] || []).push(m); });
  const now = _nowIso();
  const rows = [], unmatched = [], dup = [], noSched = [], seen = {};
  list.forEach(x => {
    const name = String((x && x.name) || '').trim();
    if (!name || seen[name]) return;
    seen[name] = 1;
    const sched = _remindCleanSched_(x.sched);
    if (!Object.keys(sched).length) { noSched.push(name); return; }
    const hit = byName[name] || [];
    if (!hit.length) { unmatched.push(name); return; }
    if (hit.length > 1) { dup.push(name); return; }
    rows.push([hit[0].id, name, JSON.stringify(sched), now]);
  });
  if (!rows.length) throw new Error('사이트 학생과 이름이 맞는 학생이 없습니다. 출석부와 사이트의 학생 이름을 확인해 주십시오.');
  _withLock_(() => {
    const sh = _remindSheet_();
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, REMIND_HEADERS.length).clearContent();
    sh.getRange(2, 1, rows.length, REMIND_HEADERS.length).setNumberFormat('@').setValues(rows);
  });
  let trigger = '';
  try { _remindEnsureTrigger_(); trigger = 'ok'; }
  catch (e) { trigger = '예약 실행을 켜지 못했습니다. Apps Script 편집기에서 remindSetup을 한 번 실행해 주십시오. (' + String(e && e.message || e).slice(0, 120) + ')'; }
  return { saved: rows.length, unmatched: unmatched, dup: dup, noSched: noSched, trigger: trigger };
}

function adminGetAttendSchedule(auth) {
  _requireManager_(auth);
  const sh = _logSS().getSheetByName(REMIND_SHEET);
  const rows = [];
  let updated = '';
  if (sh && sh.getLastRow() > 1) {
    _npRows_(sh, REMIND_HEADERS.length).forEach(r => {
      const id = _npStr_(r[0]);
      if (!id) return;
      let sched = {};
      try { sched = JSON.parse(_npStr_(r[2]) || '{}'); } catch (e) {}
      rows.push({ id: id, name: _npStr_(r[1]), sched: sched });
      if (_npStr_(r[3]) > updated) updated = _npStr_(r[3]);
    });
  }
  let on = false;
  try { on = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'remindTick'); } catch (e) {}
  const props = PropertiesService.getScriptProperties();
  return { rows: rows, updated: updated, on: on, before: REMIND_BEFORE_MIN, last: props.getProperty('REMIND_LAST') || '' };
}

function _remindEnsureTrigger_() {
  const has = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'remindTick');
  if (!has) ScriptApp.newTrigger('remindTick').timeBased().everyMinutes(15).create();
}
// 편집기에서 한 번 실행해도 됩니다.
function remindSetup() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'remindTick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('remindTick').timeBased().everyMinutes(15).create();
  return '등원 전 과제 알림 예약 실행을 켰습니다(15분마다 확인).';
}

// 15분마다: 등원 1시간 전이 된 학생에게 안 한 과제 알림
function remindTick() {
  const sh = _logSS().getSheetByName(REMIND_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const dow = Number(Utilities.formatDate(now, tz, 'u')) - 1;           // 0=월 … 6=일
  const nowMin = Number(Utilities.formatDate(now, tz, 'H')) * 60 + Number(Utilities.formatDate(now, tz, 'm'));
  const props = PropertiesService.getScriptProperties();
  let sent = {};
  try { sent = JSON.parse(props.getProperty('REMIND_SENT') || '{}'); } catch (e) {}
  if (sent.d !== today) sent = { d: today, ids: [] };

  // 지금 보낼 학생: 오늘 수업이 있고, (등원 - 60분) ≤ 지금 < (등원 - 60분 + 30분)
  const active = {};
  _npMembers_().list.forEach(m => { if (m.role === 'student') active[m.id] = m; });   // 휴원 제외
  const due = {};
  _npRows_(sh, REMIND_HEADERS.length).forEach(r => {
    const id = _npStr_(r[0]);
    if (!id || !active[id] || sent.ids.indexOf(id) >= 0) return;
    let sc = {};
    try { sc = JSON.parse(_npStr_(r[2]) || '{}'); } catch (e) { return; }
    const t = sc[dow] && _remindMin_(sc[dow].in);
    if (t == null) return;
    const from = t - REMIND_BEFORE_MIN;
    if (nowMin >= from && nowMin < from + REMIND_WINDOW_MIN) due[id] = sc[dow].in;
  });
  const ids = Object.keys(due);
  if (!ids.length) return;

  // 안 한 과제 모으기 (과제 시트: A ID, B 배부일, D 과제명, G 상태, H 학생ID, I 주간평가)
  const asg = _logSS().getSheetByName('과제');
  const todo = {};
  const since = Utilities.formatDate(new Date(now.getTime() - REMIND_RECENT_DAYS * 86400000), tz, 'yyyy-MM-dd');
  if (asg && asg.getLastRow() > 1) {
    asg.getRange(2, 1, asg.getLastRow() - 1, 9).getValues().forEach(r => {
      const sid = String(r[7] || '').trim();
      if (!due[sid] || String(r[6] || '').trim() !== '미완료') return;
      if (String(r[8] || '').trim().toUpperCase() === 'TRUE') return;   // 주간평가 제외
      const given = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1] || '').trim().slice(0, 10);
      if (!given || given < since) return;                              // 최근 30일 안에 배부한 과제만
      (todo[sid] = todo[sid] || []).push(String(r[3] || '').trim() || '과제');
    });
  }
  let count = 0;
  ids.forEach(sid => {
    sent.ids.push(sid);   // 과제가 없어도 오늘은 다시 확인하지 않음
    const list = todo[sid];
    if (!list || !list.length) return;
    const names = list.slice(0, 2).join(', ') + (list.length > 2 ? ' 외 ' + (list.length - 2) + '개' : '');
    _pushQueue_([sid], '📁 수업 전에 과제를 끝내 주세요', '아직 안 한 과제 ' + list.length + '개: ' + names + ' · 오늘 ' + due[sid] + ' 등원', 'assignment', false);
    count++;
  });
  props.setProperty('REMIND_SENT', JSON.stringify(sent));
  _pushFlush_();
  if (count) props.setProperty('REMIND_LAST', _nowIso() + ' · ' + count + '명');
}
