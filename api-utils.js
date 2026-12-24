/* ===================== 외부 호스팅용 GAS 통신 브릿지 ===================== */
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxT3cLH186aTrATC7ldGeMWqzrx5QlcieOE9YNqGAwebhmczRg-vZQFaxy2i15aiOy7/exec';

// 로그인한 사람(관리자·학생)의 인증 정보 (로그아웃 상태면 null)
function _bridgeAuth() {
  try {
    const u = (typeof CURRENT_USER !== 'undefined') ? CURRENT_USER : null;
    return (u && u.token) ? { id: u.id, token: u.token } : null;
  } catch (e) { return null; }
}
// 서버(Code.gs STUDENT_AUTH_ERR)가 '로그인 만료'로 거절하면 한 번만 로그아웃하고 다시 로그인하게 합니다.
// (PIN 초기화·휴원 처리·예전 방식으로 로그인해 둔 기기)
const K2_AUTH_EXPIRED_MSG = '로그인이 만료되었습니다. 다시 로그인해 주십시오.';
let _k2AuthExpiredAt = 0;
// 만료 안내를 띄운 뒤 잠깐 동안은 다른 알림창·토스트를 띄우지 않습니다.
// (각 화면의 실패 처리가 '오류: 로그인이 만료…'를 또 띄우지 않도록. 실패 처리 자체는 그대로 실행되어
//  답안 저장 대기열 같은 것이 멈춰 있지 않게 합니다)
let _k2MuteAlertsUntil = 0;
function _k2OnAuthExpired() {
  if (Date.now() - _k2AuthExpiredAt < 5000) return;
  _k2AuthExpiredAt = Date.now();
  try { const l = document.getElementById('loadingOverlay'); if (l) l.classList.remove('active'); } catch (e) {}
  try { if (typeof goStart === 'function') goStart(); } catch (e) {}
  try { showCustomAlert(K2_AUTH_EXPIRED_MSG); } catch (e) {}
  _k2MuteAlertsUntil = Date.now() + 3000;
}

// 자동 포인트: 답안 제출·단어 저장·단어 시험 저장이 끝나면 서버에 '포인트 계산'을 한 번 알립니다.
// (기다리지 않고, 몇 초 안의 여러 번은 한 번으로 묶습니다. 못 보내도 서버가 10분마다 처리합니다)
const _PTS_KICK_FUNCS = { logAttempt: 1, addWordToFormAndSheet: 1, setWordsMemorized: 1 };
let _ptsKickTimer = null;
function _ptsKickAfter(func) {
  if (!_PTS_KICK_FUNCS[func]) return;
  clearTimeout(_ptsKickTimer);
  _ptsKickTimer = setTimeout(() => {
    try {
      fetch(GAS_WEB_APP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ func: 'pointsKick', args: [], auth: null }) }).catch(() => {});
    } catch (e) {}
  }, 3000);
}

/* ===================== [속도] 서버 깨워 두기 =====================
 * 구글 서버(Apps Script)는 몇 분 동안 요청이 없으면 잠들고, 잠든 뒤 첫 요청은 3~5초 더 걸립니다.
 * 그래서 아주 가벼운 'ping'을 미리 보내 깨워 둡니다. (데이터를 읽지 않으므로 실시간 수정과 무관)
 *  - 사이트를 열 때(로그인 화면) 바로 한 번 → 로그인 요청이 빨라짐
 *  - 다른 탭에 있다가 돌아왔을 때, 오래 가만히 있다가 다시 만질 때
 *  - 화면을 보고 있고 최근 20분 안에 조작이 있었으면, 4분마다 한 번
 * 서버 요청이 최근 4분 안에 있었다면 보내지 않습니다.
 */
const K2_WARM_GAP = 4 * 60 * 1000;
const K2_WARM_ACTIVE = 20 * 60 * 1000;
let _k2LastGsAt = 0;
let _k2LastActAt = Date.now();
function k2WarmPing(force) {
  if (typeof GAS_WEB_APP_URL === 'undefined' || !window._K2_BRIDGE) return;
  if (!force && Date.now() - _k2LastGsAt < K2_WARM_GAP) return;
  _k2LastGsAt = Date.now();
  try {
    fetch(GAS_WEB_APP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ func: 'ping', args: [], auth: null }) }).catch(() => {});
  } catch (e) {}
}
function _k2SignedIn() { try { return typeof CURRENT_USER !== 'undefined' && !!CURRENT_USER; } catch (e) { return false; } }
(function k2KeepWarm() {
  if (typeof document === 'undefined') return;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) k2WarmPing(false); });
  const onAct = () => {
    const idle = Date.now() - _k2LastActAt;
    _k2LastActAt = Date.now();
    if (idle > K2_WARM_GAP) k2WarmPing(false);
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, onAct, { passive: true, capture: true }));
  setInterval(() => {
    if (document.hidden || !_k2SignedIn()) return;
    if (Date.now() - _k2LastActAt > K2_WARM_ACTIVE) return;   // 오래 자리를 비우면 쉼
    k2WarmPing(false);
  }, 60 * 1000);
})();

/* ===================== [중복 누름 막기] =====================
 * 버튼을 눌러 서버를 부르면, 응답이 올 때까지 그 버튼을 잠시 비활성화합니다(⏳ 표시).
 * - 누른 직후(같은 순간) 시작한 서버 요청에만 걸립니다. 뒤에서 몰래 받는 요청·타이머는 해당 없음.
 * - 이미 저장본을 보여 주고 뒤에서 새로 받는 요청(swrLoad)과 아래 K2_BUSY_SKIP 함수는 막지 않습니다.
 * - 버튼(또는 그 위 요소)에 data-nobusy를 붙이면 빼 줍니다. 화면 코드가 직접 비활성화한 버튼은 건드리지 않습니다.
 */
