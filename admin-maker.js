/* ===================== 과제출제: 대상 학생 칩 =====================
 * - SELECTED_MULTI_STUDENTS = 고른 학생 목록. 첫 번째 학생이 '기준 학생'으로, 목록의 상태·배부·오답은 이 학생 기준입니다.
 * - 숨겨 둔 #targetStudentSelect 값은 항상 기준 학생 ID와 같게 맞춥니다(기존 코드 호환).
 * - 다른 학생들은 '최근 30일 배부' 확인을 위해 배부 기록(문항별 마지막 배부일)만 따로 받아 둡니다.
 */
const MK_RECENT_DAYS = 30;
const MK_EXTRA_ALAST = new Map();   // 학생ID → { qid: 마지막 배부 시각(ms) }
const MK_EXTRA_PENDING = new Map(); // 학생ID → 받는 중인 Promise

function _mkStudentName(id) {
    const f = (MANAGED_STUDENTS || []).find(s => s.id === id);
    return f ? f.name : id;
}

/* [속도] 학생 풀이 통계를 이 화면에 기억합니다.
 * - 한 번 받은 학생은 다시 고를 때 서버를 기다리지 않고 바로 보여 주고, 오래됐으면 뒤에서 새로 받아 바꿉니다.
 * - 기준 학생·함께 고른 학생이 같은 것을 씁니다(함께 고른 학생을 기준으로 바꿔도 바로 뜸).
 * - 과제를 내거나 지우면 그 학생 것을 버립니다(mkForgetStats).
 */
const MK_STATS = new Map();          // 학생ID → { at, user, data }
const MK_STATS_PENDING = new Map();  // 학생ID → { user, p }
const MK_STATS_FRESH_MS = 20000;     // 이보다 오래된 것을 보여 줬으면 뒤에서 새로 받음
const MK_STATS_EXTRA_MS = 5 * 60000; // 함께 고른 학생의 배부 기록을 그대로 믿는 시간

function mkStatsHit(id) {
    const h = MK_STATS.get(id);
    return (h && h.user === CURRENT_USER) ? h : null;
}
// maxAgeMs: 생략 = 기억한 것이 있으면 그대로 / 0 = 꼭 새로 받기 / 그 밖 = 그 시간 안의 것만 그대로
function mkFetchStats(id, maxAgeMs) {
    const hit = mkStatsHit(id);
    if (hit && (maxAgeMs == null || Date.now() - hit.at < maxAgeMs)) return Promise.resolve(hit.data);
    const pend = MK_STATS_PENDING.get(id);
    if (pend && pend.user === CURRENT_USER) return pend.p;
    const entry = { user: CURRENT_USER, p: null };
    entry.p = gsCall('getStudentQuestionStats', [id, MAKER_INSIGHT_DAYS]).then(r => {
        // 받는 사이에 과제를 냈거나(버림) 다른 사람이 로그인했으면 기억하지 않습니다.
        if (MK_STATS_PENDING.get(id) === entry && CURRENT_USER === entry.user) MK_STATS.set(id, { at: Date.now(), user: entry.user, data: r || {} });
        return r;
    });
    const clear = () => { if (MK_STATS_PENDING.get(id) === entry) MK_STATS_PENDING.delete(id); };
    entry.p.then(clear, clear);
    MK_STATS_PENDING.set(id, entry);
    return entry.p;
}
// ids를 주지 않으면 모두 버립니다.
function mkForgetStats(ids) {
    if (!ids) { MK_STATS.clear(); MK_STATS_PENDING.clear(); MK_EXTRA_ALAST.clear(); return; }
    ids.forEach(id => { MK_STATS.delete(id); MK_STATS_PENDING.delete(id); MK_EXTRA_ALAST.delete(id); });
}

/* [속도] 문항 본문(쪽 미리보기·인쇄·재출력·문항 보기): Firestore의 문제은행 복사본에서 먼저 읽고, 없는 것만 서버에서 받습니다.
 * 복사본이 없거나 오래됐으면 본문을 받은 뒤에 서버에 '그 시트 복사본을 새로 써 달라'(refill)고 따로 알립니다.
 * Firestore가 꺼져 있거나 실패하면 예전처럼 서버(getQuestionsByQids)로 받습니다. 돌려주는 순서·모양은 서버와 같습니다.
 */
function mkQBodies(qids) {
    const want = (qids || []).map(String);
    if (!want.length) return Promise.resolve([]);
    const server = ids => gsCall('getQuestionsByQids', [ids]);
    const fs = window.K2FS;
    if (!fs || !fs.questions) return server(want);
    return fs.questions(want).catch(() => ({ got: new Map(), fill: false })).then(r => {
        const miss = want.filter(id => !r.got.has(id));
        // 문항마다 새 복사본을 돌려줍니다(같은 문항이 두 번 들어 있어도 서로 영향이 없도록 — 서버와 같게).
        const copy = q => JSON.parse(JSON.stringify(q));
        if (!miss.length) return want.map(id => copy(r.got.get(id)));
        return server([...new Set(miss)]).then(rows => {
            if (r.fill && fs.refill) fs.refill(miss);
            const m = new Map(r.got);
            (rows || []).forEach(q => { if (q && q.qid) m.set(String(q.qid), q); });
            return want.map(id => m.get(id)).filter(Boolean).map(copy);
        });
    });
}
// 이 파일은 선생님 로그인 뒤에 받으므로, 받자마자 Firestore 읽기 표를 미리 받아 둡니다.
try { if (window.K2FS && window.K2FS.warm) window.K2FS.warm(); } catch (e) {}

function _mkFetchExtraAlast(id) {
    const fresh = mkStatsHit(id);
    if (!id || (MK_EXTRA_ALAST.has(id) && fresh && Date.now() - fresh.at < MK_STATS_EXTRA_MS)) return Promise.resolve(MK_EXTRA_ALAST.get(id));
    if (MK_EXTRA_PENDING.has(id)) return MK_EXTRA_PENDING.get(id);
    const pr = mkFetchStats(id, MK_STATS_EXTRA_MS).then(r => {
        MK_EXTRA_ALAST.set(id, (r && r.alast) || {});
        return MK_EXTRA_ALAST.get(id);
    }).catch(err => {
        console.warn('배부 기록을 받지 못했습니다', id, err);
        MK_EXTRA_ALAST.set(id, {});
        return {};
    }).finally(() => {
        MK_EXTRA_PENDING.delete(id);
        if (INVENTORY_DATA.length) { renderInventoryTable(); renderCartTable(); }
    });
    MK_EXTRA_PENDING.set(id, pr);
    return pr;
}

// 다른 학생들의 배부 기록을 모두 받을 때까지 기다립니다(출제 직전 확인용).
function _mkWaitExtras() {
    const ids = SELECTED_MULTI_STUDENTS.slice(1).map(s => s.id);
    return Promise.all(ids.map(_mkFetchExtraAlast));
}

// 이 문항을 고른 학생들 중 누구에게 최근 30일 안에 냈는지: [{ id, name, ts }]
function mkRecentAssignInfo(row) {
    if (!row) return [];
    const since = Date.now() - MK_RECENT_DAYS * 86400000;
    const out = [];
    SELECTED_MULTI_STUDENTS.forEach((st, i) => {
        const ts = i === 0 ? (row.lastAssigned || 0) : ((MK_EXTRA_ALAST.get(st.id) || {})[row.qid] || 0);
        if (ts && ts >= since) out.push({ id: st.id, name: st.name, ts: ts });
    });
    return out;
}

function _mkMd(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + '/' + String(d.getDate()).padStart(2, '0');
}

// 학생 선택 창: 담당 학생 전체를 체크 상자로 보여 줍니다(이미 고른 학생은 체크).
function openStudentSelectModal() {
    const listDiv = document.getElementById('studentSelectList');
    if (!listDiv) return;
    listDiv.innerHTML = '';
    const chosen = new Set(SELECTED_MULTI_STUDENTS.map(s => s.id));
    const primaryId = SELECTED_MULTI_STUDENTS.length ? SELECTED_MULTI_STUDENTS[0].id : '';
    if (!MANAGED_STUDENTS || !MANAGED_STUDENTS.length) {
        listDiv.innerHTML = '<div class="mk-pick-empty">담당 학생이 없습니다.</div>';
    }
    (MANAGED_STUDENTS || []).forEach(student => {
        const label = document.createElement('label');
        label.className = 'mk-pick-row';
        label.dataset.search = (student.name + ' ' + student.id).toLowerCase();
        label.innerHTML = `
            <input type="checkbox" class="student-select-chk" value="${escapeAttr(student.id)}" data-name="${escapeAttr(student.name)}"
                ${chosen.has(student.id) ? 'checked' : ''}>
            <span title="${escapeAttr(student.name + ' (' + student.id + ')')}">${escapeHTML(student.name)} <small style="color:#6b7280;">(${escapeHTML(student.id)})</small>${student.id === primaryId ? ' <small style="color:#005c82; font-weight:700;">기준</small>' : ''}</span>`;
        listDiv.appendChild(label);
    });
    const search = document.getElementById('studentSelectSearch');
    if (search) search.value = '';
    _mkPickCount();
    // 체크하는 순간 그 학생의 기록을 미리 받기 시작합니다([선택 완료]를 누를 때쯤이면 와 있음).
    listDiv.onchange = e => {
        _mkPickCount();
        const t = e && e.target;
        if (t && t.checked && t.value) mkFetchStats(t.value).catch(() => {});
    };
    document.getElementById('adminStudentSelectModal').style.display = 'flex';
    if (search) setTimeout(() => { try { search.focus(); } catch (e) {} }, 30);
}

function _mkPickCount() {
    const el = document.getElementById('mkPickCount');
    if (el) el.textContent = document.querySelectorAll('.student-select-chk:checked').length + '명 선택';
}

function filterStudentSelectList(q) {
    q = String(q || '').trim().toLowerCase();
    document.querySelectorAll('#studentSelectList .mk-pick-row').forEach(el => {
        el.style.display = (!q || el.dataset.search.indexOf(q) >= 0) ? 'flex' : 'none';
    });
}

function closeStudentSelectModal() {
    const modal = document.getElementById('adminStudentSelectModal');
    if (modal) modal.style.display = 'none';
}

// 선택 완료: 원래 고른 순서를 지키고, 새로 고른 학생은 뒤에 붙입니다.
function applyMultiStudentSelection() {
    const checked = Array.from(document.querySelectorAll('.student-select-chk:checked'))
        .map(cb => ({ id: cb.value, name: cb.getAttribute('data-name') }));
    const ids = new Set(checked.map(s => s.id));
    const next = SELECTED_MULTI_STUDENTS.filter(s => ids.has(s.id));
    checked.forEach(s => { if (!next.some(x => x.id === s.id)) next.push(s); });
    closeStudentSelectModal();
    setMakerStudents(next);
}

function removeMakerStudent(id) {
    setMakerStudents(SELECTED_MULTI_STUDENTS.filter(s => s.id !== id));
}

// 학생 목록을 바꾸고, 기준 학생이 바뀌었으면 목록을 다시 불러옵니다.
function setMakerStudents(list) {
    const selectEl = document.getElementById('targetStudentSelect');
    const oldPrimary = selectEl ? selectEl.value : '';
    SELECTED_MULTI_STUDENTS = (list || []).slice();
    const newPrimary = SELECTED_MULTI_STUDENTS.length ? SELECTED_MULTI_STUDENTS[0].id : '';
    if (selectEl) selectEl.value = newPrimary;
    // 기준이 아닌 학생들의 배부 기록을 받아 둡니다.
    SELECTED_MULTI_STUDENTS.slice(1).forEach(s => _mkFetchExtraAlast(s.id));
    updateStudentDisplayUI();

    if (newPrimary === oldPrimary) { if (INVENTORY_DATA.length) { renderInventoryTable(); renderCartTable(); } return; }
    if (!newPrimary) { resetMakerStudentView(); return; }
    // 처음 고를 때는 새로 시작, 이미 목록이 있을 때는 바구니·필터·제목을 그대로 두고 기록만 바꿉니다.
    loadInventoryData({ keep: !!oldPrimary && INVENTORY_DATA.length > 0 });
}

// 학생을 모두 뺐을 때: 처음 상태로
function resetMakerStudentView() {
    INVENTORY_REQUEST_SEQUENCE++;
    INVENTORY_DATA = [];
    MAKER_CART.clear();
    updateCartUI();
    renderCartTable();
    MAKER_INSIGHT = null;
    renderMakerInsight();
    toggleRecentAssignmentsPanel(false);
    const tbody = document.getElementById('invTbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="padding:40px; text-align:center; color:#999;">위의 [+ 학생 선택]을 눌러 학생을 골라 주십시오.</td></tr>';
    INV_SRC_SEL.clear(); INV_CHECKED.clear(); INV_FILTERED = []; INV_SRC_TREE = null; renderSrcTree(); _mkRenderActiveChips(null);
    const hint = document.getElementById('invRecentHint');
    if (hint) hint.hidden = true;
    updateInvCount();
}

// 학생 칩 그리기 + 출제 버튼 문구
function updateStudentDisplayUI() {
    const box = document.getElementById('mkStudentChips');
    const addBtn = document.getElementById('btnAddStudent');
    const note = document.getElementById('mkPrimaryNote');
    const list = SELECTED_MULTI_STUDENTS;
    if (box) {
        box.innerHTML = list.map((st, i) => `
            <span class="mk-chip${i === 0 ? ' primary' : ''}"${i === 0 && list.length > 1 ? ' title="기준 학생: 목록의 상태·배부·오답이 이 학생 기준입니다."' : ''}>
              ${escapeHTML(st.name)}${i === 0 && list.length > 1 ? '<small>기준</small>' : ''}
              <button type="button" aria-label="${escapeAttr(st.name)} 빼기" onclick="removeMakerStudent('${escapeAttr(st.id)}')">×</button>
            </span>`).join('');
    }
    if (addBtn) addBtn.textContent = list.length ? '+ 학생 추가' : '+ 학생 선택';
    if (note) {
        note.hidden = list.length < 2;
        note.textContent = list.length > 1 ? `목록의 상태·배부·오답은 ${list[0].name} 기준` : '';
    }
    const btn = document.getElementById('btnPrintChecked');
    if (btn) btn.textContent = list.length > 1 ? `🖨️ ${list.length}명에게 출제 및 인쇄` : '🖨️ 과제 출제 및 인쇄';
}

// 예전 '중복출제 취소' 호출 호환: 기준 학생만 남깁니다.
function clearMultiStudent() {
    setMakerStudents(SELECTED_MULTI_STUDENTS.slice(0, 1));
}

/* ===================== [신규] 관리자 Inventory 모드 로직 ===================== */

let INVENTORY_DATA = [];
let MAKER_CART = new Set(); // ★ [추가] 출제 바구니 (중복 방지용 Set)
let invSortCol = '';        // ★ [추가] 현재 정렬 기준 컬럼
let invSortAsc = true;      // ★ [추가] 오름차순 여부

// [추가] 바구니 제어 함수
function addSelectedToCart() {
    const picked = Array.from(INV_CHECKED).filter(q => !MAKER_CART.has(q));
    if (picked.length === 0) {
        showCustomAlert('담을 문제가 선택되지 않았습니다.'); return;
    }
    // 목록에 보이는 순서대로 담습니다.
    const order = new Map(INV_FILTERED.map((r, i) => [r.qid, i]));
    picked.sort((a, b) => (order.has(a) ? order.get(a) : 1e9) - (order.has(b) ? order.get(b) : 1e9)).forEach(q => MAKER_CART.add(q));
    INV_CHECKED.clear();
    updateCartUI();
    _mcApplyOrder();
    renderInventoryTable(); // 담긴 것은 비활성화 처리하기 위해 다시 그림
    // 최근 과제를 보고 있었으면 바구니로 바꾸고, 알림 창 대신 바구니를 잠깐 강조합니다.
    switchCartTab('cart');
    const aside = document.getElementById('createFooter');
    if (aside) { aside.classList.remove('mc-flash'); void aside.offsetWidth; aside.classList.add('mc-flash'); }
}

function clearCart() {
    if(MAKER_CART.size === 0) return;
    showCustomConfirm('바구니를 모두 비우시겠습니까?', () => {
        MAKER_CART.clear();
        updateCartUI();
        renderCartTable();
        renderInventoryTable();
    });
}

// 바구니는 오른쪽에 항상 펼쳐져 있습니다. 예전 호출과 맞추기 위해 이름만 남겨 두고 목록을 다시 그립니다.
function toggleCartList() {
    renderCartTable();
}

// 나갈 과제지: 문항마다 ↻ 바꾸기 / ✕ 빼기, 같은 지문 세트는 묶어서 표시, 끌어서 순서 바꾸기
let MC_SWAP = null;   // ↻ 후보를 펼친 문항 qid
function _mcRow(qid) { return INVENTORY_DATA.find(r => r.qid === qid); }
function _mcGroupKey(r) { return String((r && (r.groupHash || r.qid)) || ''); }
function _mcSetSize(r) {
    const g = _mcGroupKey(r);
    let n = 0; INVENTORY_DATA.forEach(x => { if (_mcGroupKey(x) === g) n++; });
    return n;
}
function renderCartTable() {
    _mkSyncCartTop();
    _mcSyncOrderBtns();
    const box = document.getElementById('cartTbody');
    if (!box) return;
    _mcBindPaperOnce(box);
    if (MAKER_CART.size === 0) {
        MC_SWAP = null;
        box.innerHTML = '<div class="mc-empty">왼쪽 목록에서 문제를 고른 뒤<br>[바구니에 넣기]를 누르면 여기에 쌓입니다.</div>';
        return;
    }
    if (MC_SWAP && !MAKER_CART.has(MC_SWAP)) MC_SWAP = null;
    let prevG = null, i = 0;
    box.innerHTML = Array.from(MAKER_CART).map(qid => {
        const row = _mcRow(qid);
        if (!row) return '';
        i++;
        const g = _mcGroupKey(row), set = _mcSetSize(row) > 1, cont = set && g === prevG;
        prevG = g;
        const num = row.number ? (String(row.number).split('_').slice(3).join('_') || row.number) : '';
        const recent = mkRecentAssignInfo(row);
        const d = parseInt(row.difficulty, 10);
        let html = `<div class="mc-pq${set ? ' set' : ''}${cont ? ' cont' : ''}${recent.length ? ' recent' : ''}${MC_SWAP === qid ? ' swap' : ''}" draggable="true" data-qid="${escapeAttr(qid)}" title="끌어서 순서를 바꿀 수 있습니다.">
          <span class="mc-n">${i}</span>
          <div class="mc-info">
            <div class="mc-src">${num ? `<b>${escapeHTML(num)}번</b> ` : ''}${escapeHTML(_mkSourceText(row))}${set ? ' <span class="mc-set">세트</span>' : ''}</div>
            <div class="mc-meta">${escapeHTML(row.type || '-')}${row.wrongCount > 0 ? ` · <span class="mc-bad">오답 ${row.wrongCount}회</span>` : ''}${recent.length ? ` · <span class="mc-recent">최근 배부 ${recent.map(r => escapeHTML(r.name) + ' ' + _mkMd(r.ts)).join(', ')}</span>` : ''}</div>
          </div>
          <span class="mc-dl${isNaN(d) ? '' : ' d' + Math.min(5, Math.max(1, d))}">${escapeHTML(String(row.difficulty || '-'))}</span>
          ${set ? '' : `<button type="button" class="mc-act" data-mc-act="swap" title="같은 유형·비슷한 난이도로 바꾸기" aria-label="바꾸기">↻</button>`}
          <button type="button" class="mc-act x" data-mc-act="del" title="${set ? '세트 전체 빼기' : '빼기'}" aria-label="빼기">✕</button>
        </div>`;
        if (MC_SWAP === qid) {
            const cands = _mcSwapCands(row);
            html += `<div class="mc-swapbox"><div class="mc-swap-h"><b>비슷한 문제로 바꾸기</b> <span>같은 유형 · 난이도 가까운 순 · 안 푼 것 먼저</span></div>` +
                (cands.length ? cands.map(c => {
                    const cn = c.number ? (String(c.number).split('_').slice(3).join('_') || c.number) : '';
                    const st = c.wrongCount > 0 ? `<span class="mc-bad">오답 ${c.wrongCount}회</span>` : (c.isSolved ? '정답' : '안 품');
                    return `<div class="mc-swap-opt"><span>${cn ? `<b>${escapeHTML(cn)}번</b> ` : ''}${escapeHTML(_mkSourceText(c))} · 난이도 ${escapeHTML(String(c.difficulty || '-'))} · ${st}</span>
                      <button type="button" class="mc-act pri" data-mc-act="pick" data-new="${escapeAttr(c.qid)}">이걸로</button></div>`;
                }).join('') : '<div class="mc-swap-none">지금 조건 안에 바꿀 같은 유형 문제가 없습니다. 왼쪽 출처를 넓혀 보십시오.</div>') + '</div>';
        }
        return html;
    }).join('');
}

// ↻ 후보: 같은 유형, 세트 아님, 과제지에 없음, 같은 원본(기출·변형) 아님, 왼쪽 출처·더 거르기 조건 안에서
function _mcSwapCands(row) {
    const on = id => !!(document.getElementById(id) || {}).checked;
    const exSolved = on('chkInvExcludeSolved'), exDesc = on('chkExcludeDescriptive'), exRecent = on('chkExcludeRecentAsg'), onlyOrig = _mkOnlyOrig();
    const effSrc = _mkEffectiveSrc();
    const d = parseInt(row.difficulty, 10) || 0, type = String(row.type || '');
    const origin = _wkOriginId(row);
    const inSrc = r => {
        if (!effSrc.size) return true;
        const p = _mkRowPath(r); let k = '';
        for (let i = 0; i < p.length && p[i]; i++) { k = k ? k + _SEP + p[i] : p[i]; if (effSrc.has(k)) return true; }
        return false;
    };
    return INVENTORY_DATA.filter(r => {
        if (MAKER_CART.has(r.qid) || String(r.type || '') !== type || _mcSetSize(r) > 1) return false;
        if ((exSolved && r.isSolved) || (exDesc && String(r.type).includes('서술형')) || (onlyOrig && !_mkIsMockOrig(r))) return false;
        if (exRecent && mkRecentAssignInfo(r).length) return false;
        if (_wkOriginId(r) === origin || !inSrc(r)) return false;
        return true;
    }).sort((a, b) => (Math.abs((parseInt(a.difficulty, 10) || 0) - d) - Math.abs((parseInt(b.difficulty, 10) || 0) - d))
        || ((a.isSolved ? 1 : 0) - (b.isSolved ? 1 : 0)) || ((a.assignCount || 0) - (b.assignCount || 0))).slice(0, 3);
}

let _mcDrag = null;
function _mcBindPaperOnce(box) {
    if (box._mcBound) return;
    box._mcBound = true;
    box.addEventListener('click', e => {
        const b = e.target.closest('[data-mc-act]');
        if (!b) return;
        const item = b.closest('.mc-pq'), act = b.dataset.mcAct;
        if (act === 'swap' && item) { MC_SWAP = MC_SWAP === item.dataset.qid ? null : item.dataset.qid; renderCartTable(); return; }
        if (act === 'del' && item) { removeFromCart(item.dataset.qid); return; }
        if (act === 'pick' && MC_SWAP) {
            // 같은 자리에 넣습니다.
            const arr = Array.from(MAKER_CART), at = arr.indexOf(MC_SWAP), nq = b.dataset.new;
            if (at >= 0) arr[at] = nq;
            MAKER_CART = new Set(arr); MC_SWAP = null;
            updateCartUI(); renderCartTable(); renderInventoryTable();
            const el = box.querySelector(`.mc-pq[data-qid="${CSS.escape(nq)}"]`);
            if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'nearest' }); }
        }
    });
    box.addEventListener('dragstart', e => {
        const it = e.target.closest('.mc-pq'); if (!it) return;
        _mcDrag = it; it.classList.add('drag');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', it.dataset.qid); } catch (x) {}
    });
    box.addEventListener('dragover', e => {
        if (!_mcDrag) return;
        const it = e.target.closest('.mc-pq'); if (!it || it === _mcDrag) return;
        e.preventDefault();
        const r = it.getBoundingClientRect();
        box.insertBefore(_mcDrag, (e.clientY - r.top) > r.height / 2 ? it.nextSibling : it);
    });
    box.addEventListener('drop', e => { if (_mcDrag) e.preventDefault(); });
    box.addEventListener('dragend', () => {
        if (!_mcDrag) return;
        _mcDrag.classList.remove('drag'); _mcDrag = null;
        syncCartOrder();
    });
}

function syncCartOrder() {
    const items = document.querySelectorAll('#cartTbody .mc-pq[data-qid]');
    const arr = Array.from(items).map(el => el.dataset.qid);
    // 세트는 떨어지지 않게: 세트의 첫 문항 자리에 나머지를 모읍니다.
    const seen = new Set(), out = [];
    arr.forEach(q => {
        if (seen.has(q)) return;
        const g = _mcGroupKey(_mcRow(q));
        arr.filter(x => !seen.has(x) && _mcGroupKey(_mcRow(x)) === g).forEach(x => { seen.add(x); out.push(x); });
    });
    MAKER_CART = new Set(out);
    _mcSetOrder('custom', true);
    renderCartTable();
}

