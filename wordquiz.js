/* ===================== 미니게임: 단어 퀴즈 =====================
 * 학생 홈 [⭐ 포인트 쓰기] → "🔤 단어 퀴즈"로 엽니다. 내 단어장의 단어 하나를 뜻만 보고 철자로 맞힙니다.
 * - 입장료 차감·단어 고르기·보상은 서버(Code.gs startWordQuiz / finishWordQuiz)가 합니다.
 * - 칸 색칠(자리까지 맞음 / 글자는 있음 / 없음)은 바로 보여 주려고 이 화면에서 하고, 끝날 때 입력들을 서버가 다시 확인합니다.
 * - 입장료·보상표·하루 판 수는 Code.gs의 WQ_* 값을 서버에서 받아 씁니다.
 */
(function () {
  'use strict';

  /* ---------- 도구 ---------- */
  const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const me = () => (typeof CURRENT_USER !== 'undefined' && CURRENT_USER && CURRENT_USER.id) ? CURRENT_USER : null;
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(esc(m), t || 'info'); };
  const call = (fn, args) => gsCall(fn, args).catch(err => {
    let m = String(err && err.message ? err.message : err).replace(/^Error:\s*/, '');
    if (typeof isMissingServerFunction === 'function' && isMissingServerFunction(m)) m = '구글 스크립트(Code.gs)가 아직 새 버전으로 배포되지 않았습니다.';
    throw new Error(m);
  });
  const ask = (msg, go) => { if (typeof showCustomConfirm === 'function') showCustomConfirm(msg, go); else if (confirm(msg.replace(/<[^>]+>/g, ''))) go(); };

  // view: 'loading' | 'start' | 'game' | 'result' | 'error'
  const S = { view: 'loading', status: null, game: null, rows: [], cur: '', keys: {}, done: false, busy: false, result: null, err: '' };
  const RANK = { miss: 1, near: 2, hit: 3 };

  // 같은 글자가 여러 번 나와도 정확히: 자리까지 맞은 글자 먼저, 남은 개수만큼만 '글자는 있음'
  function judge(g, a) {
    const res = Array(a.length).fill('miss'), cnt = {};
    for (let i = 0; i < a.length; i++) { if (g[i] === a[i]) res[i] = 'hit'; else cnt[a[i]] = (cnt[a[i]] || 0) + 1; }
    for (let i = 0; i < a.length; i++) { if (res[i] !== 'hit' && cnt[g[i]] > 0) { res[i] = 'near'; cnt[g[i]]--; } }
    return res;
  }

  /* ---------- 창 ---------- */
  function ensureOverlay() {
    let o = document.getElementById('wqOverlay');
    if (o) return o;
    injectCss();
    o = document.createElement('div');
    o.id = 'wqOverlay';
    o.className = 'wq-overlay';
    o.innerHTML = '<div class="wq-box" role="dialog" aria-modal="true" aria-label="단어 퀴즈"></div>';
    o.addEventListener('click', e => {
      if (e.target === o) { tryClose(); return; }
      const b = e.target.closest('[data-wq]');
      if (!b || b.disabled) return;
      const act = b.dataset.wq;
      if (act === 'close') tryClose();
      else if (act === 'start') start();
      else if (act === 'home') { S.view = 'start'; render(); }
      else if (act === 'retry') finish();
      else if (act.indexOf('key:') === 0) press(act.slice(4));
    });
    document.body.appendChild(o);
    return o;
  }
  const box = () => document.querySelector('#wqOverlay .wq-box');
  const isOpen = () => { const o = document.getElementById('wqOverlay'); return !!(o && o.classList.contains('active')); };

  function close() { const o = document.getElementById('wqOverlay'); if (o) o.classList.remove('active'); }
  // 풀던 중에 닫으면 지금까지 입력으로 끝냄(실패 처리)
  function tryClose() {
    if (S.view === 'game' && S.game && !S.done) {
      ask('지금 닫으면 이번 판은 <b>실패</b>로 끝나요. (입장료는 돌려받지 못해요)<br>그래도 닫을까요?', () => { finish(true); close(); });
      return;
    }
    close();
  }

  function open() {
    if (!me() || me().role === 'manager') return;
    ensureOverlay().classList.add('active');
    if (S.view === 'game' && S.game && !S.done) { render(); return; }   // 풀던 판으로 돌아옴
    S.view = 'loading'; render();
    call('getWordQuizStatus', [me().id]).then(st => {
      S.status = st; S.view = 'start'; render();
    }).catch(e => { S.err = e.message; S.view = 'error'; render(); });
  }

  /* ---------- 진행 ---------- */
  function start() {
    const st = S.status;
    if (!st || S.busy) return;
    ask(`<b>${st.cost}pt</b>를 내고 단어 퀴즈를 시작할까요?`, () => {
      S.busy = true; render();
      call('startWordQuiz', [me().id]).then(res => {
        S.busy = false;
        st.points = res.points; st.left = res.left;
        S.game = res.game; S.rows = []; S.cur = ''; S.keys = {}; S.done = false; S.result = null;
        S.view = 'game'; render();
        refreshHome();
      }).catch(e => { S.busy = false; toast(e.message, 'error'); render(); });
    });
  }

  function press(k) {
    if (S.view !== 'game' || S.done || !S.game) return;
    const n = S.game.len;
    if (k === 'Backspace') { S.cur = S.cur.slice(0, -1); paintCur(); return; }
    if (k === 'Enter') { submit(); return; }
    if (/^[a-z]$/.test(k) && S.cur.length < n) {
      S.cur += k; paintCur();
      const t = rowEl(S.rows.length).children[S.cur.length - 1];
      t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
    }
  }
  const rowEl = i => box().querySelectorAll('.wq-row')[i];
  function paintCur() {
    const row = rowEl(S.rows.length);
    if (!row) return;
    [...row.children].forEach((t, i) => { t.textContent = S.cur[i] || ''; t.classList.toggle('filled', !!S.cur[i]); });
  }
  function submit() {
    const word = S.game.word, row = rowEl(S.rows.length);
    if (S.cur.length < word.length) {
      toast(word.length + '글자를 모두 써 주세요');
      row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
      return;
    }
    const g = S.cur, res = judge(g, word);
    S.rows.push({ g: g, res: res });
    S.cur = '';
    [...row.children].forEach((t, i) => setTimeout(() => t.classList.add(res[i]), i * 90));
    [...g].forEach((ch, i) => { if (!S.keys[ch] || RANK[res[i]] > RANK[S.keys[ch]]) S.keys[ch] = res[i]; });
    setTimeout(paintKeys, word.length * 90);
    const win = g === word;
    if (win || S.rows.length >= 6) {
      S.done = true;
      setTimeout(() => finish(), word.length * 90 + 450);
    } else {
      const tr = box().querySelector('.wq-try');
      if (tr) tr.textContent = (S.rows.length + 1) + ' / 6번째';
    }
  }
  function paintKeys() {
    box().querySelectorAll('.wq-key[data-wq^="key:"]').forEach(b => {
      const s = S.keys[b.dataset.wq.slice(4)];
      b.classList.remove('hit', 'near', 'miss');
      if (s) b.classList.add(s);
    });
  }

  // 서버에 결과 보내기. quiet = 창을 닫으면서 보내는 경우(결과 화면 없음)
  function finish(quiet) {
    if (!S.game) return;
    S.done = true;
    const game = S.game, guesses = S.rows.map(r => r.g);
    if (!quiet) { S.view = 'result'; S.result = null; S.busy = true; render(); }
    call('finishWordQuiz', [me().id, game.id, guesses]).then(res => {
      S.busy = false;
      if (S.status) { S.status.points = res.points; S.status.left = res.left; }
      if (quiet) { S.game = null; S.view = 'start'; return; }
      S.result = res; render();
      forgetVocabLogs();
      refreshHome();
    }).catch(e => {
      S.busy = false;
      if (quiet) { S.view = 'start'; S.game = null; return; }   // 다음 판을 시작하면 서버가 '중단'으로 정리
      S.result = { error: e.message }; render();
    });
  }

  // 단어장 화면의 '다시 볼 단어'가 다음에 열 때 새로 받도록
  function forgetVocabLogs() {
    try { if (typeof AV !== 'undefined' && AV.logs && me()) AV.logs.delete(me().id); } catch (e) {}
  }
  function refreshHome() { if (window.NP && typeof NP.refresh === 'function') NP.refresh().catch(() => {}); }

  /* ---------- 그리기 ---------- */
  function head() {
    const st = S.status;
    const pt = st ? Number(st.points.balance - st.points.pending).toLocaleString() : '…';
    return `<div class="wq-head"><b>🔤 단어 퀴즈</b>
        <span class="wq-pt">내 포인트 <b>${pt}</b>pt</span>
        <button class="wq-x" data-wq="close" aria-label="닫기">×</button></div>`;
  }

  function render() {
    const b = box();
    if (!b) return;
    if (S.view === 'loading') { b.innerHTML = head() + '<div class="wq-msg">불러오는 중…</div>'; return; }
    if (S.view === 'error') {
      b.innerHTML = head() + `<div class="wq-msg">😢 ${esc(S.err)}</div><div class="wq-foot"><button class="wq-btn" data-wq="close">닫기</button></div>`;
      return;
    }
    if (S.view === 'start') { b.innerHTML = head() + startHtml(); return; }
    if (S.view === 'game') { b.innerHTML = head() + gameHtml(); return; }
    if (S.view === 'result') { b.innerHTML = head() + resultHtml(); return; }
  }

  function startHtml() {
    const st = S.status;
    if (!st.on) return '<div class="wq-msg">지금은 단어 퀴즈를 할 수 없어요.</div>';
    const used = st.daily - st.left;
    const pips = Array.from({ length: st.daily }, (_, i) => `<i class="${i < used ? 'used' : ''}"></i>`).join('');
    const rows = st.reward.map((r, i) => {
      const net = r - st.cost;
      return `<tr><td>${i + 1}번</td><td>${r}</td><td class="${net > 0 ? 'plus' : net < 0 ? 'minus' : ''}">${net > 0 ? '+' : ''}${net}</td></tr>`;
    }).join('') + `<tr><td>실패</td><td>0</td><td class="minus">-${st.cost}</td></tr>`;
    const enough = (st.points.balance - st.points.pending) >= st.cost;
    let btn;
    if (!st.left) btn = `<button class="wq-btn primary" disabled>오늘 ${st.daily}판을 다 했어요 · 내일 또 만나요</button>`;
    else if (!enough) btn = `<button class="wq-btn primary" disabled>포인트가 부족해요 (${st.cost}pt 필요)</button>`;
    else btn = `<button class="wq-btn primary" data-wq="start" ${S.busy ? 'disabled' : ''}>${S.busy ? '단어 고르는 중…' : st.cost + 'pt로 시작하기'}</button>`;
    return `<p class="wq-lead">뜻을 보고 영어 철자를 맞혀 보세요. 기회는 6번!<br><small>문제는 내 단어장에서 나와요</small></p>
      <div class="wq-left"><span class="wq-pips">${pips}</span> 오늘 남은 판 <b>${st.left}</b>/${st.daily} · 한 판 ${st.cost}pt</div>
      <table class="wq-reward"><tr><th>맞힌 횟수</th><th>받는 포인트</th><th>손익</th></tr>${rows}</table>
      <div class="wq-foot col">${btn}</div>`;
  }

  function gameHtml() {
    const g = S.game, n = g.len;
    const w = Math.min(window.innerWidth || 400, 520);
    const t = Math.max(26, Math.min(50, Math.floor((w - 60) / n) - 6));
    let board = '';
    for (let r = 0; r < 6; r++) {
      const done = S.rows[r];
      let cells = '';
      for (let c = 0; c < n; c++) {
        const ch = done ? done.g[c] : (r === S.rows.length ? (S.cur[c] || '') : '');
        cells += `<div class="wq-tile ${done ? done.res[c] : (ch ? 'filled' : '')}">${esc(ch)}</div>`;
      }
      board += `<div class="wq-row" style="grid-template-columns:repeat(${n},var(--t))">${cells}</div>`;
    }
    const L = ['qwertyuiop', 'asdfghjkl', '⏎zxcvbnm⌫'];
    const kb = L.map(row => '<div class="wq-kb-row">' + [...row].map(k => {
      if (k === '⏎') return '<button class="wq-key wide" data-wq="key:Enter">확인</button>';
      if (k === '⌫') return '<button class="wq-key wide" data-wq="key:Backspace" aria-label="지우기">⌫</button>';
      return `<button class="wq-key ${S.keys[k] || ''}" data-wq="key:${k}">${k}</button>`;
    }).join('') + '</div>').join('');
    return `<div class="wq-top"><span class="wq-try">${Math.min(S.rows.length + 1, 6)} / 6번째</span><span>오늘 ${S.status ? S.status.left : 0}판 남음</span></div>
      <div class="wq-hint"><div class="wq-mean">${esc(g.meaning)}</div><div class="wq-len">${n}글자</div></div>
      <div class="wq-board" style="--t:${t}px">${board}</div>
      <div class="wq-legend"><span><i class="hit"></i>자리까지 맞음</span><span><i class="near"></i>글자는 있음</span><span><i class="miss"></i>없음</span></div>
      <div class="wq-kb">${kb}</div>`;
  }

  function resultHtml() {
    const r = S.result, st = S.status;
    if (!r) return '<div class="wq-msg">결과를 저장하는 중…</div>';
    if (r.error) {
      return `<div class="wq-msg">😢 결과를 저장하지 못했어요.<br><small>${esc(r.error)}</small></div>
        <div class="wq-foot"><button class="wq-btn primary" data-wq="retry">다시 보내기</button></div>`;
    }
    const net = r.reward - (st ? st.cost : 0);
    const title = r.win ? (r.tries === 1 ? '한 번에 맞혔어요!' : r.tries + '번 만에 맞혔어요!') : '아쉬워요, 정답은 이거예요';
    const enough = st && (st.points.balance - st.points.pending) >= st.cost;
    let again = '';
    if (st && st.left && enough) again = `<button class="wq-btn primary" data-wq="start">한 판 더 <small>(${st.cost}pt · ${st.left}판 남음)</small></button>`;
    else if (st && !st.left) again = `<button class="wq-btn primary" disabled>오늘 ${st.daily}판을 다 했어요</button>`;
    else if (st) again = `<button class="wq-btn primary" disabled>포인트가 부족해요</button>`;
    return `<div class="wq-badge">${r.win ? (r.tries <= 2 ? '🏆' : '🎉') : '📘'}</div>
      <div class="wq-title">${title}</div>
      <div class="wq-got"><b>+${r.reward}pt</b> 받음 · 이번 판 손익 <b class="${net > 0 ? 'plus' : net < 0 ? 'minus' : ''}">${net > 0 ? '+' : ''}${net}</b>${r.capped ? '<br><small>이번 주 온라인 학습 한도에 걸려 일부만 받았어요</small>' : ''}</div>
      <div class="wq-word"><div class="w">${esc(r.word)}</div><div class="m">${esc(r.meaning)}</div></div>
      ${r.review ? '<div class="wq-saved">📌 이 단어를 단어장 <b>다시 볼 단어</b>에 넣었어요.</div>' : ''}
      <div class="wq-foot col">${again}<button class="wq-btn" data-wq="close">닫기</button></div>`;
  }

  /* ---------- 키보드 ---------- */
  document.addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { tryClose(); return; }
    if (S.view !== 'game' || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = (e.key === 'Enter' || e.key === 'Backspace') ? e.key : String(e.key || '').toLowerCase();
    if (k === 'Enter' || k === 'Backspace' || /^[a-z]$/.test(k)) { e.preventDefault(); press(k); }
  });

  function injectCss() {
    if (document.getElementById('wordQuizCss')) return;
    const css = document.createElement('style');
    css.id = 'wordQuizCss';
    const B = '#wqOverlay.wq-overlay .wq-box';
    css.textContent = `
      .wq-overlay { position: fixed; inset: 0; z-index: 12000; background: rgba(0,30,50,.55); display: none; align-items: center; justify-content: center; padding: 12px; }
      .wq-overlay.active { display: flex; }
      ${B} { width: min(500px, 100%); max-height: calc(100vh - 24px); overflow-y: auto; background: #fff; color: #1f2937; border-radius: 16px; box-shadow: 0 24px 60px rgba(0,0,0,.35); padding: 14px 16px 16px; font-family: 'Noto Sans KR','Malgun Gothic',sans-serif; box-sizing: border-box; }
      /* 사이트 공통 버튼 스타일(가로 100%·큰 여백)이 들어오지 않게 초기화 */
      ${B} button { width: auto !important; min-width: 0 !important; height: auto; margin: 0 !important; font-family: inherit; box-shadow: none; line-height: 1.2 !important; }
      ${B} .wq-head { display: flex; align-items: center; gap: 8px; padding-bottom: 10px; border-bottom: 3px solid; border-image: linear-gradient(90deg,#003755 0%,#005c82 78%,#e7b119 78%) 1; margin-bottom: 12px; }
      ${B} .wq-head > b { font-size: 18px; color: #003755; flex: 1; white-space: nowrap; }
      ${B} .wq-pt { font-size: 13px; background: #eef8fe; border-radius: 999px; padding: 4px 10px; white-space: nowrap; color: #003755; }
      ${B} .wq-pt b { font-size: 15px; }
      ${B} .wq-x { background: none !important; border: none !important; color: #64748b !important; font-size: 26px !important; cursor: pointer; padding: 0 4px !important; }
      ${B} .wq-msg { text-align: center; padding: 34px 8px; font-size: 15px; color: #334155; line-height: 1.6; }
      ${B} .wq-msg small { color: #64748b; }
      ${B} .wq-lead { text-align: center; margin: 4px 0 10px; font-size: 15px; color: #334155; }
      ${B} .wq-lead small { font-size: 12px; color: #64748b; }
      ${B} .wq-left { text-align: center; font-size: 13px; color: #475569; margin-bottom: 8px; }
      ${B} .wq-left b { color: #003755; }
      ${B} .wq-pips { display: inline-flex; gap: 4px; vertical-align: -1px; margin-right: 4px; }
      ${B} .wq-pips i { width: 10px; height: 10px; border-radius: 50%; background: #e7b119; }
      ${B} .wq-pips i.used { background: #e2e8f0; }
      ${B} .wq-reward { width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 12px; }
      ${B} .wq-reward th, ${B} .wq-reward td { padding: 5px 8px; border-bottom: 1px solid #eef2f6; text-align: center; }
      ${B} .wq-reward th { background: #f8fafc; color: #475569; font-weight: 600; }
      ${B} .plus { color: #047857; font-weight: 700; }
      ${B} .minus { color: #b91c1c; }
      ${B} .wq-foot { display: flex; justify-content: center; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
      ${B} .wq-foot.col { flex-direction: column; align-items: stretch; }
      ${B} .wq-btn { border: 1px solid #d6e2ea !important; background: #fff !important; color: #003755 !important; border-radius: 12px !important; padding: 11px 18px !important; font-weight: 800; font-size: 15px !important; cursor: pointer; }
      ${B} .wq-btn.primary { background: #003755 !important; color: #fff !important; border-color: #003755 !important; box-shadow: inset 0 -3px 0 #e7b119 !important; font-size: 16px !important; padding: 13px 18px !important; }
      ${B} .wq-btn small { font-weight: 500; opacity: .85; font-size: 12px; }
      ${B} .wq-btn:disabled { background: #cbd5e1 !important; border-color: #cbd5e1 !important; box-shadow: none !important; color: #fff !important; cursor: default; }
      ${B} .wq-top { display: flex; justify-content: space-between; font-size: 13px; color: #475569; margin-bottom: 8px; }
      ${B} .wq-try { font-weight: 700; color: #003755; }
      ${B} .wq-hint { background: #fdf6e0; border: 1px solid #f3dc9b; border-radius: 12px; padding: 10px 12px; text-align: center; margin-bottom: 12px; }
      ${B} .wq-mean { font-size: 19px; font-weight: 800; color: #003755; word-break: keep-all; }
      ${B} .wq-len { font-size: 12px; color: #7c6a2e; margin-top: 2px; }
      ${B} .wq-board { display: grid; gap: 6px; justify-content: center; margin-bottom: 10px; }
      ${B} .wq-row { display: grid; gap: 6px; }
      ${B} .wq-row.shake { animation: wqShake .35s; }
      @keyframes wqShake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
      ${B} .wq-tile { width: var(--t); height: var(--t); border: 2px solid #d6e2ea; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: calc(var(--t) * .5); font-weight: 800; background: #fff; color: #003755; transition: background .2s, border-color .2s; box-sizing: border-box; }
      ${B} .wq-tile.filled { border-color: #7aa6c2; }
      ${B} .wq-tile.hit { background: #005c82; border-color: #005c82; color: #fff; }
      ${B} .wq-tile.near { background: #e7b119; border-color: #e7b119; color: #003755; }
      ${B} .wq-tile.miss { background: #e2e8f0; border-color: #e2e8f0; color: #64748b; }
      ${B} .wq-tile.pop { animation: wqPop .12s; }
      @keyframes wqPop { 50% { transform: scale(1.08); } }
      ${B} .wq-legend { display: flex; gap: 12px; justify-content: center; font-size: 12px; color: #475569; margin-bottom: 10px; flex-wrap: wrap; }
      ${B} .wq-legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; vertical-align: -1px; margin-right: 4px; }
      ${B} .wq-legend i.hit { background: #005c82; } ${B} .wq-legend i.near { background: #e7b119; } ${B} .wq-legend i.miss { background: #e2e8f0; }
      ${B} .wq-kb { display: flex; flex-direction: column; gap: 6px; }
      ${B} .wq-kb-row { display: flex; gap: 4px; justify-content: center; }
      ${B} .wq-key { flex: 1 1 0 !important; max-width: 40px; height: 46px; padding: 0 !important; border: 0 !important; border-radius: 8px !important; background: #e6eef4 !important; color: #003755 !important; font-size: 16px !important; font-weight: 700; cursor: pointer; }
      ${B} .wq-key.wide { flex: 1.5 1 0 !important; max-width: 62px; font-size: 13px !important; }
      ${B} .wq-key.hit { background: #005c82 !important; color: #fff !important; }
      ${B} .wq-key.near { background: #e7b119 !important; }
      ${B} .wq-key.miss { background: #cbd5e1 !important; color: #94a3b8 !important; }
      ${B} .wq-badge { font-size: 42px; text-align: center; }
      ${B} .wq-title { text-align: center; font-size: 19px; font-weight: 900; color: #003755; margin: 2px 0 4px; }
      ${B} .wq-got { text-align: center; font-size: 14px; margin-bottom: 12px; color: #334155; }
      ${B} .wq-got small { color: #b45309; }
      ${B} .wq-word { background: #eef8fe; border-radius: 12px; padding: 12px 14px; margin-bottom: 10px; }
      ${B} .wq-word .w { font-size: 26px; font-weight: 900; color: #003755; }
      ${B} .wq-word .m { font-size: 15px; font-weight: 700; color: #334155; margin-top: 2px; }
      ${B} .wq-saved { font-size: 13px; color: #b45309; background: #fff7ed; border-radius: 8px; padding: 8px 10px; }
    `;
    document.head.appendChild(css);
  }

  window.K2WordQuiz = { open: open, close: tryClose, _judge: judge };
})();