const K2_BUSY_SKIP = new Set(['ping', 'pointsKick', 'logAttempt', 'markNoticesRead', 'pushRegister', 'pushUnregister', 'getFsToken', 'adminPointsBadge']);
let _k2ClickBtn = null, _k2NoBusy = false;
const _k2BusyCount = new WeakMap();
document.addEventListener('click', e => {
  const b = e.target && e.target.closest ? e.target.closest('button, input[type="button"], input[type="submit"]') : null;
  _k2ClickBtn = (b && !b.disabled && !b.closest('[data-nobusy]')) ? b : null;
  if (_k2ClickBtn) { const cur = _k2ClickBtn; setTimeout(() => { if (_k2ClickBtn === cur) _k2ClickBtn = null; }, 0); }
}, true);
function _k2BusyBegin(func) {
  const b = _k2ClickBtn;
  if (!b || _k2NoBusy || K2_BUSY_SKIP.has(func) || !b.isConnected) return null;
  const n = _k2BusyCount.get(b) || 0;
  if (!n) {
    if (b.disabled) return null;            // 화면 코드가 이미 직접 관리 중
    b.disabled = true;
    b.classList.add('k2-busy');
    b.setAttribute('aria-busy', 'true');
  }
  _k2BusyCount.set(b, n + 1);
  return b;
}
function _k2BusyEnd(b) {
  if (!b) return;
  const n = (_k2BusyCount.get(b) || 1) - 1;
  if (n > 0) { _k2BusyCount.set(b, n); return; }
  _k2BusyCount.delete(b);
  if (b.classList.contains('k2-busy')) { b.disabled = false; b.classList.remove('k2-busy'); b.removeAttribute('aria-busy'); }
}

if (typeof google === 'undefined' || !google.script) {
  window._K2_BRIDGE = true;
  function createGasRunner(successHandler, failureHandler) {
    return new Proxy({}, {
      get: function(target, prop) {
        if (prop === 'withSuccessHandler') {
          return function(fn) { return createGasRunner(fn, failureHandler); };
        }
        if (prop === 'withFailureHandler') {
          return function(fn) { return createGasRunner(successHandler, fn); };
        }
        return function(...args) {
          // 구글 스크립트 doPost로 요청 전송 (CORS 사전 요청 방지를 위해 text/plain 사용)
          _k2LastGsAt = Date.now();
          const busyBtn = _k2BusyBegin(prop);
          let busyDone = false;
          const busyEnd = () => { if (!busyDone) { busyDone = true; _k2BusyEnd(busyBtn); } };
          fetch(GAS_WEB_APP_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ func: prop, args: args, auth: _bridgeAuth() })
          })
          .then(res => res.json())
          .then(res => {
            if (res && res.ok) {
              _ptsKickAfter(prop);
              // 문항이 들어 있는 응답이면 img 폴더의 '문항ID.jpg'를 찾아 box1에 붙인 뒤 넘깁니다.
              attachQuestionImages(res.data).then(() => {
                busyEnd();
                if (typeof successHandler === 'function') successHandler(res.data);
              }, busyEnd);
            } else {
              busyEnd();
              const errMsg = (res && res.error) ? res.error : 'Server Error';
              if (errMsg === K2_AUTH_EXPIRED_MSG && _k2SignedIn()) _k2OnAuthExpired();
              if (typeof failureHandler === 'function') failureHandler(errMsg);
              else console.error('GAS Error:', errMsg);
            }
          })
          .catch(err => {
            busyEnd();
            if (typeof failureHandler === 'function') failureHandler(err);
            else console.error('Fetch Error:', err);
          });
        };
      }
    });
  }

  window.google = {
    script: {
      run: createGasRunner(null, null),
      url: {
        getLocation: function(callback) {
          const params = new URLSearchParams(window.location.search);
          const parameters = {};
          const parameter = {};
          for (const [key, val] of params.entries()) {
            if (!parameters[key]) parameters[key] = [];
            parameters[key].push(val);
            if (parameter[key] === undefined) parameter[key] = val;
          }
          callback({
            href: window.location.href,
            hash: window.location.hash ? window.location.hash.replace(/^#/, '') : '',
            parameter: parameter,
            parameters: parameters
          });
        }
      }
    }
  };
}

/* ===================== 문항 이미지 태그 <image> =====================
 * 문제은행 칸(지문 box1~4, 발문, 선택지, 해설) 어디든 태그를 적으면 그 자리에 사이트 img 폴더의 그림이 들어갑니다.
 *   <image>                → 이 문항 ID와 같은 이름의 jpg (img/문항ID.jpg)
 *                            변형 문항(h1_24_03_21_GC001 등)은 그 파일이 없으면 원본 img/h1_24_03_21.jpg
 *   <image:파일이름>        → img/파일이름.jpg  (예: <image:h1_24_03_21>, <image:map_korea>)
 *   <image:파일이름.png>    → 확장자를 적으면 그 파일 그대로 (jpg·jpeg·png·gif·webp)
 *   <image:h1/24/chart1>     → 폴더 경로를 적으면 그 파일 (img/h1/24/chart1.jpg)
 *   문항 ID로 찾을 때는 학년/연도 세부 폴더(img/h1/24/)를 먼저 보고, 없으면 img 바로 아래를 봅니다.
 *   EBS 등 교재 문항(h3_26_ST_8-4)은 교재 폴더(img/h3/26/ST/)를 가장 먼저 봅니다.
 * 태그를 적지 않은 문항은 아무것도 바뀌지 않습니다. 파일이 없으면 그림 자리는 비어 보입니다.
 */