// 출제 순서: 섞기(세트 단위 무작위) / 번호순 / 유형별 / 쉬운 것부터 / 직접(끌어서)
let MC_ORDER = (function () { try { return localStorage.getItem('k2_mc_order') || 'mix'; } catch (e) { return 'mix'; } })();
const MC_ORDER_SORT = { number: 'number_asc', type: 'type_asc', diff: 'difficulty_asc' };
function _mcSetOrder(o, keep) {
    MC_ORDER = ['mix', 'number', 'type', 'diff', 'custom'].includes(o) ? o : 'mix';
    if (MC_ORDER !== 'custom') { try { localStorage.setItem('k2_mc_order', MC_ORDER); } catch (e) {} }
    const chk = document.getElementById('chkCartOrder');
    if (chk) chk.checked = MC_ORDER !== 'mix';
    if (!keep) _mcApplyOrder();
    _mcSyncOrderBtns();
}
function _mcApplyOrder() {
    const t = MC_ORDER_SORT[MC_ORDER];
    if (t) sortCartList(t); else renderCartTable();
}
function _mcSyncOrderBtns() {
    document.querySelectorAll('#createFooter [data-mc-ord]').forEach(b => {
        b.classList.toggle('on', b.dataset.mcOrd === MC_ORDER);
        if (b.dataset.mcOrd === 'custom') b.disabled = MC_ORDER !== 'custom';
    });
    const chk = document.getElementById('chkCartOrder');
    if (chk) chk.checked = MC_ORDER !== 'mix';
}
(function () {
    const bind = () => {
        const bar = document.querySelector('#createFooter .mc-ord');
        if (bar && !bar._bound) { bar._bound = true; bar.addEventListener('click', e => { const b = e.target.closest('[data-mc-ord]'); if (b && !b.disabled) _mcSetOrder(b.dataset.mcOrd); }); }
        _mcSyncOrderBtns();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();

function sortCartList(type) {
    if (!type || MAKER_CART.size === 0) return;
    
    const arr = Array.from(MAKER_CART).map(qid => {
        return INVENTORY_DATA.find(r => r.qid === qid) || { qid: qid };
    });
    
    const parts = type.split('_');
    const col = parts[0];
    const isAsc = parts[1] === 'asc';
    
    arr.sort((a, b) => {
        // 유형: 모의고사 순서(목적 → 심경 → … → 장문). 쪽 미리보기 '유형별'·주간평가 '유형 순'과 같음
        if (col === 'type') return isAsc ? mkCompareType(a.type, b.type) : mkCompareType(b.type, a.type);
        let valA = '', valB = '';

        if (col === 'wrong') {
            valA = a.wrongCount || 0;
            valB = b.wrongCount || 0;
        } else if (col === 'source') {
            valA = [a.grade, a.year, a.month, a.detail].filter(Boolean).join(' ');
            valB = [b.grade, b.year, b.month, b.detail].filter(Boolean).join(' ');
        } else if (col === 'type') {
            valA = a.type || '';
            valB = b.type || '';
        } else if (col === 'difficulty') {
            valA = Number(a.difficulty) || 0;
            valB = Number(b.difficulty) || 0;
        } else if (col === 'number') {
            const numA = parseFloat(String(a.number).replace(/[^0-9.]/g, ''));
            const numB = parseFloat(String(b.number).replace(/[^0-9.]/g, ''));
            valA = isNaN(numA) ? (a.number || a.qid) : numA;
            valB = isNaN(numB) ? (b.number || b.qid) : numB;
        }

        if (typeof valA === 'number' && typeof valB === 'number') {
            return isAsc ? valA - valB : valB - valA;
        } else {
            const strA = String(valA).toLowerCase();
            const strB = String(valB).toLowerCase();
            if (strA < strB) return isAsc ? -1 : 1;
            if (strA > strB) return isAsc ? 1 : -1;
            return 0;
        }
    });
    
    MAKER_CART.clear();
    // 같은 지문 세트는 떨어지지 않게 모읍니다.
    arr.forEach(item => {
        if (MAKER_CART.has(item.qid)) return;
        const g = _mcGroupKey(item);
        arr.filter(x => x.qid && _mcGroupKey(x) === g).forEach(x => MAKER_CART.add(x.qid));
    });
    renderCartTable();
}

// [신규] 바구니에서 개별 문항 제거
function removeFromCart(qid) {
    if (MAKER_CART.has(qid)) {
        const row = _mcRow(qid);
        const g = row ? _mcGroupKey(row) : '';
        if (row && _mcSetSize(row) > 1) Array.from(MAKER_CART).forEach(q => { if (_mcGroupKey(_mcRow(q)) === g) MAKER_CART.delete(q); });
        MAKER_CART.delete(qid);
        updateCartUI();
        
        // 뒷 배경의 메인 테이블 체크박스 및 흐림 효과 해제
        renderInventoryTable(); 
        
        // 바구니 화면 즉시 갱신
        renderCartTable(); 
        

    }
}

function updateCartUI() {
    const display = document.getElementById('cartCountDisplay');
    if(display) display.innerText = MAKER_CART.size;
    renderCartDiffSummary();
}

// [신규] 관리자용 탭 상태 객체
const invSelState = {
    'm1': { years: new Set(), months: new Set(), details: new Set() },
    'm2': { years: new Set(), months: new Set(), details: new Set() },
    'm3': { years: new Set(), months: new Set(), details: new Set() },
    'h1': { years: new Set(), months: new Set(), details: new Set() },
    'h2': { years: new Set(), months: new Set(), details: new Set() },
    'h3': { years: new Set(), months: new Set(), details: new Set() },
    'common': { types: new Set(), difficulties: new Set() }
};

// 1. 문제 목록 불러오기 (서버 호출)
let INVENTORY_REQUEST_SEQUENCE = 0;
function loadInventoryData(opts) {
  // opts.keep: 기준 학생만 바뀐 경우 — 바구니·필터·제목은 그대로 두고 학생 기록만 새로 받습니다.
  const keep = !!(opts && opts.keep === true);
  const requestSequence = ++INVENTORY_REQUEST_SEQUENCE;
  const requestUser = CURRENT_USER;
  // ★ [수정] 드롭다운(Select)과 입력창(Input) 둘 다 확인
  const selectEl = document.getElementById('targetStudentSelect');
  const inputEl = document.getElementById('targetStudentName');
  
  // 값이 있는 쪽을 선택 (드롭다운 우선)
  const val = selectEl ? selectEl.value : (inputEl ? inputEl.value : '');
  
  if(!val) { 
    showCustomAlert('학생을 선택하거나 이름을 입력해 주십시오.'); 
    return;
  }

  if (!keep) {
  // [추가] 새 학생을 불러올 때 기존 설정(바구니, 제목, 필터) 모두 초기화
  MAKER_CART.clear();
  updateCartUI();
  MAKER_INSIGHT = null;
  renderMakerInsight();
  const cartPanel = document.getElementById('cartListPanel');
  if (cartPanel && cartPanel.classList.contains('open')) toggleCartList();

  const titleInput = document.getElementById('customTitleInput');
  if (titleInput) titleInput.value = '';
  ['m1', 'm2', 'm3', 'h1', 'h2', 'h3'].forEach(g => {
      invSelState[g].years.clear();
      invSelState[g].months.clear();
      invSelState[g].details.clear();
  });
  invSelState.common.types.clear();
  invSelState.common.difficulties.clear();
  INV_SRC_SEL.clear();
  INV_SRC_OPEN.clear();
  INV_CHECKED.clear();

  if (document.getElementById('chkInvExcludeSolved')) document.getElementById('chkInvExcludeSolved').checked = false;
  if (document.getElementById('invMinWrongCount')) document.getElementById('invMinWrongCount').value = '';
  if (document.getElementById('invNumberSearch')) document.getElementById('invNumberSearch').value = '';
  // 기본값: 원문만 · 최근 30일 배부 제외 · 서술형 제외
  if (document.getElementById('chkOnlyOriginal')) document.getElementById('chkOnlyOriginal').checked = true;
  if (document.getElementById('chkExcludeRecentAsg')) document.getElementById('chkExcludeRecentAsg').checked = true;
  if (document.getElementById('chkExcludeDescriptive')) document.getElementById('chkExcludeDescriptive').checked = true;
  } else {
    MAKER_INSIGHT = null;
    renderMakerInsight();
  }

  // ★ [추가] 선택된 학생의 이름 찾기 (ID로 목록 검색)
  let displayName = val;
  if (MANAGED_STUDENTS && Array.isArray(MANAGED_STUDENTS)) {
      const found = MANAGED_STUDENTS.find(s => s.id === val);
      if (found) displayName = found.name;
  }

  const loadEl = document.getElementById('loadingOverlay');
  if(loadEl) {
    // ★ [수정] 로딩 문구에 학생 이름 포함
    loadEl.querySelector('.loading-text').innerHTML = 
        `<span style="color:#005c82; font-weight:bold; font-size:1.1em;">${displayName}</span> 학생의 기록을 불러오는 중...`;
    loadEl.classList.add('active');
  }

  // 학생을 불러오면 오른쪽 칸의 [최근 과제]를 열고 함께 받습니다. (문항 목록과 동시에 받아 기다리는 시간을 늘리지 않음)
  // 문항을 바구니에 넣으면 바구니로 돌아갑니다(addSelectedToCart).
  RECENT_LOADED_FOR = '';
  switchCartTab('recent');

  // 이 화면에서 이미 받은 학생이면 기억한 것을 바로 보여 주고, 오래됐으면 뒤에서 새로 받아 바꿉니다.
  const remembered = mkStatsHit(val);
  const rememberedAt = remembered ? remembered.at : 0;
  fetchInventoryRows(val).then(data => {
    if (requestSequence !== INVENTORY_REQUEST_SEQUENCE || CURRENT_USER !== requestUser || (selectEl && selectEl.value !== val)) return;
    if(loadEl) loadEl.classList.remove('active');

    INVENTORY_DATA = (data || []).filter(q => q && q.qid);

    if(INVENTORY_DATA.length === 0) { showCustomAlert('등록된 문제가 없습니다.'); return; }

    document.getElementById('inventorySection').style.display = 'flex';
    if (!keep) initInventoryFilters(); else { _mkBuildSrcTree(); renderSrcTree(); }
    renderMakerInsight();
    renderInventoryTable();
    renderCartTable();
    if (rememberedAt && Date.now() - rememberedAt > MK_STATS_FRESH_MS) refreshInventoryStats();

  }, err => {
    if (requestSequence !== INVENTORY_REQUEST_SEQUENCE || CURRENT_USER !== requestUser) return;
    if(loadEl) loadEl.classList.remove('active');
    showCustomAlert('오류 발생: ' + err);
  });
}

// [신규] 관리자 탭 전환
function switchInvGradeTab(gradeId) {
    const container = document.getElementById('filterContainer');
    if(!container) return;

    container.querySelectorAll('.grade-tab').forEach(el => {
        el.classList.toggle('active', el.getAttribute('onclick').includes(gradeId));
    });
    const panels = container.querySelectorAll('.grade-panel');
    panels.forEach(el => el.classList.remove('active'));
    
    const targetPanel = document.getElementById('inv_gp_' + gradeId);
    if(targetPanel) targetPanel.classList.add('active');
}

// 모의고사 문제 유형 순서 (유형 거르기 목록 · 주간평가 '유형 순' · 쪽 미리보기 '유형별'이 함께 씀)
// 유형 이름에 들어 있는 첫 키워드의 자리로 순서를 정합니다. 예: "빈칸 추론"은 "빈칸" 자리.
const MK_TYPE_ORDER = [
      "목적", 
      "심경", "분위기", "심경, 분위기", "심경/분위기",
      "주장", 
      "함축", "함축의미", "밑줄", "함축 의미 추론",
      "요지", 
      "주제", 
      "제목", 
      "도표", 
      "설명문",
      "실용문", "안내문", "일치", "불일치", "내용일치","지칭",
      "어법", "어법성 판단",
      "어휘", "낱말", "문맥상 낱말","영영풀이",
      "빈칸", "빈칸추론", "빈칸 추론",
      "흐름", "무관", "무관한 문장", 
      "순서", "글의 순서", "이어질 글의 순서",
      "삽입", "문장 삽입", "문장 넣기",
      "요약", "요약문", "문단 요약",
      "장문(41~42)", "장문1", "41~42",
      "장문(43~45)", "장문2", "43~45","복합문단",
      "서술형"
];
// 목록에 없는 유형은 맨 뒤(999)
function mkTypeRank(t) { const i = MK_TYPE_ORDER.findIndex(key => String(t || '').includes(key)); return i === -1 ? 999 : i; }
// 유형 순서대로, 같으면(혹은 둘 다 없으면) 가나다순
function mkCompareType(a, b) { return (mkTypeRank(a) - mkTypeRank(b)) || String(a || '').localeCompare(String(b || '')); }

// 2. 필터 버튼 생성 (탭 대응)
function initInventoryFilters() {
  const sortByType = mkCompareType;

  // 3. 데이터 추출 및 정렬
  const distinct = (key) => [...new Set(INVENTORY_DATA.map(x => x[key]).filter(Boolean))].sort();
  
  // 관리자용 칩 렌더러 (콜백 함수 지원 추가)
  const renderInvChipsV2 = (containerId, items, category, stateObj, onChangeCallback) => {
      const box = document.getElementById(containerId);
      if(!box) return;
      box.innerHTML = '';
      
      const allBtn = document.createElement('span');
      allBtn.className = 'inv-chip';
      allBtn.textContent = '전체';
      const currentSet = stateObj[category];
      
      const updateAll = () => {
           const isAll = items.length > 0 && currentSet.size === items.length;
           allBtn.classList.toggle('selected', isAll);
      };
      
      allBtn.onclick = () => {
        if(allBtn.classList.contains('selected')) {
            currentSet.clear();
        } else {
            const excludeDescriptive = document.getElementById('chkExcludeDescriptive') ? document.getElementById('chkExcludeDescriptive').checked : false;
            
            items.forEach(i => {
                // [추가] 유형(Types) 필터이면서 서술형 제외가 체크된 경우, '서술형'은 건너뜀
                if (category === 'types' && excludeDescriptive && String(i).includes('서술형')) {
                    return; 
                }
                currentSet.add(i);
            });
        }
        updateAll();
        renderInvChipsV2(containerId, items, category, stateObj, onChangeCallback); 
        if(onChangeCallback) onChangeCallback();
        else renderInventoryTable();
    };
      box.appendChild(allBtn);

      items.forEach(item => {
          const chip = document.createElement('span');
          chip.className = 'inv-chip';
          if(currentSet.has(item)) chip.classList.add('selected');
          chip.textContent = item;
          
          chip.onclick = () => {
              if(currentSet.has(item)) currentSet.delete(item);
              else currentSet.add(item);
              
              chip.classList.toggle('selected', currentSet.has(item));
              updateAll();
              if(onChangeCallback) onChangeCallback();
              else renderInventoryTable();
          };
          box.appendChild(chip);
      });
      updateAll();
  };

  // ★ [핵심] 유형(Type)은 위에서 만든 사용자 지정 순서(sortByType)로 정렬
  const allTypes = [...new Set(INVENTORY_DATA.map(x => x.type).filter(Boolean))].sort(sortByType);
  // ★ 난이도는 숫자 크기대로 정렬 (1 -> 2 -> 3...)
  const allDiffs = [...new Set(INVENTORY_DATA.map(x => x.difficulty).filter(Boolean))]
      .sort((a, b) => Number(a) - Number(b));
  MK_ALL_TYPES = allTypes;
  initInventoryChips = () => {
      renderTypeList();
      renderInvChipsV2('invDiffChips', allDiffs, 'difficulties', invSelState['common']);
  };
  initInventoryChips();
  // 출처: 학년 → 연도 → 월 → 세부항목 체크 목록
  _mkBuildSrcTree();
  renderSrcTree();
  if (typeof renderMakerPresets === 'function') renderMakerPresets();
}
let initInventoryChips = () => {};
let MK_ALL_TYPES = [];

/* 문제 유형: 체크 목록(출처와 같은 모양). 숫자는 지금 고른 출처 안의 문항 수입니다. */
function renderTypeList() {
  const box = document.getElementById('invTypeChips');
  if (!box) return;
  box.className = 'mk-tree mk-typelist';
  if (!MK_ALL_TYPES.length) { box.innerHTML = '<div class="mk-tree-empty">학생을 고르면 유형 목록이 나옵니다.</div>'; return; }
  const eff = _mkEffectiveSrc();
  const cnt = new Map();
  const onlyOrig = _mkOnlyOrig();
  INVENTORY_DATA.forEach(r => {
    if (onlyOrig && !_mkIsMockOrig(r)) return;
    if (eff.size) {
      const p = _mkRowPath(r); let k = '', ok = false;
      for (let i = 0; i < p.length && p[i]; i++) { k = k ? k + _SEP + p[i] : p[i]; if (eff.has(k)) { ok = true; break; } }
      if (!ok) return;
    }
    cnt.set(r.type, (cnt.get(r.type) || 0) + 1);
  });
  const sel = invSelState.common.types;
  const exDesc = !!(document.getElementById('chkExcludeDescriptive') || {}).checked;
  const pickable = MK_ALL_TYPES.filter(t => !(exDesc && String(t).includes('서술형')));
  const allOn = pickable.length > 0 && pickable.every(t => sel.has(t));
  const total = pickable.reduce((a, t) => a + (cnt.get(t) || 0), 0);
  const row = (val, label, on, n, extra) => `<div class="mk-tree-row${on ? ' on' : ''}${extra || ''}" data-type-row="${escapeAttr(val)}">
      <input type="checkbox" data-type="${escapeAttr(val)}"${on ? ' checked' : ''} aria-label="${escapeAttr(label)}">
      <span class="mk-tree-name">${escapeHTML(label)}</span><span class="mk-tree-fill"></span>
      <span class="mk-tree-cnt">${n}</span></div>`;
  box.innerHTML = row('__all__', '전체', allOn, total, ' mk-type-all')
    + MK_ALL_TYPES.map(t => row(t, t, sel.has(t), cnt.get(t) || 0, (exDesc && String(t).includes('서술형')) ? ' mk-type-off' : '')).join('');
}
function _mkOnTypeClick(e) {
  const rowEl = e.target.closest('.mk-tree-row[data-type-row]');
  if (!rowEl) return;
  const val = rowEl.dataset.typeRow;
  const cb = rowEl.querySelector('input[data-type]');
  const sel = invSelState.common.types;
  // 줄 어디를 눌러도 체크가 바뀝니다(체크 상자를 직접 누른 경우는 브라우저가 이미 바꿈).
  const on = e.target === cb ? cb.checked : !cb.checked;
  if (val === '__all__') {
    const exDesc = !!(document.getElementById('chkExcludeDescriptive') || {}).checked;
    sel.clear();
    if (on) MK_ALL_TYPES.forEach(t => { if (!(exDesc && String(t).includes('서술형'))) sel.add(t); });
  } else {
    if (on) sel.add(val); else sel.delete(val);
  }
  renderTypeList();
  renderInventoryTable();
}

// 3. 테이블 렌더링 (OR 필터 적용)
/* ===================== 과제출제 목록 (A안) =====================
 * - 출처: 학년 → 연도 → 월 → 세부항목 체크 목록(INV_SRC_SEL, 경로 단위). 위 단계만 체크하면 그 아래 전체.
 * - 고른 문제는 화면이 아니라 INV_CHECKED(데이터)로 기억합니다 → 100줄씩 나눠 그려도 선택·랜덤·담기가 정확합니다.
 * - 정렬: 문제(출처 순)·유형·난이도·기록·정답률 중 체크한 것을 이 순서대로 1·2·3… 순위로, 항목마다 오름/내림.
 * - 정답률: 기준 학생의 최근 30일 첫 시도 정답률(과제출제 '불러오기' 때 함께 받은 자료, 추가 요청 없음).
 */
const INV_SRC_SEL = new Set();     // 체크한 출처 경로 (예: "고1", "고1\u00012024", ...)
const INV_CHECKED = new Set();     // 목록에서 고른 문항 qid
const INV_PAGE = 100;              // 한 번에 그리는 줄 수
let INV_SRC_TREE = null;           // { children: Map(name → node) }
let INV_FILTERED = [];             // 마지막으로 거른·정렬한 목록
let INV_SHOWN = 0;
let _invMoreObserver = null;
const MK_GRADE_ORDER = ['중1', '중2', '중3', '고1', '고2', '고3'];
const MK_SORT_KEYS = [['src', '문제'], ['type', '유형'], ['diff', '난이도'], ['rec', '기록'], ['rate', '정답률']];
const MK_SORT = { on: { src: true }, dir: { src: 1, type: 1, diff: 1, rec: 1, rate: -1 } };
(function () { try { const s = JSON.parse(localStorage.getItem('k2_mk_sort') || 'null'); if (s && s.on && s.dir) { MK_SORT.on = s.on; Object.assign(MK_SORT.dir, s.dir); } } catch (e) {} })();
function _mkSaveSort() { try { localStorage.setItem('k2_mk_sort', JSON.stringify(MK_SORT)); } catch (e) {} }

const _SEP = '\u0001';
function _mkRowPath(r) { return [r.grade, r.year, r.month, r.detail].map(v => String(v == null ? '' : v).trim()); }
function _mkMonthNum(m) { const n = parseInt(String(m).replace(/[^0-9]/g, ''), 10); return isNaN(n) ? 999 : n; }
function _mkGradeIdx(g) { const i = MK_GRADE_ORDER.indexOf(String(g)); return i < 0 ? 99 : i; }

// 출처 트리(문항 수 포함)를 한 번 만들어 둡니다.
function _mkBuildSrcTree() {
  const root = { children: new Map(), count: 0 };
  INVENTORY_DATA.forEach(r => {
    let node = root, key = '';
    const path = _mkRowPath(r);
    for (let lv = 0; lv < path.length; lv++) {
      const name = path[lv];
      if (!name) break;
      key = key ? key + _SEP + name : name;
      let ch = node.children.get(name);
      if (!ch) { ch = { name: name, key: key, level: lv, count: 0, children: new Map() }; node.children.set(name, ch); }
      ch.count++;
      node = ch;
    }
  });
  INV_SRC_TREE = root;
}
function _mkSortedChildren(node) {
  const arr = Array.from(node.children.values());
  const lv = arr.length ? arr[0].level : 0;
  return arr.sort((a, b) => {
    if (lv === 0) return _mkGradeIdx(a.name) - _mkGradeIdx(b.name) || a.name.localeCompare(b.name);
    if (lv === 1) return String(a.name).localeCompare(String(b.name), undefined, { numeric: true });   // 연도 오름차순 (오래된 연도 먼저)
    if (lv === 2) return _mkMonthNum(a.name) - _mkMonthNum(b.name) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name, undefined, { numeric: true });
  });
}
const INV_SRC_OPEN = new Set();   // 펼쳐 둔 출처 경로(체크와 따로)
function _mkFindNode(key) {
  let n = INV_SRC_TREE;
  for (const part of String(key).split(_SEP)) { n = n && n.children.get(part); }
  return n || null;
}
function _mkDescKeys(node, out) {
  node.children.forEach(ch => { out.push(ch.key); _mkDescKeys(ch, out); });
  return out;
}
// 그 항목과 아래 항목이 모두 체크되어 있는지
function _mkAllChecked(node) {
  return INV_SRC_SEL.has(node.key) && _mkDescKeys(node, []).every(k => INV_SRC_SEL.has(k));
}
/* 출처 보기: 'year' = 학년 → 연도 → 월, 'month' = 학년 → 월 → 연도.
 * 고른 값(INV_SRC_SEL)은 어느 보기에서나 '학년/연도/월/세부' 경로 그대로이고, 보여 주는 순서만 다릅니다.
 * 월 줄은 그 월이 있는 연도들의 경로를 한꺼번에 다룹니다. 교재·학교 기출은 월 자리에 이름이 있어 월 아래에 이름으로 나옵니다.
 */
let MK_SRC_VIEW = 'year';
try { if (localStorage.getItem('k2_mk_src_view') === 'month') MK_SRC_VIEW = 'month'; } catch (e) {}
const _MSEP = '\u0002';            // 월 줄의 키: 학년 + _MSEP + 월 이름
function _mkMonthName(n) { const m = /^(\d{1,2})월?$/.exec(String(n).trim()); return m ? Number(m[1]) + '월' : String(n); }
function _mkMonthGroups(gradeNode) {
  const map = new Map();
  _mkSortedChildren(gradeNode).forEach(y => {
    y.children.forEach(m => {
      const name = _mkMonthName(m.name);
      if (!map.has(name)) map.set(name, { name: name, key: gradeNode.key + _MSEP + name, count: 0, nodes: [] });
      const g = map.get(name);
      g.count += m.count;
      g.nodes.push({ year: y.name, yearKey: y.key, node: m });
    });
  });
  const no = g => { const m = /^(\d+)월$/.exec(g.name); return m ? Number(m[1]) : 999; };
  return Array.from(map.values()).sort((a, b) => no(a) - no(b) || a.name.localeCompare(b.name, undefined, { numeric: true }));
}
function _mkFindMonth(key) {
  const [gk, name] = String(key).split(_MSEP);
  const g = _mkFindNode(gk);
  return g ? _mkMonthGroups(g).find(x => x.name === name) || null : null;
}
function _mkSrcDelete(key) {
  Array.from(INV_SRC_SEL).forEach(k => { if (k === key || k.indexOf(key + _SEP) === 0) INV_SRC_SEL.delete(k); });
}
// 여러 연도의 같은 월을 한꺼번에 해제. 연도만 체크로 남으면 그 연도 전체가 걸리므로, 아래가 빈 연도의 체크도 풉니다.
function _mkSrcDeleteMonths(keys) {
  keys.forEach(key => {
    _mkSrcDelete(key);
    const yk = key.split(_SEP).slice(0, 2).join(_SEP);
    if (!Array.from(INV_SRC_SEL).some(k => k.indexOf(yk + _SEP) === 0)) INV_SRC_SEL.delete(yk);
  });
}
function setMkSrcView(v) {
  MK_SRC_VIEW = v === 'month' ? 'month' : 'year';
  try { localStorage.setItem('k2_mk_src_view', MK_SRC_VIEW); } catch (e) {}
  const acc = document.querySelector('.mk-acc[data-acc="src"]');
  if (acc) acc.open = true;
  renderSrcTree();
}
/* 출처 목록 조작
 * - 체크 상자: 그 항목만 체크/해제(해제하면 아래 항목도 함께 해제). 체크하면 아래 목록이 펼쳐집니다(월 줄은 펼치지 않음).
 * - 이름(글자): 그 항목과 아래 항목 전부를 한 번에 체크(이미 전부 체크돼 있으면 전부 해제)
 * - 빈 곳(줄의 나머지 부분 · ▸): 체크하지 않고 아래 목록만 펼치기/접기
 * - 가로줄 체크: 아래 항목 가운데 일부만 골랐다는 뜻
 */
function renderSrcTree() {
  document.querySelectorAll('.mk-srcview button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.srcView === MK_SRC_VIEW)));
  const box = document.getElementById('invSrcTree');
  if (!box) return;
  if (!INV_SRC_TREE || !INV_SRC_TREE.children.size) { box.innerHTML = '<div class="mk-tree-empty">학생을 고르면 출처 목록이 나옵니다.</div>'; return; }
  const sel = Array.from(INV_SRC_SEL), eff = _mkEffectiveSrc();
  const below = key => sel.some(k => k.indexOf(key + _SEP) === 0);
  const row = o => {
    const open = o.hasKids && INV_SRC_OPEN.has(o.openKey || o.key);
    const all = o.on && o.hasKids && o.all;
    return `<div class="mk-tree-node lv${o.depth}">
      <div class="mk-tree-row${o.on ? ' on' : ''}${all ? ' all' : ''}" data-row="${escapeAttr(o.key)}"${o.openKey ? ` data-open="${escapeAttr(o.openKey)}"` : ''}>
        <input type="checkbox" data-src="${escapeAttr(o.key)}"${o.on ? ' checked' : ''}${!o.on && o.half ? ' data-half' : ''} aria-label="${escapeAttr(o.name)} 체크">
        <span class="mk-tree-name" data-src-all="${escapeAttr(o.key)}" title="${o.hasKids ? '누르면 아래 항목까지 전부 체크' : '누르면 체크'}">${escapeHTML(o.name)}</span>
        <span class="mk-tree-fill"${o.hasKids ? ` title="${open ? '접기' : '펼치기'}"` : ''}></span>
        <span class="mk-tree-cnt">${o.count}</span>
        ${o.hasKids ? `<span class="mk-tree-caret" aria-hidden="true">${open ? '▾' : '▸'}</span>` : '<span class="mk-tree-caret"></span>'}
      </div>${open ? `<div class="mk-tree-kids" role="group" aria-label="${escapeAttr(o.name)}">${o.kids()}</div>` : ''}</div>`;
  };
  const nodeRow = (ch, depth, name, kids, half, openKey) => row({
    key: ch.key, name: name || ch.name, depth, count: ch.count, openKey,
    on: INV_SRC_SEL.has(ch.key), half: half || below(ch.key),
    hasKids: ch.children.size > 0, all: _mkAllChecked(ch), kids: kids || (() => draw(ch, depth + 1))
  });
  const draw = (node, depth) => _mkSortedChildren(node).map(ch => nodeRow(ch, depth)).join('');
  const drawMonths = g => _mkMonthGroups(g).map(m => row({
    key: m.key, name: m.name, depth: 1, count: m.count,
    on: m.nodes.every(x => INV_SRC_SEL.has(x.node.key)),
    half: m.nodes.some(x => INV_SRC_SEL.has(x.node.key) || below(x.node.key) || eff.has(x.yearKey)),
    hasKids: true, all: m.nodes.every(x => _mkAllChecked(x.node)),
    kids: () => m.nodes.map(x => nodeRow(x.node, 2, x.year, null, eff.has(x.yearKey))).join('')
  })).join('') + _mkSortedChildren(g).filter(y => !y.children.size).map(y => nodeRow(y, 1)).join('');
  box.innerHTML = MK_SRC_VIEW === 'month'
    ? _mkSortedChildren(INV_SRC_TREE).map(g => nodeRow(g, 0, '', () => drawMonths(g))).join('')
    : draw(INV_SRC_TREE, 0);
  box.querySelectorAll('input[data-half]').forEach(i => { i.indeterminate = true; });
}
function _mkOnSrcChange(e) {
  const cb = e.target.closest('input[data-src]');
  if (!cb) return;
  const key = cb.dataset.src;
  if (key.indexOf(_MSEP) >= 0) {
    const m = _mkFindMonth(key);
    if (!m) return;
    const keys = m.nodes.map(x => x.node.key);
    if (cb.checked) keys.forEach(k => INV_SRC_SEL.add(k)); else _mkSrcDeleteMonths(keys);
  } else if (cb.checked) { INV_SRC_SEL.add(key); INV_SRC_OPEN.add(key); }
  else if (MK_SRC_VIEW === 'month' && key.split(_SEP).length === 3) _mkSrcDeleteMonths([key]);
  else _mkSrcDelete(key);
  renderSrcTree();
  renderInventoryTable();
}
function _mkOnSrcClick(e) {
  if (e.target.closest('input[data-src]')) return;              // 체크 상자는 change에서 처리
  const row = e.target.closest('.mk-tree-row');
  if (!row) return;
  const key = row.dataset.row;
  const month = key.indexOf(_MSEP) >= 0 ? _mkFindMonth(key) : null;
  const node = month ? null : _mkFindNode(key);
  if (!month && !node) return;
  const nodes = month ? month.nodes.map(x => x.node) : [node];
  const nameEl = e.target.closest('[data-src-all]');
  if (nameEl) {
    // 이름: 아래까지 전부 체크 / 전부 해제
    if (nodes.every(_mkAllChecked)) {
      if (month || (MK_SRC_VIEW === 'month' && key.split(_SEP).length === 3)) _mkSrcDeleteMonths(nodes.map(n => n.key));
      else _mkSrcDelete(key);
    } else {
      nodes.forEach(n => [n.key].concat(_mkDescKeys(n, [])).forEach(k => INV_SRC_SEL.add(k)));
      if (node && node.children.size) INV_SRC_OPEN.add(key);
    }
    renderSrcTree();
    renderInventoryTable();
    return;
  }
  // 빈 곳: 펼치기/접기만
  if (node && !node.children.size) return;
  if (INV_SRC_OPEN.has(key)) INV_SRC_OPEN.delete(key); else INV_SRC_OPEN.add(key);
  renderSrcTree();
}
// 고른 출처를 짧게: 같은 학년·월을 모든 연도(또는 3개 연도 이상) 골랐으면 한 묶음으로 → [{ label, keys, title }]
function _mkGroupSrc(keys) {
  const groups = new Map(), out = [];
  keys.forEach(k => {
    const p = k.split(_SEP);
    const id = p.length > 2 ? p[0] + _SEP + p.slice(2).join(_SEP) : k + _MSEP;
    if (!groups.has(id)) { const g = { p, keys: [] }; groups.set(id, g); out.push(g); }
    groups.get(id).keys.push(k);
  });
  return out.reduce((a, g) => {
    const n = g.keys.length, grade = INV_SRC_TREE && INV_SRC_TREE.children.get(g.p[0]);
    const total = grade ? Array.from(grade.children.values()).filter(y => _mkFindNode([g.p[0], y.name].concat(g.p.slice(2)).join(_SEP))).length : 0;
    if (n > 2 || (n === 2 && total === 2)) {
      a.push({ keys: g.keys, label: `${g.p[0]} ${g.p.slice(2).join(' ')} (${n === total ? '모든 연도' : n + '개 연도'})`, title: g.keys.map(k => k.split(_SEP)[1]).join(', ') });
    } else g.keys.forEach(k => a.push({ keys: [k], label: k.split(_SEP).join(' '), title: '' }));
    return a;
  }, []);
}
// 실제로 거르는 데 쓰는 경로: 체크했고, 그 아래를 하나도 체크하지 않은 것 + 아래까지 전부 체크한 것
// (전부 체크한 항목을 빼면, 세부 이름이 없는 문항(원문)이 세부가 있는 문항(변형) 때문에 빠집니다)
function _mkEffectiveSrc() {
  const sel = Array.from(INV_SRC_SEL);
  return new Set(sel.filter(k => {
    if (!sel.some(o => o !== k && o.indexOf(k + _SEP) === 0)) return true;
    const n = INV_SRC_TREE ? _mkFindNode(k) : null;
    return !!n && _mkAllChecked(n);
  }));
}

// 번호 검색(예전 방식 그대로): h1_25_03_21 → '21' 또는 '21_001'로 찾기
function _mkNumMatch(row, q) {
  const rawNum = String(row.number || '').toLowerCase();
  if (rawNum.includes('_')) {
    const parts = rawNum.split('_');
    if (parts.length >= 4) {
      if (parts[3] === q) return true;
      if (parts.slice(3).join('_') === q) return true;
    }
  }
  return rawNum === q;
}
// 모의고사 원문: 시트 이름이 '학년_연도_월'뿐인 문제(h1_24_03!5). 학교 기출·변형·교과서·수능특강 같은 교재 시트는 아닙니다.
function _mkIsMockOrig(r) {
  return /^[hm]\d_\d{2,4}_\d{1,2}$/i.test(String((r && r.qid) || '').split('!')[0].trim())
    && !/기출|변형/.test(String((r && r.month) || '') + ' ' + String((r && r.detail) || ''));
}
function _mkOnlyOrig() { return !!(document.getElementById('chkOnlyOriginal') || {}).checked; }
function _mkSourceText(r) { return [r.grade, r.year, r.month, r.detail].filter(Boolean).join(' '); }
// 검색: 쉼표로 나눈 묶음 중 하나라도 맞으면 통과. 묶음 안의 낱말은 번호이거나 출처 글자에 들어 있어야 함
function _mkSearchMatch(row, groups) {
  if (!groups.length) return true;
  const src = _mkSourceText(row).toLowerCase().replace(/\s+/g, ' ');
  return groups.some(g => g.every(t => _mkNumMatch(row, t) || src.includes(t) || String(row.type || '').toLowerCase().includes(t)));
}
function _mkSearchGroups() {
  const el = document.getElementById('invNumberSearch');
  const q = el ? el.value.trim().toLowerCase() : '';
  if (!q) return [];
  return q.split(',').map(g => g.trim().split(/\s+/).filter(Boolean)).filter(g => g.length);
}

function _mkQidNo(r) {
  const parts = String(r.number || '').split('_');
  const n = parseInt(parts[3], 10);
  return [isNaN(n) ? 9999 : n, parts.slice(4).join('_')];
}
function _mkRecRank(r) {
  if (r.isSolved && !(r.wrongCount > 0)) return 3;  // 한 번에 정답
  if (r.isSolved) return 2;                         // 틀렸다가 고침
  if (r.wrongCount > 0) return 1;                   // 오답(미완)
  return 0;                                         // 안 품
}
function _mkRate(r) {
  const ins = MAKER_INSIGHT;
  const q = ins && ins.qrecent ? ins.qrecent[r.qid] : null;
  if (!q || !q[0]) return null;
  return { rate: Math.round(q[1] / q[0] * 100), t: q[0], c: q[1] };
}
function _mkCompare(a, b) {
  for (const [key] of MK_SORT_KEYS) {
    if (!MK_SORT.on[key]) continue;
    const d = MK_SORT.dir[key] || 1;
    let v = 0;
    if (key === 'src') {
      v = _mkGradeIdx(a.grade) - _mkGradeIdx(b.grade)
        || String(a.year).localeCompare(String(b.year), undefined, { numeric: true })
        || _mkMonthNum(a.month) - _mkMonthNum(b.month)
        || String(a.detail || '').localeCompare(String(b.detail || ''))
        || (_mkQidNo(a)[0] - _mkQidNo(b)[0]) || String(_mkQidNo(a)[1]).localeCompare(String(_mkQidNo(b)[1]), undefined, { numeric: true });
    } else if (key === 'type') {
      v = String(a.type || '').localeCompare(String(b.type || ''));
    } else if (key === 'diff') {
      v = (Number(a.difficulty) || 0) - (Number(b.difficulty) || 0);
    } else if (key === 'rec') {
      v = _mkRecRank(a) - _mkRecRank(b) || String(a.lastTs || '').localeCompare(String(b.lastTs || ''));
    } else if (key === 'rate') {
      const ra = _mkRate(a), rb = _mkRate(b);
      if (!ra && !rb) v = 0; else if (!ra) return 1; else if (!rb) return -1;   // 기록 없는 문항은 항상 뒤로
      else v = ra.rate - rb.rate;
    }
    if (v) return v * d;
  }
  return 0;
}

function renderSortBar() {
  const box = document.getElementById('invSortBar');
  if (!box) return;
  box.innerHTML = '<span class="mk-sort-label">정렬</span>' + MK_SORT_KEYS.map(([k, label], i) => {
    const on = !!MK_SORT.on[k];
    const rank = on ? MK_SORT_KEYS.filter(([kk]) => MK_SORT.on[kk]).findIndex(([kk]) => kk === k) + 1 : 0;
    return `<span class="mk-sort-item${on ? ' on' : ''}">
      <label><input type="checkbox" data-sort-key="${k}"${on ? ' checked' : ''}>${rank ? `<b>${rank}</b>` : ''}${label}</label>
      <button type="button" data-sort-dir="${k}" aria-label="${label} ${MK_SORT.dir[k] > 0 ? '오름차순' : '내림차순'}" title="눌러서 오름/내림 바꾸기">${MK_SORT.dir[k] > 0 ? '▲' : '▼'}</button></span>`;
  }).join('');
}
function _mkOnSortClick(e) {
  const cb = e.target.closest('input[data-sort-key]');
  const db = e.target.closest('button[data-sort-dir]');
  if (cb) {
    MK_SORT.on[cb.dataset.sortKey] = cb.checked;
    if (!MK_SORT_KEYS.some(([k]) => MK_SORT.on[k])) MK_SORT.on.src = true;   // 하나도 없으면 문제 순
  } else if (db) {
    const k = db.dataset.sortDir;
    MK_SORT.dir[k] = -(MK_SORT.dir[k] || 1);
    MK_SORT.on[k] = true;
  } else return;
  _mkSaveSort();
  renderSortBar();
  renderInventoryTable();
}
// 표 머리글을 누르면 그 항목을 정렬에 넣고, 이미 들어 있으면 오름/내림을 바꿉니다.
function mkSortHeader(k) {
  if (MK_SORT.on[k]) MK_SORT.dir[k] = -(MK_SORT.dir[k] || 1); else MK_SORT.on[k] = true;
  _mkSaveSort(); renderSortBar(); renderInventoryTable();
}
// 예전 호출 호환
function sortInventory(col) {
  const map = { source: 'src', number: 'src', type: 'type', difficulty: 'diff', status: 'rec', lastTs: 'rec', wrong: 'rec', assign: 'rec' };
  mkSortHeader(map[col] || 'src');
}

// 목록 위에 켜진 조건 칩
let MK_AC_OPEN = false;      // 켜진 조건 목록 펼침 여부
const MK_AC_MAX = 3;         // 이 개수보다 많으면 "조건 n개가 설정되었습니다 [보기]"로 줄여서 보여 줌
// 출처 칩: 아래까지 전부 체크된 항목은 그 항목 하나로 묶어서 보여 줍니다(예: '고1 2024' 하나).
function _mkSrcChipKeys() {
  const out = [];
  if (!INV_SRC_TREE) return out;
  const eff = _mkEffectiveSrc();
  const visit = (node) => {
    node.children.forEach(ch => {
      if (INV_SRC_SEL.has(ch.key) && _mkAllChecked(ch)) { out.push(ch.key); return; }
      if (eff.has(ch.key)) { out.push(ch.key); return; }
      visit(ch);
    });
  };
  visit(INV_SRC_TREE);
  return out;
}
function _mkRenderActiveChips(count) {
  const box = document.getElementById('invActiveChips');
  if (!box) return;
  const chips = [];
  _mkGroupSrc(_mkSrcChipKeys()).forEach(g => chips.push({ kind: 'src', val: JSON.stringify(g.keys), label: g.label, title: g.title }));
  const types = Array.from(invSelState.common.types);
  if (types.length) chips.push({ kind: 'type', val: '', label: types.length > 3 ? `유형 ${types.length}개` : types.join('·') });
  const diffs = Array.from(invSelState.common.difficulties).map(Number).sort((a, b) => a - b);
  if (diffs.length) chips.push({ kind: 'diff', val: '', label: '난이도 ' + diffs.join(',') });
  const chipHtml = c => `<span class="mk-ac-chip"${c.title ? ` title="${escapeAttr(c.title)}"` : ''}>${escapeHTML(c.label)}<button type="button" aria-label="${escapeAttr(c.label)} 조건 끄기" data-ac-kind="${c.kind}" data-ac-val="${escapeAttr(c.val)}">×</button></span>`;
  if (chips.length <= MK_AC_MAX) {
    MK_AC_OPEN = false;
    box.innerHTML = chips.map(chipHtml).join('');
  } else {
    box.innerHTML = `<span class="mk-ac-sum"><span>조건 <b>${chips.length}</b>개가 설정되었습니다.</span>
        <button type="button" class="mk-ac-toggle" data-ac-toggle aria-expanded="${MK_AC_OPEN}">${MK_AC_OPEN ? '접기 ▴' : '보기 ▾'}</button>
        <button type="button" class="mk-ac-clear" data-ac-clear>모두 해제</button></span>
      ${MK_AC_OPEN ? `<div class="mk-ac-list">${chips.map(chipHtml).join('')}</div>` : ''}`;
  }
  const cnt = document.getElementById('invMatchCount');
  if (cnt) cnt.innerHTML = count == null ? '' : `조건에 맞는 문제 <b>${count}</b>개`;
}
function _mkOnActiveChipClick(e) {
  if (e.target.closest('[data-ac-toggle]')) { MK_AC_OPEN = !MK_AC_OPEN; _mkRenderActiveChips(INV_FILTERED.length); return; }
  if (e.target.closest('[data-ac-clear]')) {
    showCustomConfirm('설정한 조건(출처·유형·난이도)을 모두 해제할까요?', () => { MK_AC_OPEN = false; resetMakerFilters(); });
    return;
  }
  const b = e.target.closest('button[data-ac-kind]');
  if (!b) return;
  const kind = b.dataset.acKind;
  if (kind === 'src') {
    const keys = JSON.parse(b.dataset.acVal);
    if (keys.length > 1) _mkSrcDeleteMonths(keys); else _mkSrcDelete(keys[0]);
    renderSrcTree();
  } else if (kind === 'type') { invSelState.common.types.clear(); initInventoryChips(); }
  else if (kind === 'diff') { invSelState.common.difficulties.clear(); initInventoryChips(); }
  renderInventoryTable();
}

function resetMakerFilters() {
  INV_SRC_SEL.clear();
  INV_SRC_OPEN.clear();
  invSelState.common.types.clear();
  invSelState.common.difficulties.clear();
  INV_CHECKED.clear();
  const s = document.getElementById('invNumberSearch'); if (s) s.value = '';
  const w = document.getElementById('invMinWrongCount'); if (w) w.value = '';
  renderSrcTree();
  initInventoryChips();
  renderInventoryTable();
}

// 3. 표 그리기 (거르기 → 정렬 → 처음 100줄, 스크롤하면 100줄씩 더)
function renderInventoryTable() {
  const tbody = document.getElementById('invTbody');
  if (!tbody) return;
  renderTypeList();
  const recentHint = document.getElementById('invRecentHint');
  if (recentHint) recentHint.hidden = true;
  _mkUpdateHeadArrows();

  if (!INVENTORY_DATA.length) { updateInvCount(); return; }

  const effSrc = _mkEffectiveSrc();
  const hasAnyFilter = effSrc.size > 0 || invSelState.common.types.size > 0 || invSelState.common.difficulties.size > 0;
  if (!hasAnyFilter) {
    INV_FILTERED = []; INV_SHOWN = 0;
    tbody.innerHTML = `<tr><td colspan="6" class="mk-empty-guide">
          <div style="font-size:40px; margin-bottom:12px;">🔍</div>
          <b>원하는 조건을 선택해 주십시오.</b>
          <div>왼쪽에서 출처(학년·연도·월), 난이도, 유형을 고르면 문제 목록이 여기에 표시됩니다.</div></td></tr>`;
    _mkRenderActiveChips(null);
    updateInvCount();
    return;
  }

  const groups = _mkSearchGroups();
  const excludeSolved = !!(document.getElementById('chkInvExcludeSolved') || {}).checked;
  const excludeDescriptive = !!(document.getElementById('chkExcludeDescriptive') || {}).checked;
  const excludeRecent = !!(document.getElementById('chkExcludeRecentAsg') || {}).checked;
  const onlyOrig = _mkOnlyOrig();
  const minWrong = parseInt((document.getElementById('invMinWrongCount') || {}).value, 10) || 0;
  const types = invSelState.common.types, diffs = invSelState.common.difficulties;
  let hiddenRecent = 0, hiddenKind = 0;   // hiddenKind: '원문만' 때문에 숨은 문제

  const filtered = INVENTORY_DATA.filter(row => {
    if (excludeSolved && row.isSolved) return false;
    if (excludeDescriptive && String(row.type).includes('서술형')) return false;
    if (minWrong > 0 && (row.wrongCount || 0) < minWrong) return false;
    if (types.size && !types.has(row.type)) return false;
    if (diffs.size && !diffs.has(row.difficulty)) return false;
    if (effSrc.size) {
      const p = _mkRowPath(row);
      let k = '', ok = false;
      for (let i = 0; i < p.length && p[i]; i++) { k = k ? k + _SEP + p[i] : p[i]; if (effSrc.has(k)) { ok = true; break; } }
      if (!ok) return false;
    }
    if (!_mkSearchMatch(row, groups)) return false;
    if (onlyOrig && !_mkIsMockOrig(row)) { hiddenKind++; return false; }
    // 최근 배부 제외는 다른 조건을 모두 통과한 문제만 셉니다. 바구니에 이미 담은 문제는 그대로 보입니다.
    if (excludeRecent && !MAKER_CART.has(row.qid) && mkRecentAssignInfo(row).length) { hiddenRecent++; return false; }
    return true;
  });
  filtered.sort(_mkCompare);
  INV_FILTERED = filtered;
  // 목록에서 빠진 문제는 선택도 풉니다.
  const visible = new Set(filtered.map(r => r.qid));
  Array.from(INV_CHECKED).forEach(q => { if (!visible.has(q)) INV_CHECKED.delete(q); });

  if (recentHint && hiddenRecent > 0) {
    const names = SELECTED_MULTI_STUDENTS.map(st => st.name).join('·');
    recentHint.innerHTML = `최근 ${MK_RECENT_DAYS}일 안에 ${escapeHTML(names)}에게 낸 문제 ${hiddenRecent}개를 숨겼습니다. <button type="button" onclick="document.getElementById('chkExcludeRecentAsg').checked=false; renderInventoryTable();">숨긴 문제 보기</button>`;
    recentHint.hidden = false;
  }
  _mkRenderActiveChips(filtered.length);

  tbody.innerHTML = '';
  INV_SHOWN = 0;
  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="padding:24px; text-align:center; color:#6b7280;">조건에 맞는 문제가 없습니다.'
      + (hiddenKind ? `<div style="margin-top:8px;">왼쪽 '더 거르기'의 <b>원문만</b> 때문에 ${hiddenKind}문제가 숨어 있습니다. <button type="button" class="mk-ac-toggle" onclick="_mkShowHiddenKind()">숨긴 문제 보기</button></div>` : '')
      + '</td></tr>';
    updateInvCount();
    return;
  }
  _mkRenderMore();
  updateInvCount();
}

function _mkShowHiddenKind() {
  const el = document.getElementById('chkOnlyOriginal'); if (el) el.checked = false;
  renderInventoryTable();
}

function _mkRowHtml(row) {
  const inCart = MAKER_CART.has(row.qid);
  const checked = inCart || INV_CHECKED.has(row.qid);
  const no = _mkQidNo(row);
  const numLabel = row.number ? (String(row.number).split('_').slice(3).join('_') || row.number) : '';
  const recentInfo = mkRecentAssignInfo(row);
  const recentTag = recentInfo.length ? `<span class="mk-recent-tag" title="${escapeAttr(recentInfo.map(r => r.name + ' ' + _mkMd(r.ts)).join(', '))}">최근 배부</span>` : '';
  const rk = _mkRecRank(row);
  const date = row.lastTs ? `<span class="mk-rec-date">${escapeHTML(String(row.lastTs).slice(5).replace('-', '/'))}</span>` : '';
  const rec = rk === 3 ? `<span class="mk-rec ok">정답</span>${date}`
    : rk === 2 ? `<span class="mk-rec fix">오답 ${row.wrongCount}회→정답</span>${date}`
    : rk === 1 ? `<span class="mk-rec bad">오답 ${row.wrongCount}회</span>${date}`
    : '<span class="mk-rec none">안 품</span>';
  const asg = row.assignCount > 0 ? `<span class="mk-rec-asg">배부 ${row.assignCount}</span>` : '';
  const rt = _mkRate(row);
  const rate = rt ? `<span class="mk-rate ${rt.rate >= 80 ? 'hi' : rt.rate >= 50 ? 'mid' : 'lo'}" title="최근 30일 ${rt.t}번 중 ${rt.c}번 정답">${rt.rate}%</span>` : '<span class="mk-rate none">-</span>';
  const cls = ['inv-row'];
  if (inCart) cls.push('in-cart'); else if (checked) cls.push('checked');
  if (recentInfo.length && !inCart) cls.push('recent');
  return `<tr class="${cls.join(' ')}" data-qid="${escapeAttr(row.qid)}">
      <td class="c-chk"><input type="checkbox" class="inv-check" value="${escapeAttr(row.qid)}" data-group="${escapeAttr(row.groupHash)}"${inCart ? ' disabled' : ''}${checked ? ' checked' : ''} aria-label="선택"></td>
      <td class="c-src" title="${escapeAttr(_mkSourceText(row) + (numLabel ? ' ' + numLabel + '번' : ''))}"><button type="button" class="mk-pv-btn${MK_PV_OPEN.has(row.qid) ? ' on' : ''}" data-pv="${escapeAttr(row.qid)}" title="문제 미리보기" aria-label="문제 미리보기">👁</button>${numLabel ? `<b class="mk-no">${escapeHTML(numLabel)}번</b> ` : ''}${recentTag}${inCart ? '<span class="mk-incart">과제지</span> ' : ''}<span class="mk-src">${escapeHTML(_mkSourceText(row))}</span></td>
      <td class="c-type">${escapeHTML(row.type || '-')}</td>
      <td class="c-diff">${escapeHTML(String(row.difficulty || '-'))}</td>
      <td class="c-rec">${rec}${asg}</td>
      <td class="c-rate">${rate}</td>
    </tr>${MK_PV_OPEN.has(row.qid) ? _mkPvRowHtml(row.qid) : ''}`;
}
function _mkRenderMore() {
  const tbody = document.getElementById('invTbody');
  if (!tbody) return;
  const old = tbody.querySelector('tr.inv-more');
  if (old) old.remove();
  const end = Math.min(INV_FILTERED.length, INV_SHOWN + INV_PAGE);
  tbody.insertAdjacentHTML('beforeend', INV_FILTERED.slice(INV_SHOWN, end).map(_mkRowHtml).join(''));
  INV_SHOWN = end;
  if (INV_SHOWN < INV_FILTERED.length) {
    tbody.insertAdjacentHTML('beforeend', `<tr class="inv-more"><td colspan="6"><button type="button" onclick="_mkRenderMore()">${INV_FILTERED.length - INV_SHOWN}개 더 보기</button></td></tr>`);
    const more = tbody.querySelector('tr.inv-more');
    if (window.IntersectionObserver) {
      if (_invMoreObserver) _invMoreObserver.disconnect();
      _invMoreObserver = new IntersectionObserver(ents => { if (ents.some(x => x.isIntersecting)) { _invMoreObserver.disconnect(); _mkRenderMore(); } },
        { root: document.querySelector('#inventorySection .inv-table-wrap'), rootMargin: '300px' });
      _invMoreObserver.observe(more);
    }
  }
}
function _mkUpdateHeadArrows() {
  document.querySelectorAll('#invTable th[data-sort-head]').forEach(th => {
    const k = th.dataset.sortHead;
    const sp = th.querySelector('.mk-th-arrow');
    if (sp) sp.textContent = MK_SORT.on[k] ? (MK_SORT.dir[k] > 0 ? '▲' : '▼') : '↕';
    th.classList.toggle('on', !!MK_SORT.on[k]);
  });
}

// 줄 누르기: 같은 지문 세트(그룹)는 함께 고르고 풉니다.
function _mkOnRowClick(e) {
  const pv = e.target.closest('[data-pv]');
  if (pv) { e.preventDefault(); _mkTogglePreview(pv.dataset.pv); return; }
  if (e.target.closest('tr.mk-pv-row')) return;
  const tr = e.target.closest('tr.inv-row');
  if (!tr) return;
  const cb = tr.querySelector('.inv-check');
  if (!cb || cb.disabled) return;
  if (e.target !== cb) cb.checked = !cb.checked;
  const on = cb.checked;
  const g = cb.dataset.group;
  const ids = g ? INV_FILTERED.filter(r => String(r.groupHash) === g && !MAKER_CART.has(r.qid)).map(r => r.qid) : [cb.value];
  ids.forEach(q => { if (on) INV_CHECKED.add(q); else INV_CHECKED.delete(q); });
  document.querySelectorAll('#invTbody tr.inv-row').forEach(row => {
    const q = row.dataset.qid;
    if (!ids.includes(q)) return;
    const c = row.querySelector('.inv-check'); if (c) c.checked = on;
    row.classList.toggle('checked', on);
  });
  updateInvCount();
}
function _mkRepaintChecks() {
  document.querySelectorAll('#invTbody tr.inv-row').forEach(row => {
    const c = row.querySelector('.inv-check');
    if (!c || c.disabled) return;
    const on = INV_CHECKED.has(row.dataset.qid);
    c.checked = on; row.classList.toggle('checked', on);
  });
  updateInvCount();
}

// 4. 개수 업데이트
function updateInvCount() {
  const el = document.getElementById('invSelectedCount');
  if (el) el.innerText = INV_CHECKED.size;
  const all = document.getElementById('invCheckAll');
  if (all) {
    const cand = INV_FILTERED.filter(r => !MAKER_CART.has(r.qid));
    all.checked = cand.length > 0 && cand.every(r => INV_CHECKED.has(r.qid));
  }
}

// 버튼 이벤트 바인딩 함수 (initUI에서 호출)
function bindInventoryEvents() {
    const btnLoad = document.getElementById('btnLoadInventory');
    if (btnLoad) btnLoad.onclick = loadInventoryData;

    // 머리줄 체크: 지금 목록(조건에 맞는 전체, 바구니에 담긴 것 제외)을 모두 고르거나 풉니다.
    const chkAll = document.getElementById('invCheckAll');
    if (chkAll) chkAll.onchange = function (e) {
        const on = e.target.checked;
        INV_FILTERED.forEach(r => { if (MAKER_CART.has(r.qid)) return; if (on) INV_CHECKED.add(r.qid); else INV_CHECKED.delete(r.qid); });
        _mkRepaintChecks();
    };

    const tbody = document.getElementById('invTbody');
    if (tbody) { tbody.onchange = null; tbody.onclick = _mkOnRowClick; }

    const tree = document.getElementById('invSrcTree');
    if (tree) { tree.onchange = _mkOnSrcChange; tree.onclick = _mkOnSrcClick; }
    const typeBox = document.getElementById('invTypeChips');
    if (typeBox) typeBox.onclick = _mkOnTypeClick;
    const sortBar = document.getElementById('invSortBar');
    if (sortBar) { sortBar.onclick = _mkOnSortClick; renderSortBar(); }
    const ac = document.getElementById('invActiveChips');
    if (ac) ac.onclick = _mkOnActiveChipClick;
    const search = document.getElementById('invNumberSearch');
    if (search) {
        let t = null;
        search.oninput = () => { clearTimeout(t); t = setTimeout(renderInventoryTable, 200); };
    }

    // 랜덤 선택: 지금 목록 전체에서 지문 세트 단위로 N문항 고르기(바구니에 담긴 것 제외)
    const btnRandom = document.getElementById('btnInvRandom');
    if (btnRandom) btnRandom.onclick = function () {
        const n = parseInt(document.getElementById('invRandomCount').value || 10, 10) || 10;
        INV_CHECKED.clear();
        const cand = INV_FILTERED.filter(r => !MAKER_CART.has(r.qid));
        if (!cand.length) { showCustomAlert('목록에 고를 문제가 없습니다.'); _mkRepaintChecks(); return; }
        const groups = new Map();
        cand.forEach(r => { const k = String(r.groupHash || r.qid); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r.qid); });
        const keys = Array.from(groups.keys());
        for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
        let cnt = 0;
        for (const k of keys) { if (cnt >= n) break; groups.get(k).forEach(q => INV_CHECKED.add(q)); cnt += groups.get(k).length; }
        _mkRepaintChecks();
    };
}

function clearInvSelection() {
    INV_CHECKED.clear();
    _mkRepaintChecks();
}

/* ===================== [신규] 관리자 페이지 탭 및 기록 로직 ===================== */

// 2. 기록 데이터 불러오기
let ADMIN_HISTORY_CACHE = [];

// 2-1. 데이터 불러오기 (서버 통신) - '조회' 버튼 클릭 시에만 실행
function loadAdminHistory() {
  const tbody = document.getElementById('historyTbody');
  // 클라이언트 단에서 실시간 필터링하므로, 서버 호출 시에는 전체 기록을 불러오도록 빈 문자열을 넘깁니다.
  const searchName = ''; 
  const loadAll = document.getElementById('chkLoadAll') ? document.getElementById('chkLoadAll').checked : false;
  
  if (!CURRENT_USER) return;
  const user = CURRENT_USER;

  // 저장된 배부 기록을 즉시 표시하고, 최신 기록은 뒤에서 받아 바뀐 경우에만 다시 그립니다.
  let shown = false;
  swrLoad({
    key: 'adminHist2:' + (loadAll ? 'all' : '3m'), scope: user.id,
    func: 'getAllAssignmentsForAdmin', args: [searchName, loadAll],
    guard: () => CURRENT_USER === user,
    onData: list => {
      shown = true;
      ADMIN_HISTORY_CACHE = Array.isArray(list) ? list : [];
      renderHistoryUI();
      if(ADMIN_HISTORY_CACHE.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="padding:40px; text-align:center; color:#6b7280;">데이터가 없습니다.</td></tr>';
      }
    },
    onError: (err, info) => {
      if (info.hadCache) showToast('최신 배부 기록을 불러오지 못했습니다. 저장된 기록을 표시합니다.', 'error');
      else tbody.innerHTML = '<tr><td colspan="6" style="padding:40px; text-align:center; color:#dc2626;">❌ 데이터를 불러오지 못했습니다: ' + escapeHTML(String(err)) + '</td></tr>';
    }
  });
  // 저장본이 없을 때만 로딩 문구 표시
  if (!shown) tbody.innerHTML = '<tr><td colspan="6" style="padding:40px; text-align:center; color:#005c82; font-weight:bold;">📋 배부 기록을 서버에서 가져오는 중입니다...</td></tr>';
  if (!shown) renderHistStudentView();
}

// 2-2. 화면 그리기 (서버 통신 X) - 체크박스 변경 시 즉시 실행
// [관리자] 배부기록: 정렬·묶어 보기·나눠 그리기(처음 100줄, 스크롤하면 이어서)
const HISTORY_PAGE = 100;
let HISTORY_SHOWN = HISTORY_PAGE, HISTORY_FILTERED = [], _historyObs = null;
function _histPref(id, key) {
  const el = document.getElementById(id);
  if (!el) return '';
  if (!el.dataset.init) {
    el.dataset.init = '1';
    try { const v = localStorage.getItem(key); if (v && [...el.options].some(o => o.value === v)) el.value = v; } catch (e) {}
    el.addEventListener('change', () => { try { localStorage.setItem(key, el.value); } catch (e) {} });
  }
  return el.value;
}
function _histRate(r) { return r.totalCount ? (r.strictCorrectCount || 0) / r.totalCount : 0; }
const _HIST_STATUS_ORDER = { '미완료': 0, '진행 중': 1, '오답 수정 중': 2, '완료': 3 };
function _histTime(r) { const t = new Date(r.date).getTime(); return isNaN(t) ? 0 : t; }
function renderHistoryUI(keepShown) {
  renderHistStudentView();
  const tbody = document.getElementById('historyTbody');
  // 필터 상태 읽기
  const searchName = (document.getElementById('historySearchName').value || '').trim().toLowerCase();
  const onlyWeekly = document.getElementById('chkOnlyWeekly') ? document.getElementById('chkOnlyWeekly').checked : false;
  const onlyInProgress = document.getElementById('chkOnlyInProgress') ? document.getElementById('chkOnlyInProgress').checked : false;
  const onlyUnfinished = document.getElementById('chkOnlyUnfinished') ? document.getElementById('chkOnlyUnfinished').checked : false;
  const sortBy = _histPref('historySort', 'k2_hist_sort') || 'new';
  const groupBy = _histPref('historyGroup', 'k2_hist_group') || 'none';
  if (keepShown !== true) HISTORY_SHOWN = HISTORY_PAGE;
  tbody.innerHTML = '';
  if (!ADMIN_HISTORY_CACHE || !ADMIN_HISTORY_CACHE.length) {
     HISTORY_FILTERED = [];
     tbody.innerHTML = '<tr><td colspan="6" style="padding:20px; text-align:center;">기록이 없습니다.</td></tr>';
     return;
  }
  let listToRender = ADMIN_HISTORY_CACHE;
  if (searchName) listToRender = listToRender.filter(row => String(row.student || '').toLowerCase().includes(searchName));
  if (onlyWeekly) listToRender = listToRender.filter(row => row.isWeekly);
  // 진행 중 또는 미완료 체크 시 해당 상태들만 (둘 다 체크하면 둘 다)
  if (onlyInProgress || onlyUnfinished) {
      listToRender = listToRender.filter(row => {
          if (onlyInProgress && (row.displayStatus === "진행 중" || row.displayStatus === "오답 수정 중")) return true;
          if (onlyUnfinished && row.displayStatus === "미완료") return true;
          return false;
      });
  }
  // 정렬 (같으면 최신순)
  const byNew = (a, b) => _histTime(b) - _histTime(a);
  const sorters = {
    new: byNew,
    old: (a, b) => _histTime(a) - _histTime(b),
    name: (a, b) => String(a.student || '').localeCompare(String(b.student || ''), 'ko') || byNew(a, b),
    status: (a, b) => (_HIST_STATUS_ORDER[a.displayStatus] ?? 9) - (_HIST_STATUS_ORDER[b.displayStatus] ?? 9) || byNew(a, b),
    rate: (a, b) => _histRate(a) - _histRate(b) || byNew(a, b)
  };
  listToRender = listToRender.slice().sort(sorters[sortBy] || byNew);
  // 묶기: 묶음 순서는 정렬에서 처음 나온 순서
  const groupKey = r => groupBy === 'student' ? String(r.student || '') : groupBy === 'date' ? String(r.date || '').slice(0, 10) : '';
  if (groupBy !== 'none') {
    const order = new Map();
    listToRender.forEach(r => { const k = groupKey(r); if (!order.has(k)) order.set(k, order.size); });
    listToRender = listToRender.map((r, i) => [r, i]).sort((x, y) => order.get(groupKey(x[0])) - order.get(groupKey(y[0])) || x[1] - y[1]).map(x => x[0]);
  }
  HISTORY_FILTERED = listToRender;
  if (listToRender.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="padding:20px; text-align:center;">조건에 맞는 기록이 없습니다.</td></tr>';
      renderHistoryDeleteBar();
      return;
  }
  // 지운 과제·사라진 과제는 선택에서 뺍니다.
  [...HISTORY_SELECTED].forEach(id => { if (!ADMIN_HISTORY_CACHE.some(r => r.id === id)) HISTORY_SELECTED.delete(id); });
  // 묶음 머리줄에 쓸 개수
  const groupInfo = new Map();
  if (groupBy !== 'none') listToRender.forEach(r => {
    const k = groupKey(r), g = groupInfo.get(k) || { n: 0, open: 0 };
    g.n++; if (r.displayStatus !== '완료') g.open++;
    groupInfo.set(k, g);
  });
  const fragment = document.createDocumentFragment();
  let lastGroup = null;
  listToRender.slice(0, HISTORY_SHOWN).forEach(row => {
    if (groupBy !== 'none') {
      const k = groupKey(row);
      if (k !== lastGroup) {
        lastGroup = k;
        const g = groupInfo.get(k);
        const gtr = document.createElement('tr');
        gtr.className = 'hist-group-row';
        gtr.innerHTML = `<td colspan="6"><b>${escapeHTML(k || '(없음)')}</b> <span>${g.n}개${g.open ? ` · 미완료·진행 ${g.open}` : ''}</span>
          <button type="button" class="hist-group-pick">이 묶음 선택</button></td>`;
        gtr.querySelector('.hist-group-pick').onclick = () => {
          listToRender.filter(r => groupKey(r) === k).forEach(r => HISTORY_SELECTED.add(r.id));
          renderHistoryUI(true);
        };
        fragment.appendChild(gtr);
      }
    }
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid #eee';

    let statusText = "";
    let statusColor = "#374151";

    if (row.displayStatus === "미완료") {
      statusText = `미완료(0/${row.totalCount})`;
      statusColor = "#dc2626";
    } else if (row.displayStatus === "진행 중") {
      statusText = `진행 중(${row.answeredCount}/${row.totalCount})`;
      statusColor = "#d97706";
    } else if (row.displayStatus === "오답 수정 중") {
      statusText = `오답 수정 중(${row.strictCorrectCount}/${row.totalCount})`;
      statusColor = "#c2410c";
    } else {
      statusText = `완료(${row.strictCorrectCount}/${row.totalCount})`;
      statusColor = "#059669";
    }

    let reportBtnHtml = '';
    if (row.isWeekly) {
        reportBtnHtml = `<button class="btn-report" style="padding:4px 6px; font-size:12px; border:1px solid #003755; background:#fff; color:#003755; border-radius:4px; cursor:pointer; white-space:nowrap;">📈 리포트</button>`;
    }

    tr.innerHTML = `
       <td style="padding:10px; text-align:center; color:#6b7280; font-size:12px;"><label style="display:flex; gap:6px; align-items:center; justify-content:center; cursor:pointer;"><input type="checkbox" class="chk-history-pick" style="margin:0; width:15px; height:15px;"${HISTORY_SELECTED.has(row.id) ? ' checked' : ''} aria-label="이 과제 선택">${row.date}</label></td>
       <td style="padding:10px; font-weight:bold; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${row.student}</td>
       <td style="padding:10px; color:#4b5563; text-align:left; word-break:break-all; line-height:1.4;">${sanitizeInlineHTML(row.title)}</td>
       <td style="padding:10px; text-align:center;">${row.totalCount}</td>
       <td style="padding:10px; text-align:center; color:${statusColor}; font-weight:bold; font-size:12px; white-space:nowrap;">
         ${statusText}
       </td>
       <td style="padding:10px; text-align:center;">
         <div style="display:flex; gap:4px; justify-content:center; align-items:center;">
            ${reportBtnHtml}
            <button class="btn-detail" style="padding:4px 6px; font-size:12px; border:1px solid #005c82; background:#fff; color:#005c82; border-radius:4px; cursor:pointer;">📊 결과</button>
            <button class="btn-reprint" style="padding:4px 6px; font-size:12px; border:1px solid #005c82; background:#fff; color:#005c82; border-radius:4px; cursor:pointer;">🖨️ 재출력</button>
            <button class="btn-reprint-wrong" style="padding:4px 6px; font-size:12px; border:1px solid #dc2626; background:#fff; color:#dc2626; border-radius:4px; cursor:pointer;">오답만</button>
            <button class="btn-del-asg" title="과제 삭제" aria-label="과제 삭제" style="padding:4px 6px; font-size:12px; border:1px solid #d1d5db; background:#fff; color:#6b7280; border-radius:4px; cursor:pointer;">🗑</button>
         </div>
       </td>
    `;
        
    tr.querySelector('.btn-detail').onclick = () => showAssignmentDetail(row.studentId, row.qids, row.title, row.id);
    if (row.isWeekly) {
        tr.querySelector('.btn-report').onclick = () => openWeeklyReport(row.id);
    }
    tr.querySelector('.btn-reprint').onclick = () => doReprintAssignment(row.student, row.qids, row.title, row.date, row.studentId, row.isWeekly);
    tr.querySelector('.btn-reprint-wrong').onclick = () => doReprintWrongOnly(row.student, row.qids, row.title, row.date, row.studentId, row.id, row.isWeekly);    
    tr.querySelector('.btn-del-asg').onclick = () => confirmDeleteAssignments([row.id]);
    tr.querySelector('.chk-history-pick').onchange = e => {
      if (e.target.checked) HISTORY_SELECTED.add(row.id); else HISTORY_SELECTED.delete(row.id);
      renderHistoryDeleteBar();
    };
    fragment.appendChild(tr);
  });
  const rest = listToRender.length - HISTORY_SHOWN;
  if (rest > 0) {
    const more = document.createElement('tr');
    more.className = 'hist-more-row';
    more.innerHTML = `<td colspan="6"><button type="button">더 보기 (${rest}개 남음)</button></td>`;
    more.querySelector('button').onclick = () => { HISTORY_SHOWN += HISTORY_PAGE; renderHistoryUI(true); };
    fragment.appendChild(more);
  }
  tbody.appendChild(fragment);
  renderHistoryDeleteBar();
  // '더 보기' 줄이 화면에 들어오면 자동으로 이어서 그립니다.
  if (_historyObs) { _historyObs.disconnect(); _historyObs = null; }
  const moreRow = tbody.querySelector('.hist-more-row');
  if (moreRow && 'IntersectionObserver' in window) {
    _historyObs = new IntersectionObserver(ents => {
      if (ents.some(e => e.isIntersecting)) { _historyObs.disconnect(); _historyObs = null; HISTORY_SHOWN += HISTORY_PAGE; renderHistoryUI(true); }
    }, { rootMargin: '300px' });
    _historyObs.observe(moreRow);
  }
}
/* ---------- 배부기록: 학생별 보기 (시안 B) ----------
 * 왼쪽 학생 목록(밀린 과제 많은 학생이 위) + 오른쪽 그 학생의 요약과 과제 타임라인.
 * 이미 받은 배부 기록(ADMIN_HISTORY_CACHE)만 씁니다. 문항별 O/X는 펼칠 때 getAssignmentResult로 받아 기억해 둡니다.
 */
const _hsPref = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const _hsSetPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const HIST_VIEWS = ['student', 'weekly', 'table'];
let HIST_VIEW = HIST_VIEWS.includes(_hsPref('k2_hist_view', 'student')) ? _hsPref('k2_hist_view', 'student') : 'student';
let HS_SORT = _hsPref('k2_hs_sort', 'due') === 'name' ? 'name' : 'due';
let HS_FILTER = 'all';          // all | open | weekly
let HS_CUR = '';                // 고른 학생 키
let HS_WANT = '';               // 다른 화면(학생 관리)에서 '이 학생 배부기록'으로 왔을 때: 목록이 오면 이 학생을 고릅니다
const HS_OPEN = new Set();      // 문항별 결과를 펼친 과제 ID
const HS_RESULT = new Map();    // 과제 ID → {cells:[...]} | {loading:true} | {error}
let HS_SIG = '';                // 결과 캐시를 비울지 판단하는 기록 서명
let HS_MGR = '';                // 원장: 담당 선생님 거르기 ('' = 전체, '-' = 담당 없음)
const _hsMgrKey = r => (r.mgr && r.mgr.id) || '-';

function setHistView(v) {
  HIST_VIEW = HIST_VIEWS.includes(v) ? v : 'student';
  _hsSetPref('k2_hist_view', HIST_VIEW);
  renderHistStudentView();
}
function setHsSort(v) { HS_SORT = v === 'name' ? 'name' : 'due'; _hsSetPref('k2_hs_sort', HS_SORT); renderHistStudentList(); }
function setHsFilter(v) { HS_FILTER = v; renderHistStudentMain(); }

function _hsKey(r) { return r.studentId ? 'id:' + r.studentId : 'nm:' + String(r.student || ''); }
function _hsTime(r) {
  const m = String(r.date || '').match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)).getTime() : 0;
}
function _hsDays(r) {
  const t = _hsTime(r);
  if (!t) return 0;
  const d0 = new Date(t); d0.setHours(0, 0, 0, 0);
  const n0 = new Date(); n0.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((n0 - d0) / 86400000));
}
function _hsDone(r) { return r.displayStatus === '완료'; }
function _hsRate(r) { return r.totalCount ? Math.round((r.strictCorrectCount || 0) / r.totalCount * 100) : 0; }
function _hsScored(r) { return r.displayStatus === '완료' || r.displayStatus === '오답 수정 중'; }
const _HS_ST = { '미완료': ['none', 'p-none'], '진행 중': ['prog', 'p-prog'], '오답 수정 중': ['fix', 'p-fix'], '완료': ['done', 'p-done'] };