const QIMG_DIR = 'img/';
const QIMG_FIELDS = ['box1', 'box2', 'box3', 'box4', 'question', 'explanation'];
// 문항 ID를 알 수 있는 곳에서 <image> → <image:문항ID> 로 바꿔 둡니다.
function qimgBind(text, id) {
  if (text == null) return text;
  const s = String(text);
  if (s.indexOf('<') === -1 || !id) return text;
  const safeId = String(id).trim();
  if (!/^[A-Za-z0-9_.\-]+$/.test(safeId)) return text;
  return s.replace(/<image\s*\/?>/gi, '<image:' + safeId + '>');
}
// sanitizeInlineHTML 안에서 이스케이프된 태그를 <img>로 바꿉니다.
// 문항 ID로 찾을 때 순서 (예: h1_24_03_21_GC001)
//   img/h1/24/h1_24_03_21_GC001.jpg → img/h1_24_03_21_GC001.jpg → img/h1/24/h1_24_03_21.jpg → img/h1_24_03_21.jpg
//   (학년/연도 세부 폴더에 넣어도, img 바로 아래에 넣어도 찾습니다)
// 경로나 확장자를 적은 경우(<image:h1/24/표1>, <image:chart.png>)는 그 파일만 씁니다.
function qimgTagHtml(name) {
  const n = String(name || '').trim();
  if (!/^[A-Za-z0-9_.\-\/]+$/.test(n) || n.indexOf('..') !== -1 || n.charAt(0) === '/') return '';
  const hasExt = /\.(jpe?g|png|gif|webp)$/i.test(n);
  let cands;
  if (hasExt || n.indexOf('/') !== -1) {
    cands = [QIMG_DIR + n + (hasExt ? '' : '.jpg')];
  } else {
    const parts = n.split('_');
    const ids = [n];
    if (parts.length > 4) ids.push(parts.slice(0, 4).join('_')); // 변형 → 원본
    cands = [];
    ids.forEach(id => {
      const p = id.split('_');
      // EBS 등 교재 문항(h3_26_ST_8-4)은 교재 이름 폴더(img/h3/26/ST/)를 먼저 봅니다.
      if (p.length >= 4 && /^[A-Za-z]+$/.test(p[2])) cands.push(QIMG_DIR + p[0] + '/' + p[1] + '/' + p[2] + '/' + id + '.jpg');
      if (p.length >= 2) cands.push(QIMG_DIR + p[0] + '/' + p[1] + '/' + id + '.jpg');
      cands.push(QIMG_DIR + id + '.jpg');
    });
  }
  const fb = cands.slice(1).join('|');
  // 파일이 없으면 다음 후보로 바꿔 보고, 모두 없으면 숨깁니다.
  const onerr = "var l=(this.getAttribute('data-fb')||'').split('|').filter(Boolean);if(l.length){this.setAttribute('data-fb',l.slice(1).join('|'));this.setAttribute('src',l[0]);}else{this.style.display='none';}";
  return '<img class="qimg" src="' + cands[0] + '"' + (fb ? ' data-fb="' + fb + '"' : '') + ' onerror="' + onerr + '" loading="eager">';
}
// 서버 응답 안의 문항마다 <image> 를 그 문항 ID로 묶어 둡니다.
function _qimgCollect(data, out, depth) {
  if (!data || depth > 3 || out.length > 5000) return;
  if (Array.isArray(data)) { data.forEach(x => _qimgCollect(x, out, depth + 1)); return; }
  if (typeof data !== 'object') return;
  if ((data.extId || data.qid) && QIMG_FIELDS.some(f => Object.prototype.hasOwnProperty.call(data, f))) { out.push(data); return; }
  Object.keys(data).forEach(k => { const v = data[k]; if (v && typeof v === 'object') _qimgCollect(v, out, depth + 1); });
}
function attachQuestionImages(data) {
  try {
    const qs = [];
    _qimgCollect(data, qs, 0);
    qs.forEach(q => {
      const id = String(q.extId || q.qid || '').trim();
      if (!id) return;
      QIMG_FIELDS.forEach(f => { if (typeof q[f] === 'string') q[f] = qimgBind(q[f], id); });
      if (Array.isArray(q.options)) q.options = q.options.map(o => typeof o === 'string' ? qimgBind(o, id) : o);
    });
  } catch (e) {}
  return Promise.resolve();
}

/* ===================== 순서·삽입 유형의 제시문 테두리 =====================
 * 유형이 순서·삽입이면 Box1(제시문)에 테두리(.k2-given)를 둘러 줍니다. html1 = sanitizeInlineHTML을 거친 Box1.
 * 과제 온라인 보기 · 온라인 문제 · 인쇄 · 문제은행 미리보기가 같이 씁니다.
 * Box1에 <box>를 직접 넣어 둔 문항은 이미 테두리가 있으므로 그대로 둡니다(두 겹 방지).
 */
function k2GivenHtml(q, html1) {
  if (!/순서|삽입/.test(String((q && q.type) || ''))) return html1;
  if (!String(html1 || '').replace(/<br\s*\/?>/gi, '').trim() || html1.indexOf('exam-q-box') !== -1) return html1;
  return '<div class="k2-given">' + html1 + '</div>';
}

/* ===================== 공통 유틸 ===================== */
function syncLoginUI() { refreshHeaderAuth(); }
function escapeHTML(str){ return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
// 속성값(value="...", data-x="...")에 넣을 때: 따옴표까지 바꿉니다.
function escapeAttr(str){ return escapeHTML(str == null ? '' : str).replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
// onclick="fn(...)" 안에 글자를 인자로 넣을 때: 따옴표·줄바꿈이 들어 있어도 깨지지 않습니다.
function jsArgAttr(v){ return escapeAttr(JSON.stringify(String(v == null ? '' : v))); }
function hasGsRun(){ try{ return typeof google!=='undefined' && google.script && google.script.run; }catch(e){ return false; } }
function toOneLine(html){ return String(html||'').replace(/^(?:\s|<br>)+/gi,'').replace(/(?:\s*<br>\s*)+/gi,' ').replace(/\s+/g,' ').trim(); }

let _globalToastTimer = null; // [신규] 타이머 중첩 방지용 전역 변수

// [신규] 화면 가림 없는 비동기 알림창 (Toast)
function showToast(message, type = 'info') {
    if (Date.now() < _k2MuteAlertsUntil) return;   // 로그인 만료 직후
    let toast = document.getElementById('globalToast');
    if(!toast) {
        toast = document.createElement('div');
        toast.id = 'globalToast';
        toast.style.cssText = 'position:fixed; bottom:80px; right:20px; padding:12px 20px; border-radius:8px; color:#fff; font-size:14px; font-weight:bold; z-index:9999; box-shadow:0 4px 12px rgba(0,0,0,0.15); transition:opacity 0.3s; pointer-events:none;'; // 알림이 아래 버튼 클릭을 막지 않도록
        document.body.appendChild(toast);
    }
    toast.style.backgroundColor = type === 'success' ? '#059669' : (type === 'error' ? '#dc2626' : '#005c82');
    toast.innerHTML = message;
    toast.style.opacity = '1';
    toast.style.display = 'block';

    // 1. 기존에 돌고 있던 숨김 타이머 강제 종료 (덮어쓰기 방지)
    if (_globalToastTimer) {
        clearTimeout(_globalToastTimer);
    }

    // 2. 타입에 따라 화면 노출 시간 차등 적용 (성공 시 4초, 그 외 2.5초)
    const duration = (type === 'success') ? 4000 : 2500;

    // 3. 새로운 단일 타이머 세팅
    _globalToastTimer = setTimeout(() => { 
        toast.style.opacity = '0'; 
        setTimeout(() => toast.style.display = 'none', 300); 
    }, duration);
}

// [추가] 해설 토글 기능
function toggleExplanation(btn, idx) {
    const parent = btn.closest('.question-card');
    const box = parent.querySelector('.explanation-box');
    if(!box) return;
    const isHidden = (window.getComputedStyle(box).display === 'none');
    box.style.display = isHidden ? 'block' : 'none';
    btn.textContent = isHidden ? '닫기' : '해설';
    btn.style.background = isHidden ? '#4b5563' : '#6b7280';
}

function normalizeImgSrc(u){
  if(!u) return ''; 
  var url = String(u).trim();
  if(/^(https?:|data:)/i.test(url)) return url; 
  // 구글 드라이브 파일 ID만 적은 경우(drive:파일ID) 이미지 주소로 바꿉니다.
  if(/^[A-Za-z0-9_-]{20,}$/.test(url)) return 'https://drive.google.com/thumbnail?id=' + url + '&sz=w1600';
  return '';
}

    // [신규] 무지개 색상 적용 헬퍼 함수
    function applyRainbow(str) {
      var colors = ['#dc2626', '#d97706', '#eab308', '#059669', '#005c82', '#0a7bb0', '#7c3aed'];
      var res = '';
      var idx = 0;
      for (var i = 0; i < str.length; i++) {
        if (str[i].trim() === '') {
          res += str[i];
        } else {
          // 인쇄 시에도 색상이 유지되도록 !important 및 print-color-adjust 속성 추가
          res += '<span style="color:' + colors[idx % colors.length] + ' !important; -webkit-print-color-adjust: exact; print-color-adjust: exact;">' + str[i] + '</span>';
          idx++;
        }
      }
      return res;
    }

// 문서에서 복사해 온 '특수 하이픈'을 보통 하이픈(-)으로 바꿉니다.
// - U+00AD(소프트 하이픈)은 줄 끝에 걸릴 때만 보이고 평소에는 사라져 "red-eye"가 "redeye"처럼 보입니다.
// - U+2010·U+2011·U+2012는 글꼴에 따라 글자가 없어 빈칸으로 나옵니다.
// - 줄표(–, —)는 그대로 두고, 가로줄(U+2015)만 글꼴에 흔히 있는 —로 맞춥니다.
function normalizeHyphens(str) {
  return String(str == null ? '' : str).replace(/[\u00AD\u2010\u2011\u2012]/g, '-').replace(/\u2015/g, '\u2014');
}

    function sanitizeInlineHTML(input) {
      // 1. 입력을 안전한 문자열로 변환
  var raw = normalizeHyphens(input).trim().replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

  // 1-1. 영어 문장 중간의 줄바꿈(PDF에서 가져올 때 남은 것)은 띄어쓰기로 잇습니다.
  //      줄 끝이 영어 낱말(·쉼표·밑줄 태그)이고 다음 줄이 영어 소문자로 이어질 때만. 각주(*)·한글·대문자 시작 줄은 그대로.
  raw = raw.replace(/([A-Za-z,;]|<\/(?:u|b|i)>)[ \t]*\r?\n[ \t]*(?=[a-z])/g, '$1 ');

  // 2. 먼저 일반적인 이스케이프 처리를 수행 (표 내부의 태그까지 다 글자로 바뀜)
  var s = escapeHTML(raw.replace(/\r?\n/g, '<br>'))
          .replace(/&lt;br\s*\/?&gt;/gi, '<br>');

  // 3. 표(table)는 틀(행/칸)만 먼저 만듭니다. 칸 안의 글자는 이스케이프된 그대로 두고,
  //    아래 4~6단계(허용 태그·색상·이미지)가 표 밖 글자와 똑같이 처리합니다.
  //    <c>로 표 전체를 감싸면(<c><table>…</table></c>) 모든 칸을 가운데 정렬합니다.
  s = s.replace(/&lt;c&gt;(?:\s|<br>)*&lt;table&gt;([\s\S]*?)&lt;\/table&gt;(?:\s|<br>)*&lt;\/c&gt;/gi, function(match, content) {
      return parseSimplifiedTable('<table>' + content + '</table>', true);
  });
  s = s.replace(/&lt;table&gt;([\s\S]*?)&lt;\/table&gt;/gi, function(match, content) {
      return parseSimplifiedTable('<table>' + content + '</table>');
  });
  // 표 바로 앞뒤 줄바꿈이 빈 줄로 남아 공간을 차지하지 않도록 한 줄씩 제거
  s = s.replace(/<br>\s*(<table\b)/gi, '$1').replace(/(<\/table>)\s*<br>/gi, '$1');

  // 4. 나머지 기본 태그 처리
  s = s.replace(/&lt;(u|b|i|strong|em|sub|sup|center)\b[^&]*&gt;/gi, '<$1>')
       .replace(/&lt;\/(u|b|i|strong|em|sub|sup|center)\s*&gt;/gi, '</$1>');

  s = s.replace(/&lt;c&gt;/gi, '<center>').replace(/&lt;\/c&gt;/gi, '</center>');
  s = s.replace(/&lt;(?:right|r)&gt;/gi, '<div style="text-align:right; font-size:calc(1em - 1.5pt);">')
       .replace(/&lt;\/(?:right|r)&gt;/gi, '</div><!--/r-->');
  // <c>·<r>는 문단(블록)이라 그 자체로 줄이 바뀝니다. 바로 뒤 줄바꿈까지 <br>로 남기면 빈 줄 간격이 생기므로 하나 지웁니다.
  s = s.replace(/(<\/center>|<!--\/r-->)\s*<br>/gi, '$1');
  s = s.replace(/&lt;box&gt;/gi, '<div class="exam-q-box">')
       .replace(/&lt;\/box&gt;/gi, '</div>');
  
  // 색상 태그 처리 (클래스 기반으로 변경)
  s = s.replace(/&lt;red&gt;/gi, '<span class="txt-red">').replace(/&lt;\/red&gt;/gi, '</span>');
  s = s.replace(/&lt;blue&gt;/gi, '<span class="txt-blue">').replace(/&lt;\/blue&gt;/gi, '</span>');
  s = s.replace(/&lt;green&gt;/gi, '<span class="txt-green">').replace(/&lt;\/green&gt;/gi, '</span>');
  s = s.replace(/&lt;orange&gt;/gi, '<span class="txt-orange">').replace(/&lt;\/orange&gt;/gi, '</span>');
  s = s.replace(/&lt;rainbow&gt;([\s\S]*?)&lt;\/rainbow&gt;/gi, function(match, p1) { return applyRainbow(p1); });

  // 4-1. 문항 이미지 태그: <image:파일이름> → img 폴더 그림, ID를 모르는 곳의 <image>는 지웁니다.
  s = s.replace(/&lt;image\s*[:=]\s*([A-Za-z0-9_.\-\/]+?)\s*\/?&gt;/gi, function(_, name) { return qimgTagHtml(name); })
       .replace(/&lt;image\s*\/?&gt;/gi, '');

  // 5. 이미지 태그 처리
  s = s.replace(/&lt;img\b[^&]*?src\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s&>]+))[^&]*?&gt;/gi, function(_, g1, g2, g3) {
    var rawSrc = g1 || g2 || g3 || '', final = normalizeImgSrc(rawSrc) || rawSrc;
    var q = function(v) { return v.replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }; // 속성 밖으로 새지 않게
    return '<img src="' + q(final) + '" loading="lazy" referrerpolicy="no-referrer" data-src-original="' + q(rawSrc) + '">';
  });

  // 6. 드라이브 링크 처리
  s = s.replace(/drive:([A-Za-z0-9_-]{20,})/g, function(_, id) {
    return '<img src="' + normalizeImgSrc(id) + '" loading="lazy" referrerpolicy="no-referrer" data-src-original="' + id + '">';
  });

  s = s.replace(/(^|[^"'])(https?:\/\/[^\s<"']+\.(?:jpe?g|png|gif|webp|bmp))/gi, function(match, prefix, url) {
    return prefix + '<img src="' + url + '" loading="lazy" referrerpolicy="no-referrer" data-src-original="' + url + '">';
  });

  return s;
}