// 원장 화면: 학생 목록 위 '담당 선생님' 고르기 (배부 기록에 실려 온 담당 정보로 만듦)
function _hsMgrSelect() {
  const list = document.getElementById('hsList');
  let sel = document.getElementById('hsMgr');
  const dir = typeof k2IsDirector === 'function' && k2IsDirector();
  if (!dir) { if (sel) sel.remove(); HS_MGR = ''; return; }
  if (!list) return;
  if (!sel) {
    sel = document.createElement('select');
    sel.id = 'hsMgr'; sel.className = 'hs-mgr'; sel.setAttribute('aria-label', '담당 선생님');
    sel.onchange = () => { HS_MGR = sel.value; renderHistStudentList(); };
    list.parentNode.insertBefore(sel, list.parentNode.querySelector('.hs-sort') || list);
  }
  const mgrs = new Map();
  (ADMIN_HISTORY_CACHE || []).forEach(r => { const k = _hsMgrKey(r); if (!mgrs.has(k)) mgrs.set(k, k === '-' ? '담당 없음' : ((r.mgr.name || r.mgr.id) + ' 선생님')); });
  const opts = [['', '전체 선생님']].concat([...mgrs.entries()].sort((a, b) => (a[0] === '-') - (b[0] === '-') || a[1].localeCompare(b[1], 'ko')));
  if (HS_MGR && !mgrs.has(HS_MGR)) HS_MGR = '';
  sel.innerHTML = opts.map(([v, t]) => `<option value="${escapeHTML(v)}">${escapeHTML(t)}</option>`).join('');
  sel.value = HS_MGR;
}

function _hsStudents() {
  const map = new Map();
  (ADMIN_HISTORY_CACHE || []).forEach(r => {
    if (HS_MGR && _hsMgrKey(r) !== HS_MGR) return;
    const k = _hsKey(r);
    let s = map.get(k);
    if (!s) { s = { key: k, name: String(r.student || '(이름 없음)'), id: r.studentId || '', mgr: r.mgr ? (r.mgr.name || r.mgr.id || '담당 없음') : '', rows: [] }; map.set(k, s); }
    s.rows.push(r);
  });
  map.forEach(s => {
    s.rows.sort((a, b) => _hsTime(b) - _hsTime(a));
    const open = s.rows.filter(r => !_hsDone(r));
    s.open = open.length;
    s.none = open.filter(r => r.displayStatus === '미완료').length;
    s.oldest = open.reduce((m, r) => Math.max(m, _hsDays(r)), 0);
  });
  return [...map.values()];
}

function renderHistStudentView() {
  const sv = document.getElementById('histStudentView'), tv = document.getElementById('histTableView'), wv = document.getElementById('histWeeklyView');
  if (!sv || !tv) return;
  sv.style.display = HIST_VIEW === 'student' ? '' : 'none';
  if (wv) wv.style.display = HIST_VIEW === 'weekly' ? '' : 'none';
  tv.style.display = HIST_VIEW === 'table' ? 'flex' : 'none';
  document.querySelectorAll('#adminHistoryView [data-hv]').forEach(b => b.classList.toggle('on', b.dataset.hv === HIST_VIEW));
  const loadAll = document.getElementById('chkLoadAll') && document.getElementById('chkLoadAll').checked;
  const per = document.getElementById('hsPeriod');
  if (per) per.innerHTML = `${loadAll ? '전체 기간' : '최근 3개월'} 기록 · 과제 ${(ADMIN_HISTORY_CACHE || []).length}개 ` +
    `<button type="button" class="hs-link" onclick="hsReload(${loadAll ? 'false' : 'true'})">${loadAll ? '최근 3개월만' : '전부 불러오기'}</button>` +
    `<button type="button" class="hs-link" onclick="loadAdminHistory()" title="새로 불러오기">↻</button>`;
  if (HIST_VIEW === 'table') return;
  // 기록이 바뀌면(새로고침·삭제·완료 처리) 문항별 결과를 다시 받습니다.
  const sig = (ADMIN_HISTORY_CACHE || []).map(r => r.id + ':' + r.displayStatus + ':' + r.answeredCount + ':' + r.strictCorrectCount).join('|');
  if (sig !== HS_SIG) { HS_SIG = sig; HS_RESULT.clear(); }
  if (HIST_VIEW === 'weekly') renderHistWeeklyList(); else renderHistStudentList();
}
function hsReload(all) {
  const c = document.getElementById('chkLoadAll');
  if (c) c.checked = !!all;
  loadAdminHistory();
}

function renderHistStudentList() {
  const box = document.getElementById('hsList');
  if (!box) return;
  document.querySelectorAll('#adminHistoryView [data-hs-sort]').forEach(b => b.classList.toggle('on', b.dataset.hsSort === HS_SORT));
  const q = ((document.getElementById('hsSearch') || {}).value || '').trim().toLowerCase();
  _hsMgrSelect();
  let list = _hsStudents();
  const byName = (a, b) => a.name.localeCompare(b.name, 'ko');
  list.sort(HS_SORT === 'name' ? byName : (a, b) => (b.open - a.open) || (b.oldest - a.oldest) || byName(a, b));
  if (HS_WANT && list.length) {
    if (list.some(s => s.key === HS_WANT)) { HS_CUR = HS_WANT; HS_FILTER = 'all'; }
    else showToast('이 학생은 최근 3개월 배부 기록이 없습니다. 위쪽 [전부 불러오기]를 눌러 보세요.', 'info');
    HS_WANT = '';
  }
  if (!list.some(s => s.key === HS_CUR)) HS_CUR = list.length ? list[0].key : '';
  const shown = q ? list.filter(s => s.name.toLowerCase().includes(q)) : list;
  if (!list.length) {
    box.innerHTML = '<div class="hs-empty">배부 기록이 없습니다.</div>';
  } else if (!shown.length) {
    box.innerHTML = '<div class="hs-empty">찾는 학생이 없습니다.</div>';
  } else {
    box.innerHTML = shown.map(s => {
      const sub = (s.open ? (s.oldest >= 1 ? `안 끝난 과제 ${s.open} · ${s.oldest}일째` : `안 끝난 과제 ${s.open}`) : '모두 완료') + (s.mgr && !HS_MGR ? ' · ' + s.mgr : '');
      const badge = s.open ? `<span class="hs-badge${s.none ? ' red' : ''}">${s.open}</span>` : '';
      return `<button type="button" class="hs-st${s.key === HS_CUR ? ' on' : ''}" data-hs-key="${escapeHTML(s.key)}"><span class="hs-av">${escapeHTML(s.name.slice(0, 1))}</span>
        <span class="hs-st-t"><b>${escapeHTML(s.name)}</b><small${s.oldest >= 3 ? ' class="late"' : ''}>${sub}</small></span>${badge}</button>`;
    }).join('');
    box.querySelectorAll('.hs-st').forEach(b => b.onclick = () => {
      HS_CUR = b.dataset.hsKey; HS_FILTER = 'all';
      box.querySelectorAll('.hs-st').forEach(x => x.classList.toggle('on', x === b));
      renderHistStudentMain();
      if (window.innerWidth <= 900) document.getElementById('hsMain').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  renderHistStudentMain();
}

function renderHistStudentMain() {
  const box = document.getElementById('hsMain');
  if (!box) return;
  const s = _hsStudents().find(x => x.key === HS_CUR);
  if (!s) { box.innerHTML = `<div class="hs-card hs-empty" style="padding:60px 20px;">${(ADMIN_HISTORY_CACHE || []).length ? '왼쪽에서 학생을 고르십시오.' : '배부 기록을 불러오는 중이거나 기록이 없습니다.'}</div>`; return; }
  const scored = s.rows.filter(_hsScored);
  const avg = scored.length ? Math.round(scored.reduce((a, r) => a + _hsRate(r), 0) / scored.length) : null;
  const lastWk = s.rows.find(r => r.isWeekly);
  const lvM = lastWk ? String(lastWk.title || '').match(/Lv\.?\s*(\d+)/i) : null;
  const spark = s.rows.filter(r => r.answeredCount > 0).slice(0, 8).reverse();
  const cnt = st => s.rows.filter(r => r.displayStatus === st).length;
  const pills = [['미완료', 'p-none'], ['진행 중', 'p-prog'], ['오답 수정 중', 'p-fix']].map(([st, c]) => cnt(st) ? `<span class="hs-pill ${c}">${st} ${cnt(st)}</span>` : '').join(' ');
  const openRows = s.rows.filter(r => !_hsDone(r));
  const wrongRows = s.rows.filter(r => r.answeredCount > 0 && (r.strictCorrectCount || 0) < r.totalCount);
  let rows = s.rows;
  if (HS_FILTER === 'open') rows = openRows;
  else if (HS_FILTER === 'weekly') rows = s.rows.filter(r => r.isWeekly);

  const head = `<div class="hs-card hs-head">
      <span class="hs-av big">${escapeHTML(s.name.slice(0, 1))}</span>
      <div class="hs-head-t"><div class="hs-name">${escapeHTML(s.name)} <small>과제 ${s.rows.length}개</small></div>
        <div class="hs-head-p">${pills || '<span class="hs-pill p-done">모두 완료</span>'}${s.oldest >= 1 ? ` <span class="${s.oldest >= 3 ? 'late' : 'hs-muted'}">가장 오래 밀린 과제 ${s.oldest}일째</span>` : ''}</div></div>
      <div class="hs-kpi">
        <div><b>${avg == null ? '-' : avg + '%'}</b><span>평균 정답률</span></div>
        <div><b>${lvM ? 'Lv.' + escapeHTML(lvM[1]) : (lastWk ? '주간' : '-')}</b><span>최근 주간평가</span></div>
        ${spark.length ? `<div><div class="hs-spark" title="최근 ${spark.length}개 과제 정답률 (진한 막대 = 주간평가)">${spark.map(r => { const p = _hsRate(r); return `<i class="${r.isWeekly ? 'wk' : ''}${p < 50 ? ' low' : ''}" style="height:${Math.max(6, p)}%" title="${escapeHTML(String(r.date).slice(5, 10))} ${p}%"></i>`; }).join('')}</div><span>최근 ${spark.length}개 정답률</span></div>` : ''}
      </div>
    </div>`;
  const bar = `<div class="hs-card hs-body"><div class="hs-tool">
      <b>과제 기록</b>
      <div class="hs-seg">${[['all', '전체'], ['open', `안 끝난 것 ${openRows.length}`], ['weekly', '주간평가']].map(([k, t]) => `<button type="button" class="${HS_FILTER === k ? 'on' : ''}" onclick="setHsFilter('${k}')">${t}</button>`).join('')}</div>
      <span class="hs-sp"></span>
      <button type="button" class="hs-btn" data-hs-bulk="open" ${openRows.length ? '' : 'disabled'}>🖨️ 안 끝난 과제 재출력 (${openRows.length})</button>
      <button type="button" class="hs-btn red" data-hs-bulk="wrong" ${wrongRows.length ? '' : 'disabled'} title="틀린 문항이 있는 과제들의 오답만 모아 한 번에 인쇄">오답 모아 출력 (${wrongRows.length})</button>
    </div><div class="hs-tl">${rows.length ? rows.map(_hsCardHtml).join('') : '<div class="hs-empty">해당하는 과제가 없습니다.</div>'}</div></div>`;
  box.innerHTML = head + bar;

  box.querySelectorAll('[data-hs-bulk]').forEach(b => b.onclick = () => {
    const ids = (b.dataset.hsBulk === 'open' ? openRows : wrongRows).map(r => r.id);
    if (ids.length > BATCH_PRINT_MAX) { showCustomAlert(`한 번에 ${BATCH_PRINT_MAX}개까지 인쇄할 수 있습니다. [전체 표]에서 나눠 골라 주십시오.`); return; }
    batchPrintAssignments(ids, b.dataset.hsBulk === 'wrong');
  });
  _hsBindItems(box);
  // 처음 보는 학생이면 최근 푼 과제 3개는 문항별 결과를 자동으로 펼칩니다.
  s.rows.filter(r => r.answeredCount > 0).slice(0, 3).forEach(r => {
    if (HS_OPEN.has(r.id) || HS_OPEN.has('x:' + r.id)) return;
    HS_OPEN.add(r.id); HS_OPEN.add('x:' + r.id);   // x: = 자동으로 한 번 펼쳤다는 표시(접으면 다시 안 펼침)
    const el = box.querySelector(`.hs-item[data-id="${CSS.escape(r.id)}"]`);
    if (el) _hsRenderGrid(el, r);
  });
}

function _hsCardHtml(r) {
  const st = _HS_ST[r.displayStatus] || _HS_ST['완료'];
  const d = _hsTime(r) ? new Date(_hsTime(r)) : null;
  const dateTxt = d ? `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} (${'일월화수목금토'[d.getDay()]})` : escapeHTML(String(r.date || ''));
  let info;
  if (r.displayStatus === '미완료') { const n = _hsDays(r); info = n >= 1 ? `<span class="${n >= 3 ? 'late' : 'hs-muted'}">${n}일째</span>` : '<span class="hs-muted">오늘 배부</span>'; }
  else if (r.displayStatus === '진행 중') info = `<b>${r.answeredCount || 0}/${r.totalCount} 풂</b>`;
  else info = `<b>${r.strictCorrectCount || 0}/${r.totalCount} · ${_hsRate(r)}%</b>`;
  return `<div class="hs-item" data-id="${escapeHTML(r.id)}">
    <div class="hs-date">${dateTxt}</div><div class="hs-line"><i class="hs-dot ${st[0]}"></i></div>
    <div class="hs-c">
      <div class="hs-r1"><span class="hs-mdate">${dateTxt}</span>${r.isWeekly ? '<span class="hs-wk">주간</span>' : ''}<span class="hs-tt">${sanitizeInlineHTML(r.title)}</span>
        <span class="hs-pill ${st[1]}">${escapeHTML(r.displayStatus || '')}</span> ${info} <span class="hs-muted">${r.totalCount}문항</span>
        <span class="hs-acts">
          ${r.isWeekly ? '<button type="button" class="hs-btn sm pri" data-a="report">📈 리포트</button>' : ''}
          <button type="button" class="hs-btn sm" data-a="detail">📊 결과</button>
          <button type="button" class="hs-btn sm" data-a="print" title="재출력">🖨️</button>
          <button type="button" class="hs-btn sm red" data-a="wrong" title="오답만 출력">오답만</button>
          <span class="hs-more"><button type="button" class="hs-btn sm" data-a="more" aria-label="더 보기">⋯</button>
            <span class="hs-menu">${_hsDone(r) ? '' : '<button type="button" data-a="complete">✅ 완료 처리</button>'}<button type="button" class="d" data-a="delete">🗑 과제 삭제</button></span></span>
        </span>
      </div>
      ${r.answeredCount > 0 ? '<button type="button" class="hs-gridtog" data-a="grid">문항별 결과 ▾</button><div class="hs-grid"></div>' : ''}
    </div></div>`;
}

// 과제 카드(.hs-item)의 버튼들: 학생별 보기와 주간평가 보기가 함께 씁니다.
function _hsBindItems(box) {
  box.querySelectorAll('.hs-item').forEach(el => {
    const r = (ADMIN_HISTORY_CACHE || []).find(x => x.id === el.dataset.id);
    if (!r) return;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a !== 'more') el.querySelectorAll('.hs-menu.open').forEach(m => m.classList.remove('open'));
      if (a === 'report') k2Need('print').then(() => openWeeklyReport(r.id));
      else if (a === 'detail') showAssignmentDetail(r.studentId, r.qids, r.title, r.id);
      else if (a === 'print') doReprintAssignment(r.student, r.qids, r.title, r.date, r.studentId, r.isWeekly);
      else if (a === 'wrong') doReprintWrongOnly(r.student, r.qids, r.title, r.date, r.studentId, r.id, r.isWeekly);
      else if (a === 'complete') confirmCompleteAssignments([r.id]);
      else if (a === 'delete') confirmDeleteAssignments([r.id]);
      else if (a === 'more') { const m = el.querySelector('.hs-menu'); const was = m.classList.contains('open'); document.querySelectorAll('#adminHistoryView .hs-menu.open').forEach(x => x.classList.remove('open')); m.classList.toggle('open', !was); }
      else if (a === 'grid') { if (HS_OPEN.has(r.id)) HS_OPEN.delete(r.id); else HS_OPEN.add(r.id); _hsRenderGrid(el, r); }
      else if (a === 'qview') _hsQView(r, Number(b.dataset.i) || 0);
    });
    el.addEventListener('keydown', e => {
      const b = e.target.closest('[data-a="qview"]');
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); _hsQView(r, Number(b.dataset.i) || 0); }
    });
    if (HS_OPEN.has(r.id)) _hsRenderGrid(el, r);
  });
}