/* [신규] 파이프(|) 구분자를 HTML 테이블로 자동 변환하는 파서 */
function parseSimplifiedTable(rawContent, center) {
  return rawContent.replace(/<table>([\s\S]*?)<\/table>/gi, (match, content) => {
    // 줄바꿈(<br>)을 기준으로 행을 구분하도록 변경
    const lines = content.trim().split(/<br\s*\/?>/gi);
    const validLines = lines.map(line => line.trim()).filter(line => line !== "");

    let maxCols = 0;
    const rows = validLines.map(line => {
      const cells = line.split('|').map(c => c.trim());
      if (cells.length > maxCols) maxCols = cells.length;
      return cells;
    });

    // 1. 셀 데이터 객체화 및 세로 병합(rowspan) 계산
        const cellData = rows.map(cells => {
            return cells.map(c => ({ text: c, rowspan: 1, skip: false }));
        });

        for (let r = 1; r < cellData.length; r++) {
            for (let c = 0; c < cellData[r].length; c++) {
                // 현재 칸이 비어있다면 세로 병합 대상일 가능성이 높음
                if (cellData[r][c] && cellData[r][c].text === "") {
                    let prevR = r - 1;
                    // 바로 위 칸이 이미 병합되어 숨겨진(skip) 상태라면 그 위로 계속 탐색
                    while (prevR >= 0 && cellData[prevR][c] && cellData[prevR][c].skip) {
                        prevR--;
                    }
                    // 유효한 윗칸을 찾았다면 높이를 1 늘리고, 현재 칸은 렌더링 생략(skip)
                    if (prevR >= 0 && cellData[prevR][c]) {
                        cellData[prevR][c].rowspan += 1;
                        cellData[r][c].skip = true;
                    }
                }
            }
        }

    // 2. HTML 렌더링
    // 여백을 줄인 표: 셀 안쪽 3px·6px, 줄 간격 1.35, 위아래 6px
    let html = '<table class="q-table" style="width:100%; border-collapse:collapse; border:1px solid #ddd; margin:6px 0;">';
    cellData.forEach((cells, rowIndex) => {
      html += '<tr>';
      const colSpanValue = (maxCols - cells.length) + 1;
      cells.forEach((cellObj, index) => {
        if (cellObj.skip) return; // 세로 병합된 빈 칸은 렌더링 생략

        const isLastCell = (index === cells.length - 1);
        const colspanAttr = (isLastCell && colSpanValue > 1) ? `colspan="${colSpanValue}"` : '';
        const rowspanAttr = (cellObj.rowspan > 1) ? `rowspan="${cellObj.rowspan}"` : '';
        
        // 속성(Attribute) 조합
        const attrs = [colspanAttr, rowspanAttr].filter(Boolean).join(' ');

        // 칸 안의 태그(<b>, <red>, <c> 등)는 sanitizeInlineHTML의 다음 단계에서 변환됩니다.
        // 여기서는 ;; 기호만 칸 내부 줄바꿈으로 바꿉니다. (&lt; &gt; &amp; 끝의 ;는 건드리지 않음)
        let processedCell = cellObj.text.replace(/(&(?:lt|gt|amp);)|;;/g, function(m, ent) { return ent || '<br>'; });
    
            html += `<td ${attrs} style="border:1px solid #ddd; padding:3px 6px; line-height:1.35; text-align:${center ? 'center' : 'left'}; vertical-align:middle;">${processedCell}</td>`;
      });
        html += '</tr>';
      });
    html += '</table>';
    return html;
  });
}


// 서술형 정답의 ( ): 낱말이 든 괄호는 "써도 되고 안 써도 되는 말"로 바꿉니다.
//   "play soccer (tomorrow)" → "play soccer [tomorrow/]",  "(a place/the place)" → "[a place/the place/]"
//   (A)·(1)처럼 글자 하나짜리 괄호는 그대로 둡니다("(B)-(D)-(A)" 같은 순서 답).
//   서버 채점(Code.gs _ptsParenOpt_)과 같은 규칙입니다.
function essayParenOpt(s) {
  return String(s == null ? '' : s).replace(/\(([^()\[\]]*)\)/g, (m, x) => /[A-Za-z가-힣]{2,}/.test(x) ? '[' + x.trim() + '/]' : m);
}
// 서술형 괄호 [] 패턴 비교 함수
function compareWithBrackets(input, template) {
  // 템플릿(정답) 소문자화 및 기호 제거
  let pattern = template.toLowerCase().trim().replace(/[.,?!]/g, '');

  // [A/B] 패턴을 (A|B) 정규식 그룹으로 변환
  pattern = pattern.replace(/\[([^\]]+)\]/g, function(match, contents) {
    const alts = contents.split('/').map(s => s.trim()).join('|');
    return '(' + alts + ')';
  });

  // 공백 유연성 처리
  pattern = pattern.replace(/\s+/g, '\\s*');
  
  try {
    const reg = new RegExp('^' + pattern + '$', 'i');
    return reg.test(input);
  } catch (e) {
    return input === template.toLowerCase().trim().replace(/[.,?!]/g, '');
  }
}

/* ===================== [신규] 예쁜 커스텀 팝업 (URL 알림 제거용) ===================== */