/* ---------- 배부기록: 주간평가 보기 ----------
 * 왼쪽 주(월~일) 목록 + 오른쪽 그 주에 주간평가를 받은 학생들의 점수·상태·지난번 대비.
 * 주간평가는 학생마다 따로 배부되어 제목이 달라서 '배부한 날이 속한 주'로 묶습니다.
 */
let HW_CUR = '';                // 고른 주 (그 주 월요일 'YYYY-MM-DD')
let HW_SORT = _hsPref('k2_hw_sort', 'name') === 'rate' ? 'rate' : 'name';
function setHwSort(v) { HW_SORT = v === 'rate' ? 'rate' : 'name'; _hsSetPref('k2_hw_sort', HW_SORT); renderHistWeeklyMain(); }
function _hwMonday(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }
const _hwYmd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function _hwWeeks() {
  const map = new Map();
  (ADMIN_HISTORY_CACHE || []).forEach(r => {
    if (!r.isWeekly || !_hsTime(r)) return;
    const mon = _hwMonday(_hsTime(r)), k = _hwYmd(mon);
    let w = map.get(k);
    if (!w) { w = { key: k, mon, rows: [] }; map.set(k, w); }
    w.rows.push(r);
  });
  map.forEach(w => {
    const sc = w.rows.filter(_hsScored);
    w.avg = sc.length ? Math.round(sc.reduce((a, r) => a + _hsRate(r), 0) / sc.length) : null;
    w.open = w.rows.filter(r => !_hsDone(r)).length;
    w.none = w.rows.filter(r => r.displayStatus === '미완료').length;
    w.kids = new Set(w.rows.map(_hsKey)).size;
    w.scored = sc;
  });
  return [...map.values()].sort((a, b) => b.mon - a.mon);
}
function _hwLabel(mon) {
  const sun = new Date(mon); sun.setDate(sun.getDate() + 6);
  const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
  // 달력 줄 기준 몇째 주(월요일 시작) — 주간평가 제목의 'N주차'와 대체로 같게
  const off = (new Date(mon.getFullYear(), mon.getMonth(), 1).getDay() + 6) % 7;
  return { title: `${mon.getMonth() + 1}월 ${Math.ceil((mon.getDate() + off) / 7)}주`, range: `${md(mon)}(월) ~ ${md(sun)}(일)` };
}

function renderHistWeeklyList() {
  const box = document.getElementById('hwList');
  if (!box) return;
  const weeks = _hwWeeks();
  if (!weeks.some(w => w.key === HW_CUR)) HW_CUR = weeks.length ? weeks[0].key : '';
  if (!weeks.length) box.innerHTML = '<div class="hs-empty">주간평가 배부 기록이 없습니다.</div>';
  else {
    const thisMon = _hwYmd(_hwMonday(Date.now()));
    box.innerHTML = weeks.map(w => {
      const lb = _hwLabel(w.mon);
      const sub = `${w.kids}명 · ${w.avg == null ? '채점 전' : '평균 ' + w.avg + '%'}` + (w.open ? ` · 안 끝남 ${w.open}` : '');
      return `<button type="button" class="hs-st${w.key === HW_CUR ? ' on' : ''}" data-hw-key="${w.key}"><span class="hs-av hw-av">${lb.title.replace(/^\d+월 /, '')}</span>
        <span class="hs-st-t"><b>${lb.title}${w.key === thisMon ? ' <em class="hw-now">이번 주</em>' : ''}</b><small>${lb.range}</small><small>${sub}</small></span>${w.open ? `<span class="hs-badge${w.none ? ' red' : ''}">${w.open}</span>` : ''}</button>`;
    }).join('');
    box.querySelectorAll('.hs-st').forEach(b => b.onclick = () => {
      HW_CUR = b.dataset.hwKey;
      box.querySelectorAll('.hs-st').forEach(x => x.classList.toggle('on', x === b));
      renderHistWeeklyMain();
      if (window.innerWidth <= 900) document.getElementById('hwMain').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  renderHistWeeklyMain();
}

function renderHistWeeklyMain() {
  const box = document.getElementById('hwMain');
  if (!box) return;
  const w = _hwWeeks().find(x => x.key === HW_CUR);
  if (!w) { box.innerHTML = `<div class="hs-card hs-empty" style="padding:60px 20px;">${(ADMIN_HISTORY_CACHE || []).length ? '주간평가 배부 기록이 없습니다.' : '배부 기록을 불러오는 중이거나 기록이 없습니다.'}</div>`; return; }
  const lb = _hwLabel(w.mon);
  // 학생마다 바로 앞 주간평가(이 주보다 먼저 배부)의 정답률 → 지난번 대비
  const allWk = (ADMIN_HISTORY_CACHE || []).filter(r => r.isWeekly && _hsScored(r));
  const prevOf = r => {
    const k = _hsKey(r), t = _hsTime(r);
    let best = null;
    allWk.forEach(x => { if (x !== r && _hsKey(x) === k && _hsTime(x) < t && (!best || _hsTime(x) > _hsTime(best))) best = x; });
    return best;
  };
  const byName = (a, b) => String(a.student || '').localeCompare(String(b.student || ''), 'ko') || _hsTime(a) - _hsTime(b);
  const rows = w.rows.slice().sort(HW_SORT === 'rate'
    ? (a, b) => (_hsScored(a) ? _hsRate(a) : 999) - (_hsScored(b) ? _hsRate(b) : 999) || byName(a, b)
    : byName);
  const rates = w.scored.map(_hsRate);
  const done = w.rows.filter(_hsDone).length;
  const head = `<div class="hs-card hs-head">
      <span class="hs-av big hw-av">${lb.title.replace(/^\d+월 /, '')}</span>
      <div class="hs-head-t"><div class="hs-name">${lb.title} 주간평가 <small>${lb.range}</small></div>
        <div class="hs-head-p"><span class="hs-pill p-done">완료 ${done}</span>${w.open ? ` <span class="hs-pill ${w.none ? 'p-none' : 'p-prog'}">안 끝남 ${w.open}</span>` : ''} <span class="hs-muted">배부 ${w.rows.length}건 · 학생 ${w.kids}명</span></div></div>
      <div class="hs-kpi">
        <div><b>${w.avg == null ? '-' : w.avg + '%'}</b><span>평균 정답률</span></div>
        <div><b>${rates.length ? Math.max(...rates) + '%' : '-'}</b><span>최고</span></div>
        <div><b>${rates.length ? Math.min(...rates) + '%' : '-'}</b><span>최저</span></div>
      </div>
    </div>`;
  const openRows = w.rows.filter(r => !_hsDone(r));
  const wrongRows = w.rows.filter(r => r.answeredCount > 0 && (r.strictCorrectCount || 0) < r.totalCount);
  const tookRows = rows.filter(r => r.answeredCount > 0);   // 시험을 본(답을 낸) 학생
  const card = r => {
    const st = _HS_ST[r.displayStatus] || _HS_ST['완료'];
    const d = _hsTime(r) ? new Date(_hsTime(r)) : null;
    const dateTxt = d ? `${d.getMonth() + 1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]})` : '';
    let info;
    if (r.displayStatus === '미완료') { const n = _hsDays(r); info = n >= 1 ? `<span class="${n >= 3 ? 'late' : 'hs-muted'}">${n}일째</span>` : '<span class="hs-muted">오늘 배부</span>'; }
    else if (r.displayStatus === '진행 중') info = `<b>${r.answeredCount || 0}/${r.totalCount} 풂</b>`;
    else info = `<b class="hw-score${_hsRate(r) < 50 ? ' low' : ''}">${r.strictCorrectCount || 0}/${r.totalCount} · ${_hsRate(r)}%</b>`;
    let delta = '';
    if (_hsScored(r)) {
      const p = prevOf(r);
      if (p) { const dv = _hsRate(r) - _hsRate(p); delta = `<span class="hw-delta ${dv > 0 ? 'up' : dv < 0 ? 'down' : ''}" title="지난번 주간평가(${escapeAttr(String(p.date).slice(5, 10))}) ${_hsRate(p)}%">${dv > 0 ? '▲' + dv : dv < 0 ? '▼' + (-dv) : '±0'}%p</span>`; }
    }
    const lv = String(r.title || '').match(/Lv\.?\s*(\d+)/i);
    return `<div class="hs-item hw-item" data-id="${escapeHTML(r.id)}"><div class="hs-c">
      <div class="hs-r1"><span class="hs-av">${escapeHTML(String(r.student || '?').slice(0, 1))}</span><span class="hs-tt">${escapeHTML(String(r.student || '(이름 없음)'))}</span>
        ${lv ? `<span class="hs-wk">Lv.${escapeHTML(lv[1])}</span>` : ''}
        <span class="hs-pill ${st[1]}">${escapeHTML(r.displayStatus || '')}</span> ${info} ${delta}
        <span class="hs-muted" title="${escapeAttr(String(r.title || ''))}">${dateTxt} 배부 · ${r.totalCount}문항</span>
        <span class="hs-acts">
          <button type="button" class="hs-btn sm pri" data-a="report">📈 리포트</button>
          <button type="button" class="hs-btn sm" data-a="detail">📊 결과</button>
          <button type="button" class="hs-btn sm" data-a="print" title="재출력">🖨️</button>
          <button type="button" class="hs-btn sm red" data-a="wrong" title="오답만 출력">오답만</button>
          <span class="hs-more"><button type="button" class="hs-btn sm" data-a="more" aria-label="더 보기">⋯</button>
            <span class="hs-menu">${_hsDone(r) ? '' : '<button type="button" data-a="complete">✅ 완료 처리</button>'}<button type="button" class="d" data-a="delete">🗑 과제 삭제</button></span></span>
        </span>
      </div>
      ${r.answeredCount > 0 ? '<button type="button" class="hs-gridtog" data-a="grid">문항별 결과 ▾</button><div class="hs-grid"></div>' : ''}
    </div></div>`;
  };
  const bar = `<div class="hs-card hs-body"><div class="hs-tool">
      <b>학생별 결과</b>
      <div class="hs-seg">${[['name', '이름순'], ['rate', '점수 낮은 순']].map(([k, t]) => `<button type="button" class="${HW_SORT === k ? 'on' : ''}" onclick="setHwSort('${k}')">${t}</button>`).join('')}</div>
      <span class="hs-sp"></span>
      <button type="button" class="hs-btn pri" id="hwImgAll" ${tookRows.length ? '' : 'disabled'} title="시험을 본 학생들의 리포트를 학생마다 그림 파일 하나로 저장">🖼️ 리포트 이미지 모두 저장 (${tookRows.length})</button>
      <button type="button" class="hs-btn" data-hw-bulk="open" ${openRows.length ? '' : 'disabled'}>🖨️ 안 끝난 시험 재출력 (${openRows.length})</button>
      <button type="button" class="hs-btn red" data-hw-bulk="wrong" ${wrongRows.length ? '' : 'disabled'} title="틀린 문항이 있는 시험들의 오답만 모아 한 번에 인쇄">오답 모아 출력 (${wrongRows.length})</button>
    </div><div class="hs-tl">${rows.map(card).join('')}</div></div>`;
  box.innerHTML = head + bar;
  const imgBtn = document.getElementById('hwImgAll');
  if (imgBtn) imgBtn.onclick = () => _hwPickImages(tookRows, w.rows.length - tookRows.length);
  box.querySelectorAll('[data-hw-bulk]').forEach(b => b.onclick = () => {
    const ids = (b.dataset.hwBulk === 'open' ? openRows : wrongRows).map(r => r.id);
    if (ids.length > BATCH_PRINT_MAX) { showCustomAlert(`한 번에 ${BATCH_PRINT_MAX}개까지 인쇄할 수 있습니다. [전체 표]에서 나눠 골라 주십시오.`); return; }
    batchPrintAssignments(ids, b.dataset.hwBulk === 'wrong');
  });
  _hsBindItems(box);
}

// 리포트 이미지 모두 저장: 저장할 학생을 확인하고 시작합니다. 빈칸이 남은 학생은 꺼 둡니다.
function _hwPickImages(took, notYet) {
  showCustomConfirm(`<b>리포트 이미지를 저장할 학생</b><br><div class="hw-img-pick" style="text-align:left; max-height:46vh; overflow:auto; margin:10px 0; border:1px solid #e2e8f0; border-radius:8px; padding:4px 12px;">` +
    `<label style="display:flex; gap:8px; align-items:center; padding:7px 0; border-bottom:1px solid #e2e8f0; font-weight:bold; cursor:pointer;"><input type="checkbox" data-all style="width:16px; height:16px; margin:0;"> 모두 선택</label>` +
    took.map((r, i) => {
      const part = r.displayStatus === '진행 중';
      return `<label style="display:flex; gap:8px; align-items:center; padding:6px 0; cursor:pointer;"><input type="checkbox" data-i="${i}" ${part ? '' : 'checked'} style="width:16px; height:16px; margin:0;">
        <span>${escapeHTML(String(r.student || '(이름 없음)'))}</span><span style="margin-left:auto; font-size:13px; color:${part ? '#b45309' : '#64748b'};">${part ? `빈칸 ${r.totalCount - r.answeredCount}개` : _hsRate(r) + '점'}</span></label>`;
    }).join('') + `</div><span style="font-size:13px; color:#64748b;">학생마다 그림 파일 하나로 저장됩니다.${notYet > 0 ? ` 아직 안 본 ${notYet}건은 뺐습니다.` : ''}</span>`, () => {
      const list = boxes.filter(b => b.checked).map(b => took[+b.dataset.i]).map(r => ({ id: r.id, name: String(r.student || '') }));
      if (!list.length) { showToast('고른 학생이 없습니다.', 'info'); return; }
      k2Need('print').then(() => saveWeeklyReportImages(list));
    });
  const pick = [...document.querySelectorAll('.hw-img-pick')].pop();
  pick.closest('.popup-box').querySelector('.popup-btn.yes').textContent = '저장';
  const all = pick.querySelector('[data-all]'), boxes = [...pick.querySelectorAll('[data-i]')];
  const sync = () => { const n = boxes.filter(b => b.checked).length; all.checked = n === boxes.length; all.indeterminate = n > 0 && n < boxes.length; };
  all.onchange = () => { boxes.forEach(b => { b.checked = all.checked; }); };
  boxes.forEach(b => { b.onchange = sync; });
  sync();
}

function _hsRenderGrid(el, r) {
  const g = el.querySelector('.hs-grid'), tog = el.querySelector('.hs-gridtog');
  if (!g) return;
  const open = HS_OPEN.has(r.id);
  if (tog) tog.textContent = open ? '문항별 결과 ▴' : '문항별 결과 ▾';
  if (!open) { g.innerHTML = ''; return; }
  const res = HS_RESULT.get(r.id);
  if (res && res.cells) {
    const n = { o: 0, x: 0, f: 0, n: 0 };
    res.cells.forEach(c => n[c.k]++);
    g.innerHTML = `<div class="hs-q">${res.cells.map((c, i) => `<span class="q-${c.k}" role="button" tabindex="0" data-a="qview" data-i="${i}" data-tip="${escapeAttr([c.t || '유형 없음', c.lv].filter(Boolean).join(' · '))}" aria-label="${i + 1}번 ${escapeAttr(c.t)}${c.lv ? ' · ' + escapeAttr(c.lv) : ''}${c.k === 'o' ? ' · 맞음' : c.k === 'x' ? ' · 틀림' : c.k === 'f' ? ' · 틀렸다가 고침' : ' · 안 냄'} · 눌러서 문제 보기">${i + 1}</span>`).join('')}</div>
      <div class="hs-legend"><i class="q-o"></i>맞음 ${n.o} <i class="q-x"></i>틀림 ${n.x} <i class="q-f"></i>고침 ${n.f}${n.n ? ` <i class="q-n"></i>안 냄 ${n.n}` : ''}</div>`;
    return;
  }
  if (res && res.error) { g.innerHTML = `<div class="hs-muted">결과를 불러오지 못했습니다. <button type="button" class="hs-link" data-a="grid">다시</button></div>`; HS_RESULT.delete(r.id); HS_OPEN.delete(r.id); return; }
  g.innerHTML = '<div class="hs-muted">문항별 결과를 불러오는 중...</div>';
  if (res && res.loading) return;
  HS_RESULT.set(r.id, { loading: true });
  let qids = r.qids;
  if (typeof qids === 'string') { try { qids = JSON.parse(qids); } catch (e) { qids = []; } }
  const user = CURRENT_USER;
  gsCall('getAssignmentResult', [r.studentId, qids, r.id]).then(out => {
    if (CURRENT_USER !== user) return;
    const qs = (out && out.qs) || [], hist = (out && out.history) || {};
    const cells = qs.map(q => {
      const h = hist[q.qid];
      const k = !h || h.empty ? 'n' : h.isCorrect === true ? (h.wasWrong ? 'f' : 'o') : 'x';
      const lv = String(q.difficulty == null ? '' : q.difficulty).trim();
      return { k, t: String(q.type || '').trim(), lv: lv && lv !== '-' ? 'Lv.' + lv : '', qid: String(q.qid), sel: h && !h.empty ? String(h.selected || '') : '', ans: String(q.answer || (h && h.correctAnswer) || '') };
    });
    HS_RESULT.set(r.id, { cells });
  }).catch(err => {
    HS_RESULT.set(r.id, { error: String(err && err.message || err) });
  }).finally(() => {
    // 지금 보고 있는 보기(학생별·주간평가)의 카드를 다시 그립니다. 다른 보기는 옮겨 갈 때 새로 그려집니다.
    const cur = document.querySelector(`#${HIST_VIEW === 'weekly' ? 'hwMain' : 'hsMain'} .hs-item[data-id="${CSS.escape(r.id)}"]`);
    if (cur) _hsRenderGrid(cur, r);
  });
}

/* ---------- 문항별 결과: 칸을 누르면 문제·선택지·해설 보기 ----------
 * 처음 누를 때 그 과제의 문항 본문을 한 번에 받아 기억합니다(다음 칸·◀ ▶는 바로 열림).
 */
const HS_QBODY = new Map();       // qid → 문항 본문
const HS_QBODY_REQ = new Map();   // 과제 ID → 받는 중 Promise
let HS_QV = null;                 // { r, i }
function _hsQBodies(r) {
  const cells = (HS_RESULT.get(r.id) || {}).cells || [];
  const need = [...new Set(cells.map(c => c.qid).filter(q => q && !HS_QBODY.has(q)))];
  if (!need.length) return Promise.resolve();
  if (HS_QBODY_REQ.has(r.id)) return HS_QBODY_REQ.get(r.id);
  const p = mkQBodies(need).then(list => {
    (list || []).forEach(q => { if (q && q.qid) HS_QBODY.set(String(q.qid), q); });
  }).finally(() => HS_QBODY_REQ.delete(r.id));
  HS_QBODY_REQ.set(r.id, p);
  return p;
}
function _hsAnsNum(v) {
  const t = String(v == null ? '' : v).trim(), m = '①②③④⑤'.indexOf(t);
  return m >= 0 ? String(m + 1) : t;
}
function _hsQView(r, i) {
  const cells = (HS_RESULT.get(r.id) || {}).cells || [];
  if (!cells[i]) return;
  HS_QV = { r, i };
  let ov = document.getElementById('hsQvOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'hsQvOverlay';
    ov.className = 'hs-qv-ov';
    ov.innerHTML = '<div class="hs-qv" role="dialog" aria-modal="true" aria-label="문제 보기"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('[data-qv="close"]')) { _hsQvClose(); return; }
      const nav = e.target.closest('[data-qv-go]');
      if (nav && HS_QV) _hsQView(HS_QV.r, HS_QV.i + Number(nav.dataset.qvGo));
    });
    document.addEventListener('keydown', e => {
      if (!HS_QV || !document.getElementById('hsQvOverlay').classList.contains('on')) return;
      if (e.key === 'Escape') _hsQvClose();
      else if (e.key === 'ArrowRight') _hsQView(HS_QV.r, HS_QV.i + 1);
      else if (e.key === 'ArrowLeft') _hsQView(HS_QV.r, HS_QV.i - 1);
    });
  }
  ov.classList.add('on');
  _hsQvPaint();
  const c = cells[i];
  if (!HS_QBODY.has(c.qid)) {
    _hsQBodies(r).catch(err => { if (HS_QV && HS_QV.r === r) HS_QV.err = String(err && err.message || err); })
      .then(() => { if (HS_QV && HS_QV.r === r) _hsQvPaint(); });
  }
}
function _hsQvClose() {
  const ov = document.getElementById('hsQvOverlay');
  if (ov) ov.classList.remove('on');
  HS_QV = null;
}
function _hsQvPaint() {
  const box = document.querySelector('#hsQvOverlay .hs-qv');
  if (!box || !HS_QV) return;
  const { r, i } = HS_QV;
  const cells = (HS_RESULT.get(r.id) || {}).cells || [];
  const c = cells[i];
  const q = HS_QBODY.get(c.qid);
  const san = v => (typeof sanitizeInlineHTML === 'function' ? sanitizeInlineHTML(String(v || '')) : escapeHTML(String(v || '')));
  const stLbl = { o: ['맞음', 'o'], x: ['틀림', 'x'], f: ['틀렸다가 고침', 'f'], n: ['안 냄', 'n'] }[c.k];
  const head = `<div class="hs-qv-hd">
      <b>${i + 1}번</b>${c.t ? `<span class="hs-qv-type">${escapeHTML(c.t)}</span>` : ''}${c.lv ? `<span class="hs-qv-type">${escapeHTML(c.lv)}</span>` : ''}<span class="hs-qv-st q-${stLbl[1]}">${stLbl[0]}</span>
      <span class="hs-qv-sp"></span>
      <button type="button" data-qv-go="-1" ${i ? '' : 'disabled'} aria-label="이전 문항">◀</button>
      <span class="hs-qv-pos">${i + 1} / ${cells.length}</span>
      <button type="button" data-qv-go="1" ${i < cells.length - 1 ? '' : 'disabled'} aria-label="다음 문항">▶</button>
      <button type="button" data-qv="close" aria-label="닫기">✕</button>
    </div>`;
  let body;
  if (!q) {
    body = HS_QV.err && !HS_QBODY_REQ.has(r.id)
      ? `<div class="hs-muted">문제를 불러오지 못했습니다: ${escapeHTML(HS_QV.err)}</div>`
      : '<div class="hs-muted">⏳ 문제를 불러오는 중...</div>';
  } else {
    const sel = _hsAnsNum(c.sel), ans = _hsAnsNum(c.ans || q.answer);
    const boxes = ['box1', 'box2', 'box3', 'box4'].map(k => q[k]).filter(x => x && String(x).replace(/<br\s*\/?>/gi, '').trim() !== '');
    const opts = (q.options || []).filter(o => String(o || '').trim() !== '');
    const sym = ['①', '②', '③', '④', '⑤'];
    const optHtml = opts.length ? `<div class="hs-qv-opts">${(q.options || []).map((o, k) => {
        if (String(o || '').trim() === '') return '';
        const n = String(k + 1), isAns = ans === n, isSel = sel === n;
        return `<div class="hs-qv-opt${isAns ? ' ans' : ''}${isSel && !isAns ? ' sel' : ''}"><span class="hs-qv-sym">${sym[k]}</span><span>${san(o)}</span>${isAns ? '<em>정답</em>' : ''}${isSel ? '<em class="me">학생 답</em>' : ''}</div>`;
      }).join('')}</div>`
      : `<div class="hs-qv-desc"><div>정답: <b>${escapeHTML(c.ans || q.answer || '-')}</b></div><div>학생 답: <b class="${c.k === 'x' ? 'bad' : ''}">${c.sel ? escapeHTML(c.sel) : '(안 냄)'}</b></div></div>`;
    const selNote = opts.length && c.sel && !/^[1-5]$/.test(sel) ? `<div class="hs-qv-desc">학생 답: <b>${escapeHTML(c.sel)}</b></div>` : '';
    body = `<div class="hs-qv-src">${escapeHTML(q.source || '')}${q.difficulty && q.difficulty !== '-' ? ' · 난이도 ' + escapeHTML(q.difficulty) : ''}</div>
      <div class="hs-qv-q">${san(q.question) || '(발문 없음)'}</div>
      ${boxes.map(b => `<div class="hs-qv-box">${san(b)}</div>`).join('')}
      ${optHtml}${selNote}
      <div class="hs-qv-exp"><b>[해설]</b><div>${q.explanation ? san(q.explanation) : '<span class="hs-muted">해설이 등록되지 않았습니다.</span>'}</div></div>`;
  }
  box.innerHTML = head + `<div class="hs-qv-bd">${body}</div>`;
  const bd = box.querySelector('.hs-qv-bd'); if (bd) bd.scrollTop = 0;
}

/* ---------- 과제 삭제 (배부기록) ---------- */
const HISTORY_SELECTED = new Set();
// 선택한 과제가 있으면 표 위에 [선택 삭제] 막대를 띄웁니다. (index.html을 고치지 않도록 스크립트로 만듦)
function renderHistoryDeleteBar() {
  const tbody = document.getElementById('historyTbody');
  const table = tbody ? tbody.closest('table') : null;
  if (!table) return;
  let bar = document.getElementById('historyDeleteBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'historyDeleteBar';
    bar.style.cssText = 'display:none; position:sticky; top:64px; z-index:5; align-items:center; gap:10px; flex-wrap:wrap; background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:8px 12px; font-size:13px;';
    table.parentNode.insertBefore(bar, table);
  }
  const n = HISTORY_SELECTED.size;
  bar.style.display = n ? 'flex' : 'none';
  if (!n) return;
  const notDone = [...HISTORY_SELECTED].filter(id => { const r = ADMIN_HISTORY_CACHE.find(x => x.id === id); return r && r.displayStatus !== '완료'; }).length;
  bar.innerHTML = `<b>${n}개 과제 선택</b>
    ${notDone ? `<button type="button" id="btnHistoryDoneSel" title="서술형 등으로 끝내 완료가 안 되는 과제를 완료로 바꿉니다" style="width:auto; margin:0; padding:5px 10px; font-size:12px; border:1px solid #059669; background:#059669; color:#fff; border-radius:6px; cursor:pointer;">✅ 완료 처리 (${notDone})</button>` : ''}
    <button type="button" id="btnHistoryPrintSel" style="width:auto; margin:0; padding:5px 10px; font-size:12px; border:1px solid #005c82; background:#005c82; color:#fff; border-radius:6px; cursor:pointer;">🖨️ 선택 재출력</button>
    <button type="button" id="btnHistoryPrintWrongSel" style="width:auto; margin:0; padding:5px 10px; font-size:12px; border:1px solid #dc2626; background:#fff; color:#dc2626; border-radius:6px; cursor:pointer;">오답만 선택 출력</button>
    <button type="button" id="btnHistoryDelSel" style="width:auto; margin:0; padding:5px 10px; font-size:12px; border:1px solid #dc2626; background:#dc2626; color:#fff; border-radius:6px; cursor:pointer;">🗑 선택 삭제</button>
    <button type="button" id="btnHistorySelAll" style="width:auto; margin:0; padding:5px 10px; font-size:12px; border:1px solid #d1d5db; background:#fff; color:#374151; border-radius:6px; cursor:pointer;">조건에 맞는 과제 모두 선택 (${HISTORY_FILTERED.length})</button>
    <button type="button" id="btnHistorySelClear" style="width:auto; margin:0; padding:5px 10px; font-size:12px; border:0; background:none; color:#6b7280; cursor:pointer;">선택 해제</button>`;
  document.getElementById('btnHistoryDelSel').onclick = () => confirmDeleteAssignments([...HISTORY_SELECTED]);
  const doneBtn = document.getElementById('btnHistoryDoneSel');
  if (doneBtn) doneBtn.onclick = () => confirmCompleteAssignments([...HISTORY_SELECTED]);
  document.getElementById('btnHistorySelAll').onclick = () => {
    HISTORY_FILTERED.forEach(r => HISTORY_SELECTED.add(r.id));
    renderHistoryUI(true);
  };
  document.getElementById('btnHistoryPrintSel').onclick = () => batchPrintAssignments([...HISTORY_SELECTED], false);
  document.getElementById('btnHistoryPrintWrongSel').onclick = () => batchPrintAssignments([...HISTORY_SELECTED], true);
  document.getElementById('btnHistorySelClear').onclick = () => { HISTORY_SELECTED.clear(); renderHistoryUI(); };
}
function confirmDeleteAssignments(ids) {
  const rows = ids.map(id => ADMIN_HISTORY_CACHE.find(r => r.id === id)).filter(Boolean);
  if (!rows.length) return;
  const started = rows.filter(r => r.displayStatus !== '미완료').length;
  const list = rows.slice(0, 5).map(r => `· ${escapeHTML(r.date)} ${escapeHTML(r.student)} — ${sanitizeInlineHTML(r.title)}`).join('<br>') + (rows.length > 5 ? `<br>· 외 ${rows.length - 5}개` : '');
  showCustomConfirm(
    `<b>과제 ${rows.length}개를 삭제할까요?</b><br><div style="text-align:left; font-size:13px; color:#4b5563; margin:8px 0; max-height:140px; overflow:auto;">${list}</div>` +
    `학생 과제 목록과 배부기록에서 사라지며 <b>되돌릴 수 없습니다.</b>` +
    (started ? `<br><label style="display:flex; gap:6px; align-items:flex-start; justify-content:center; margin-top:10px; font-size:13px; cursor:pointer;"><input type="checkbox" id="chkDelAsgLogs" style="margin:2px 0 0; width:15px; height:15px;"> <span style="text-align:left;">학생이 이 과제에서 낸 <b>답안 기록도 삭제</b><br><span style="color:#6b7280;">(${started}개 과제에 답안이 있습니다. 끄면 오답·풀이 통계에 그대로 남습니다)</span></span></label>` : ''),
    () => runDeleteAssignments(rows.map(r => r.id), !!(logsBox && logsBox.checked))
  );
  const logsBox = document.getElementById('chkDelAsgLogs');
}
// 선생님 완료 처리: 서술형 등으로 끝내 '완료'가 안 되는 과제를 완료로 바꿉니다.
// 완료 보너스(문항 수 × 2pt)가 한 번 들어가고, 지연 차감이 멈춥니다. 학생이 다시 제출해도 완료로 남습니다.
function confirmCompleteAssignments(ids) {
  const rows = ids.map(id => ADMIN_HISTORY_CACHE.find(r => r.id === id)).filter(r => r && r.displayStatus !== '완료');
  if (!rows.length) { showToast('완료 처리할 과제가 없습니다. (이미 완료)', 'info'); return; }
  const list = rows.slice(0, 5).map(r => `· ${escapeHTML(r.date)} ${escapeHTML(r.student)} — ${sanitizeInlineHTML(r.title)}`).join('<br>') + (rows.length > 5 ? `<br>· 외 ${rows.length - 5}개` : '');
  showCustomConfirm(
    `<b>과제 ${rows.length}개를 완료 처리할까요?</b><br><div style="text-align:left; font-size:13px; color:#4b5563; margin:8px 0; max-height:140px; overflow:auto;">${list}</div>` +
    `<span style="font-size:13px; color:#4b5563;">학생에게 완료 보너스(문항 수 × 2pt)가 들어가고 지연 차감이 멈춥니다.<br>(주간평가는 보너스 없이 완료만 됩니다)</span>`,
    () => {
      const user = CURRENT_USER;
      const loadEl = document.getElementById('loadingOverlay');
      if (loadEl) { loadEl.querySelector('.loading-text').innerHTML = `과제 ${rows.length}개를 완료 처리하는 중...`; loadEl.classList.add('active'); }
      gsCall('adminCompleteAssignments', [rows.map(r => r.id)]).then(res => {
        if (CURRENT_USER !== user) return;
        const done = new Set((res && res.ids) || []);
        ADMIN_HISTORY_CACHE.forEach(r => { if (done.has(r.id)) r.displayStatus = '완료'; });
        ['adminHist2:3m', 'adminHist2:all'].forEach(k => swrInvalidate(k, user.id));
        renderHistoryUI();
        showToast(`과제 ${done.size}개를 완료 처리했습니다.`, 'success');
      }).catch(err => {
        showCustomAlert('완료 처리 실패: ' + escapeHTML(String(err && err.message || err)) + '<br>서버(Code.gs)를 새 버전으로 배포했는지 확인해 주십시오.');
      }).finally(() => { if (loadEl) loadEl.classList.remove('active'); });
    });
}
function runDeleteAssignments(ids, withLogs) {
  const user = CURRENT_USER;
  const loadEl = document.getElementById('loadingOverlay');
  if (loadEl) { loadEl.querySelector('.loading-text').innerHTML = `과제 ${ids.length}개를 삭제하는 중...`; loadEl.classList.add('active'); }
  gsCall('deleteAssignments', [ids, { withLogs: withLogs }]).then(res => {
    if (CURRENT_USER !== user) return;
    const gone = new Set(ids);
    mkForgetStats(); // 과제를 지우면 배부 횟수(답안도 지웠으면 풀이 통계)가 달라짐
    ADMIN_HISTORY_CACHE = ADMIN_HISTORY_CACHE.filter(r => !gone.has(r.id));
    ids.forEach(id => HISTORY_SELECTED.delete(id));
    ['adminHist2:3m', 'adminHist2:all'].forEach(k => swrInvalidate(k, user.id));
    renderHistoryUI();
    showToast(`과제 ${res.assignments}개를 삭제했습니다.` + (withLogs ? ` (답안 기록 ${res.logs}줄 함께 삭제)` : ''), 'info');
  }).catch(err => {
    showCustomAlert('과제 삭제 실패: ' + escapeHTML(String(err && err.message || err)) + '<br>[조회 새로고침]으로 현재 상태를 확인해 주십시오.');
  }).finally(() => { if (loadEl) loadEl.classList.remove('active'); });
}

// 3. 재출력 기능 (기존 renderQuestionsForPrint 재사용)
function doReprintAssignment(studentName, qidsStr, originalTitle, originalDate, studentId, isWeekly) {
  let qids = [];
  try { qids = JSON.parse(qidsStr); } catch(e) { showCustomAlert('데이터 오류'); return; }
  
  if(!qids || !qids.length) return;

  const loadEl = document.getElementById('loadingOverlay');
  if(loadEl) {
     loadEl.querySelector('.loading-text').innerHTML = '문제지를 다시 생성 중...';
     loadEl.classList.add('active');
  }

  mkQBodies(qids).then(qs => {
     if(loadEl) loadEl.classList.remove('active');

     const finalTitle = originalTitle || (studentName + ' 학생의 과제');

     // ★ [여기가 중요] 넘겨받은 originalDate를 인쇄 함수에 전달
     const printName = studentId ? `${studentName}(${studentId})` : studentName;
     renderQuestionsForPrint(qs, finalTitle, originalDate, printName, qids, { weekly: !!isWeekly });

  }, err => {
     if(loadEl) loadEl.classList.remove('active');
     showCustomAlert('문제 로드 실패: ' + err);
  });
}

// 원래 과제의 문항 번호(qids 순서)를 각 문항에 붙입니다. 인쇄 화면이 이 번호를 그대로 씁니다.
function withOriginalNumbers(qs, qids) {
  const order = {};
  (qids || []).forEach((id, i) => { if (order[id] == null) order[id] = i + 1; });
  return (qs || []).map(q => Object.assign({}, q, { _printNum: order[q.qid] || null }))
    .sort((a, b) => (a._printNum || 9999) - (b._printNum || 9999));
}

// 3-2. 오답만 출력 기능 (현재 오답 + 고쳐서 맞힌 문항 필터링)
function doReprintWrongOnly(studentName, qidsStr, originalTitle, originalDate, studentId, assignmentId, isWeekly) {
  let qids = [];
  if (Array.isArray(qidsStr)) {
     qids = qidsStr;
  } else {
     try { qids = JSON.parse(qidsStr); } catch(e) { showCustomAlert('데이터 오류'); return; }
  }
  
  if(!qids || !qids.length) return;
  if(!studentId || studentId === "undefined") {
     showCustomAlert('오류: 학생 ID를 찾을 수 없습니다.');
     return;
  }

  const loadEl = document.getElementById('loadingOverlay');
  if(loadEl) {
     loadEl.querySelector('.loading-text').innerHTML = '오답 문제를 추출하여 문제지를 생성 중...';
     loadEl.classList.add('active');
  }

  google.script.run.withSuccessHandler(res => {
     if(loadEl) loadEl.classList.remove('active');
     
     // 오답: 지금 틀린 문항 + 고쳐서 맞힌 문항(_fixed). 인쇄 화면의 [고친 문항 빼기]로 뒤의 것을 뺄 수 있습니다.
     const wrongQs = _wrongOnlyQs(res);

     if (wrongQs.length === 0) {
        showCustomAlert('출력할 오답 문항이 없습니다.\n(모두 한 번에 맞혔거나 아직 제출된 답안이 없습니다.)');
        return;
     }

     const baseTitle = originalTitle || (studentName + ' 학생의 과제');
     const finalTitle = baseTitle + ' (오답만)';
     const printName = studentId ? `${studentName}(${studentId})` : studentName;
     
     // 원래 과제지의 문항 번호를 그대로 붙여 인쇄 (예: 3번, 7번, 12번)
     const fixedN = wrongQs.filter(q => q._fixed).length;
     const draw = () => {
        let skip = fixedN > 0 && _skipFixedPref();
        let list = skip ? wrongQs.filter(q => !q._fixed) : wrongQs;
        if (!list.length) { list = wrongQs; skip = false; if (typeof showToast === 'function') showToast('고친 문항을 빼면 남는 문항이 없어 모두 출력합니다.', 'info'); }
        renderQuestionsForPrint(withOriginalNumbers(list, qids), finalTitle, originalDate, printName, qids, {
           weekly: !!isWeekly,
           fixedToggle: fixedN ? { count: fixedN, on: skip, onChange: v => { _setSkipFixedPref(v); draw(); } } : null
        });
     };
     draw();

  }).withFailureHandler(err => {
     if(loadEl) loadEl.classList.remove('active');
     showCustomAlert('오답 문제 로드 실패: ' + err);
  }).loadRetryData(studentId, qids, assignmentId);
}
  
/* ===================== [관리자] 여러 과제 한 번에 인쇄 =====================
 * 배부기록에서 체크한 과제들을 한 미리보기에 이어 붙여 한 번에 인쇄합니다. 과제마다 새 쪽에서 시작합니다.
 * 과제지를 하나씩 기존 인쇄 화면(renderQuestionsForPrint)으로 만들고 쪽 나누기까지 끝난 것을 모아 붙입니다.
 */
// 오답만: 제출한 문항 중 지금 틀린 것(isCorrect === false) + 고쳐서 맞힌 것(wasWrong / wrongCount > 0 → _fixed 표시)
function _wrongOnlyQs(res) {
  const qs = (res && res.qs) || [], history = (res && res.history) || {};
  return qs.filter(q => {
    const record = history[q.qid];
    if (!record || record.empty) return false;
    const selected = String(record.selected || '').trim();
    if (!selected || selected === '-') return false; // 미제출(빈칸) 제외
    return (record.isCorrect === false || record.wasWrong === true || (record.wrongCount && record.wrongCount > 0));
  }).map(q => Object.assign({}, q, { _fixed: history[q.qid].isCorrect !== false }));
}
// [고친 문항 빼기] 체크: 이 브라우저에 기억
function _skipFixedPref() { try { return localStorage.getItem('k2_skip_fixed') === '1'; } catch (e) { return false; } }
function _setSkipFixedPref(v) { try { localStorage.setItem('k2_skip_fixed', v ? '1' : '0'); } catch (e) {} }
function _waitPrintReady(zone, timeoutMs) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const tick = () => {
      const btn = zone.querySelector('#btnPrintAction');
      if ((btn && !btn.disabled) || Date.now() - t0 > timeoutMs) return resolve();
      setTimeout(tick, 120);
    };
    tick();
  });
}
const BATCH_PRINT_MAX = 40;
async function batchPrintAssignments(ids, wrongOnly) {
  // ids에는 과제 ID 대신 기록 한 줄({student, title, qids, qs…})을 바로 넣어도 됩니다(주간평가 일괄 배부).
  const rows = ids.map(id => typeof id === 'object' ? id : ADMIN_HISTORY_CACHE.find(r => r.id === id)).filter(Boolean)
    .sort((a, b) => String(a.student || '').localeCompare(String(b.student || ''), 'ko') || String(a.date).localeCompare(String(b.date)));
  if (!rows.length) return;
  if (rows.length > BATCH_PRINT_MAX) { showCustomAlert(`한 번에 ${BATCH_PRINT_MAX}개까지 인쇄할 수 있습니다. (지금 ${rows.length}개 선택)`); return; }
  await k2Need('print');
  const zone = document.getElementById('printSection');
  const loadEl = document.getElementById('loadingOverlay');
  const setMsg = t => { if (loadEl) { loadEl.querySelector('.loading-text').innerHTML = t; loadEl.classList.add('active'); } };
  // 1) 서버에서 과제지마다 문항을 받아 둡니다(한 번만). 2) 그걸로 과제지를 그립니다 — [고친 문항 빼기]를 바꾸면 2)만 다시.
  const items = [], skipped = [];
  try {
    for (let k = 0; k < rows.length; k++) {
      const r = rows[k];
      setMsg(`${wrongOnly ? '오답 ' : ''}과제지 불러오는 중... (${k + 1}/${rows.length})`);
      let qids = r.qids;
      if (typeof qids === 'string') { try { qids = JSON.parse(qids); } catch (e) { qids = []; } }
      if (!Array.isArray(qids) || !qids.length) { skipped.push(r.student + ' (문항 없음)'); continue; }
      let qs;
      if (wrongOnly) {
        if (!r.studentId) { skipped.push(r.student + ' (학생 ID 없음)'); continue; }
        qs = _wrongOnlyQs(await gsCall('loadRetryData', [r.studentId, qids, r.id]));
        if (!qs.length) { skipped.push(r.student + ' (오답 없음)'); continue; }
      } else {
        const byId = new Map((Array.isArray(r.qs) ? r.qs : []).map(q => [String(q.qid), q]));   // 배부하면서 받은 본문이 있으면 그대로
        qs = qids.every(q => byId.has(String(q))) ? qids.map(q => byId.get(String(q))) : await mkQBodies(qids);
      }
      items.push({ r, qids, qs });
    }
  } catch (e) {
    if (loadEl) loadEl.classList.remove('active');
    closePrintPreview();
    showCustomAlert('인쇄 준비 실패: ' + escapeHTML(String(e && e.message || e)));
    return;
  }
  const fixedN = wrongOnly ? items.reduce((a, it) => a + it.qs.filter(q => q._fixed).length, 0) : 0;
  const build = async () => {
    const skipFixed = fixedN > 0 && _skipFixedPref();
    const papers = [], styles = new Set(), skipped2 = skipped.slice();
    try {
      for (let k = 0; k < items.length; k++) {
        const { r, qids } = items[k];
        setMsg(`${wrongOnly ? '오답 ' : ''}과제지 만드는 중... (${k + 1}/${items.length})`);
        let qs = items[k].qs;
        if (wrongOnly) {
          if (skipFixed) qs = qs.filter(q => !q._fixed);
          if (!qs.length) { skipped2.push(r.student + ' (고친 문항뿐)'); continue; }
          qs = withOriginalNumbers(qs, qids);
        }
        const baseTitle = r.title || (r.student + ' 학생의 과제');
        const printName = r.studentId ? `${r.student}(${r.studentId})` : r.student;
        renderQuestionsForPrint(qs, wrongOnly ? baseTitle + ' (오답만)' : baseTitle, r.date, printName, qids, { weekly: !!r.isWeekly });
        zone.style.visibility = 'hidden';            // 만드는 동안은 보이지 않게 (쪽 나누기 측정은 그대로 됨)
        await _waitPrintReady(zone, 20000);
        const paper = document.createElement('div');
        paper.className = 'k2-batch-paper';
        [...zone.childNodes].forEach(n => {
          if (n.nodeType === 1 && n.tagName === 'STYLE') { styles.add(n.textContent); return; }
          if (n.nodeType === 1 && n.classList.contains('print-controls')) return;
          paper.appendChild(n);
        });
        papers.push(paper);
      }
    } catch (e) {
      if (loadEl) loadEl.classList.remove('active');
      zone.style.visibility = '';
      closePrintPreview();
      showCustomAlert('인쇄 준비 실패: ' + escapeHTML(String(e && e.message || e)));
      return;
    }
    if (loadEl) loadEl.classList.remove('active');
    if (!papers.length) {
      if (skipFixed) { _setSkipFixedPref(false); showToast('고친 문항을 빼면 남는 문항이 없어 모두 출력합니다.', 'info'); return build(); }
      zone.style.visibility = ''; closePrintPreview(); showCustomAlert('인쇄할 과제지가 없습니다.<br>' + skipped2.map(escapeHTML).join('<br>')); return;
    }
    const fixedBox = fixedN ? `<label style="display:inline-flex; align-items:center; gap:6px; margin-left:16px; font-size:14px; cursor:pointer; background:#4b5563; padding:5px 10px; border-radius:6px;"><input type="checkbox" id="chkBatchSkipFixed" ${skipFixed ? 'checked' : ''} style="width:16px; height:16px; margin:0;"> 고친 문항 빼기 <span style="font-weight:normal; opacity:.85;">(${fixedN}개)</span></label>` : '';
    zone.innerHTML = `
    <div class="print-controls no-print" style="position: fixed; top: 0; left: 0; right: 0; background: #374151; color: white; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 10000; box-shadow: 0 2px 10px rgba(0,0,0,0.2);">
      <div style="font-size: 16px; font-weight: bold; display:flex; align-items:center;">🖨️ 과제지 ${papers.length}개 ${wrongOnly ? '(오답만) ' : ''}미리보기${skipped2.length ? ` <span style="font-weight:normal; font-size:13px; opacity:.85; margin-left:6px;">· 빠진 과제 ${skipped2.length}개</span>` : ''}${fixedBox}</div>
      <div style="display:flex; gap:10px;">
        <button id="btnBatchPrint" style="white-space:nowrap; background: #0a7bb0; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px;">🖨️ 모두 인쇄</button>
        <button onclick="closePrintPreview()" style="background: #dc2626; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px;">닫기</button>
      </div>
    </div>
    <div class="print-controls no-print" style="height: 60px;"></div>`;
    styles.forEach(t => { const st = document.createElement('style'); st.textContent = t; zone.appendChild(st); });
    const extra = document.createElement('style');
    extra.textContent = `@media print { #printSection .k2-batch-paper + .k2-batch-paper { break-before: page; page-break-before: always; } }
    @media screen { #printSection .k2-batch-paper + .k2-batch-paper { border-top: 4px solid #94a3b8; margin-top: 24px; padding-top: 16px; } }`;
    zone.appendChild(extra);
    papers.forEach(p => zone.appendChild(p));
    zone.style.visibility = '';
    zone.scrollTop = 0;
    document.getElementById('btnBatchPrint').onclick = () => setTimeout(() => window.print(), 300);
    const cb = document.getElementById('chkBatchSkipFixed');
    if (cb) cb.addEventListener('change', () => { _setSkipFixedPref(cb.checked); build(); });
    if (skipped2.length) showToast('빠진 과제: ' + skipped2.join(', '), 'info');
  };
  await build();
}

function showAssignmentDetail(studentId, qidsStr, title, assignmentId) {
  const modal = document.getElementById('adminDetailModal');
  const body = document.getElementById('adminDetailBody');
  const titleEl = document.getElementById('adminDetailTitle');
  
  // 1. UI에 학생 이름 표시 (ID가 아니라 이름이 나오도록 캐시에서 검색)
  const row = ADMIN_HISTORY_CACHE.find(r => r.id === assignmentId);
  const studentName = row ? row.student : "학생";
  
  titleEl.innerText = `${studentName} - 상세 결과`;
  body.innerHTML = '<div style="text-align:center; padding:40px;">기록을 분석 중입니다...</div>';
  modal.style.display = 'flex';

  let qids = [];
  try { 
      qids = JSON.parse(qidsStr); 
  } catch(e) { 
      body.innerHTML = '<div style="color:red; padding:20px;">문항 목록 데이터 오류</div>';
      return; 
  }

  // 2. 서버 호출 (studentId가 비어있지 않은지 확인)
  if(!studentId || studentId === "undefined") {
      body.innerHTML = '<div style="color:red; padding:20px;">오류: 학생 ID를 찾을 수 없습니다. (인덱스 갱신 필요)</div>';
      return;
  }

  // [보조 함수] || 구분자를 (A), (B) 태그로 변환
  const formatAns = (val) => {
    if (!val || val === '-' || val.trim() === '') return val;
    
    // [추가] 결과 화면에서도 색상 태그가 렌더링되도록 변환
    let processed = val
        .replace(/<red>/gi, '<span class="txt-red">').replace(/<\/red>/gi, '</span>')
        .replace(/<blue>/gi, '<span class="txt-blue">').replace(/<\/blue>/gi, '</span>')
        .replace(/<green>/gi, '<span class="txt-green">').replace(/<\/green>/gi, '</span>')
        .replace(/<orange>/gi, '<span class="txt-orange">').replace(/<\/orange>/gi, '</span>');

    if (!processed.includes('||')) return processed;
    const labels = ['(A)', '(B)', '(C)', '(D)', '(E)'];
    return processed.split('||').map((v, i) => `<div style="white-space:nowrap;"><b>${labels[i] || `(${i+1})`}</b> ${v.trim()}</div>`).join('');
  };

  google.script.run
    .withSuccessHandler(res => {
      const qs = res.qs || [];
      const history = res.history || {};

      let html = `
        <table style="width:100%; border-collapse:collapse; font-size:13px; table-layout: fixed;">
          <thead style="background:#f3f4f6; position:sticky; top:0; z-index:2;">
            <tr>
              <th style="padding:8px; border:1px solid #ddd; width:40px;">번호</th>
              <th style="padding:8px; border:1px solid #ddd; width:100px;">유형</th>
              <th style="padding:8px; border:1px solid #ddd; width:140px;">문제ID</th>
              <th style="padding:8px; border:1px solid #ddd; width:50px;">난이도</th>
              <th style="padding:8px; border:1px solid #ddd; width:120px;">정답</th>
              <th style="padding:8px; border:1px solid #ddd; width:120px;">학생답</th>
              <th style="padding:8px; border:1px solid #ddd; width:50px;">결과</th>
              <th style="padding:8px; border:1px solid #ddd; width:60px;">오답</th>
            </tr>
          </thead>
          <tbody>`;

      qs.forEach((q, idx) => {
        const record = history[q.qid]; 
        const correctAns = String(q.answer || '-').trim();
        let selected = record ? (record.selected || '-') : '-';
        
        const displayCorrect = formatAns(correctAns);
        const displaySelected = formatAns(selected);

        let resultTxt = '미제출';
        let rowBg = '#fff';
        let textColor = '#374151';

        if (record && !record.empty) {
          if (record.isCorrect === true) {
            resultTxt = record.wasWrong ? '△' : 'O';
            rowBg = record.wasWrong ? '#fef9c3' : '#ecfdf5';
            textColor = record.wasWrong ? '#ca8a04' : '#059669';
          } else {
            resultTxt = 'X';
            rowBg = '#fef2f2';
            textColor = '#dc2626';
          }
        }

        html += `
          <tr style="background:${rowBg};">
            <td style="padding:8px; border:1px solid #ddd; text-align:center;">${idx + 1}</td>
            <td style="padding:8px; border:1px solid #ddd; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${q.type || '-'}</td>
            <td style="padding:8px; border:1px solid #ddd; font-size:11px;">${q.extId || q.qid || '-'}</td>
            <td style="padding:8px; border:1px solid #ddd; text-align:center; font-weight:bold;">${q.difficulty || '-'}</td>
            <td style="padding:8px; border:1px solid #ddd; color:#005c82; word-break:break-all;">${displayCorrect}</td>
            <td style="padding:8px; border:1px solid #ddd; word-break:break-all;">${displaySelected}</td>
            <td style="padding:8px; border:1px solid #ddd; text-align:center; font-weight:bold; color:${textColor};">${resultTxt}</td>
            <td style="padding:8px; border:1px solid #ddd; text-align:center;">${record?.wrongCount || 0}회</td>
          </tr>`;
      });
      
      html += '</tbody></table>';
      document.getElementById('adminDetailBody').innerHTML = html;
    })
    .withFailureHandler(err => {
      body.innerHTML = `<div style="color:red; padding:20px;">서버 오류: ${err}</div>`;
    })
    .getAssignmentResult(studentId, qids, assignmentId);
}

function closeAdminDetail() {
  document.getElementById('adminDetailModal').style.display = 'none';
}