// 1. 확인창 (Confirm 대체)
function showCustomConfirm(msg, yesCallback) {
    const overlay = document.createElement('div');
    overlay.className = 'popup-overlay';
    
    const box = document.createElement('div');
    box.className = 'popup-box confirm';
    
    const text = document.createElement('div');
    text.className = 'popup-text confirm-text';
    text.innerHTML = msg.replace(/\n/g, '<br>');
    
    const btnGroup = document.createElement('div');
    btnGroup.className = 'popup-btn-group';
    
    const btnNo = document.createElement('button');
    btnNo.className = 'popup-btn no';
    btnNo.innerText = "취소";
    btnNo.onclick = function() { document.body.removeChild(overlay); };
    
    const btnYes = document.createElement('button');
    btnYes.className = 'popup-btn yes';
    btnYes.innerText = "확인";
    btnYes.onclick = function() {
        document.body.removeChild(overlay);
        if(yesCallback) yesCallback();
    };
    
    btnGroup.appendChild(btnYes);   // 확인(예)은 왼쪽, 취소(아니오)는 오른쪽 — 사이트의 다른 창들도 같은 순서
    btnGroup.appendChild(btnNo);
    box.appendChild(text);
    box.appendChild(btnGroup);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
}

// 2. 알림창 (Alert 대체)
function showCustomAlert(msg) {
    if (Date.now() < _k2MuteAlertsUntil) return;   // 로그인 만료 직후 (위 _k2OnAuthExpired)
    const overlay = document.createElement('div');
    overlay.className = 'popup-overlay';
    
    const box = document.createElement('div');
    box.className = 'popup-box alert';
    
    const text = document.createElement('div');
    text.className = 'popup-text';
    text.innerHTML = msg.replace(/\n/g, '<br>');
    
    const btn = document.createElement('button');
    btn.className = 'popup-btn yes full';
    btn.innerText = "확인";
    btn.onclick = function() { document.body.removeChild(overlay); };
    
    box.appendChild(text);
    box.appendChild(btn);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
}

// 3. 이미지 전용 팝업 및 난이도 가이드 호출 함수
function showImagePopup(imgUrl) {
    const overlay = document.createElement('div');
    overlay.className = 'popup-overlay dark';
    
    const box = document.createElement('div');
    box.className = 'popup-box img';
    
    const closeBtn = document.createElement('button');
    closeBtn.className = 'popup-close-btn';
    closeBtn.innerHTML = "&times;";
    closeBtn.onclick = function() { document.body.removeChild(overlay); };
    
    const img = document.createElement('img');
    img.className = 'popup-img-content';
    img.src = imgUrl;
    
    box.appendChild(closeBtn);
    box.appendChild(img);
    overlay.appendChild(box);
    
    overlay.onclick = function(e) {
        if (e.target === overlay) document.body.removeChild(overlay);
    };
    
    document.body.appendChild(overlay);
}

/* 난이도 참고표 (학생 수준 → 알맞은 난이도 1~15단계)
 * 줄마다 [수준, 시작 단계, 칸 색]  G 연두 · Y 노랑 · p 연분홍 · P 주황   (예전 이미지 표를 그대로 옮김)
 * 표를 고치려면 이 목록만 바꾸면 됩니다.
 */
const DIFFICULTY_GUIDE_ROWS = [
  ['중2', 1, 'YYppP'],
  ['중3', 1, 'GYYppP'],
  ['고1 하', 2, 'GYYYppP'],
  ['고1 중', 3, 'GYYYppPP'],
  ['고1 상', 5, 'GYYYppP'],
  ['고1 최상', 6, 'GYYYppP'],
  ['고2 하', 4, 'GYYYYppP'],
  ['고2 중', 6, 'GYYYppPP'],
  ['고2 상', 8, 'GYYYppP'],
  ['고2 최상', 9, 'GYYYppP'],
  ['고3 하', 6, 'GYYYYppP'],
  ['고3 중', 8, 'GYYYppP'],
  ['고3 상', 9, 'GYYYppP'],
  ['고3 최상', 10, 'GYYYpP']
];
// 칸 색 [배경, 글자]  — 사이트 색감(회청색 테두리·둥근 모서리)에 맞춘 연한 4단계
const DIFFICULTY_GUIDE_COLORS = {
  G: ['#dcfce7', '#166534'],   // 연두
  Y: ['#fef9c3', '#854d0e'],   // 노랑
  p: ['#ffedd5', '#9a3412'],   // 연분홍(살구)
  P: ['#fed7aa', '#9a3412']    // 주황
};

function difficultyGuideHTML() {
  const rows = DIFFICULTY_GUIDE_ROWS, n = rows.length;
  const parts = [];
  // 위쪽 단계 눈금 1~15
  for (let k = 1; k <= 15; k++) parts.push(`<div class="dg-axis" style="grid-row:1;grid-column:${k + 1};">${k}</div>`);
  // 3단계마다 세로 점선 (3|4, 6|7, 9|10, 12|13)
  [4, 7, 10, 13].forEach(k => parts.push(`<div class="dg-vline" style="grid-column:${k + 1};grid-row:2 / ${n + 2};"></div>`));
  rows.forEach(([label, start, colors], i) => {
    const r = i + 2, end = start + colors.length - 1;
    parts.push(`<div class="dg-label" style="grid-row:${r};grid-column:${Math.max(1, start - 1)} / ${start + 1};">${label}</div>`);
    for (let k = start; k <= end; k++) {
      const [bg, fg] = DIFFICULTY_GUIDE_COLORS[colors[k - start]];
      parts.push(`<div class="dg-cell${k === end ? ' dg-last' : ''}" style="grid-row:${r};grid-column:${k + 1};background:${bg};color:${fg};">${k}</div>`);
    }
  });
  return `<style>
    .dg-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;padding:2px;}
    .dg-grid{display:grid;grid-template-columns:72px repeat(15,42px);grid-template-rows:20px repeat(${n},26px);row-gap:5px;width:max-content;font-size:13px;font-family:inherit;}
    .dg-axis{display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#94a3b8;}
    .dg-vline{border-left:1px dashed #cbd5e1;margin-top:-4px;margin-bottom:-4px;z-index:0;}
    .dg-label,.dg-cell{z-index:1;display:flex;align-items:center;box-sizing:border-box;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;}
    .dg-label{justify-content:flex-end;padding-right:10px;background:#fff;border-left:1px solid #e2e8f0;border-radius:8px 0 0 8px;white-space:nowrap;font-weight:700;color:#003755;}
    .dg-cell{justify-content:center;font-weight:700;font-variant-numeric:tabular-nums;}
    .dg-last{border-right:1px solid #e2e8f0;border-radius:0 8px 8px 0;}
    .dg-legend{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-top:12px;font-size:12px;color:#64748b;}
    .dg-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:4px;vertical-align:-1px;border:1px solid rgba(0,0,0,.06);}
  </style><div class="dg-wrap"><div class="dg-grid">${parts.join('')}</div></div>
  <div class="dg-legend"><span>쉬움</span>${['G', 'Y', 'p', 'P'].map(c => `<i style="background:${DIFFICULTY_GUIDE_COLORS[c][0]}"></i>`).join('')}<span>어려움</span>
    <span style="margin-left:auto;">점선: 3단계 구간</span></div>`;
}