// [신규] 우측 최근 5회차 과제 패널 열기/닫기 제어
// [신규] 선택된 학생의 최근 5회차 과제 목록 로드 및 렌더링
let RECENT_STUDENT_REQUEST_SEQUENCE = 0;
function loadRecentAssignmentsForStudent(forceReload) {
  const requestSequence = ++RECENT_STUDENT_REQUEST_SEQUENCE;
  const requestUser = CURRENT_USER;
  let recentRows = [];
  const selectEl = document.getElementById('targetStudentSelect');
  const inputEl = document.getElementById('targetStudentName');
  const studentId = selectEl ? selectEl.value : (inputEl ? inputEl.value : '');
  const body = document.getElementById('recentAssignmentsBody');
  const titleEl = document.getElementById('recentAsgnTitle');

  if (!body) return;
  if (!studentId) {
    body.innerHTML = '<div style="padding:30px; text-align:center; color:#6b7280; font-size:13px;">학생을 먼저 선택해 주십시오.</div>';
    return;
  }

  let studentName = studentId;
  if (MANAGED_STUDENTS && Array.isArray(MANAGED_STUDENTS)) {
    const found = MANAGED_STUDENTS.find(s => s.id === studentId);
    if (found) studentName = found.name;
  }
  if (titleEl) titleEl.innerText = `📋 ${studentName} - 최근 5회차 과제`;

  const renderRecentList = () => {
    const matched = (recentRows || []).filter(r => {
      if (r.studentId && String(r.studentId) === String(studentId)) return true;
      return String(r.student || '').trim() === String(studentName).trim();
    }).slice(0, 5);

    if (matched.length === 0) {
      body.innerHTML = `<div style="padding:30px; text-align:center; color:#6b7280; font-size:13px;">${studentName} 학생의 최근 배부 기록이 없습니다.</div>`;
      return;
    }

    body.innerHTML = '';
    const fragment = document.createDocumentFragment();

    matched.forEach((row, idx) => {
      const itemDiv = document.createElement('div');
      itemDiv.className = 'recent-asgn-item';

      let statusText = '';
      let statusColor = '#374151';
      if (row.displayStatus === '미완료') {
        statusText = `미완료(0/${row.totalCount})`;
        statusColor = '#dc2626';
      } else if (row.displayStatus === '진행 중') {
        statusText = `진행 중(${row.answeredCount}/${row.totalCount})`;
        statusColor = '#d97706';
      } else if (row.displayStatus === '오답 수정 중') {
        statusText = `오답 수정 중(${row.strictCorrectCount}/${row.totalCount})`;
        statusColor = '#c2410c';
      } else {
        statusText = `완료(${row.strictCorrectCount}/${row.totalCount})`;
        statusColor = '#059669';
      }

      const summaryDiv = document.createElement('div');
      summaryDiv.className = 'recent-asgn-summary';
      summaryDiv.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div style="font-size:11px; color:#6b7280; margin-bottom:2px;">
            <span style="font-weight:bold; color:#059669; margin-right:4px;">#${idx + 1}</span>${row.date || ''} | ${row.totalCount}문항
          </div>
          <div style="font-size:13px; font-weight:bold; color:#111827; word-break:break-all; line-height:1.35;">
            ${sanitizeInlineHTML(row.title)}
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
          <span style="font-size:12px; font-weight:bold; color:${statusColor};">${statusText}</span>
          <span class="recent-toggle-icon" style="font-size:11px; color:#6b7280;">▼</span>
        </div>
      `;

      const detailDiv = document.createElement('div');
      detailDiv.className = 'recent-asgn-detail';

      summaryDiv.onclick = () => {
        toggleRecentAssignmentDetail(row.studentId || studentId, row.qids, row.id, detailDiv, summaryDiv);
      };

      itemDiv.appendChild(summaryDiv);
      itemDiv.appendChild(detailDiv);
      fragment.appendChild(itemDiv);
    });

    body.appendChild(fragment);
  };

  body.innerHTML = '<div style="padding:30px; text-align:center; color:#059669; font-weight:bold; font-size:13px;">⏳ 최근 과제 목록을 불러오는 중...</div>';

  google.script.run.withSuccessHandler(list => {
    if (requestSequence !== RECENT_STUDENT_REQUEST_SEQUENCE || CURRENT_USER !== requestUser || (selectEl && selectEl.value !== studentId)) return;
    recentRows = list || [];
    renderRecentList();
  }).withFailureHandler(err => {
    if (requestSequence !== RECENT_STUDENT_REQUEST_SEQUENCE || CURRENT_USER !== requestUser) return;
    body.innerHTML = `<div style="padding:20px; text-align:center; color:#dc2626; font-size:13px;">로드 실패: ${err}</div>`;
  }).getRecentAssignmentsForStudent({id: studentId, name: studentName}, 5);
}

// [신규] 최근 과제 클릭 시 바로 아래에 배부기록 결과창(아코디언) 펼치기/접기
function toggleRecentAssignmentDetail(studentId, qidsStr, assignmentId, detailDiv, summaryDiv) {
  const iconEl = summaryDiv ? summaryDiv.querySelector('.recent-toggle-icon') : null;
  const isOpen = (detailDiv.style.display === 'block');

  if (isOpen) {
    detailDiv.style.display = 'none';
    if (iconEl) iconEl.innerText = '▼';
    return;
  }

  detailDiv.style.display = 'block';
  if (iconEl) iconEl.innerText = '▲';

  // 열 때마다 최신 결과표를 확인해 학생의 추가 제출을 반영합니다.

  let qids = [];
  try {
    qids = typeof qidsStr === 'string' ? JSON.parse(qidsStr) : qidsStr;
  } catch (e) {
    detailDiv.innerHTML = '<div style="color:#dc2626; padding:10px; font-size:12px;">문항 목록 데이터 오류</div>';
    return;
  }

  if (!studentId || studentId === 'undefined') {
    detailDiv.innerHTML = '<div style="color:#dc2626; padding:10px; font-size:12px;">오류: 학생 ID를 찾을 수 없습니다.</div>';
    return;
  }

  detailDiv.innerHTML = '<div style="text-align:center; padding:16px; color:#6b7280; font-size:12px;">⏳ 상세 결과를 분석 중입니다...</div>';

  const formatAns = (val) => {
    if (!val || val === '-' || val.trim() === '') return val;
    let processed = val
      .replace(/<red>/gi, '<span class="txt-red">').replace(/<\/red>/gi, '</span>')
      .replace(/<blue>/gi, '<span class="txt-blue">').replace(/<\/blue>/gi, '</span>')
      .replace(/<green>/gi, '<span class="txt-green">').replace(/<\/green>/gi, '</span>')
      .replace(/<orange>/gi, '<span class="txt-orange">').replace(/<\/orange>/gi, '</span>');
    if (!processed.includes('||')) return processed;
    const labels = ['(A)', '(B)', '(C)', '(D)', '(E)'];
    return processed.split('||').map((v, i) => `<div><b>${labels[i] || `(${i+1})`}</b> ${v.trim()}</div>`).join('');
  };

  google.script.run
    .withSuccessHandler(res => {
      const qs = res.qs || [];
      const history = res.history || {};

      let html = `
        <table style="width:100%; min-width:400px; border-collapse:collapse; font-size:11.5px; table-layout:fixed;">
          <thead style="background:#f3f4f6; white-space:nowrap;">
            <tr>
              <th style="padding:5px 2px; border:1px solid #ddd; width:32px; box-sizing:border-box;">번호</th>
              <th style="padding:5px 4px; border:1px solid #ddd; width:82px; box-sizing:border-box;">유형</th>
              <th style="padding:5px 4px; border:1px solid #ddd; width:88px; box-sizing:border-box;">문제ID</th>
              <th style="padding:5px 2px; border:1px solid #ddd; width:40px; box-sizing:border-box;">난이도</th>
              <th style="padding:5px 4px; border:1px solid #ddd;">정답</th>
              <th style="padding:5px 4px; border:1px solid #ddd;">학생답</th>
              <th style="padding:5px 2px; border:1px solid #ddd; width:32px; box-sizing:border-box;">결과</th>
              <th style="padding:5px 2px; border:1px solid #ddd; width:34px; box-sizing:border-box;">오답</th>
            </tr>
          </thead>
          <tbody>`;

      qs.forEach((q, idx) => {
        const record = history[q.qid];
        const correctAns = String(q.answer || '-').trim();
        const selected = record ? (record.selected || '-') : '-';

        const displayCorrect = formatAns(correctAns);
        const displaySelected = formatAns(selected);

        let resultTxt = '미제출';
        let rowBg = '#fff';
        let textColor = '#374151';

        if (record && !record.empty) {
          if (record.isCorrect === true) {
            resultTxt = record.wasWrong ? '△' : 'O';
            rowBg = record.wasWrong ? '#fef9c3' : '#ecfdf5';
            textColor = record.wasWrong ? '#ca8a04' : '#059669';
          } else {
            resultTxt = 'X';
            rowBg = '#fef2f2';
            textColor = '#dc2626';
          }
        }

        html += `
          <tr style="background:${rowBg};">
            <td style="padding:5px 2px; border:1px solid #ddd; text-align:center;">${idx + 1}</td>
            <td style="padding:5px 4px; border:1px solid #ddd; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${q.type || '-'}</td>
            <td style="padding:5px 4px; border:1px solid #ddd; font-size:10.5px; word-break:break-all;">${q.extId || q.qid || '-'}</td>
            <td style="padding:5px 2px; border:1px solid #ddd; text-align:center; font-weight:bold;">${q.difficulty || '-'}</td>
            <td style="padding:5px 4px; border:1px solid #ddd; text-align:center; color:#005c82; overflow-wrap:anywhere;">${displayCorrect}</td>
            <td style="padding:5px 4px; border:1px solid #ddd; text-align:center; overflow-wrap:anywhere;">${displaySelected}</td>
            <td style="padding:5px 2px; border:1px solid #ddd; text-align:center; font-weight:bold; color:${textColor};">${resultTxt}</td>
            <td style="padding:5px 2px; border:1px solid #ddd; text-align:center;">${record?.wrongCount || 0}회</td>
          </tr>`;
      });

      html += '</tbody></table>';
      detailDiv.innerHTML = html;
      detailDiv.setAttribute('data-loaded', 'true');
    })
    .withFailureHandler(err => {
      detailDiv.innerHTML = `<div style="color:#dc2626; padding:10px; font-size:12px;">서버 오류: ${err}</div>`;
    })
    .getAssignmentResult(studentId, qids, assignmentId);
}

// 2. 통합 출제 버튼 핸들러 (교체)
const btnPrintChecked = document.getElementById('btnPrintChecked');
if (btnPrintChecked) {
  btnPrintChecked.onclick = function() {
    const titleVal = document.getElementById('customTitleInput') ? document.getElementById('customTitleInput').value.trim() : '';

    INV_CHECKED.forEach(q => MAKER_CART.add(q));
    INV_CHECKED.clear();
    updateCartUI();
    renderCartTable();

    if(MAKER_CART.size === 0) { showCustomAlert('바구니에 넣은 문제가 없습니다.'); return; }

    let targetUsers = SELECTED_MULTI_STUDENTS.slice();
    if (!targetUsers.length) {
        const selectEl = document.getElementById('targetStudentSelect');
        if (selectEl && selectEl.value) targetUsers = [{ id: selectEl.value, name: _mkStudentName(selectEl.value) }];
    }
    if(targetUsers.length === 0) { showCustomAlert('대상 학생을 선택해 주십시오.'); return; }

    const makeTitle = () => {
        if (titleVal) return titleVal;
        const today = new Date();
        const studentLabel = targetUsers.length > 1 ? `${targetUsers[0].name} 외 ${targetUsers.length - 1}명` : targetUsers[0].name;
        return `${today.getMonth() + 1}월 ${today.getDate()}일 ${studentLabel} 과제 ${MAKER_CART.size}개`;
    };
    const confirmMsg = targetUsers.length > 1
        ? `${targetUsers[0].name} 외 ${targetUsers.length - 1}명에게 일괄 출제하시겠습니까?`
        : `${targetUsers[0].name} 학생에게 과제를 출제하시겠습니까?`;

    // 다른 학생들의 배부 기록을 다 받은 뒤 최근 배부 문항을 확인합니다.
    const loadEl0 = document.getElementById('loadingOverlay');
    const needWait = SELECTED_MULTI_STUDENTS.slice(1).some(st => !MK_EXTRA_ALAST.has(st.id));
    if (needWait && loadEl0) { loadEl0.querySelector('.loading-text').innerText = '배부 기록 확인 중...'; loadEl0.classList.add('active'); }
    _mkWaitExtras().then(() => {
        if (needWait && loadEl0) loadEl0.classList.remove('active');
        const dups = Array.from(MAKER_CART).map(qid => {
            const row = INVENTORY_DATA.find(r => r.qid === qid);
            const info = mkRecentAssignInfo(row);
            return info.length ? { qid: qid, row: row, info: info } : null;
        }).filter(Boolean);
        if (!dups.length) { showCustomConfirm(confirmMsg, () => doAssign(makeTitle())); return; }
        showRecentDupDialog(dups, targetUsers, (removeQids) => {
            removeQids.forEach(q => MAKER_CART.delete(q));
            updateCartUI(); renderCartTable(); renderInventoryTable();
            if (MAKER_CART.size === 0) { showCustomAlert('바구니에 남은 문제가 없습니다.'); return; }
            doAssign(makeTitle());
        });
    });

    function doAssign(customTitle) {
        const groups = {};
        const cartArray = Array.from(MAKER_CART);
        cartArray.forEach(qid => {
            const rowData = INVENTORY_DATA.find(r => r.qid === qid);
            const gKey = rowData ? (rowData.groupHash || qid) : qid;
            if (!groups[gKey]) groups[gKey] = [];
            groups[gKey].push(qid);
        });
        const cartOrder = document.getElementById('chkCartOrder') ? document.getElementById('chkCartOrder').checked : false;
        const groupKeys = Object.keys(groups);

        if (cartOrder) {
            const cartArray = Array.from(MAKER_CART);
            groupKeys.sort((a, b) => {
                const qidA = groups[a][0];
                const qidB = groups[b][0];
                return cartArray.indexOf(qidA) - cartArray.indexOf(qidB);
            });
        } else {
            // 기본: 지문 세트 단위 무작위 (Fisher-Yates)
            for (let i = groupKeys.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [groupKeys[i], groupKeys[j]] = [groupKeys[j], groupKeys[i]];
            }
        }
        let qids = [];
        groupKeys.forEach(k => { qids = qids.concat(groups[k]); });

        const loadEl = document.getElementById('loadingOverlay');
        const primaryNameWithId = `${targetUsers[0].name}(${targetUsers[0].id})`;
        const printStudentName = targetUsers.length > 1 ? primaryNameWithId + ' 외 ' + (targetUsers.length - 1) + '명' : primaryNameWithId;

        // 실제 배부: 쪽 미리보기에서 정한 순서(finalQids)로 과제를 만들고 인쇄 창을 엽니다.
        const createNow = (finalQids, done) => {
            const apiFunc = (targetUsers.length > 1) ? 'createBulkAssignments' : 'createAssignment';
            const apiArgs = (targetUsers.length > 1) ? [targetUsers, customTitle, finalQids] : [targetUsers[0], customTitle, finalQids, false];
            google.script.run.withSuccessHandler(res => {
                if(res && res.error) { done('출제 실패: ' + res.error); return; }
                ADMIN_HISTORY_CACHE = []; // 배부기록 캐시 무효화
                mkForgetStats(targetUsers.map(u => u.id)); // 방금 낸 학생들의 배부 기록은 새로 받아야 함
                // 서버에서 바로 넘어온 res.qs로 인쇄 창을 열고, 그림이 다 뜨면 인쇄 대화상자를 띄웁니다.
                renderQuestionsForPrint(res.qs, customTitle, null, printStudentName, finalQids, { autoPrint: true });
                // 예전처럼 같은 과제를 실수로 또 내지 않도록 기준 학생만 남깁니다.
                SELECTED_MULTI_STUDENTS = SELECTED_MULTI_STUDENTS.slice(0, 1);
                updateStudentDisplayUI();
                resetMakerAfterAssign();
                if (typeof showToast === "function") showToast(targetUsers.length > 1 ? `${targetUsers.length}명에게 배부했습니다.` : `${targetUsers[0].name} 학생에게 배부했습니다.`, "success");
            }).withFailureHandler(err => {
                done('출제 실패: ' + err);
            })[apiFunc].apply(null, apiArgs);
        };

        // 배부 전 쪽 미리보기: 문항 본문만 먼저 받아 실제 인쇄 쪽을 보여 주고, 여기서 순서를 정한 뒤 배부합니다.
        if(loadEl) { loadEl.querySelector('.loading-text').innerText = '쪽 미리보기 준비 중...'; loadEl.classList.add('active'); }
        mkQBodies(qids).then(qs => {
            if(loadEl) loadEl.classList.remove('active');
            if (!Array.isArray(qs) || !qs.length) { showCustomAlert('문항을 불러오지 못했습니다.'); return; }
            if (typeof k2PlanPreview !== 'function') { // 혹시 인쇄 파일이 예전 것이면 예전처럼 바로 배부
                createNow(qids, err => { if (err) showCustomAlert(err); });
                return;
            }
            k2PlanPreview(qs, { title: customTitle, name: printStudentName, rule: cartOrder ? 'cart' : 'mix' }, {
                onConfirm: (finalQids, done) => createNow(finalQids, done)
            });
        }, err => {
            if(loadEl) loadEl.classList.remove('active');
            showCustomAlert('문항을 불러오지 못했습니다: ' + err);
        });
    }
};
}

// 출제 직전 경고: 최근 30일 안에 같은 학생에게 낸 문항 목록 (체크한 문항은 빼고 출제)
function showRecentDupDialog(dups, targetUsers, onGo) {
    const old = document.getElementById('mkDupDialog');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'mkDupDialog';
    ov.className = 'mk-dup-overlay';
    const rows = dups.map(d => {
        const r = d.row || {};
        const src = [r.grade, r.year, r.month, r.detail].filter(Boolean).join(' ');
        const num = r.number ? (String(r.number).split('_').slice(3).join('_') || r.number) : '';
        return `<tr>
          <td>${escapeHTML(src)}${num ? ' ' + escapeHTML(num) + '번' : ''}<div class="mk-dup-sub">${escapeHTML(r.type || '')}</div></td>
          <td>${d.info.map(x => escapeHTML(x.name) + ' <span class="mk-dup-date">' + _mkMd(x.ts) + '</span>').join('<br>')}</td>
          <td style="text-align:center;"><input type="checkbox" class="mk-dup-chk" value="${escapeAttr(d.qid)}" checked aria-label="빼기"></td>
        </tr>`;
    }).join('');
    ov.innerHTML = `<div class="mk-dup-box" role="dialog" aria-modal="true" aria-labelledby="mkDupTitle">
        <div class="mk-dup-head">
          <h3 id="mkDupTitle">⚠️ 최근에 낸 문제가 ${dups.length}개 들어 있습니다</h3>
          <div>${escapeHTML(targetUsers.map(u => u.name).join(', '))} · 바구니 ${MAKER_CART.size}문항</div>
        </div>
        <div class="mk-dup-body">
          <p>아래 문항은 최근 ${MK_RECENT_DAYS}일 안에 같은 학생에게 배부했습니다. 체크한 문항은 빼고 출제합니다.</p>
          <table><thead><tr><th>문항</th><th style="width:150px;">학생 · 배부일</th><th style="width:52px;">빼기</th></tr></thead><tbody>${rows}</tbody></table>
          <p class="mk-dup-left"></p>
        </div>
        <div class="mk-dup-foot">
          <button type="button" class="mk-dup-go">체크한 문항 빼고 출제</button>
          <button type="button" class="mk-dup-keep">그대로 출제</button>
          <button type="button" class="mk-dup-cancel">취소</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    const checkedQids = () => Array.from(ov.querySelectorAll('.mk-dup-chk:checked')).map(c => c.value);
    const updLeft = () => {
        const n = checkedQids().length;
        ov.querySelector('.mk-dup-left').textContent = n ? `체크한 ${n}문항을 빼면 ${MAKER_CART.size - n}문항으로 출제됩니다.` : '체크한 문항이 없습니다. 바구니 그대로 출제됩니다.';
        ov.querySelector('.mk-dup-go').disabled = !n;
    };
    ov.addEventListener('change', updLeft);
    updLeft();
    ov.querySelector('.mk-dup-cancel').onclick = close;
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    ov.querySelector('.mk-dup-keep').onclick = () => { close(); onGo([]); };
    ov.querySelector('.mk-dup-go').onclick = () => { const q = checkedQids(); close(); onGo(q); };
}


function refreshMasterIndex() {
  showCustomConfirm('모든 시트를 분석하여 인덱스를 새로고침하시겠습니까?\n완료 후 로딩 속도가 획기적으로 빨라집니다.', function() {
    
    const loadEl = document.getElementById('loadingOverlay');
    if(loadEl) {
      loadEl.querySelector('.loading-text').innerHTML = '문제 목록 인덱스 생성 중...<br>잠시만 기다려 주십시오.';
      loadEl.classList.add('active');
    }
    
    google.script.run
      .withSuccessHandler(res => {
        if(loadEl) loadEl.classList.remove('active');
        invalidateQuestionMeta(); // 브라우저에 저장된 문항 목록도 새로 받도록
        showCustomAlert('인덱스 새로고침 완료!<br><small>고친 문항 내용이 학생 화면에도 바로 반영됩니다.</small>');
        
        if(typeof loadInventoryData === 'function') {
          const sel = document.getElementById('targetStudentSelect');
          if(sel && sel.value) loadInventoryData();
        }
      })
      .withFailureHandler(err => {
        if(loadEl) loadEl.classList.remove('active');
        // 3. 커스텀 알림창 사용
        showCustomAlert('오류 발생: ' + err);
      })
      .updateMasterIndex(); 
  });
}

/* ===================== 주간평가 출제 =====================
 * 선택 상태는 화면의 체크박스가 아니라 WK_SEL(문항 QID 집합)에 둡니다.
 * 그래서 범위를 바꾸거나 정렬해도 고른 문항이 사라지지 않습니다.
 */
const weeklySelState = {
    'm1': { years: new Set(), months: new Set() },
    'm2': { years: new Set(), months: new Set() },
    'm3': { years: new Set(), months: new Set() },
    'h1': { years: new Set(), months: new Set() },
    'h2': { years: new Set(), months: new Set() },
    'h3': { years: new Set(), months: new Set() }
};
const WK_GRADES = [
    { id: 'm1', name: '중1' }, { id: 'm2', name: '중2' }, { id: 'm3', name: '중3' },
    { id: 'h1', name: '고1' }, { id: 'h2', name: '고2' }, { id: 'h3', name: '고3' }
];
const WK_GRADE_ORDER = { '중1': 1, '중2': 2, '중3': 3, '고1': 4, '고2': 5, '고3': 6 };
const WK_TARGET = 20;
const WK_RECENT_MS = 28 * 86400000; // 최근 4주
let WEEKLY_INVENTORY_DATA = [];
let WEEKLY_CURRENT_GRADE = 'm1';
let WK_SEL = new Set();
let WK_LOADED_FOR = '';      // 표에 올라온 데이터가 어느 학생 것인지
let WK_LOAD_SEQ = 0;
let WK_SORT = { key: 'source', dir: 1 };
let WK_GROUP_SIZE = new Map(); // 지문 세트 키 → 문항 수 (2 이상이면 세트)
let WK_SWAP = null;            // 시험지에서 [↻ 바꾸기]를 펼친 문항 QID
const WK_ORDERS = ['source', 'type', 'level'];   // 시험지 순서: 출처 순 / 유형 순(모의고사 순서) / 쉬운 것부터
let WK_ORDER = (function () { try { const o = localStorage.getItem('k2_wk_order'); return WK_ORDERS.includes(o) ? o : 'source'; } catch (e) { return 'source'; } })();

function _wkGradeId(name) {
    const g = WK_GRADES.find(x => x.name === name);
    return g ? g.id : '';
}
function _wkNum(v) {
    const n = parseInt(String(v == null ? '' : v).replace(/[^0-9]/g, ''), 10);
    return isNaN(n) ? 9999 : n;
}
function _wkDiff(row) {
    let d = parseInt(row.difficulty, 10);
    if (isNaN(d) || d < 1) d = 1;
    if (d > 15) d = 15;
    return d;
}
function _wkStudentName(id) {
    const f = (MANAGED_STUDENTS || []).find(s => s.id === id);
    return f ? f.name : id;
}
function _wkWeakTypes() {
    return Array.from(document.querySelectorAll('#weeklyWeakTypeChips .wk-chip.selected')).map(c => String(c.dataset.type || '').trim()).filter(Boolean);
}
function _wkIsWeak(row, weak) {
    const t = String(row.type || '');
    return weak.some(w => t.includes(w));
}
function _wkIsRecent(row) {
    return row.lastAssigned && (Date.now() - row.lastAssigned) < WK_RECENT_MS;
}
function _wkSourceKey(row) {
    return [WK_GRADE_ORDER[row.grade] || 9, _wkNum(row.year), _wkNum(row.month), String(row.month || ''), _wkNum(row.number), String(row.qid)];
}
function _wkCompareSource(a, b) {
    const ka = _wkSourceKey(a), kb = _wkSourceKey(b);
    for (let i = 0; i < ka.length; i++) {
        if (ka[i] < kb[i]) return -1;
        if (ka[i] > kb[i]) return 1;
    }
    return 0;
}
function _wkDaysAgo(ts) {
    if (!ts) return '';
    const d = Math.floor((Date.now() - ts) / 86400000);
    return d <= 0 ? '오늘' : d + '일 전';
}

function switchWkGradeTab(gradeId) {
    WEEKLY_CURRENT_GRADE = gradeId;
    const container = document.getElementById('weeklyGradeTabs');
    if(!container) return;
    container.querySelectorAll('.grade-tab').forEach(el => {
        const clickAttr = el.getAttribute('onclick');
        el.classList.toggle('active', clickAttr ? String(clickAttr).includes("'" + gradeId + "'") : false);
    });
    document.querySelectorAll('#weeklyMakerPage .grade-panel').forEach(el => el.classList.remove('active'));
    const targetPanel = document.getElementById('wk_gp_' + gradeId);
    if(targetPanel) targetPanel.classList.add('active');
}

// 학년 탭에 '범위 안 문항 수' 표시 → 어느 학년에 범위를 걸었는지 한눈에 보이게
function updateWkTabBadges() {
    const container = document.getElementById('weeklyGradeTabs');
    if (!container) return;
    container.querySelectorAll('.grade-tab').forEach(el => {
        const g = WK_GRADES.find(x => String(el.getAttribute('onclick') || '').includes("'" + x.id + "'"));
        if (!g) return;
        const st = weeklySelState[g.id];
        const on = st.years.size > 0 || st.months.size > 0;
        const n = on ? WEEKLY_INVENTORY_DATA.filter(r => r.grade === g.name && _wkInScope(r)).length : 0;
        el.innerHTML = g.name + (on ? `<span class="wk-tab-badge">${n}</span>` : '');
        el.classList.toggle('wk-has-scope', on);
    });
}

function _wkInScope(row) {
    const s = weeklySelState[_wkGradeId(row.grade)];
    if (!s || (s.years.size === 0 && s.months.size === 0)) return false;
    if (s.years.size && !s.years.has(String(row.year))) return false;
    if (s.months.size && !s.months.has(row.month)) return false;
    return true;
}

/* ---------- 주간평가 화면: 왼쪽 학생 목록 + 오른쪽 시험지 (2026-12-24) ----------
 * - 왼쪽: 이번 주(월~일)에 주간평가를 배부했는지로 나눠 보여 줍니다. 배부 기록은 [배부기록]과 같은 자료(최근 3개월)를 씁니다.
 * - 학생을 고르면 그 학생의 지난 조건(범위·난이도)으로 20문항을 바로 준비합니다(_wkPrepare). 이번 주에 이미 배부했으면 준비하지 않습니다.
 * - 지난 조건: 이 브라우저에 저장한 것 → 없으면 지난 주간평가 문항에서 알아냄 → 둘 다 없으면 직접 고릅니다.
 * - 만들던 시험지는 다른 학생을 보고 와도 그대로 남습니다(WK_DRAFT, 새로고침하면 사라짐).
 */
let WK_OWNER = '';             // 이 화면의 자료가 어느 선생님 것인지
let WK_HIST = [];              // 주간평가 배부 기록
let WK_HIST_ST = '';           // '' 받기 전 · 'ok' · 'err'
let WK_LOCAL = [];             // 방금 배부해서 아직 기록에 안 온 것
let WK_DRAFT = new Map();      // 학생 ID → 만들던 시험지
let WK_PREPARED = '';          // 준비(지난 조건 적용·자동 선택)를 마친 학생
let WK_CAND_OPEN = false;      // 후보 문항 칸을 폈는지
let WK_MSG = '';               // 시험지 자리에 보여 줄 안내(불러오는 중 등)
let WK_LAST_COND = null;       // 바로 앞에 쓴 조건 ('앞 학생과 같은 범위')
const WK_UP = 85, WK_DOWN = 50;   // 지난 점수가 이 이상이면 한 단계 올리기, 이 이하면 내리기를 권함

function _wkCheckOwner() {
    const id = CURRENT_USER ? CURRENT_USER.id : '';
    if (WK_OWNER === id) return;
    WK_LOADED_FOR = ''; WK_SEL.clear();      // 앞 선생님이 만들던 시험지를 이어받지 않게
    WK_OWNER = id; WK_HIST = []; WK_HIST_ST = ''; WK_LOCAL = []; WK_DRAFT.clear(); WK_CHECKED.clear(); WK_LAST_COND = null;
}
// 화면을 열 때마다: 학생 목록을 그리고 배부 기록을 새로 확인
function openWeeklyPage() {
    _wkCheckOwner();
    _wkRenderList();
    const user = CURRENT_USER;
    if (!user) return;
    swrLoad({
        key: 'adminHist2:3m', scope: user.id, func: 'getAllAssignmentsForAdmin', args: ['', false],
        guard: () => CURRENT_USER === user,
        onData: list => {
            WK_HIST = (Array.isArray(list) ? list : []).filter(r => r && r.isWeekly);
            WK_HIST_ST = 'ok';
            // 기록에 온 것은 임시 표시에서 뺍니다.
            WK_LOCAL = WK_LOCAL.filter(l => !WK_HIST.some(r => String(r.studentId) === l.studentId && _hsTime(r) >= l.t - 300000));
            _wkRenderList(); _wkRenderHead(); _wkPrepare();
        },
        onError: (err, info) => {
            if (!info.hadCache) WK_HIST_ST = 'err';
            showToast('배부 기록을 새로 받지 못했습니다. 이번 주 배부 여부가 다를 수 있습니다.', 'error');
            _wkRenderList(); _wkPrepare();
        }
    });
}
// 그 학생의 주간평가 (최근 것 먼저)
function _wkTests(sid) {
    const name = _wkStudentName(sid);
    return WK_LOCAL.concat(WK_HIST).filter(r => r.studentId ? String(r.studentId) === sid : String(r.student || '').trim() === name)
        .sort((a, b) => _hsTime(b) - _hsTime(a));
}
function _wkThisWeek(sid) {
    const mon = _hwMonday(Date.now()).getTime();
    return _wkTests(sid).find(r => _hsTime(r) >= mon) || null;
}
const _wkMd = r => { const d = new Date(_hsTime(r)); return `${d.getMonth() + 1}/${d.getDate()}`; };
function _wkTestRows(test) {
    let q = test && test.qids;
    try { if (!Array.isArray(q)) q = JSON.parse(q); } catch (e) { q = []; }
    const ids = new Set((q || []).map(String));
    return ids.size ? WEEKLY_INVENTORY_DATA.filter(r => ids.has(String(r.qid))) : [];
}
function _wkTestLevel(test) {
    const m = String((test && test.title) || '').match(/Lv\.?\s*(\d+)/i);
    return m ? parseInt(m[1], 10) : 0;
}

function _wkSorted() {
    return (MANAGED_STUDENTS || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'));
}
function _wkRenderList() {
    const box = document.getElementById('wkaList');
    if (!box) return;
    const cur = (document.getElementById('weeklyStudentSelect') || {}).value || '';
    const all = _wkSorted().map(s => ({ id: s.id, name: s.name, week: _wkThisWeek(s.id), last: _wkTests(s.id).find(_hsScored) }));
    const done = all.filter(s => s.week).length;
    const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    set('wkaWeek', _hwLabel(_hwMonday(Date.now())).title);
    set('wkaProg', WK_HIST_ST === 'err' ? '배부 여부 모름' : !WK_HIST_ST ? '확인 중…' : `${done} / ${all.length}명 배부`);
    const bar = document.getElementById('wkaBar');
    if (bar) bar.style.width = (all.length ? Math.round(done / all.length * 100) : 0) + '%';
    const q = ((document.getElementById('wkaQ') || {}).value || '').trim().toLowerCase();
    const list = all.filter(s => !q || (s.name + ' ' + s.id).toLowerCase().includes(q));
    const item = s => {
        const ready = _wkIsReady(s.id);
        const tag = s.week ? `<span class="wka-tag done">${_wkMd(s.week)} 배부</span>` : ready ? '<span class="wka-tag ready">준비됨</span>' : '';
        const lv = s.last ? _wkTestLevel(s.last) : 0;
        const sub = s.last ? `최근 ${_hsRate(s.last)}%${lv ? ' · Lv.' + lv : ''}` : WK_HIST_ST === 'ok' ? '채점된 기록 없음' : '';
        const ck = ready ? `<label class="wka-ck" title="한꺼번에 배부·인쇄할 학생"><input type="checkbox" data-wka-ck="${escapeAttr(s.id)}"${WK_CHECKED.has(s.id) ? ' checked' : ''} aria-label="${escapeAttr(s.name)} 고르기"></label>` : '';
        return `<div class="wka-row">${ck}<button type="button" class="wka-st${s.id === cur ? ' on' : ''}" data-wka="${escapeAttr(s.id)}"${s.id === cur ? ' aria-current="true"' : ''}>
          <span class="wka-av">${escapeHTML(String(s.name || '?').slice(0, 1))}</span><span class="wka-t"><b>${escapeHTML(s.name)}</b><small>${sub}</small></span>${tag}</button></div>`;
    };
    _wkRenderBatchBar();
    const focused = box.contains(document.activeElement) ? document.activeElement.dataset.wka : '';
    const left = list.filter(s => !s.week), fin = list.filter(s => s.week);
    box.innerHTML = !all.length ? '<div class="wka-empty">담당 학생이 없습니다.</div>' : !list.length ? '<div class="wka-empty">찾는 학생이 없습니다.</div>'
        : (left.length ? `<div class="wka-grp">남은 학생 · ${left.length}</div>${left.map(item).join('')}` : '')
        + (fin.length ? `<div class="wka-grp">배부함 · ${fin.length}</div>${fin.map(item).join('')}` : '');
    if (focused) { const f = [...box.querySelectorAll('[data-wka]')].find(b => b.dataset.wka === focused); if (f) f.focus({ preventScroll: true }); }
    box.onclick = e => { const b = e.target.closest('[data-wka]'); if (b) wkPickStudent(b.dataset.wka); };
    box.onchange = e => {
        const id = e.target.dataset.wkaCk;
        if (!id) return;
        if (e.target.checked) WK_CHECKED.add(id); else WK_CHECKED.delete(id);
        _wkRenderBatchBar();
    };
}
function wkPickStudent(id) {
    const sel = document.getElementById('weeklyStudentSelect');
    if (!sel || !id) return;
    if (sel.value === id && WK_LOADED_FOR === id) return;
    if (![...sel.options].some(o => o.value === id)) { const o = document.createElement('option'); o.value = id; o.textContent = _wkStudentName(id); sel.appendChild(o); }
    sel.value = id;
    sel.dispatchEvent(new Event('change'));
    if (window.innerWidth <= 900) document.getElementById('wkaMain').scrollIntoView({ behavior: 'smooth', block: 'start' });
    else document.getElementById('wkaMain').scrollTop = 0;
}

// 학생 머리: 지난 점수와 난이도 추천
function _wkRenderHead() {
    const sid = (document.getElementById('weeklyStudentSelect') || {}).value || '';
    const none = document.getElementById('wkaNone'), body = document.getElementById('wkaBody');
    if (!none || !body) return;
    none.hidden = !!sid; body.hidden = !sid;
    if (!sid) return;
    document.getElementById('wkaName').textContent = _wkStudentName(sid);
    const box = document.getElementById('wkaLast');
    const tests = _wkTests(sid), week = _wkThisWeek(sid), scored = tests.filter(_hsScored).slice(0, 4);
    let html = '';
    if (week) html += `<span class="wka-tag done">이번 주 ${_wkMd(week)} 배부함</span>`;
    html += '<span class="wka-lb">지난 점수</span>' + (scored.length
        ? scored.slice().reverse().map(r => { const v = _hsRate(r); return `<span class="wka-sc${v <= WK_DOWN ? ' low' : v >= WK_UP ? ' high' : ''}" title="${escapeAttr(String(r.title || ''))}">${_wkMd(r)} <b>${v}%</b></span>`; }).join('<i>→</i>')
        : `<span class="wk-empty">${WK_HIST_ST ? '최근 3개월 안에 채점된 주간평가가 없습니다.' : '확인 중…'}</span>`);
    const open = tests.find(r => !_hsDone(r));
    if (open && open !== week) html += `<span class="wka-tag warn">${_wkMd(open)} 시험 ${escapeHTML(open.displayStatus || '안 끝남')}</span>`;
    const rec = _wkRecLevel(scored[0]), now = _wkLevel();
    if (rec && rec.to !== now && WK_LOADED_FOR === sid) html += `<button type="button" class="wk-ghost wka-rec" data-wka-rec="${rec.to}" title="지난번 Lv.${rec.from}에서 ${rec.rate}%를 받았습니다">${rec.to > rec.from ? '▲' : '▼'} ${rec.to}단계 추천 · 다시 뽑기</button>`;
    box.innerHTML = html;
    const b = box.querySelector('[data-wka-rec]');
    if (b) b.onclick = () => { _wkSetLevel(b.dataset.wkaRec); renderWkScopeSummary(); runWeeklyAutoSelection(); _wkRenderHead(); };
}
function _wkRecLevel(test) {
    const from = test ? _wkTestLevel(test) : 0;
    if (!from) return null;
    const rate = _hsRate(test), to = Math.min(15, Math.max(1, from + (rate >= WK_UP ? 1 : rate <= WK_DOWN ? -1 : 0)));
    return to === from ? null : { from, to, rate };
}
function _wkLevel() { return parseInt((document.getElementById('weeklyLevelSlider') || {}).value, 10) || 5; }
function _wkSetLevel(n) {
    const el = document.getElementById('weeklyLevelSlider');
    if (!el || !n) return;
    el.value = n;
    document.getElementById('weeklyLevelVal').textContent = el.value + '단계';
}

/* 학생별 조건: { scope: {h1: {y:[연도], m:[월]}}, lv, skip, desc, same, solved, t } */
const _WK_OPTS = { skip: 'chkWkSkipRecent', desc: 'chkWkIncludeDesc', same: 'chkWkNoSameOrigin', solved: 'chkWkExcludeSolved' };
function _wkHasScope() { return WK_GRADES.some(g => weeklySelState[g.id].years.size || weeklySelState[g.id].months.size); }
function _wkGetCond() {
    const c = { scope: {}, lv: _wkLevel(), t: Date.now() };
    WK_GRADES.forEach(g => { const s = weeklySelState[g.id]; if (s.years.size || s.months.size) c.scope[g.id] = { y: [...s.years], m: [...s.months] }; });
    Object.keys(_WK_OPTS).forEach(k => { const el = document.getElementById(_WK_OPTS[k]); if (el) c[k] = el.checked; });
    return c;
}
function _wkClearScope() { WK_GRADES.forEach(g => { weeklySelState[g.id].years.clear(); weeklySelState[g.id].months.clear(); }); }
function _wkApplyCond(c) {
    _wkClearScope();
    let first = '';
    WK_GRADES.forEach(g => {
        const s = c.scope && c.scope[g.id];
        if (!s) return;
        (s.y || []).forEach(y => weeklySelState[g.id].years.add(String(y)));
        (s.m || []).forEach(m => weeklySelState[g.id].months.add(m));
        first = first || g.id;
    });
    _wkSetLevel(c.lv);
    Object.keys(_WK_OPTS).forEach(k => { const el = document.getElementById(_WK_OPTS[k]); if (el && typeof c[k] === 'boolean') el.checked = c[k]; });
    if (first) switchWkGradeTab(first);
}
function _wkCondKey() { return 'k2_wk_cond:' + ((CURRENT_USER && CURRENT_USER.id) || ''); }
function _wkConds() { try { const o = JSON.parse(localStorage.getItem(_wkCondKey()) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function _wkSaveCond(sid, cond) {
    if (!sid || !(cond ? Object.keys(cond.scope).length : _wkHasScope())) return;
    const all = _wkConds();
    all[sid] = WK_LAST_COND = cond || _wkGetCond();
    try { localStorage.setItem(_wkCondKey(), JSON.stringify(all)); } catch (e) {}
}
// 지난 주간평가 문항에서 범위를 알아냅니다. 연도가 3개 이상이면 '전체 연도'로 봅니다.
function _wkGuessCond(sid) {
    const test = _wkTests(sid)[0];
    const rows = _wkTestRows(test);
    if (!rows.length) return null;
    const c = { scope: {}, lv: _wkTestLevel(test) || Math.round(rows.reduce((a, r) => a + _wkDiff(r), 0) / rows.length) };
    WK_GRADES.forEach(g => {
        const mine = rows.filter(r => r.grade === g.name);
        if (!mine.length) return;
        const y = [...new Set(mine.map(r => String(r.year)).filter(Boolean))], m = [...new Set(mine.map(r => r.month).filter(Boolean))];
        c.scope[g.id] = { y: y.length >= 3 && m.length ? [] : y, m };
    });
    return Object.keys(c.scope).length ? c : null;
}
// 학생을 바꾸기 전: 만들던 시험지를 기억
function _wkStash() {
    if (!WK_LOADED_FOR) return;
    if (!WK_SEL.size) { WK_DRAFT.delete(WK_LOADED_FOR); return; }
    WK_DRAFT.set(WK_LOADED_FOR, { sel: [...WK_SEL], rows: _wkSelectedRows(), cond: _wkGetCond(), weak: _wkWeakTypes(), title: (document.getElementById('weeklyTitleInput') || {}).value || '' });
    if (_wkHasScope()) WK_LAST_COND = WK_DRAFT.get(WK_LOADED_FOR).cond;      // 다음 학생의 [앞 학생과 같은 범위]
}
// 풀이 기록과 배부 기록이 모두 온 뒤 한 번: 지난 조건을 켜고 20문항을 준비
function _wkPrepare() {
    const sid = WK_LOADED_FOR;
    if (!sid || WK_PREPARED === sid || !WK_HIST_ST) return;
    WK_PREPARED = sid;
    if (!WK_SEL.size && !_wkHasScope()) {
        const c = _wkConds()[sid] || _wkGuessCond(sid);
        if (c) _wkApplyCond(c); else _wkSetLevel(5);      // 앞 학생의 난이도가 남지 않게
        initWeeklyScopeFilters();
    }
    const ok = _wkHasScope();
    const scopeBox = document.getElementById('wkScopeBox');
    if (scopeBox) scopeBox.open = !ok;
    if (ok && !WK_SEL.size && !_wkThisWeek(sid) && WEEKLY_INVENTORY_DATA.some(_wkInScope)) runWeeklyAutoSelection(true);
    else renderWeeklyTable();
    _wkRenderHead();
}
function wkUseLastCond() {
    if (!WK_LAST_COND || !WK_LOADED_FOR) return;
    _wkApplyCond(WK_LAST_COND);
    initWeeklyScopeFilters();
    runWeeklyAutoSelection();
}
function wkToggleCand(open) {
    WK_CAND_OPEN = typeof open === 'boolean' ? open : !WK_CAND_OPEN;
    document.getElementById('wkaCand').hidden = !WK_CAND_OPEN;
    document.getElementById('wkaWork').classList.toggle('two', WK_CAND_OPEN);
    document.getElementById('wkaCandBtn').setAttribute('aria-expanded', String(WK_CAND_OPEN));
    renderWeeklyTable();
    if (WK_CAND_OPEN && window.innerWidth <= 1100) document.getElementById('wkaCand').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function _wkNote(text) {
    const el = document.getElementById('wkaNote');
    if (el) { el.textContent = text || ''; el.hidden = !text; }
}
// 시험지가 비었을 때 안내
function _wkEmptyHtml() {
    if (WK_MSG) return WK_MSG;
    if (!WK_LOADED_FOR) return '학생을 고르면 여기에 시험지가 만들어집니다.';
    if (!WK_HIST_ST) return '⏳ 이번 주 배부 여부를 확인하는 중입니다...';
    if (!_wkHasScope()) return '위 <b>범위 · 조건</b>에서 학년과 월을 고르고 <b>[이 조건으로 20문항 뽑기]</b>를 누르십시오.<br>다음부터는 이 범위로 바로 준비합니다.'
        + (WK_LAST_COND ? '<br><button type="button" class="wk-ghost" onclick="wkUseLastCond()">앞 학생과 같은 범위로 뽑기</button>' : '');
    const w = _wkThisWeek(WK_LOADED_FOR);
    if (w) return `이번 주 주간평가를 <b>${_wkMd(w)}</b>에 배부했습니다.<br><button type="button" class="wk-ghost" onclick="runWeeklyAutoSelection()">한 번 더 만들기</button>`;
    return '시험지가 비어 있습니다.<br><button type="button" class="wk-ghost" onclick="runWeeklyAutoSelection()">⚡ 20문항 뽑기</button>';
}
// 배부한 뒤: 아직 배부하지 않은 다음 학생으로
function _wkGoNext(doneId) {
    const ids = _wkSorted().map(s => s.id), at = ids.indexOf(doneId);
    const next = ids.slice(at + 1).concat(ids.slice(0, Math.max(at, 0))).find(id => !_wkThisWeek(id));
    const name = _wkStudentName(doneId);
    if (next) { showToast(`${name} 배부 완료. 다음은 ${_wkStudentName(next)} 학생입니다.`, 'success'); wkPickStudent(next); return true; }
    showToast(`${name} 배부 완료. 이번 주 주간평가를 모두 배부했습니다.`, 'success');
    return false;
}

/* ---------- 준비된 학생 한꺼번에 배부·인쇄 (2026-12-24) ----------
 * 왼쪽 목록에서 체크한 학생의 시험지를 학생마다 따로 배부한 뒤, 배부기록의 일괄 인쇄(batchPrintAssignments)로 이어서 보여 줍니다.
 * 체크는 '준비됨'(만든 시험지가 있고 이번 주에 아직 배부하지 않은) 학생만 됩니다. 쪽 미리보기(순서 고치기)는 거치지 않습니다. */
let WK_CHECKED = new Set();
let WK_BATCH_BUSY = false;
function _wkIsReady(id) {
    if (_wkThisWeek(id)) return false;
    if ((document.getElementById('weeklyStudentSelect') || {}).value === id && WK_LOADED_FOR === id) return WK_SEL.size > 0;
    return WK_DRAFT.has(id);
}
function _wkReadyIds() { return _wkSorted().map(s => s.id).filter(_wkIsReady); }
function _wkRenderBatchBar() {
    const bar = document.getElementById('wkaBatch');
    if (!bar) return;
    const ready = _wkReadyIds();
    [...WK_CHECKED].forEach(id => { if (!ready.includes(id)) WK_CHECKED.delete(id); });
    bar.hidden = !ready.length;
    const n = WK_CHECKED.size, all = document.getElementById('wkaAll');
    all.checked = n > 0 && n === ready.length;
    all.indeterminate = n > 0 && n < ready.length;
    document.getElementById('wkaAllText').textContent = `준비된 학생 모두 (${ready.length})`;
    const btn = document.getElementById('wkaBatchBtn');
    btn.disabled = !n;
    btn.textContent = n ? `🖨️ ${n}명 배부하고 인쇄` : '인쇄할 학생을 체크하세요';
}
function wkCheckAll(on) {
    WK_CHECKED = new Set(on ? _wkReadyIds() : []);
    _wkRenderList();
}
const _wkLevelOf = rows => Math.round(rows.reduce((a, r) => a + _wkDiff(r), 0) / rows.length);
function _wkDefaultTitle(name, level) {
    const d = new Date(), first = new Date(d.getFullYear(), d.getMonth(), 1);
    return `${name} 주간평가(Lv.${level}) - ${d.getMonth() + 1}월 ${Math.ceil((d.getDate() + first.getDay()) / 7)}주차`;
}
// 배부 성공 뒤 공통: 이번 주 배부로 표시하고, 다음 주를 위해 조건을 기억합니다.
function _wkMarkAssigned(id, title, qids, cond) {
    const d = new Date(), p2 = n => String(n).padStart(2, '0'), date = `${_hwYmd(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
    ADMIN_HISTORY_CACHE = [];
    mkForgetStats([id]);
    WK_LOCAL.push({ studentId: String(id), student: _wkStudentName(id), title, qids, isWeekly: true, displayStatus: '미완료', totalCount: qids.length, t: d.getTime(), date });
    if (cond) _wkSaveCond(id, cond);
    WK_DRAFT.delete(id);
    WK_CHECKED.delete(id);
    return date;
}
function submitWeeklyBatch() {
    if (WK_BATCH_BUSY) return;
    _wkStash();   // 지금 보고 있는 학생의 시험지도 같은 방식으로 담음
    const jobs = _wkReadyIds().filter(id => WK_CHECKED.has(id) && WK_DRAFT.has(id)).map(id => {
        const d = WK_DRAFT.get(id), rows = _wkOrderedRows(d.rows.slice()), name = _wkStudentName(id), level = _wkLevelOf(rows);
        return { id, name, level, cond: d.cond, qids: rows.map(r => String(r.qid)), title: d.title.trim() || _wkDefaultTitle(name, level) };
    });
    if (!jobs.length) { showCustomAlert('배부할 학생을 체크해 주십시오.'); return; }
    if (jobs.length > BATCH_PRINT_MAX) { showCustomAlert(`한 번에 ${BATCH_PRINT_MAX}명까지 할 수 있습니다. (지금 ${jobs.length}명)`); return; }
    const list = jobs.map(j => `${escapeHTML(j.name)} · Lv.${j.level} · ${j.qids.length}문항${j.qids.length !== WK_TARGET ? ' ⚠️' : ''}`);
    showCustomConfirm(`<b>${jobs.length}명</b>에게 주간평가를 배부하고 시험지를 이어서 엽니다.\n\n${list.join('\n')}`
        + (jobs.some(j => j.qids.length !== WK_TARGET) ? '\n\n⚠️ 권장 20문항과 다릅니다.' : '')
        + (WK_HIST_ST !== 'ok' ? '\n\n⚠️ 이번 주 배부 여부를 확인하지 못했습니다. 이미 배부한 학생이 있을 수 있습니다.' : ''), () => _wkRunBatch(jobs));
}
async function _wkRunBatch(jobs) {
    if (WK_BATCH_BUSY) return;
    WK_BATCH_BUSY = true;
    const user = CURRENT_USER, loadEl = document.getElementById('loadingOverlay');
    const done = [], failed = [];
    let next = 0, n = 0;
    const msg = () => { if (loadEl) { loadEl.querySelector('.loading-text').innerHTML = `주간평가를 배부하는 중... (${n}/${jobs.length})<br>창을 닫지 마십시오.`; loadEl.classList.add('active'); } };
    const worker = async () => {
        while (next < jobs.length && CURRENT_USER === user) {
            const j = jobs[next++];
            try {
                const res = await gsCall('createAssignment', [{ id: j.id, name: j.name }, j.title, j.qids, true]);
                if (!res || res.error) throw new Error((res && res.error) || '응답 없음');
                const date = _wkMarkAssigned(j.id, j.title, j.qids, j.cond);
                done.push({ student: j.name, studentId: j.id, title: j.title, date, qids: j.qids, isWeekly: true, qs: res.qs });
            } catch (e) { failed.push(j.name + ' — ' + String(e && e.message || e)); }
            n++; msg();
        }
    };
    msg();
    try { await Promise.all([worker(), worker(), worker()]); }
    finally { WK_BATCH_BUSY = false; if (loadEl) loadEl.classList.remove('active'); }
    if (CURRENT_USER !== user) return;
    // 보고 있던 학생도 배부했으면 시험지를 비웁니다(두 번 내지 않게).
    if (done.some(r => r.studentId === WK_LOADED_FOR)) {
        WK_SEL.clear(); WK_SWAP = null; _wkNote('');
        const ti = document.getElementById('weeklyTitleInput'); if (ti) ti.value = '';
        renderWeeklyTable();
        loadWeeklyStudentData(true);
    }
    _wkRenderList(); _wkRenderHead();
    if (done.length) await batchPrintAssignments(done, false);
    if (failed.length) showCustomAlert(`배부하지 못한 학생이 있습니다.<br><br>${failed.map(escapeHTML).join('<br>')}<br><br>연결이 끊긴 경우 실제로는 배부됐을 수 있으니, 다시 배부하기 전에 [배부기록]을 확인해 주십시오.`);
}

// 학생을 바꾸면 이전 학생의 표·선택을 즉시 비웁니다. (다른 학생에게 잘못 배부되는 것 방지)
function resetWeeklyView(message) {
    _wkCheckOwner();
    _wkStash();
    WK_PREPARED = ''; WK_MSG = '';
    _wkNote('');
    WK_LOAD_SEQ++;
    WEEKLY_INVENTORY_DATA = [];
    WK_SEL.clear();
    WK_SWAP = null;
    WK_LOADED_FOR = '';
    const chips = document.getElementById('weeklyWeakTypeChips');
    if (chips) chips.innerHTML = '<span class="wk-empty">학생을 고르면 표시됩니다.</span>';
    const statusEl = document.getElementById('weeklyAnalysisStatus');
    if (statusEl) statusEl.textContent = message || '학생을 고르면 풀이 기록을 불러옵니다.';
    initWeeklyScopeFilters();
    renderWeeklyTable();
    _wkRenderHead();
}

function loadWeeklyStudentData(silent, fresh) {
    const selectEl = document.getElementById('weeklyStudentSelect');
    const val = selectEl ? selectEl.value : '';
    if(!val) { resetWeeklyView(); return; }

    const name = _wkStudentName(val);
    const statusEl = document.getElementById('weeklyAnalysisStatus');
    const sameStudent = WK_LOADED_FOR === val;
    if (!sameStudent) {
        _wkCheckOwner();
        _wkStash();                 // 만들던 시험지는 기억해 두고
        WEEKLY_INVENTORY_DATA = [];
        WK_SEL.clear();
        WK_SWAP = null;
        WK_LOADED_FOR = '';
        WK_PREPARED = '';
        _wkClearScope();
        _wkNote('');
        const ti = document.getElementById('weeklyTitleInput'); if (ti) ti.value = '';
        const chips = document.getElementById('weeklyWeakTypeChips'); if (chips) chips.innerHTML = '<span class="wk-empty">불러오는 중...</span>';
        const sb = document.getElementById('wkScopeBox'); if (sb) sb.open = false;
        _wkRenderHead();
        renderWeeklyTable('⏳ 풀이 기록을 불러오는 중입니다...');
    }
    if (!silent && statusEl) statusEl.innerHTML = `<span class="wk-loading">⏳ 풀이 기록을 불러오는 중...</span>`;

    // [다시 불러오기](같은 학생을 다시)와 뒤에서 새로 받기(fresh)는 꼭 서버에서, 학생을 바꿀 때는 기억한 것이 있으면 그것부터.
    const background = fresh === true && silent === true;
    const maxAge = (fresh === true || (sameStudent && !silent)) ? 0 : undefined;
    const remembered = mkStatsHit(val);
    const rememberedAt = remembered ? remembered.at : 0;
    const seq = ++WK_LOAD_SEQ;
    fetchWeeklyBundle(val, 35, maxAge).then(bundle => {
        if (seq !== WK_LOAD_SEQ || selectEl.value !== val) return;
        const stats = (bundle && bundle.stats) ? bundle.stats : [];
        const invData = (bundle && bundle.inventory) ? bundle.inventory : [];
        const draft = sameStudent ? null : WK_DRAFT.get(val);   // 만들던 시험지가 있으면 이어서
        const keepWeak = sameStudent ? _wkWeakTypes() : draft ? draft.weak : null;

        WEEKLY_INVENTORY_DATA = invData.filter(q => q && q.qid);
        WK_GROUP_SIZE = new Map();
        WEEKLY_INVENTORY_DATA.forEach(r => { const g = String(r.groupHash || r.qid); WK_GROUP_SIZE.set(g, (WK_GROUP_SIZE.get(g) || 0) + 1); });
        WK_LOADED_FOR = val;
        if (draft) {
            _wkApplyCond(draft.cond);
            draft.sel.forEach(q => WK_SEL.add(q));
            const ti = document.getElementById('weeklyTitleInput'); if (ti) ti.value = draft.title;
        }
        // 남아 있는 선택 중 목록에 없는 문항은 정리
        const ids = new Set(WEEKLY_INVENTORY_DATA.map(r => String(r.qid)));
        Array.from(WK_SEL).forEach(q => { if (!ids.has(q)) WK_SEL.delete(q); });

        const solvedN = WEEKLY_INVENTORY_DATA.filter(r => r.isSolved).length;
        if (!stats.length) {
            if (statusEl) statusEl.innerHTML = '최근 35일 풀이 기록이 없어 전체 유형을 보여 줍니다.';
            renderWkDefaultChips(keepWeak);
        } else {
            if (statusEl) statusEl.innerHTML = `푼 문항 ${solvedN}개 · 정답률 40% 이하 유형을 먼저 냅니다`;
            renderWkWeakChips(stats.map(s => ({ type: s.type, rate: s.rate })), keepWeak);
        }
        initWeeklyScopeFilters();
        renderWeeklyTable();
        if (WK_PREPARED === val) _wkRenderHead(); else _wkPrepare();
        // 기억해 둔 것을 보여 줬고 오래됐으면, 뒤에서 새로 받아 바꿉니다(고른 문항·유형은 그대로).
        if (maxAge === undefined && rememberedAt && Date.now() - rememberedAt > MK_STATS_FRESH_MS) loadWeeklyStudentData(true, true);
    }, err => {
        if (seq !== WK_LOAD_SEQ) return;
        if (background) { console.warn('주간평가 기록 새로 받기 실패', err); return; }   // 보여 주던 것은 그대로 둠
        if (statusEl) statusEl.innerHTML = '<span style="color:#dc2626;">❌ 불러오지 못했습니다. [다시 불러오기]를 눌러 주십시오.</span>';
        renderWeeklyTable('불러오지 못했습니다: ' + escapeHTML(String(err)));
    });
}

function renderWkWeakChips(items, keepWeak) {
    const box = document.getElementById('weeklyWeakTypeChips');
    if (!box) return;
    box.innerHTML = '';
    items.forEach(it => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wk-chip';
        btn.dataset.type = it.type;
        const hasRate = typeof it.rate === 'number';
        if (hasRate) btn.classList.add(it.rate <= 40 ? 'low' : it.rate <= 70 ? 'mid' : 'high');
        const on = keepWeak ? keepWeak.includes(it.type) : (hasRate && it.rate <= 40);
        if (on) btn.classList.add('selected');
        btn.innerHTML = `<span class="wk-chip-type">${escapeHTML(it.type)}</span>` + (hasRate ? `<span class="wk-chip-rate">${it.rate}%</span>` : '');
        btn.onclick = () => { btn.classList.toggle('selected'); renderWeeklySummary(); };
        box.appendChild(btn);
    });
    if (!items.length) box.innerHTML = '<span class="wk-empty">유형 정보가 없습니다.</span>';
}

function renderWkDefaultChips(keepWeak) {
    const apply = types => renderWkWeakChips((types || []).map(t => ({ type: t })), keepWeak);
    if (SOURCE_FILTERS_CACHE && SOURCE_FILTERS_CACHE.types) {
        apply(SOURCE_FILTERS_CACHE.types);
    } else {
        // 서버를 다시 부르지 않고 문항 목록에 있는 유형으로 먼저 표시
        apply([...new Set(WEEKLY_INVENTORY_DATA.map(r => r.type).filter(Boolean))].sort());
    }
}

function initWeeklyScopeFilters() {
    const renderWkFilterChips = (containerId, items, category, stateObj, onChangeFn) => {
        const box = document.getElementById(containerId);
        if(!box) return;
        box.innerHTML = '';
        if (!items.length) { box.innerHTML = '<span class="wk-empty">없음</span>'; return; }

        const allBtn = document.createElement('span');
        allBtn.className = 'inv-chip'; allBtn.textContent = '전체';
        const currentSet = stateObj[category];
        const updateAll = () => { allBtn.classList.toggle('selected', items.length > 0 && items.every(i => currentSet.has(i))); };

        allBtn.onclick = () => {
            if(allBtn.classList.contains('selected')) currentSet.clear();
            else items.forEach(i => currentSet.add(i));
            renderWkFilterChips(containerId, items, category, stateObj, onChangeFn);
            onChangeFn();
        };
        box.appendChild(allBtn);

        items.forEach(item => {
            const chip = document.createElement('span');
            chip.className = 'inv-chip';
            if(currentSet.has(item)) chip.classList.add('selected');
            chip.textContent = item;
            chip.onclick = () => {
                if(currentSet.has(item)) currentSet.delete(item); else currentSet.add(item);
                chip.classList.toggle('selected', currentSet.has(item));
                updateAll();
                onChangeFn();
            };
            box.appendChild(chip);
        });
        updateAll();
    };

    const sortNum = arr => arr.sort((a, b) => (_wkNum(a) - _wkNum(b)) || String(a).localeCompare(String(b)));
    const updateWkCascading = (gId, gName, skipRender) => {
        const state = weeklySelState[gId];
        const gradeData = WEEKLY_INVENTORY_DATA.filter(x => x.grade === gName);
        const gYears = sortNum([...new Set(gradeData.map(x => String(x.year)).filter(Boolean))]);
        // 목록에 없는 연도 선택은 정리
        Array.from(state.years).forEach(y => { if (gradeData.length && !gYears.includes(y)) state.years.delete(y); });

        let monthData = gradeData;
        if (state.years.size > 0) monthData = monthData.filter(x => state.years.has(String(x.year)));
        const gMonths = sortNum([...new Set(monthData.map(x => x.month).filter(Boolean))]);

        renderWkFilterChips('wkYearChips_' + gId, gYears, 'years', state, () => updateWkCascading(gId, gName, false));
        renderWkFilterChips('wkMonthChips_' + gId, gMonths, 'months', state, () => renderWeeklyTable());
        if (!skipRender) renderWeeklyTable();
    };

    WK_GRADES.forEach(g => updateWkCascading(g.id, g.name, true));
    updateWkTabBadges();
}

function _wkSortValue(row, key) {
    switch (key) {
        case 'number': return _wkNum(row.number);
        case 'type': return String(row.type || '');
        case 'difficulty': return _wkDiff(row);
        case 'status': return row.isSolved ? (row.wrongCount > 0 ? 1 : 2) : 0;
        case 'wrong': return row.wrongCount || 0;
        case 'assign': return row.assignCount || 0;
        default: return 0;
    }
}

function renderWeeklyTable(message) {
    const tbody = document.getElementById('weeklyInvTbody');
    if(!tbody) return;
    updateWkTabBadges();
    _wkBindHeaderOnce();
    WK_MSG = message || '';

    renderWkScopeSummary();
    const showMsg = html => {
        tbody.innerHTML = `<tr class="wk-msg"><td colspan="8">${html}</td></tr>`;
        const cnt = document.getElementById('wkCandCount');
        if (cnt) cnt.textContent = '';
        updateWkCount();
    };
    if (message) return showMsg(message);
    if (!WK_LOADED_FOR || WEEKLY_INVENTORY_DATA.length === 0) return showMsg('학생을 고르십시오.');
    if (!WK_CAND_OPEN) { updateWkCount(); return; }      // 후보 칸을 접어 두었으면 표는 만들지 않음

    const chk = id => { const el = document.getElementById(id); return !!(el && el.checked); };
    const hideSel = chk('chkWkHideSelected');      // 시험지에 이미 넣은 문항은 후보에서 숨김
    const excludeSolved = chk('chkWkExcludeSolved');
    const hasScope = WK_GRADES.some(g => weeklySelState[g.id].years.size || weeklySelState[g.id].months.size);
    if (!hasScope) { _wkFillTypeFilter([]); return showMsg('위 <b>범위 · 조건</b>에서 학년과 월을 골라 주십시오.'); }

    const noDesc = !_wkIncludeDesc();
    const scopeRows = WEEKLY_INVENTORY_DATA.filter(row => {
        if (excludeSolved && row.isSolved) return false;
        if (noDesc && _wkIsDesc(row)) return false;
        return _wkInScope(row);
    });
    const typeF = _wkFillTypeFilter(scopeRows);
    const rows = scopeRows.filter(row => !(hideSel && WK_SEL.has(String(row.qid))) && !(typeF && String(row.type || '') !== typeF));
    const cnt = document.getElementById('wkCandCount');
    if (cnt) cnt.textContent = `${rows.length}개${typeF ? ' · ' + typeF : ''}`;
    if (!rows.length) return showMsg(scopeRows.length ? '보여 줄 후보가 없습니다. 유형 거르기나 \'시험지에 없는 것만\'을 풀어 보십시오.' : '조건에 맞는 문항이 없습니다. 범위를 넓혀 보십시오.');

    const k = WK_SORT.key, dir = WK_SORT.dir;
    rows.sort((a, b) => {
        if (k !== 'source') {
            const va = _wkSortValue(a, k), vb = _wkSortValue(b, k);
            const c = (typeof va === 'number') ? va - vb : String(va).localeCompare(String(vb));
            if (c) return c * dir;
        }
        return _wkCompareSource(a, b) * (k === 'source' ? dir : 1);
    });

    const weak = _wkWeakTypes();
    const html = rows.map(row => {
        const qid = String(row.qid);
        const sel = WK_SEL.has(qid);
        const stat = _wkStatHtml(row);
        const wrong = row.wrongCount > 0 ? `<span class="wk-wrong">${row.wrongCount}회</span>` : '<span class="wk-dash">-</span>';
        const recent = _wkIsRecent(row);
        const asg = row.assignCount > 0
            ? `<span class="wk-asg${recent ? ' recent' : ''}" title="마지막 배부: ${_wkDaysAgo(row.lastAssigned)}">${row.assignCount}회${recent ? ' · ' + _wkDaysAgo(row.lastAssigned) : ''}</span>`
            : '<span class="wk-dash">-</span>';
        const src = [row.grade, row.year, row.month, row.detail].filter(Boolean).join(' ');
        const isWeak = weak.length && _wkIsWeak(row, weak);
        const grouped = (WK_GROUP_SIZE.get(String(row.groupHash || row.qid)) || 0) > 1;
        return `<tr class="wk-row${sel ? ' selected' : ''}" data-qid="${escapeHTML(qid)}">
          <td class="c-chk"><input type="checkbox" class="wk-check" value="${escapeHTML(qid)}"${sel ? ' checked' : ''}></td>
          <td class="c-src">${escapeHTML(src)}${grouped ? ' <span class="wk-set" title="같은 지문 세트는 함께 선택됩니다">세트</span>' : ''}</td>
          <td class="c-num">${escapeHTML(String(row.number || ''))}</td>
          <td class="c-type">${isWeak ? '<span class="wk-weak-dot" title="취약 유형">●</span>' : ''}${escapeHTML(row.type || '-')}</td>
          <td class="c-diff"><span class="wk-diff">${escapeHTML(String(row.difficulty || '-'))}</span></td>
          <td class="c-stat">${stat}</td>
          <td class="c-wrong">${wrong}</td>
          <td class="c-asg">${asg}</td>
        </tr>`;
    }).join('');
    tbody.innerHTML = html;
    updateWkCount();
}

// 같은 지문 세트(groupHash)는 함께 선택/해제
function _wkToggleQid(qid, on) {
    const row = WEEKLY_INVENTORY_DATA.find(r => String(r.qid) === qid);
    const g = row ? String(row.groupHash || row.qid) : qid;
    WEEKLY_INVENTORY_DATA.forEach(r => {
        if (String(r.groupHash || r.qid) === g || String(r.qid) === qid) {
            if (on) WK_SEL.add(String(r.qid)); else WK_SEL.delete(String(r.qid));
        }
    });
}

let _wkBound = false;
function _wkBindHeaderOnce() {
    if (_wkBound) return;
    const table = document.getElementById('weeklyInvTable');
    const tbody = document.getElementById('weeklyInvTbody');
    if (!table || !tbody) return;
    _wkBound = true;

    tbody.addEventListener('click', e => {
        const tr = e.target.closest('tr.wk-row');
        if (!tr) return;
        const qid = tr.dataset.qid;
        const on = e.target.classList.contains('wk-check') ? e.target.checked : !WK_SEL.has(qid);
        _wkToggleQid(qid, on);
        // 다시 그리지 않고 해당 행들만 갱신 (스크롤 위치 유지)
        tbody.querySelectorAll('tr.wk-row').forEach(r => {
            const s = WK_SEL.has(r.dataset.qid);
            r.classList.toggle('selected', s);
            const cb = r.querySelector('.wk-check');
            if (cb) cb.checked = s;
        });
        updateWkCount();
    });

    const all = document.getElementById('weeklyCheckAll');
    if (all) all.addEventListener('change', () => {
        tbody.querySelectorAll('tr.wk-row').forEach(r => _wkToggleQid(r.dataset.qid, all.checked));
        renderWeeklyTable();
    });

    table.querySelectorAll('th[data-wsort]').forEach(th => {
        th.addEventListener('click', () => {
            const key = th.dataset.wsort;
            if (WK_SORT.key === key) WK_SORT.dir *= -1;
            else WK_SORT = { key: key, dir: (key === 'source' || key === 'number' || key === 'type' || key === 'difficulty') ? 1 : -1 };
            renderWeeklyTable();
        });
    });
}

// 서술형 포함 여부 (기본: 포함). 끄면 표와 자동 선택에서 서술형을 빼고, 이미 고른 서술형도 선택을 풉니다.
function _wkIncludeDesc() {
    const el = document.getElementById('chkWkIncludeDesc');
    return !el || el.checked;
}
function _wkIsDesc(row) { return String((row && row.type) || '').includes('서술형'); }
// 원본 문항 ID: h1_24_03_21_GC001 / h1_24_03_21_BH001 → h1_24_03_21 (앞 네 마디)
function _wkOriginId(row) {
    const id = String((row && (row.number || row.qid)) || '').trim();
    const p = id.split('_');
    return p.length > 4 ? p.slice(0, 4).join('_') : id;
}
function _wkNoSameOrigin() {
    const el = document.getElementById('chkWkNoSameOrigin');
    return !el || el.checked;
}
function onWkDescToggle() {
    if (!_wkIncludeDesc()) {
        let n = 0;
        WEEKLY_INVENTORY_DATA.forEach(r => { if (_wkIsDesc(r) && WK_SEL.delete(String(r.qid))) n++; });
        if (n) showToast(`선택했던 서술형 ${n}문항을 뺐습니다.`);
    }
    renderWeeklyTable();
}

function clearWeeklySelection() {
    WK_SEL.clear();
    _wkNote('');
    renderWeeklyTable();
}

function updateWkCount() {
    const n = WK_SEL.size;
    const display = document.getElementById('weeklySelectedCount');
    if (display) {
        display.innerText = n;
        const box = display.closest('.wk-count');
        if (box) box.className = 'wk-count' + (n === WK_TARGET ? ' ok' : n > WK_TARGET ? ' over' : '');
    }
    const all = document.getElementById('weeklyCheckAll');
    if (all) {
        const vis = Array.from(document.querySelectorAll('#weeklyInvTbody tr.wk-row'));
        all.checked = vis.length > 0 && vis.every(r => WK_SEL.has(r.dataset.qid));
    }
    // 표 헤더 정렬 표시
    document.querySelectorAll('#weeklyInvTable th[data-wsort]').forEach(th => {
        th.classList.toggle('sorted', th.dataset.wsort === WK_SORT.key);
        th.dataset.dir = th.dataset.wsort === WK_SORT.key ? (WK_SORT.dir > 0 ? '▲' : '▼') : '';
    });
    renderWeeklySummary();
    _wkRenderList();
}

function _wkSelectedRows() {
    return WEEKLY_INVENTORY_DATA.filter(r => WK_SEL.has(String(r.qid)));
}

function renderWeeklySummary() {
    renderWkPaper();
    const box = document.getElementById('weeklySummary');
    if (!box) return;
    const rows = _wkSelectedRows();
    if (!rows.length) { box.innerHTML = ''; box.style.display = 'none'; return; }
    box.style.display = '';
    const byDiff = {};
    rows.forEach(r => { const d = _wkDiff(r); byDiff[d] = (byDiff[d] || 0) + 1; });
    const avg = rows.reduce((a, r) => a + _wkDiff(r), 0) / rows.length;
    const weak = _wkWeakTypes();
    const weakN = weak.length ? rows.filter(r => _wkIsWeak(r, weak)).length : 0;
    const unsolved = rows.filter(r => !r.isSolved).length;
    const recentN = rows.filter(_wkIsRecent).length;
    const diffs = Object.keys(byDiff).map(Number).sort((a, b) => a - b)
        .map(d => `<span class="wk-sum-diff"><b>${d}</b>단계 ${byDiff[d]}</span>`).join('');
    box.innerHTML = `
      <span class="wk-sum-item">평균 난이도 <b>${avg.toFixed(1)}</b></span>
      <span class="wk-sum-item wk-sum-diffs">${diffs}</span>
      ${weak.length ? `<span class="wk-sum-item">취약 유형 <b>${weakN}</b>문항</span>` : ''}
      <span class="wk-sum-item">미풀이 <b>${unsolved}</b>문항</span>
      ${recentN ? `<span class="wk-sum-item warn">최근 4주 배부 <b>${recentN}</b>문항</span>` : ''}`;
}

/* ---------- 오른쪽 '나갈 시험지' (시안 B) ----------
 * 고른 문항(WK_SEL)을 실제 인쇄 순서대로 번호를 붙여 보여 줍니다.
 * [↻ 바꾸기]: 다른 유형·같은 레벨의 범위 안 후보 3개 중 하나로 바로 바꿉니다(시험지에 적은 유형·안 푼 것·배부 적은 것 먼저).
 * 순서: 출처 순(기본) / 쉬운 것부터(지문 세트는 함께). 배부·인쇄도 이 순서를 따릅니다.
 */

function _wkStatHtml(row) {
    if (!row.isSolved) return '<span class="wk-st none">미풀이</span>';
    if (row.wrongCount > 0) return '<span class="wk-st warn">오답 있음</span>';
    return '<span class="wk-st ok">완료</span>';
}
function _wkIsSet(row) { return (WK_GROUP_SIZE.get(String(row.groupHash || row.qid)) || 0) > 1; }
function _wkSrcText(row) { return [row.grade, row.year, row.month, row.detail].filter(Boolean).join(' '); }

// 후보 표의 유형 거르기 목록 (취약 유형 먼저). 지금 고른 값을 돌려줍니다.
function _wkFillTypeFilter(rows) {
    const sel = document.getElementById('wkTypeFilter');
    if (!sel) return '';
    const cur = sel.value;
    const weak = _wkWeakTypes();
    const types = [...new Set(rows.map(r => String(r.type || '')).filter(Boolean))]
        .sort((a, b) => ((_wkIsWeak({ type: b }, weak) ? 1 : 0) - (_wkIsWeak({ type: a }, weak) ? 1 : 0)) || a.localeCompare(b));
    if (cur && !types.includes(cur)) types.unshift(cur);
    sel.innerHTML = '<option value="">모든 유형</option>' + types.map(t => `<option value="${escapeHTML(t)}"${t === cur ? ' selected' : ''}>${_wkIsWeak({ type: t }, weak) ? '● ' : ''}${escapeHTML(t)}</option>`).join('');
    return cur;
}

// 접힌 '범위 · 조건' 한 줄 요약
function renderWkScopeSummary() {
    const el = document.getElementById('wkScopeSummary');
    if (!el) return;
    const parts = [];
    WK_GRADES.forEach(g => {
        const s = weeklySelState[g.id];
        if (!s.years.size && !s.months.size) return;
        const ys = [...s.years].sort().join('·') || '전체 연도';
        const ms = [...s.months].sort((a, b) => _wkNum(a) - _wkNum(b)).join('·') || '전체';
        parts.push(`${g.name} ${ys} · ${ms}`);
    });
    if (!parts.length) { el.textContent = '학년 탭에서 월을 고르십시오.'; return; }
    const n = WEEKLY_INVENTORY_DATA.filter(_wkInScope).length;
    const lv = (document.getElementById('weeklyLevelSlider') || {}).value || '';
    const opts = [];
    if (document.getElementById('chkWkSkipRecent') && document.getElementById('chkWkSkipRecent').checked) opts.push('4주 배부 제외');
    if (_wkNoSameOrigin()) opts.push('원본 겹침 제외');
    if (_wkIncludeDesc()) opts.push('서술형 포함');
    el.innerHTML = `<b>${escapeHTML(parts.join(' / '))}</b> · 후보 ${n} · 중심 Lv.${escapeHTML(lv)}${opts.length ? ' · ' + opts.join(' · ') : ''}`;
}

function setWkOrder(o) {
    WK_ORDER = WK_ORDERS.includes(o) ? o : 'source';
    try { localStorage.setItem('k2_wk_order', WK_ORDER); } catch (e) {}
    renderWkPaper();
}
// 시험지(인쇄) 순서
function _wkOrderedRows(given) {
    const rows = given || _wkSelectedRows();
    if (WK_ORDER === 'type') {
        // 지문 세트는 세트의 첫 유형 자리에 함께 (세트 안은 출처·번호 순)
        const gk = r => String(r.groupHash || r.qid), gfirst = new Map();
        rows.slice().sort(_wkCompareSource).forEach(r => {
            const g = gk(r), cur = gfirst.get(g);
            if (!cur || mkCompareType(r.type, cur.type) < 0) gfirst.set(g, r);
        });
        const gcmp = (x, y) => mkCompareType(x.type, y.type) || _wkCompareSource(x, y);
        return rows.sort((a, b) => (gk(a) === gk(b) ? 0 : gcmp(gfirst.get(gk(a)), gfirst.get(gk(b)))) || _wkCompareSource(a, b));
    }
    if (WK_ORDER !== 'level') return rows.sort(_wkCompareSource);
    const gsum = new Map();
    rows.forEach(r => { const g = String(r.groupHash || r.qid); const x = gsum.get(g) || [0, 0]; x[0] += _wkDiff(r); x[1]++; gsum.set(g, x); });
    const gd = r => { const x = gsum.get(String(r.groupHash || r.qid)); return x[0] / x[1]; };
    return rows.sort((a, b) => (gd(a) - gd(b)) || _wkCompareSource(a, b));
}

// 유형 묶음: '빈칸'과 '빈칸 추론'처럼 이름만 다른 같은 유형은 하나로 봅니다.
function _wkTypeKey(row) { const t = String(row.type || ''), k = mkTypeRank(t); return k === 999 ? t : k; }
// ↻ 후보 3개: 다른 유형 · 같은 레벨. 유형이 겹치지 않게 하나씩 고르고, 시험지에 적게 들어간 유형을 먼저 권합니다.
// 같은 레벨이 3개가 안 될 때만 한 단계 차이(±1)로 채웁니다.
function _wkSwapCands(row) {
    const on = id => { const el = document.getElementById(id); return !!(el && el.checked); };
    const excludeSolved = on('chkWkExcludeSolved'), skipRecent = on('chkWkSkipRecent');
    const noDesc = !_wkIncludeDesc(), noSame = _wkNoSameOrigin();
    const others = _wkSelectedRows().filter(r => String(r.qid) !== String(row.qid));
    const origins = new Set(others.map(_wkOriginId));
    const inPaper = new Map();      // 유형 → 시험지에 든 문항 수
    others.forEach(r => { const k = _wkTypeKey(r); inPaper.set(k, (inPaper.get(k) || 0) + 1); });
    const d = _wkDiff(row), type = _wkTypeKey(row);
    const gap = r => Math.abs(_wkDiff(r) - d), cnt = r => inPaper.get(_wkTypeKey(r)) || 0;
    const list = WEEKLY_INVENTORY_DATA.filter(r => {
        if (WK_SEL.has(String(r.qid)) || _wkIsSet(r) || !r.type || _wkTypeKey(r) === type || gap(r) > 1 || !_wkInScope(r)) return false;
        if ((excludeSolved && r.isSolved) || (skipRecent && _wkIsRecent(r)) || (noDesc && _wkIsDesc(r))) return false;
        if (noSame && (origins.has(_wkOriginId(r)) || _wkOriginId(r) === _wkOriginId(row))) return false;
        return true;
    }).sort((a, b) => (gap(a) - gap(b)) || (cnt(a) - cnt(b)) || ((a.isSolved ? 1 : 0) - (b.isSolved ? 1 : 0))
        || ((a.assignCount || 0) - (b.assignCount || 0)) || _wkCompareSource(a, b));
    const out = [], seen = new Set();
    [0, 1].forEach(g => {
        const same = list.filter(r => gap(r) === g);
        same.forEach(r => { const k = _wkTypeKey(r); if (out.length < 3 && !seen.has(k)) { seen.add(k); out.push(r); } });
        same.forEach(r => { if (out.length < 3 && !out.includes(r)) out.push(r); });   // 유형이 모자라면 같은 레벨에서 더
    });
    return out;
}

function renderWkPaper() {
    const box = document.getElementById('wkPaperList');
    if (!box) return;
    _wkBindPaperOnce(box);
    document.querySelectorAll('#weeklyMakerPage .wk-ord').forEach(b => b.classList.toggle('on', b.dataset.ord === WK_ORDER));
    const rows = _wkOrderedRows();
    const head = document.getElementById('wkPaperLevel');
    if (head) head.textContent = rows.length ? `주간평가 Level ${Math.round(rows.reduce((a, r) => a + _wkDiff(r), 0) / rows.length)}` : '주간평가';
    if (!rows.length) {
        WK_SWAP = null;
        box.innerHTML = `<div class="wk-paper-empty">${_wkEmptyHtml()}</div>`;
        return;
    }
    if (WK_SWAP && !WK_SEL.has(WK_SWAP)) WK_SWAP = null;
    const weak = _wkWeakTypes();
    let prevG = null;
    box.innerHTML = rows.map((r, i) => {
        const qid = String(r.qid), set = _wkIsSet(r), g = String(r.groupHash || r.qid);
        const contSet = set && g === prevG;   // 같은 세트의 두 번째 문항부터는 묶어서 표시
        prevG = g;
        const recent = _wkIsRecent(r);
        let html = `<div class="wk-pq${set ? ' set' : ''}${contSet ? ' cont' : ''}${WK_SWAP === qid ? ' swap' : ''}" data-qid="${escapeHTML(qid)}">
          <span class="wk-pq-no">${i + 1}</span>
          <div class="wk-pq-main">
            <div class="wk-pq-t">${weak.length && _wkIsWeak(r, weak) ? '<span class="wk-weak-dot" title="취약 유형">●</span>' : ''}${escapeHTML(r.type || '-')} <span class="wk-diff">${escapeHTML(String(r.difficulty || '-'))}</span> ${_wkStatHtml(r)}${recent ? ` <span class="wk-asg recent">${_wkDaysAgo(r.lastAssigned)} 배부</span>` : ''}</div>
            <div class="wk-pq-s">${escapeHTML(_wkSrcText(r))} · ${escapeHTML(String(r.number || ''))}${set ? ' <span class="wk-set">세트</span>' : ''}</div>
          </div>
          <div class="wk-pq-acts">${set ? '' : `<button type="button" class="wk-pq-btn" data-wk-act="swap" title="다른 유형·같은 레벨 문항으로 바꾸기">↻ 바꾸기</button>`}<button type="button" class="wk-pq-btn x" data-wk-act="del" title="${set ? '세트 전체 빼기' : '빼기'}">✕</button></div>
        </div>`;
        if (WK_SWAP === qid) {
            const cands = _wkSwapCands(r);
            html += `<div class="wk-swapbox"><div class="wk-swap-h"><b>다른 유형으로 바꾸기</b> <span>같은 레벨 · 시험지에 적은 유형 먼저 · 안 푼 것 먼저</span></div>` +
                (cands.length ? cands.map(c => `<div class="wk-swap-opt"><div class="wk-pq-main">
                      <div class="wk-pq-t">${weak.length && _wkIsWeak(c, weak) ? '<span class="wk-weak-dot" title="취약 유형">●</span>' : ''}${escapeHTML(c.type || '-')} <span class="wk-diff">${escapeHTML(String(c.difficulty || '-'))}</span> ${_wkStatHtml(c)}${c.assignCount ? ` <span class="wk-asg">배부 ${c.assignCount}회</span>` : ''}</div>
                      <div class="wk-pq-s">${escapeHTML(_wkSrcText(c))} · ${escapeHTML(String(c.number || ''))}</div>
                    </div>
                    <button type="button" class="wk-pq-btn pri" data-wk-act="pick" data-new="${escapeHTML(String(c.qid))}">이걸로</button></div>`).join('')
                  : '<div class="wk-swap-none">범위 안에 바꿀 같은 레벨의 다른 유형 문항이 없습니다. 범위를 넓히거나 조건을 풀어 보십시오.</div>') +
                `<div class="wk-swap-more"><button type="button" class="wk-pq-btn" data-wk-act="more" data-type="${escapeHTML(String(r.type || ''))}">같은 유형은 후보 표에서 고르기</button></div></div>`;
        }
        return html;
    }).join('');
}

let _wkPaperBound = false;
function _wkBindPaperOnce(box) {
    if (_wkPaperBound) return;
    _wkPaperBound = true;
    box.addEventListener('click', e => {
        const b = e.target.closest('[data-wk-act]');
        if (!b) return;
        const item = b.closest('.wk-pq'), act = b.dataset.wkAct;
        if (act === 'swap' && item) { WK_SWAP = WK_SWAP === item.dataset.qid ? null : item.dataset.qid; renderWkPaper(); return; }
        if (act === 'del' && item) { if (WK_SWAP === item.dataset.qid) WK_SWAP = null; _wkToggleQid(item.dataset.qid, false); renderWeeklyTable(); return; }
        if (act === 'pick' && WK_SWAP) {
            const old = WK_SWAP;
            WK_SEL.delete(old); WK_SEL.add(String(b.dataset.new)); WK_SWAP = null;
            renderWeeklyTable();
            const el = document.querySelector(`#wkPaperList .wk-pq[data-qid="${CSS.escape(String(b.dataset.new))}"]`);
            if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'nearest' }); }
            return;
        }
        if (act === 'more') {
            const sel = document.getElementById('wkTypeFilter');
            if (!WK_CAND_OPEN) wkToggleCand(true);
            if (sel) { if (![...sel.options].some(o => o.value === b.dataset.type)) sel.insertAdjacentHTML('beforeend', `<option value="${escapeHTML(b.dataset.type)}">${escapeHTML(b.dataset.type)}</option>`); sel.value = b.dataset.type; }
            renderWeeklyTable();
            const t = document.querySelector('#weeklyMakerPage .wk-main');
            if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
}

/* 자동 선택: 범위 안 문항을 지문 세트 단위로 묶어
 * ① 중심 난이도 ±2 분포(2·4·8·4·2) ② 고른 취약 유형마다 최소 1문항·최대 2문항(같은 유형만 반복되지 않게)
 * ③ 정확히 20문항을 넘지 않게 고릅니다.
 */
const WK_WEAK_MIN = 1; // 취약 유형 하나당 최소 문항 수
const WK_WEAK_MAX = 2; // 취약 유형 하나당 최대 문항 수
// quiet: 학생을 골랐을 때 자동으로 준비하는 경우(알림 없이, 모자란 것만 시험지 위에 표시)
function runWeeklyAutoSelection(quiet) {
    if (!WK_LOADED_FOR || !WEEKLY_INVENTORY_DATA.length) { showCustomAlert('먼저 학생을 골라 풀이 기록을 불러와 주십시오.'); return; }
    const targetLevel = parseInt(document.getElementById('weeklyLevelSlider').value, 10) || 5;
    const excludeSolved = document.getElementById('chkWkExcludeSolved') && document.getElementById('chkWkExcludeSolved').checked;
    const skipRecent = document.getElementById('chkWkSkipRecent') && document.getElementById('chkWkSkipRecent').checked;

    const inScope = WEEKLY_INVENTORY_DATA.filter(_wkInScope);
    if (!inScope.length) { const sb = document.getElementById('wkScopeBox'); if (sb) sb.open = true; showCustomAlert('범위 · 조건에서 학년과 월을 먼저 골라 주십시오.'); return; }

    const noDesc = !_wkIncludeDesc();
    const pool = inScope.filter(r => !(excludeSolved && r.isSolved) && !(skipRecent && _wkIsRecent(r)) && !(noDesc && _wkIsDesc(r)));
    const weak = _wkWeakTypes();

    // 지문 세트 묶기 (세트 중 하나라도 빠지는 조건이면 세트 전체를 뺌)
    const poolIds = new Set(pool.map(r => String(r.qid)));
    const groups = new Map();
    inScope.forEach(r => {
        const g = String(r.groupHash || r.qid);
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(r);
    });
    const cands = [];
    groups.forEach(items => {
        if (!items.every(r => poolIds.has(String(r.qid)))) return;
        const diff = Math.round(items.reduce((a, r) => a + _wkDiff(r), 0) / items.length);
        // 세트 안에서 취약 유형별로 몇 문항인지 셉니다.
        const wk = {};
        weak.forEach(w => { const n = items.filter(r => _wkIsWeak(r, [w])).length; if (n) wk[w] = n; });
        cands.push({ items: items, size: items.length, diff: diff, weak: Object.keys(wk).length > 0, wk: wk, rnd: Math.random(),
                     origins: [...new Set(items.map(_wkOriginId))] });
    });

    const need = {};
    const dist = [[0, 8], [-1, 4], [1, 4], [-2, 2], [2, 2]];
    dist.forEach(([off, n]) => {
        const l = Math.min(15, Math.max(1, targetLevel + off));
        need[l] = (need[l] || 0) + n;
    });

    const picked = [];
    let total = 0;
    const used = new Set();
    // 같은 원본(기출·변형) 겹치지 않게: 이미 뽑은 원본과 겹치는 세트는 1·2차에서 건너뜁니다.
    const noSameOrigin = _wkNoSameOrigin();
    const usedOrigins = new Set();
    const clash = c => noSameOrigin && c.origins.some(o => usedOrigins.has(o));
    let overlapFill = 0;
    // 취약 유형별로 이미 들어간 문항 수 → 최대 WK_WEAK_MAX를 넘는 세트는 고르지 않습니다.
    const weakUsed = {};
    weak.forEach(w => { weakUsed[w] = 0; });
    const weakOk = c => Object.keys(c.wk).every(w => weakUsed[w] + c.wk[w] <= WK_WEAK_MAX);
    const take = c => {
        used.add(c); picked.push(c); total += c.size; c.origins.forEach(o => usedOrigins.add(o));
        Object.keys(c.wk).forEach(w => { weakUsed[w] += c.wk[w]; });
    };
    const byPref = (a, b) => (a.size - b.size) || (a.rnd - b.rnd);
    const byNear = (a, b) => (Math.abs(a.diff - targetLevel) - Math.abs(b.diff - targetLevel)) || byPref(a, b);

    // 0차: 고른 취약 유형마다 최소 WK_WEAK_MIN문항을 먼저 넣습니다. (중심 난이도에 가까운 것부터)
    const weakMissing = [];
    weak.slice().sort(() => Math.random() - 0.5).forEach(w => {
        while (weakUsed[w] < WK_WEAK_MIN) {
            const ok = cands.filter(c => !used.has(c) && c.wk[w] && weakOk(c) && total + c.size <= WK_TARGET);
            const c = ok.filter(x => !clash(x)).sort(byNear)[0] || ok.sort(byNear)[0];
            if (!c) { weakMissing.push(w); break; }
            if (clash(c)) overlapFill += c.size;
            take(c);
            if (need[c.diff] != null) need[c.diff] -= c.size;
        }
    });

    // 1차: 난이도별 필요 수만큼 (중심 난이도부터)
    dist.map(([off]) => Math.min(15, Math.max(1, targetLevel + off)))
        .filter((l, i, arr) => arr.indexOf(l) === i)
        .forEach(l => {
            cands.filter(c => c.diff === l && !used.has(c)).sort(byPref).forEach(c => {
                if (need[l] >= c.size && total + c.size <= WK_TARGET && !clash(c) && weakOk(c)) { take(c); need[l] -= c.size; }
            });
        });
    // 2차: 모자라면 중심 난이도에 가까운 순으로 채움
    cands.filter(c => !used.has(c))
        .sort(byNear)
        .forEach(c => { if (total + c.size <= WK_TARGET && !clash(c) && weakOk(c)) take(c); });
    // 3차: 겹치지 않는 문항만으로 20문항이 안 되면, 그때만 겹치는 문항으로 채웁니다(되도록 안 겹치게).
    if (noSameOrigin && total < WK_TARGET) {
        cands.filter(c => !used.has(c))
            .sort(byNear)
            .forEach(c => { if (total + c.size <= WK_TARGET && weakOk(c)) { take(c); overlapFill += c.size; } });
    }

    WK_SEL.clear();
    WK_SWAP = null;
    picked.forEach(c => c.items.forEach(r => WK_SEL.add(String(r.qid))));
    WK_SORT = { key: 'source', dir: 1 };
    renderWeeklyTable();
    // 범위·조건은 한 줄로 접고, 오른쪽 시험지를 보여 줍니다.
    const scopeBox = document.getElementById('wkScopeBox');
    if (scopeBox && total) scopeBox.open = false;
    const paper = document.querySelector('#weeklyMakerPage .wk-paper');
    if (paper && total && !quiet && window.innerWidth <= 960) paper.scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (!quiet && total) _wkSaveCond(WK_LOADED_FOR);
    const say = (text, bad) => { _wkNote(bad ? text : ''); if (!quiet) showToast(text, bad ? 'error' : undefined); };
    const weakNote = weakMissing.length ? ` (범위 안에 없는 취약 유형: ${weakMissing.join(', ')})` : '';
    if (total < WK_TARGET) {
        const why = [];
        if (weak.length) why.push(`취약 유형 유형당 최대 ${WK_WEAK_MAX}문항`);
        if (skipRecent) why.push('최근 4주 배부 문항 빼기');
        if (excludeSolved) why.push('안 푼 문제만');
        if (noDesc) why.push('서술형 빼기');
        say(`범위 안 문항이 부족해 ${total}문항만 골랐습니다.` + (why.length ? ` (${why.join(', ')} 조건을 풀거나 범위를 넓혀 보십시오)` : ' 범위를 넓혀 보십시오.') + weakNote, true);
    } else if (overlapFill) {
        say(`${total}문항을 골랐습니다. 겹치지 않는 문항이 모자라 같은 원본(기출·변형) ${overlapFill}문항이 함께 들어갔습니다.${weakNote}`, true);
    } else if (weakNote) {
        say(`${total}문항을 골랐습니다.${weakNote}`, true);
    } else {
        say(`${total}문항을 골랐습니다. 시험지에서 [↻ 바꾸기]로 바꿀 수 있습니다.`);
    }
}

// 배부하고 인쇄
function submitWeeklyFinal() {
    const selectEl = document.getElementById('weeklyStudentSelect');
    const tId = selectEl ? selectEl.value : '';
    if (!tId) { showCustomAlert('학생을 먼저 골라 주십시오.'); return; }
    if (WK_LOADED_FOR !== tId) { showCustomAlert('선택한 학생의 기록을 아직 불러오지 않았습니다. 잠시 후 다시 눌러 주십시오.'); return; }
    const rows = _wkOrderedRows();   // 오른쪽 시험지에 보이는 순서 그대로
    if (!rows.length) { showCustomAlert('배부할 문항을 골라 주십시오.'); return; }

    const name = _wkStudentName(tId);
    const userObj = { id: tId, name: name };
    const qids = rows.map(r => String(r.qid));
    const titleInput = document.getElementById('weeklyTitleInput');
    const customTitle = (titleInput && titleInput.value.trim()) || _wkDefaultTitle(name, _wkLevelOf(rows));
    const weekDone = _wkThisWeek(tId);
    const warn = (rows.length !== WK_TARGET ? `\n(권장 20문항과 다릅니다: ${rows.length}문항)` : '')
        + (weekDone ? `\n(이번 주 ${_wkMd(weekDone)}에 이미 배부한 학생입니다)` : '');

    const loadEl = document.getElementById('loadingOverlay');
    const busy = text => { if (loadEl) { loadEl.querySelector('.loading-text').innerHTML = text; loadEl.classList.add('active'); } };
    const idle = () => { if (loadEl) loadEl.classList.remove('active'); };

    // 실제 배부: finalQids(쪽 미리보기에서 정한 순서) 그대로 과제를 만들고 그 순서로 시험지를 엽니다.
    // 번호·OMR·배부기록 재출력 모두 이 순서를 따릅니다. bodies = 이미 받아 둔 문항 본문(없으면 다시 받음)
    const createNow = (finalQids, bodies, cb) => {
        google.script.run.withSuccessHandler(res => {
            if (res && res.error) { cb('배부 실패: ' + res.error); return; }
            _wkMarkAssigned(tId, customTitle, finalQids, WK_LOADED_FOR === tId ? _wkGetCond() : null);
            const printName = `${name}(${tId})`;
            const finish = realQs => {
                cb();
                const byId = new Map(realQs.map(q => [String(q.qid), q]));
                const ordered = finalQids.map(q => byId.get(String(q))).filter(Boolean);
                renderQuestionsForPrint(ordered.length === realQs.length ? ordered : realQs, customTitle, null, printName, finalQids, { weekly: true });
                // 같은 시험을 두 번 내지 않도록 선택·제목을 비우고, 배부 횟수를 다시 받아 옵니다.
                WK_SEL.clear();
                if (titleInput) titleInput.value = '';
                _wkNote('');
                renderWeeklyTable();
                _wkRenderHead();
                // 다음 학생으로. 남은 학생이 없으면 이 학생의 배부 횟수만 다시 받습니다.
                if (WK_HIST_ST !== 'ok' || !_wkGoNext(tId)) loadWeeklyStudentData(true);
            };
            if (res && Array.isArray(res.qs)) { finish(res.qs); return; }
            if (bodies) { finish(bodies); return; }
            mkQBodies(finalQids).then(finish, err => cb('문항을 불러오지 못했습니다: ' + err));
        }).withFailureHandler(err => {
            cb('배부 실패: ' + err);
        }).createAssignment(userObj, customTitle, finalQids, true);
    };

    // 배부 전 쪽 미리보기: 실제 시험지 모양으로 쪽을 보며 순서를 정한 뒤 배부합니다. (과제출제와 같은 화면)
    // 처음 순서는 오른쪽 시험지의 순서(출처 순 / 유형 순 / 쉬운 것부터)이고, 🪄 빈칸 채우기는 눌렀을 때만 합니다.
    const go = () => {
        busy('쪽 미리보기 준비 중...');
        mkQBodies(qids).then(qs => {
            idle();
            if (!Array.isArray(qs) || !qs.length) { showCustomAlert('문항을 불러오지 못했습니다.'); return; }
            const byId = new Map(qs.map(q => [String(q.qid), q]));
            const ordered = qids.map(q => byId.get(q)).filter(Boolean);
            if (typeof k2PlanPreview !== 'function') {   // 혹시 인쇄 파일이 예전 것이면 예전처럼 바로 배부
                busy('주간평가를 배부하고 시험지를 만드는 중...');
                createNow(qids, ordered, err => { idle(); if (err) showCustomAlert(err); });
                return;
            }
            k2PlanPreview(ordered, { title: customTitle, name: `${name}(${tId})`, rule: 'cart', weekly: true }, {
                onConfirm: (finalQids, done) => createNow(finalQids, ordered, done)
            });
        }, err => {
            idle();
            showCustomAlert('문항을 불러오지 못했습니다: ' + err);
        });
    };
    if (warn) showCustomConfirm(`주간평가를 확인해 주십시오.${warn}\n그래도 쪽 미리보기로 넘어갈까요?`, go);
    else go();
}

// [추가] 배부 기록 조회 버튼 자동 바인딩 (이 파일은 관리자 로그인 뒤에 받으므로 이미 화면이 준비돼 있을 수 있음)
(document.readyState === 'loading' ? (fn => document.addEventListener('DOMContentLoaded', fn)) : (fn => fn()))(function() {
  const btnHistorySearch = document.getElementById('btnSearchHistory') || document.getElementById('btnLoadHistory');
  if (btnHistorySearch) {
    btnHistorySearch.onclick = loadAdminHistory;
  }
  
  // 인벤토리 불러오기 버튼도 안전하게 바인딩
  const btnLoadInv = document.getElementById('btnLoadInventory');
  if (btnLoadInv) {
    btnLoadInv.onclick = loadInventoryData;
  }
});


/* ===================== 문항 목록(공통) + 학생 풀이 통계(학생별) 분리 로딩 =====================
 * 문항 목록은 학생과 무관하므로 브라우저에 저장해 두고, 서버의 인덱스 버전이 바뀐 경우에만 새로 받습니다.
 * 학생을 바꿀 때는 그 학생의 풀이 통계(작은 데이터)만 받아 합칩니다.
 */
// (문항 목록 loadQuestionMeta · invalidateQuestionMeta 는 학생 화면도 쓰므로 api-utils.js로 옮겼습니다)

// 서버 getAdminQuestionInventory와 같은 모양의 행으로 합칩니다.
function buildInventoryRows(metaRows, qstats, acounts, alast) {
  qstats = qstats || {};
  acounts = acounts || {};
  alast = alast || {};
  return (metaRows || []).map(m => {
    const qid = m[0], extId = m[7] || '', linkedId = m[8] || '';
    const st = qstats[String(extId).trim()] || qstats[qid] || null;
    return {
      qid: qid, grade: m[1], year: m[2], month: m[3], detail: m[4], type: m[5], difficulty: m[6],
      number: extId, isSolved: st ? st[0] === 1 : false, wrongCount: st ? st[1] : 0,
      lastTs: st ? st[2] : null, groupHash: linkedId || extId || qid,
      assignCount: acounts[qid] || 0, lastAssigned: alast[qid] || 0
    };
  });
}

// 관리자 '불러오기'용. 새 서버 함수가 없으면(구버전 GS) 기존 통합 함수로 대체합니다.
const MAKER_INSIGHT_DAYS = 30;
let MAKER_INSIGHT = null; // { studentId, stats, qrecent }

function fetchInventoryRows(studentId, maxAgeMs) {
  return Promise.all([loadQuestionMeta(), mkFetchStats(studentId, maxAgeMs)])
    .then(([meta, st]) => {
      MAKER_INSIGHT = { studentId: studentId, stats: (st && st.stats) || null, stats7: (st && Array.isArray(st.stats7)) ? st.stats7 : null, qrecent: (st && st.qrecent) || null };
      return buildInventoryRows(meta, st && st.qstats, st && st.acounts, st && st.alast);
    })
    .catch(err => {
      if (isMissingServerFunction(err)) return gsCall('getAdminQuestionInventory', [studentId]);
      throw err;
    });
}

// 주간평가 '학생 데이터 로드'용
// 과제출제와 같은 기록(mkFetchStats)을 씁니다 — 한쪽에서 받은 학생은 다른 쪽에서 바로 뜹니다.
// 취약 유형은 서버가 함께 주는 35일 것(stats35)을 씁니다. 서버가 예전 버전이라 없으면 예전 방식으로 받습니다.
let WK_NO_STATS35 = false;
function fetchWeeklyBundle(studentId, days, maxAgeMs) {
  const legacy = () => Promise.all([loadQuestionMeta(), gsCall('loadWeeklyStudentStats', [studentId, days])])
    .then(([meta, r]) => ({ stats: (r && r.stats) || [], inventory: buildInventoryRows(meta, r && r.qstats, r && r.acounts, r && r.alast) }))
    .catch(err => {
      if (isMissingServerFunction(err)) return gsCall('loadWeeklyStudentBundle', [studentId, days]);
      throw err;
    });
  if (WK_NO_STATS35) return legacy();
  return Promise.all([loadQuestionMeta(), mkFetchStats(studentId, maxAgeMs)]).then(([meta, r]) => {
    if (!r || !Array.isArray(r.stats35)) { WK_NO_STATS35 = true; return legacy(); }
    return { stats: r.stats35, inventory: buildInventoryRows(meta, r.qstats, r.acounts, r.alast) };
  }, err => {
    if (isMissingServerFunction(err)) { WK_NO_STATS35 = true; return legacy(); }
    throw err;
  });
}


/* 출제 성공 후 정리: 같은 과제를 실수로 두 번 내지 않도록 바구니·체크·제목을 비우고,
 * 현재 학생의 완료/배부 상태를 뒤에서 다시 받아 목록에 반영합니다. (고른 필터는 그대로 유지)
 */
function resetMakerAfterAssign() {
  MAKER_CART.clear();
  updateCartUI();
  renderCartTable();
  const titleInput = document.getElementById('customTitleInput');
  if (titleInput) titleInput.value = '';
  INV_CHECKED.clear();
  renderInventoryTable();
  refreshInventoryStats();
}

function refreshInventoryStats() {
  const selectEl = document.getElementById('targetStudentSelect');
  const val = selectEl ? selectEl.value : '';
  if (!val || !INVENTORY_DATA.length) return;
  const seq = ++INVENTORY_REQUEST_SEQUENCE;
  const user = CURRENT_USER;
  fetchInventoryRows(val, 0).then(data => {
    if (seq !== INVENTORY_REQUEST_SEQUENCE || CURRENT_USER !== user || selectEl.value !== val) return;
    const rows = (data || []).filter(q => q && q.qid);
    if (!rows.length) return;
    INVENTORY_DATA = rows;
    renderInventoryTable();
    renderCartTable();
    renderMakerInsight();
  }).catch(err => console.error('출제 후 상태 갱신 실패', err));
}


/* ===================== 과제출제: 취약 유형 · 난이도 (7일 / 30일) =====================
 * 불러올 때 30일 자료를 한 번에 받고(서버가 7일 것도 함께 계산), 7일·30일 버튼은 받은 자료 안에서 바꾸기만 합니다.
 * 칩을 누르면 왼쪽 '문제 유형' / '난이도' 필터가 함께 켜지거나 꺼집니다.
 */
let MK_INS_DAYS = 7;
function _mkRateClass(rate, total) {
    if (total < 3) return 'few';
    return rate <= 40 ? 'low' : rate <= 70 ? 'mid' : 'high';
}
// 기간에 맞는 [시도 수, 정답 수] (7일 자료가 없는 예전 서버면 30일 값)
function _mkQrecentPair(q, days) {
    if (!q) return [0, 0];
    if (days === 7 && q.length >= 4) return [q[2], q[3]];
    return [q[0], q[1]];
}
function _mkHas7() { const ins = MAKER_INSIGHT; return !!(ins && Array.isArray(ins.stats7)); }
// 난이도 단계별 정답률 { 단계: {total, correct} } — 바구니 난이도 분포에도 씁니다.
function mkDiffRates(days) {
    const ins = MAKER_INSIGHT;
    const out = {};
    if (!ins || !ins.qrecent) return out;
    const diffOf = new Map(INVENTORY_DATA.map(r => [String(r.qid), r.difficulty]));
    Object.keys(ins.qrecent).forEach(qid => {
        const [t, c] = _mkQrecentPair(ins.qrecent[qid], days);
        if (!t) return;
        const d = parseInt(diffOf.get(String(qid)), 10);
        if (isNaN(d)) return;
        const b = out[d] || (out[d] = { total: 0, correct: 0 });
        b.total += t; b.correct += c;
    });
    return out;
}
function setMakerInsightDays(d) {
    MK_INS_DAYS = d;
    renderMakerInsight();
    renderCartDiffSummary();
}

function renderMakerInsight() {
    const box = document.getElementById('makerInsight');
    if (!box) return;
    const selectEl = document.getElementById('targetStudentSelect');
    const ins = MAKER_INSIGHT;
    if (!ins || !INVENTORY_DATA.length || (selectEl && selectEl.value !== ins.studentId)) {
        box.style.display = 'none';
        box.innerHTML = '';
        return;
    }
    box.style.display = '';
    const has7 = _mkHas7();
    const days = has7 ? MK_INS_DAYS : MAKER_INSIGHT_DAYS;
    const toggle = `<span class="mk-ins-days" role="group" aria-label="기간">
        ${[7, 30].map(d => `<button type="button" data-days="${d}" class="${d === days ? 'on' : ''}"${d === 7 && !has7 ? ' disabled title="GS를 새 버전으로 배포하면 7일 보기를 쓸 수 있습니다."' : ''}>${d}일</button>`).join('')}</span>`;
    const name = (SELECTED_MULTI_STUDENTS[0] && SELECTED_MULTI_STUDENTS.length > 1) ? `<span class="mk-ins-who">${escapeHTML(SELECTED_MULTI_STUDENTS[0].name)} 기준</span>` : '';
    if (!ins.qrecent) {
        box.innerHTML = `<div class="mk-ins-head"><span class="mk-ins-title">취약 유형</span>${toggle}<span class="mk-ins-empty">GS를 새 버전으로 배포하면 취약 유형·난이도가 표시됩니다.</span></div>`;
        _mkBindInsight(box);
        return;
    }
    const byDiff = mkDiffRates(days);
    let total = 0, correct = 0;
    Object.keys(ins.qrecent).forEach(qid => { const [t, c] = _mkQrecentPair(ins.qrecent[qid], days); total += t; correct += c; });
    if (!total) {
        box.innerHTML = `<div class="mk-ins-head"><span class="mk-ins-title">취약 유형</span>${toggle}${name}<span class="mk-ins-empty">최근 ${days}일 풀이 기록이 없습니다.</span></div>`;
        _mkBindInsight(box);
        return;
    }
    const overall = Math.round(correct / total * 100);
    const stats = (days === 7 && has7) ? ins.stats7 : (ins.stats || []);
    const types = stats.slice(0, 8).map(st => {
        const cls = _mkRateClass(st.rate, st.total);
        return `<button type="button" class="mk-ins-chip ${cls}" data-kind="type" data-val="${escapeHTML(st.type)}" title="${st.total}문항 중 ${st.correct}개 정답">
            <span>${escapeHTML(st.type)}</span><b>${st.rate}%</b><small>${st.total}문항</small></button>`;
    }).join('');
    const diffs = Object.keys(byDiff).map(Number).sort((a, b) => a - b).map(d => {
        const b = byDiff[d];
        const rate = Math.round(b.correct / b.total * 100);
        const cls = _mkRateClass(rate, b.total);
        return `<button type="button" class="mk-ins-chip ${cls}" data-kind="diff" data-val="${d}" title="${b.total}문항 중 ${b.correct}개 정답">
            <span>${d}단계</span><b>${rate}%</b><small>${b.total}</small></button>`;
    }).join('');

    box.innerHTML = `
      <div class="mk-ins-head">
        <span class="mk-ins-title">취약 유형</span>${toggle}${name}
        <span class="mk-ins-meta">푼 문항 ${total}개 · 정답률 <b>${overall}%</b></span>
        <span class="mk-ins-legend"><i class="low"></i>40% 이하 <i class="mid"></i>70% 이하 <i class="high"></i>그 이상 <i class="few"></i>3문항 미만 · 누르면 필터 적용</span>
      </div>
      <div class="mk-ins-line"><span class="mk-ins-label">유형</span><div class="mk-ins-chips">${types || '<span class="mk-ins-empty">기록 없음</span>'}</div></div>
      <div class="mk-ins-line"><span class="mk-ins-label">난이도</span><div class="mk-ins-chips">${diffs || '<span class="mk-ins-empty">기록 없음</span>'}</div></div>`;
    _mkBindInsight(box);
    syncMakerInsightChips();
}
function _mkBindInsight(box) {
    box.querySelectorAll('.mk-ins-days button[data-days]').forEach(b => { b.onclick = () => setMakerInsightDays(Number(b.dataset.days)); });
    box.querySelectorAll('.mk-ins-chip').forEach(btn => {
        btn.onclick = () => {
            if (btn.dataset.kind === 'type') {
                const t = btn.dataset.val, sel = invSelState.common.types;
                if (!MK_ALL_TYPES.includes(t)) { showToast('목록에 해당 문항이 없습니다.', 'error'); return; }
                if (sel.has(t)) sel.delete(t); else sel.add(t);
                renderInventoryTable();
                syncMakerInsightChips();
                return;
            }
            const chip = Array.from(document.querySelectorAll('#invDiffChips .inv-chip'))
                .find(c => c.textContent.trim() === String(btn.dataset.val));
            if (!chip) { showToast('목록에 해당 문항이 없습니다.', 'error'); return; }
            chip.click();
            syncMakerInsightChips();
        };
    });
}

/* ===================== 바구니 칸: 요약 + 탭(바구니 / 최근 과제) ===================== */
// 바구니에 담긴 문항: 평균 난이도, 단계별 개수, 학생 기준 쉬움·보통·어려움, 유형별 개수
function renderCartDiffSummary() {
    const sumEl = document.getElementById('cartDiffSummary');
    const distEl = document.getElementById('cartDiffDist');
    const barEl = document.getElementById('cartLevelBar');
    const typeEl = document.getElementById('cartTypeDist');
    const byQid = new Map(INVENTORY_DATA.map(r => [r.qid, r]));
    const rows = Array.from(MAKER_CART).map(q => byQid.get(q)).filter(Boolean);
    const diffs = rows.map(r => parseInt(r.difficulty, 10)).filter(d => !isNaN(d));
    const clear = () => { [sumEl, distEl, barEl, typeEl].forEach(el => { if (el) el.innerHTML = ''; }); };
    if (!rows.length) { clear(); return; }

    if (diffs.length) {
        const avg = diffs.reduce((a, d) => a + d, 0) / diffs.length;
        const cnt = {};
        diffs.forEach(d => { cnt[d] = (cnt[d] || 0) + 1; });
        if (sumEl) sumEl.innerHTML = `평균 난이도 <b>${avg.toFixed(1)}</b>`;
        if (distEl) distEl.innerHTML = Object.keys(cnt).map(Number).sort((a, b) => a - b)
            .map(d => `<span class="cart-diff-chip"><b>${d}</b>단계 ${cnt[d]}</span>`).join('');
    } else { if (sumEl) sumEl.innerHTML = ''; if (distEl) distEl.innerHTML = ''; }

    // 학생 기준 난이도: 그 학생이 그 단계를 80% 이상 맞히면 쉬움, 50% 이상 보통, 그 아래 어려움, 기록 없으면 '기록 없음'
    if (barEl) {
        const days = _mkHas7() ? MK_INS_DAYS : MAKER_INSIGHT_DAYS;
        const rates = mkDiffRates(days);
        const lv = { easy: 0, mid: 0, hard: 0, none: 0 };
        rows.forEach(r => {
            const b = rates[parseInt(r.difficulty, 10)];
            if (!b || !b.total) { lv.none++; return; }
            const rate = b.correct / b.total * 100;
            if (rate >= 80) lv.easy++; else if (rate >= 50) lv.mid++; else lv.hard++;
        });
        const n = rows.length;
        const seg = (k, label) => lv[k] ? `<span class="lv-${k}" style="flex:${lv[k]}" title="${label} ${lv[k]}문항"></span>` : '';
        const who = SELECTED_MULTI_STUDENTS[0] ? escapeHTML(SELECTED_MULTI_STUDENTS[0].name) : '학생';
        barEl.innerHTML = `<div class="mc-lv-title">${who} 기준 · 최근 ${days}일 정답률</div>
          <div class="mc-lv-bar">${seg('easy', '쉬움')}${seg('mid', '보통')}${seg('hard', '어려움')}${seg('none', '기록 없음')}</div>
          <div class="mc-lv-legend"><span><i class="lv-easy"></i>쉬움 ${lv.easy}</span><span><i class="lv-mid"></i>보통 ${lv.mid}</span><span><i class="lv-hard"></i>어려움 ${lv.hard}</span>${lv.none ? `<span><i class="lv-none"></i>기록 없음 ${lv.none}</span>` : ''}</div>`;
        barEl.title = `학생이 그 난이도 단계를 80% 이상 맞히면 쉬움, 50~79% 보통, 50% 미만 어려움 (${n}문항)`;
    }
    if (typeEl) {
        const tc = new Map();
        rows.forEach(r => { const t = r.type || '기타'; tc.set(t, (tc.get(t) || 0) + 1); });
        typeEl.innerHTML = Array.from(tc.entries()).sort((a, b) => b[1] - a[1])
            .map(([t, c]) => `<span class="mc-type-chip">${escapeHTML(t)} ${c}</span>`).join('');
    }
}

let MC_TAB = 'cart';
let RECENT_LOADED_FOR = '';
function switchCartTab(tab) {
    MC_TAB = tab === 'recent' ? 'recent' : 'cart';
    const aside = document.getElementById('createFooter');
    if (aside) aside.classList.toggle('mc-wide', MC_TAB === 'recent');
    document.querySelectorAll('#createFooter [data-mc-tab]').forEach(b => {
        const on = b.dataset.mcTab === MC_TAB;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const cartPane = document.getElementById('mcPaneCart');
    const recentPane = document.getElementById('recentAssignmentsPanel');
    if (cartPane) cartPane.hidden = MC_TAB !== 'cart';
    if (recentPane) { recentPane.hidden = MC_TAB !== 'recent'; recentPane.style.display = ''; }
    if (MC_TAB === 'recent') {
        const sel = document.getElementById('targetStudentSelect');
        const id = sel ? sel.value : '';
        const body = document.getElementById('recentAssignmentsBody');
        if (!id) { if (body) body.innerHTML = '<div class="mc-empty">학생을 먼저 골라 주십시오.</div>'; return; }
        if (RECENT_LOADED_FOR !== id) { RECENT_LOADED_FOR = id; loadRecentAssignmentsForStudent(false); }
    }
}
// 예전 호출 호환: true = 최근 과제 탭 열기, false = 바구니 탭
function toggleRecentAssignmentsPanel(forceState) {
    const next = (typeof forceState === 'boolean') ? forceState : MC_TAB !== 'recent';
    switchCartTab(next ? 'recent' : 'cart');
}

// 왼쪽 필터 칩의 선택 상태를 위 칩에도 표시
function syncMakerInsightChips() {
    document.querySelectorAll('#makerInsight .mk-ins-chip').forEach(btn => {
        if (btn.dataset.kind === 'type') { btn.classList.toggle('on', invSelState.common.types.has(btn.dataset.val)); return; }
        const boxId = 'invDiffChips';
        const chip = Array.from(document.querySelectorAll('#' + boxId + ' .inv-chip'))
            .find(c => c.textContent.trim() === String(btn.dataset.val));
        btn.classList.toggle('on', !!(chip && chip.classList.contains('selected')));
    });
}

// 왼쪽 필터를 직접 바꿔도(표가 다시 그려질 때) 위 칩 표시를 맞춥니다.
(function () {
    const orig = renderInventoryTable;
    renderInventoryTable = function () {
        const r = orig.apply(this, arguments);
        syncMakerInsightChips();
        _mkAccCounts();
        return r;
    };
})();

// 왼쪽 접는 칸: 제목 옆에 고른 개수, 접힘/펼침은 이 브라우저에 기억
function _mkAccCounts() {
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const src = _mkGroupSrc(_mkSrcChipKeys()).length;
    set('mkAccSrc', src ? src + '개' : '');
    const diffs = Array.from(invSelState.common.difficulties).map(Number).sort((a, b) => a - b);
    set('mkAccDiff', diffs.length ? (diffs.length > 2 && diffs[diffs.length - 1] - diffs[0] === diffs.length - 1 ? diffs[0] + '~' + diffs[diffs.length - 1] : diffs.join(',')) : '');
    const t = invSelState.common.types.size;
    set('mkAccType', t ? t + '개' : '');
    const on = id => !!(document.getElementById(id) || {}).checked;
    const w = parseInt((document.getElementById('invMinWrongCount') || {}).value, 10) || 0;
    const n = ['chkOnlyOriginal', 'chkInvExcludeSolved', 'chkExcludeRecentAsg', 'chkExcludeDescriptive'].filter(on).length + (w > 0 ? 1 : 0);
    set('mkAccOpt', n ? n + '개' : '');
}
(function () {
    const bind = () => {
        let st = {};
        try { st = JSON.parse(localStorage.getItem('k2_mk_acc') || '{}') || {}; } catch (e) { st = {}; }
        document.querySelectorAll('#adminFilterArea details.mk-acc').forEach(d => {
            if (d._bound) return; d._bound = true;
            if (st[d.dataset.acc] === false) d.open = false;
            d.addEventListener('toggle', () => {
                try { const cur = JSON.parse(localStorage.getItem('k2_mk_acc') || '{}') || {}; cur[d.dataset.acc] = d.open; localStorage.setItem('k2_mk_acc', JSON.stringify(cur)); } catch (e) {}
            });
        });
        _mkAccCounts();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();

// 목록 줄의 👁: 문제 본문을 줄 아래에 펼쳐 봅니다(한 번 받은 것은 기억)
const MK_PV_OPEN = new Set();
const MK_PV_CACHE = new Map();
function _mkPvText(v) { return escapeHTML(String(v || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()); }
function _mkPvRowHtml(qid) {
    const q = MK_PV_CACHE.get(qid);
    let body;
    if (!q) body = '<span class="mk-pv-load">⏳ 문제를 불러오는 중...</span>';
    else if (q.err) body = `<span class="mk-pv-err">${escapeHTML(q.err)}</span>`;
    else {
        const box = ['box1', 'box2', 'box3', 'box4'].map(k => q[k]).filter(Boolean).map(_mkPvText).join('<br>');
        body = `<div class="mk-pv-q"><b>${_mkPvText(q.question) || '(발문 없음)'}</b></div>` +
            (box ? `<div class="mk-pv-box">${box}</div>` : '') +
            `<div class="mk-pv-a">정답 <b>${escapeHTML(String(q.answer || '-'))}</b></div>`;
    }
    return `<tr class="mk-pv-row" data-pv-of="${escapeAttr(qid)}"><td colspan="6"><div class="mk-pv">${body}</div></td></tr>`;
}
function _mkTogglePreview(qid) {
    const tr = document.querySelector(`#invTbody tr.inv-row[data-qid="${CSS.escape(qid)}"]`);
    const old = document.querySelector(`#invTbody tr.mk-pv-row[data-pv-of="${CSS.escape(qid)}"]`);
    const btn = tr && tr.querySelector('.mk-pv-btn');
    if (MK_PV_OPEN.has(qid)) { MK_PV_OPEN.delete(qid); if (old) old.remove(); if (btn) btn.classList.remove('on'); return; }
    MK_PV_OPEN.add(qid);
    if (btn) btn.classList.add('on');
    if (tr) tr.insertAdjacentHTML('afterend', _mkPvRowHtml(qid));
    if (MK_PV_CACHE.has(qid)) return;
    const paint = () => { const r = document.querySelector(`#invTbody tr.mk-pv-row[data-pv-of="${CSS.escape(qid)}"]`); if (r) r.outerHTML = _mkPvRowHtml(qid); };
    mkQBodies([qid]).then(list => {
        const q = (list || []).find(x => String(x.qid) === String(qid)) || (list || [])[0];
        MK_PV_CACHE.set(qid, q || { err: '문제를 찾지 못했습니다.' });
        paint();
    }).catch(err => { MK_PV_CACHE.set(qid, { err: '불러오지 못했습니다: ' + String(err && err.message || err) }); paint(); setTimeout(() => MK_PV_CACHE.delete(qid), 100); });
}

// 오른쪽 바구니가 위쪽 머리글 바로 아래에 붙어 있도록 머리글 높이를 CSS 변수로 알려 줍니다.
function _mkSyncCartTop() {
  const h = document.getElementById('globalHeader');
  if (h) document.documentElement.style.setProperty('--mk-cart-top', h.offsetHeight + 'px');
}
window.addEventListener('resize', _mkSyncCartTop);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _mkSyncCartTop); else _mkSyncCartTop();

/* ===================== 과제출제: 조건 저장 =====================
 * 지금 고른 조건(출처·난이도·유형·더 거르기)을 이름 붙여 저장했다가 한 번에 다시 켭니다.
 * 선생님 계정별로 이 브라우저에 저장됩니다(서버 요청 없음).
 */
function _mkPresetKey() { return 'k2_mk_presets:' + ((CURRENT_USER && CURRENT_USER.id) || 'guest'); }
function _mkLoadPresets() { try { const a = JSON.parse(localStorage.getItem(_mkPresetKey()) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function _mkSavePresets(list) { try { localStorage.setItem(_mkPresetKey(), JSON.stringify(list.slice(0, 30))); return true; } catch (e) { return false; } }
function _mkCurrentCondition() {
  const v = id => document.getElementById(id);
  return {
    src: Array.from(INV_SRC_SEL),
    // 모든 연도를 고른 월: 나중에 새 연도가 들어와도 함께 켜지도록 따로 적어 둡니다.
    months: INV_SRC_TREE ? _mkSortedChildren(INV_SRC_TREE).flatMap(g => _mkMonthGroups(g)).filter(m => m.nodes.length > 1 && m.nodes.every(x => INV_SRC_SEL.has(x.node.key))).map(m => m.key) : [],
    types: Array.from(invSelState.common.types),
    diffs: Array.from(invSelState.common.difficulties),
    solved: !!(v('chkInvExcludeSolved') || {}).checked,
    recent: !!(v('chkExcludeRecentAsg') || {}).checked,
    desc: !!(v('chkExcludeDescriptive') || {}).checked,
    orig: _mkOnlyOrig(),
    wrong: parseInt((v('invMinWrongCount') || {}).value, 10) || 0
  };
}
function _mkConditionLabel(c) {
  const parts = [];
  const srcKeys = (c.src || []).filter(k => !(c.src || []).some(o => o !== k && o.indexOf(k + _SEP) === 0));
  const srcs = _mkGroupSrc(srcKeys).map(g => g.label);
  if (srcs.length) parts.push(srcs.length > 2 ? srcs.slice(0, 2).join(', ') + ` 외 ${srcs.length - 2}` : srcs.join(', '));
  if ((c.types || []).length) parts.push(c.types.length > 3 ? `유형 ${c.types.length}개` : c.types.join('·'));
  if ((c.diffs || []).length) parts.push('난이도 ' + c.diffs.map(Number).sort((a, b) => a - b).join(','));
  if (c.orig === false) parts.push('기출·변형·교재 포함');
  return parts.join(' / ') || '조건 없음';
}
function renderMakerPresets() {
  const box = document.getElementById('mkPresetList');
  if (!box) return;
  const list = _mkLoadPresets();
  box.innerHTML = list.length ? list.map((p, i) => `
    <span class="mk-preset" title="${escapeAttr(_mkConditionLabel(p.c || {}))}">
      <button type="button" class="mk-preset-apply" data-preset="${i}">${escapeHTML(p.name)}</button>
      <button type="button" class="mk-preset-del" data-preset-del="${i}" aria-label="${escapeAttr(p.name)} 지우기">×</button>
    </span>`).join('') : '<span class="mk-preset-empty">자주 쓰는 조건을 고른 뒤 [+ 지금 조건 저장]을 누르세요.</span>';
}
function applyMakerPreset(i) {
  const p = _mkLoadPresets()[i];
  if (!p) return;
  if (!INVENTORY_DATA.length) { showToast('먼저 학생을 골라 주십시오.', 'error'); return; }
  const c = p.c || {};
  INV_SRC_SEL.clear();
  (c.src || []).forEach(k => INV_SRC_SEL.add(k));
  (c.months || []).forEach(k => { const m = _mkFindMonth(k); if (m) m.nodes.forEach(x => INV_SRC_SEL.add(x.node.key)); });
  (c.src || []).forEach(k => { const parts = k.split(_SEP); for (let i = 1; i < parts.length; i++) INV_SRC_OPEN.add(parts.slice(0, i).join(_SEP)); if ((c.src || []).length < 6) INV_SRC_OPEN.add(k); });
  invSelState.common.types.clear(); (c.types || []).forEach(t => invSelState.common.types.add(t));
  invSelState.common.difficulties.clear(); (c.diffs || []).forEach(d => invSelState.common.difficulties.add(String(d)));
  const set = (id, on) => { const el = document.getElementById(id); if (el) el.checked = !!on; };
  set('chkInvExcludeSolved', c.solved); set('chkExcludeRecentAsg', c.recent !== false); set('chkExcludeDescriptive', c.desc !== false); set('chkOnlyOriginal', c.orig);
  const w = document.getElementById('invMinWrongCount'); if (w) w.value = c.wrong ? c.wrong : '';
  INV_CHECKED.clear();
  renderSrcTree();
  initInventoryChips();
  renderInventoryTable();
  // 지금 문항 목록에 없는 출처(예: 아직 없는 연도)는 알려 줍니다.
  const missing = (c.src || []).filter(k => { let n = INV_SRC_TREE; for (const part of k.split(_SEP)) { n = n && n.children.get(part); } return !n; });
  showToast(missing.length ? `'${p.name}' 조건을 켰습니다. (목록에 없는 출처 ${missing.length}개는 건너뜀)` : `'${p.name}' 조건을 켰습니다.`, 'info');
}
function _mkOpenPresetForm(open) {
  const f = document.getElementById('mkPresetForm');
  if (!f) return;
  f.hidden = !open;
  if (open) {
    const inp = document.getElementById('mkPresetName');
    inp.value = '';
    inp.placeholder = _mkConditionLabel(_mkCurrentCondition()).slice(0, 30);
    setTimeout(() => inp.focus(), 30);
  }
}
function saveMakerPreset() {
  const c = _mkCurrentCondition();
  if (!c.src.length && !c.types.length && !c.diffs.length) { showToast('저장할 조건(출처·난이도·유형)을 먼저 골라 주십시오.', 'error'); return; }
  const inp = document.getElementById('mkPresetName');
  const name = (inp.value.trim() || inp.placeholder || '조건').slice(0, 30);
  const list = _mkLoadPresets();
  const same = list.findIndex(p => p.name === name);
  const item = { name: name, c: c, at: Date.now() };
  if (same >= 0) list[same] = item; else list.push(item);
  if (!_mkSavePresets(list)) { showToast('저장 공간이 부족해 저장하지 못했습니다.', 'error'); return; }
  _mkOpenPresetForm(false);
  renderMakerPresets();
  showToast(same >= 0 ? `'${name}' 조건을 새로 고쳐 저장했습니다.` : `'${name}' 조건을 저장했습니다.`, 'info');
}
function _mkOnPresetClick(e) {
  const a = e.target.closest('[data-preset]');
  const d = e.target.closest('[data-preset-del]');
  if (a) { applyMakerPreset(Number(a.dataset.preset)); return; }
  if (d) {
    const list = _mkLoadPresets();
    const p = list[Number(d.dataset.presetDel)];
    if (!p) return;
    showCustomConfirm(`'${escapeHTML(p.name)}' 저장 조건을 지울까요?`, () => {
      const cur = _mkLoadPresets();
      const idx = cur.findIndex(x => x.name === p.name && x.at === p.at);
      if (idx >= 0) cur.splice(idx, 1);
      _mkSavePresets(cur); renderMakerPresets();
    });
  }
}
(function () {
  const bind = () => {
    const box = document.getElementById('mkPresetList');
    if (box && !box._bound) { box._bound = true; box.addEventListener('click', _mkOnPresetClick); }
    const inp = document.getElementById('mkPresetName');
    if (inp && !inp._bound) { inp._bound = true; inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveMakerPreset(); } else if (e.key === 'Escape') _mkOpenPresetForm(false); }); }
    renderMakerPresets();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