function showDifficultyGuide() {
    const overlay = document.createElement('div');
    overlay.className = 'popup-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:13000;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:12px;';
    overlay.innerHTML = `<div role="dialog" aria-modal="true" aria-label="난이도 참고표" style="background:#fff;border-radius:14px;max-width:100%;max-height:92vh;overflow:auto;box-shadow:0 10px 30px rgba(15,23,42,.18);border:1px solid #e2e8f0;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
          <div><b style="font-size:16px;color:#003755;">난이도 참고표</b>
            <div style="font-size:12px;color:#64748b;margin-top:2px;">학생 수준별로 알맞은 난이도 단계 (1~15)</div></div>
          <button type="button" class="dg-close" aria-label="닫기" style="width:32px;height:32px;margin:0;padding:0;border:1px solid #e2e8f0;border-radius:8px;background:#fff;font-size:18px;line-height:1;color:#64748b;cursor:pointer;box-shadow:none;">×</button>
        </div>
        <div style="padding:16px 18px 18px;">${difficultyGuideHTML()}</div>
      </div>`;
    const close = () => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    overlay.addEventListener('click', e => { if (e.target === overlay || e.target.closest('.dg-close')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
}

/* ===================== 화면 데이터 캐시: 먼저 보여주고 뒤에서 갱신 =====================
 * - 한 번 받은 목록을 브라우저(localStorage)에 저장해 두고, 다음에 열 때 즉시 표시합니다.
 * - 동시에 서버에서 최신 데이터를 받아 내용이 바뀌었을 때만 다시 그립니다.
 * - 같은 요청이 진행 중이면 새로 보내지 않고 기다립니다(미리 받기와 화면 열기가 겹쳐도 1번만 요청).
 * - 키는 사용자 ID별로 분리되며, 로그아웃 버튼을 누르면 모두 지웁니다.
 */
const SWR_PREFIX = 'k2c:';
const SWR_MAX_AGE = 7 * 24 * 3600 * 1000; // 7일 지난 저장본은 쓰지 않음
const SWR_INFLIGHT = {};
// 로그인 묶음(getStudentBootstrap)으로 막 받은 키: 그 화면을 처음 열 때는 서버에 다시 묻지 않습니다(한 번만).
const SWR_FRESH = {};

function _swrKey(key, scope) { return SWR_PREFIX + (scope || 'global') + ':' + key; }

function swrRead(key, scope) {
  try {
    const raw = localStorage.getItem(_swrKey(key, scope));
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || Date.now() - o.t > SWR_MAX_AGE) return null;
    return o;
  } catch (e) { return null; }
}

function swrWrite(key, scope, value) {
  const k = _swrKey(key, scope);
  let str;
  try { str = JSON.stringify({ t: Date.now(), v: value }); } catch (e) { return; }
  try { localStorage.setItem(k, str); }
  catch (e) {
    // 저장 공간이 부족하면 이전 저장본을 비우고 한 번 더 시도
    swrClearAll();
    try { localStorage.setItem(k, str); } catch (e2) {}
  }
}

function swrInvalidate(key, scope) { try { localStorage.removeItem(_swrKey(key, scope)); } catch (e) {} }

function swrClearAll() {
  try {
    Object.keys(localStorage).filter(k => k.indexOf(SWR_PREFIX) === 0).forEach(k => localStorage.removeItem(k));
  } catch (e) {}
}

// 서버 호출 + 저장. 진행 중인 같은 요청은 공유합니다. 서버가 {error:...}를 돌려주면 저장하지 않습니다.
function swrFetch(key, scope, funcName, args) {
  const k = _swrKey(key, scope);
  if (SWR_INFLIGHT[k]) return SWR_INFLIGHT[k];
  const p = new Promise((resolve, reject) => {
    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[funcName].apply(null, args || []);
  }).then(v => {
    delete SWR_INFLIGHT[k];
    if (!(v && typeof v === 'object' && !Array.isArray(v) && v.error)) swrWrite(key, scope, v);
    return v;
  }, err => { delete SWR_INFLIGHT[k]; throw err; });
  SWR_INFLIGHT[k] = p;
  return p;
}

/**
 * opts: { key, scope, func, args, onData(data, {fromCache}), onError(err, {hadCache}), guard() }
 * - 저장본이 있으면 onData를 즉시(동기) 호출하고, 서버 응답이 다를 때 한 번 더 호출합니다.
 * - guard()가 false면(예: 그 사이 로그아웃/학생 변경) 화면을 건드리지 않습니다.
 */
function swrLoad(opts) {
  const guard = opts.guard || (() => true);
  const cached = swrRead(opts.key, opts.scope);
  let shownStr = null;
  if (cached) {
    shownStr = JSON.stringify(cached.v);
    try { opts.onData(cached.v, { fromCache: true, savedAt: cached.t }); } catch (e) { console.error(e); }
    const fk = _swrKey(opts.key, opts.scope);
    if (SWR_FRESH[fk] && Date.now() - SWR_FRESH[fk] < 120000) { delete SWR_FRESH[fk]; return Promise.resolve(cached.v); }
  }
  // 저장본을 이미 보여 줬으면 뒤에서 새로 받는 것이므로 누른 버튼을 막지 않습니다.
  let req;
  _k2NoBusy = shownStr !== null;
  try { req = swrFetch(opts.key, opts.scope, opts.func, opts.args); } finally { _k2NoBusy = false; }
  return req.then(v => {
    if (!guard()) return v;
    if (JSON.stringify(v) !== shownStr) opts.onData(v, { fromCache: false });
    return v;
  }).catch(err => {
    if (!guard()) return;
    if (opts.onError) opts.onError(err, { hadCache: shownStr !== null });
    else if (shownStr !== null) showToast('최신 정보를 불러오지 못해 저장된 내용을 표시합니다.', 'error');
    else showCustomAlert('불러오기 오류: ' + err);
  });
}

// 화면에 그리지 않고 미리 받아 저장만 합니다(실패는 무시).
function swrPrefetch(key, scope, func, args) {
  if (!hasGsRun()) return Promise.resolve(null);
  return swrFetch(key, scope, func, args).catch(() => null);
}

// 표/목록 자리에 넣는 작은 로딩 표시 (화면 전체를 막지 않음)
function inlineLoadingHTML(text, colspan) {
  const inner = `<div style="padding:24px; text-align:center; color:#6b7280; font-size:14px;">⏳ ${text || '불러오는 중...'}</div>`;
  return colspan ? `<tr><td colspan="${colspan}">${inner}</td></tr>` : inner;
}

// google.script.run을 Promise로 감싼 호출
function gsCall(funcName, args) {
  return new Promise((resolve, reject) => {
    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[funcName].apply(null, args || []);
  });
}
// 서버를 아직 새 버전으로 배포하지 않아 새 함수가 없을 때
function isMissingServerFunction(err) {
  const m = String(err && err.message ? err.message : err);
  return m.indexOf('허용되지 않은 함수') !== -1 || m.indexOf('존재하지 않는 함수') !== -1;
}


/* ==========================================================================
 * 과제 QR: 과제지에 찍어 두면 학생이 휴대폰으로 찍어 그 과제의 OMR로 바로 갑니다.
 *  - 주소: 사이트주소#omr=<문항목록 열쇠>.<만료일 YYMMDD>
 *  - 같은 문항 목록으로 여러 학생에게 낸 과제(일괄 출제)도 QR 하나로 각자 자기 과제를 엽니다.
 *  - 출력한 날부터 QR_VALID_DAYS일이 지나면 첫 화면으로 보냅니다.
 * ========================================================================== */
const QR_VALID_DAYS = 7;
function qrAssignKey(qids) {
  let list = qids;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch (e) { list = []; } }
  const s = (Array.isArray(list) ? list : []).map(String).join('|');
  let h = 0x811c9dc5;                                   // FNV-1a 32비트
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
function _qrYmd(d) { return String(d.getFullYear() % 100).padStart(2, '0') + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
function qrAssignExpiry(from) { const d = new Date(from || Date.now()); d.setDate(d.getDate() + QR_VALID_DAYS); return d; }
function qrAssignUrl(qids, from) {
  return window.location.origin + window.location.pathname + '#omr=' + qrAssignKey(qids) + '.' + _qrYmd(qrAssignExpiry(from));
}
// "#omr=abc123.261120" → { key, exp, expired }
function parseQrHash(hash) {
  const m = String(hash || '').replace(/^#/, '').match(/^omr=([0-9a-z]{1,13})\.(\d{6})$/);
  if (!m) return null;
  return { key: m[1], exp: m[2], expired: _qrYmd(new Date()) > m[2] };
}


/* ===================== [속도] 필요할 때만 받는 화면 파일 =====================
 * 관리자 전용 파일(과제출제·문제은행·학생관리·인쇄)과 외부 라이브러리(차트·이미지 저장·카카오)는
 * 학생에게 보내지 않고, 관리자로 로그인했거나 그 기능을 처음 쓸 때 받습니다.
 * 파일 버전(?v=)은 index.html의 K2_LAZY_VER에서 관리합니다.
 */
const K2_LAZY_GROUPS = {
  admin: ['print-report.js', 'admin-maker.js', 'qbank.js', 'students.js'],
  print: ['print-report.js']
};
const K2_LIBS = {
  chart: { url: 'https://cdn.jsdelivr.net/npm/chart.js@4', test: () => window.Chart },
  html2canvas: { url: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', test: () => window.html2canvas },
  kakao: { url: 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js', test: () => window.Kakao, crossorigin: true }
};
const _k2ScriptP = {};
function _k2AddScript(src, cross) {
  if (_k2ScriptP[src]) return _k2ScriptP[src];
  _k2ScriptP[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;            // 넣은 순서대로 실행
    if (cross) s.crossOrigin = 'anonymous';
    s.onload = () => resolve();
    s.onerror = () => { delete _k2ScriptP[src]; reject(new Error('파일을 받지 못했습니다: ' + src.split('?')[0])); };
    document.head.appendChild(s);
  });
  return _k2ScriptP[src];
}
function k2Need(group) {
  const files = K2_LAZY_GROUPS[group] || [group];
  const ver = window.K2_LAZY_VER || {};
  return Promise.all(files.map(f => _k2AddScript(f + (ver[f] ? '?v=' + ver[f] : ''))));
}
function k2NeedLib(name) {
  const lib = K2_LIBS[name];
  if (!lib) return Promise.reject(new Error('unknown lib ' + name));
  if (lib.test()) return Promise.resolve();
  return _k2AddScript(lib.url, lib.crossorigin);
}
// 인쇄 미리보기 닫기(단어 시험지 등 학생·관리자 공용)
function closePrintPreview() {
  const printZone = document.getElementById('printSection');
  if (!printZone) return;
  printZone.style.display = 'none';
  printZone.innerHTML = '';
}

/* ===================== 문항 목록(공통) =====================
 * 문항 목록은 학생과 무관하므로 브라우저에 저장해 두고, 서버의 인덱스 버전이 바뀐 경우에만 새로 받습니다.
 * (과제출제와 학생의 '골라 풀기'가 함께 씁니다)
 */
const QMETA_KEY = 'qmeta';
let QMETA_MEM = null;      // { version, rows, checked }
let QMETA_PENDING = null;

function loadQuestionMeta() {
  if (QMETA_MEM && QMETA_MEM.checked) return Promise.resolve(QMETA_MEM.rows); // 이번 접속에서 확인 완료
  if (QMETA_PENDING) return QMETA_PENDING;
  const saved = swrRead(QMETA_KEY, 'global');
  const known = (saved && saved.v && Array.isArray(saved.v.rows)) ? saved.v.version : '';
  QMETA_PENDING = gsCall('getQuestionMetaIndex', [known]).then(res => {
    if (res && res.unchanged && known) {
      QMETA_MEM = { version: known, rows: saved.v.rows, checked: true };
    } else if (res && Array.isArray(res.rows)) {
      QMETA_MEM = { version: res.version, rows: res.rows, checked: true };
      swrWrite(QMETA_KEY, 'global', { version: res.version, rows: res.rows });
    } else {
      throw new Error('문항 목록 형식 오류');
    }
    return QMETA_MEM.rows;
  });
  QMETA_PENDING.then(() => { QMETA_PENDING = null; }, () => { QMETA_PENDING = null; });
  return QMETA_PENDING;
}

function invalidateQuestionMeta() {
  QMETA_MEM = null;
  swrInvalidate(QMETA_KEY, 'global');
}


// 사이트를 열자마자 서버를 깨워 둡니다(로그인 화면에서 아이디를 입력하는 동안 준비됨).
setTimeout(() => k2WarmPing(true), 0);
