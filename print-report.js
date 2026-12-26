/* [수정] 출력 버튼 클릭 시 실행되는 함수 */

/* [수정됨] 모의고사 스타일 인쇄 렌더링 함수 */
/* [긴급 수정] 인쇄 레이아웃 시작선 완전 일치 및 선택지 그리드 최적화 */
/* [완전 해결] 인쇄 레이아웃 정렬 및 선택지 계단 현상 수정 */
// 학원 사이트 첫 화면으로 가는 QR (예전 그림 파일 대신 그 자리에서 만듭니다)
function siteQrSrc() {
  try { if (window.QR) return QR.dataUrl(window.location.origin + window.location.pathname, { ecc: 'M', border: 1 }); } catch (e) { /* 아래 그림으로 */ }
  return 'https://' + 'i.imgur.com/R9QpYH9.jpeg';
}
// qrQids: 과제 문항 목록. 주면 바닥글에 그 과제 OMR로 가는 QR(출력일부터 7일)을 넣습니다.
// opts.weekly: 주간평가 전용 양식(머리글·번호 모양이 다르고, 문항 출처·난이도를 찍지 않습니다)
function renderQuestionsForPrint(qs, pageTitle, dateInput, studentName, qrQids, opts){
  const isWeekly = !!(opts && opts.weekly);
  // 문항 위 작은 줄(출처 · Lv). 주간평가지는 학부모가 보므로 출처를 숨깁니다.
  const idLine = (displayId, q) => isWeekly ? '' : `<div class="exam-q-id"><span>${escapeHTML(displayId)}</span><span style="font-weight: bold;">${q.difficulty ? `Lv. ${q.difficulty}` : ''}</span></div>`;
  // buildOnly: 화면에 그리지 않고 시험지 HTML·스타일만 돌려줍니다(출제 전 쪽 미리보기 k2PlanPreview가 씀).
  const buildOnly = !!(opts && opts.buildOnly);
  const printZone = document.getElementById('printSection');
  if (!buildOnly) {
    printZone.style.cssText = "display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:#fff; z-index:9999; overflow-y:auto;";
    printZone.innerHTML = '';
  }

  // 오답만 출력: 고친 문항(틀렸다가 고쳐서 맞힌 문항) 빼기 체크 (opts.fixedToggle = { count, on, onChange(bool) })
  const ft = opts && opts.fixedToggle;
  const fixedBoxHTML = ft ? `<label style="display:inline-flex; align-items:center; gap:6px; margin-left:16px; font-size:14px; font-weight:bold; cursor:pointer; background:#4b5563; padding:5px 10px; border-radius:6px;"><input type="checkbox" class="k2-skip-fixed" ${ft.on ? 'checked' : ''} style="width:16px; height:16px; margin:0;"> 고친 문항 빼기 <span style="font-weight:normal; opacity:.85;">(${ft.count}개)</span></label>` : '';
  const controlsHTML = `
    <div class="print-controls no-print" style="position: fixed; top: 0; left: 0; right: 0; background: #374151; color: white; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 10000; box-shadow: 0 2px 10px rgba(0,0,0,0.2);">
      <div style="font-size: 16px; font-weight: bold; display:flex; align-items:center;">🖥️ 리포트 미리보기${fixedBoxHTML}</div>
      <div style="display:flex; gap:10px;">
        <button id="btnPrintAnswers" style="background: #059669; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; white-space: nowrap;">📑 정답지 보기</button>
        <button id="btnPrintAction" disabled style="background: #9ca3af; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: not-allowed; font-weight: bold; font-size: 14px; white-space: nowrap;">⏳ 이미지 대기중...</button>
        <button onclick="closePrintPreview()" style="background: #dc2626; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; white-space: nowrap;">닫기</button>
      </div>
    </div>
    <div class="print-controls no-print" style="height: 60px;"></div>
  `;

  let dateStr = "";
  if (dateInput) {
      const d = new Date(dateInput);
      dateStr = isNaN(d.getTime()) ? String(dateInput).substring(0, 10) : (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  } else {
                  const today = new Date();
                  dateStr = (today.getMonth() + 1) + '월 ' + today.getDate() + '일';
              }

              // [글자 수 기반 폰트 크기 계산]
              const rawTitle = pageTitle ? pageTitle : '문제 제목';
              // 색 태그(<red>, <rainbow> 등)는 글자 수에서 빼고 실제로 보이는 글자만 셉니다.
              const titleLen = String(rawTitle).replace(/<[^>]*>/g, '').length;
              let titleFontSize = 18;
              if (titleLen > 85) titleFontSize = 10;
              else if (titleLen > 70) titleFontSize = 12;
              else if (titleLen > 60) titleFontSize = 14;
              else if (titleLen > 50) titleFontSize = 16;

              const headerHTML = `
                <div class="exam-header" style="display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 20px; position: relative;">
                  <div style="flex: 1; margin-right: 15px; height: 50px; display: flex; align-items: flex-end;">
                    <div style="font-size: ${titleFontSize}px; font-weight: bold; text-align: left; line-height: 1.3; width: 100%; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                      ${sanitizeInlineHTML(rawTitle)}
                    </div>
                  </div>
                  <div style="display: flex; flex-direction: column; justify-content: space-between; height: 50px; text-align: right; font-size: 17px; font-weight: bold; line-height: 1.1; position: relative; z-index: 10; flex-shrink: 0;">
                    <div>${dateStr}</div>
                    <div>${studentName ? sanitizeInlineHTML(studentName) : '이름: _________'}</div>
                  </div>
                </div>
              `;
              // [주간평가] 전용 머리글: 남색 띠 + 이름/날짜/문항/점수 칸
              const wkWeek = (String(rawTitle).match(/\d+월\s*\d+주차/) || [''])[0];
              const wkLv = (String(rawTitle).match(/Lv\.?\s*(\d+)/i) || [])[1] || '';
              const wkName = studentName ? sanitizeInlineHTML(String(studentName).replace(/\([^)]*\)\s*$/, '')) : '';
              // 머리글(1쪽): 색 띠 + 제목 줄 + 이름/날짜/문항 칸. 주간평가는 남색, 일반 과제는 파란색으로 구별합니다.
              // 제목 줄은 흰 바탕이라 <red>·<rainbow> 같은 색 태그가 그대로 보이고, 길면 글자 크기를 줄여 두 줄까지 씁니다.
              const autoWeeklyTitle = /^.+\s주간평가\(Lv\.\d+\)\s*-\s*\d+월\s*\d+주차$/.test(String(rawTitle).trim());
              const showTitleRow = true; // 주간평가도 띠 아래에 과제 제목 줄을 항상 둡니다
              const bandRightHTML = isWeekly
                ? `<div class="wk-band-title">주간평가${wkLv ? `<span class="wk-lv">Level ${escapeHTML(wkLv)}</span>` : ''}</div>`
                : '';
              const infoName = isWeekly ? wkName : (studentName ? sanitizeInlineHTML(studentName) : '');
              const BAND_MM = 7, TITLE_MM = showTitleRow ? 13 : 0, INFO_MM = 8;
              const spacerMm = Math.max(0, BAND_MM + TITLE_MM + INFO_MM + 1 + 5 - 18); // 본문 기본 윗여백 18mm를 넘는 만큼
              const wkHeaderHTML = `
                <div class="exam-header wk-header">
                  <div class="wk-band" style="height:${BAND_MM}mm;">
                    <div class="wk-brand"><span class="wk-k2">K2</span> ${isWeekly ? 'WEEKLY TEST' : 'ASSIGNMENT'}</div>
                    ${bandRightHTML}
                  </div>
                  ${showTitleRow ? `<div class="k2-title-row" style="height:${TITLE_MM}mm;"><div class="k2-title" style="font-size:${titleFontSize}px;">${sanitizeInlineHTML(rawTitle)}</div></div>` : ''}
                  <table class="wk-info" style="height:${INFO_MM}mm;"><tr>
                    <th>이름</th><td class="wk-name">${infoName}</td>
                    <th>날짜</th><td>${dateStr}</td>
                    <th>문항</th><td>${qs.length}문항</td>
                  </tr></table>
                </div>
              `;
              // 2쪽부터 위쪽에 반복되는 제목 줄: 기존 규칙 그대로 과제 제목(색 태그 포함)을 씁니다.
              const runningTitle = sanitizeInlineHTML(rawTitle);
              let bodyHTML = '<div class="exam-columns">';
  const symbols = ['①','②','③','④','⑤'];
  const groups = new Map();
  qs.forEach((q, idx)=>{
    // groupHash가 있을 때만 연계로 묶고, 없으면 지문 내용이 같아도 개별 분리
    let key = q.groupHash ? q.groupHash : 'ID:' + (q.extId || q.qid || idx);
    if(!groups.has(key)) groups.set(key, { passage: [q.box1,q.box2,q.box3,q.box4], items: [] });
    groups.get(key).items.push({ q, idx: idx + 1 });
  });

  let qNum = 0, gNo = 0;   // gNo: 묶음(지문 세트) 순번 → data-g (쪽 미리보기가 문항 목록과 맞춰 봄)
  // 오답만 다시 출력할 때: 원래 과제의 문항 번호(q._printNum)를 그대로 사용합니다. 없으면 1번부터 차례대로.
  const numOf = (q, fallback) => (q && q._printNum) ? q._printNum : fallback;
      groups.forEach((group) => {
        bodyHTML += `<div class="exam-q-block" data-g="${gNo++}">`;
        
        let p1 = group.passage[0] ? sanitizeInlineHTML(group.passage[0]) : '';
        if (group.items.length === 1) p1 = k2GivenHtml(group.items[0].q, p1);   // 순서·삽입의 제시문 테두리
        const p2 = group.passage[1] ? sanitizeInlineHTML(group.passage[1]) : '';
        const p3 = group.passage[2] ? sanitizeInlineHTML(group.passage[2]) : '';
        const p4 = group.passage[3] ? sanitizeInlineHTML(group.passage[3]) : '';
        
        // 지문 통합 로직 추가
        // Box1~4를 각각 한 덩어리(.k2-box)로 두어 상자 사이에서만 단이 나뉘게 합니다. 태그가 여러 Box에 걸쳐 있으면 나누지 않고 한 덩어리로 둡니다.
        const pieces = [p1, p2, p3, p4].filter(p => p.trim() !== '');
        const tagsClosed = (h) => (h.match(/<(?!br\b|img\b|hr\b|wbr\b)[a-z][^>]*>/gi) || []).length === (h.match(/<\/[a-z][^>]*>/gi) || []).length;
        const combinedPassage = !pieces.length ? '' : pieces.every(tagsClosed)
          ? pieces.map(p => `<div class="k2-box">${p}</div>`).join('')
          : `<div class="k2-box">${pieces.join('<div style="height:6px;"></div>')}</div>`;

        const isMulti = group.items.length > 1;
        const makePBox = (html) => html ? `<div class="exam-passage ${isMulti ? 'boxed' : ''}">${html}</div>` : '';
        // [수정] 지문이 길 경우 단(Column) 분할은 허용(auto)하고, 페이지 분할만 방지합니다.
        // 문항 한 덩어리(지문+발문+선택지). 쪽 나누기는 인쇄 직전에 k2PaginateExam()이 높이를 재서 직접 정합니다.
        const wrapAvoid = (html) => html ? `<div class="exam-chunk">${html}</div>` : '';

        if (isMulti) {
            // 연계 문제 분절 로직
            const nums = group.items.map((it, k) => numOf(it.q, qNum + k + 1));
            const isSeq = nums.every((n, k) => k === 0 || Number(n) === Number(nums[k - 1]) + 1);
            const rangeLabel = isSeq ? `${nums[0]} ~ ${nums[nums.length - 1]}` : nums.join(', ');
            const rangeHTML = `<div class="exam-q-range-title">[${rangeLabel}] 다음 글을 읽고, 물음에 답하시오.</div>`;
            
            // 첫 번째 문항과 공통 지문을 하나로 묶어 페이지 갈라짐 방지
            let firstItemHtml = '';
            const firstItem = group.items[0];
            if (firstItem) {
                qNum++; const q = firstItem.q;
                let preservedHTML = sanitizeInlineHTML(q.question).replace(/^\d+[\.．]\s*/, '');
                let displayId = q.extId ? q.extId : (q.qid ? q.qid : '');
                
                let extractedBox = '';
                const boxRegex = /<div class="exam-q-box">([\s\S]*?)<\/div>/i;
                const boxMatch = preservedHTML.match(boxRegex);
                if (boxMatch) {
                    extractedBox = boxMatch[0];
                    preservedHTML = preservedHTML.replace(boxRegex, '');
                }
                let finalQText = toOneLine(preservedHTML).trim();
                
                firstItemHtml += idLine(displayId, q);
                firstItemHtml += `<div class="exam-q-title-row"><span class="exam-q-num">${numOf(q, qNum)}</span><span class="exam-q-text">${finalQText}</span></div>`;
                if (extractedBox) firstItemHtml += extractedBox;
                
                if(q.options && q.options.some(o=>o.trim())) {
                   let maxVisualLen = 0;
                   q.options.forEach(opt => {
                       const cleanOpt = String(opt).replace(/<[^>]*>?/gm, '');
                       let visualLen = 0;
                       for (let j = 0; j < cleanOpt.length; j++) {
                           visualLen += (cleanOpt.charCodeAt(j) > 127) ? 3 : 1;
                       }
                       if (visualLen > maxVisualLen) maxVisualLen = visualLen;
                   });
                   let gridClass = maxVisualLen <= 5 ? ' grid-5' : (maxVisualLen <= 10 ? ' grid-3' : (maxVisualLen <= 20 ? ' grid-2' : ' grid-1'));
                   
                   let optHtml = `<div class="exam-options${gridClass}">`;
                   q.options.forEach((opt, optIdx)=>{ 
                      if(opt.trim()) optHtml += `<div class="exam-opt-row"><span class="exam-opt-num">${symbols[optIdx]}</span><span class="exam-opt-text">${sanitizeInlineHTML(opt)}</span></div>`; 
                   });
                   optHtml += `</div>`;
                   firstItemHtml += optHtml;
                }
            }

            // 범위 타이틀 + 공통 지문 + 첫 번째 문항을 하나의 묶음(wrapAvoid)으로 처리
            let multiFirstChunk = rangeHTML;
            if (combinedPassage) multiFirstChunk += makePBox(combinedPassage);
            multiFirstChunk += firstItemHtml;
            bodyHTML += wrapAvoid(multiFirstChunk);
            
            // 두 번째 문항부터 순차 루프
            group.items.forEach((item, i) => {
                if (i === 0) return; // 첫 번째 문항은 위에서 처리했으므로 건너뜀
                qNum++; const q = item.q;
                let preservedHTML = sanitizeInlineHTML(q.question).replace(/^\d+[\.．]\s*/, '');
                let displayId = q.extId ? q.extId : (q.qid ? q.qid : '');
                
                let extractedBox = '';
                const boxRegex = /<div class="exam-q-box">([\s\S]*?)<\/div>/i;
                const boxMatch = preservedHTML.match(boxRegex);
                if (boxMatch) {
                    extractedBox = boxMatch[0];
                    preservedHTML = preservedHTML.replace(boxRegex, '');
                }
                let finalQText = toOneLine(preservedHTML).trim();
                
                let qHtml = idLine(displayId, q);
                qHtml += `<div class="exam-q-title-row"><span class="exam-q-num">${numOf(q, qNum)}</span><span class="exam-q-text">${finalQText}</span></div>`;
                if (extractedBox) qHtml += extractedBox;
                
                if(q.options && q.options.some(o=>o.trim())) {
                   let maxVisualLen = 0;
                   q.options.forEach(opt => {
                       const cleanOpt = String(opt).replace(/<[^>]*>?/gm, '');
                       let visualLen = 0;
                       for (let j = 0; j < cleanOpt.length; j++) {
                           visualLen += (cleanOpt.charCodeAt(j) > 127) ? 3 : 1;
                       }
                       if (visualLen > maxVisualLen) maxVisualLen = visualLen;
                   });
                   let gridClass = maxVisualLen <= 5 ? ' grid-5' : (maxVisualLen <= 10 ? ' grid-3' : (maxVisualLen <= 20 ? ' grid-2' : ' grid-1'));
                   
                   qHtml += `<div class="exam-options${gridClass}">`;
                   q.options.forEach((opt, optIdx)=>{ 
                      if(opt.trim()) qHtml += `<div class="exam-opt-row"><span class="exam-opt-num">${symbols[optIdx]}</span><span class="exam-opt-text">${sanitizeInlineHTML(opt)}</span></div>`; 
                   });
                   qHtml += `</div>`;
                }
                bodyHTML += wrapAvoid(qHtml);
                if(i < group.items.length - 1) bodyHTML += `<div style="height:8px;"></div>`;
            });
        } else {
            // 단일 문제 분절 로직
            group.items.forEach((item, i) => {
                qNum++; const q = item.q;
                let preservedHTML = sanitizeInlineHTML(q.question).replace(/^\d+[\.．]\s*/, '');
                let displayId = q.extId ? q.extId : (q.qid ? q.qid : '');
                
                let extractedBox = '';
                const boxRegex = /<div class="exam-q-box">([\s\S]*?)<\/div>/i;
                const boxMatch = preservedHTML.match(boxRegex);
                if (boxMatch) {
                    extractedBox = boxMatch[0];
                    preservedHTML = preservedHTML.replace(boxRegex, '');
                }
                let finalQText = toOneLine(preservedHTML).trim();
                
                let chunk1 = idLine(displayId, q);
                chunk1 += `<div class="exam-q-title-row"><span class="exam-q-num">${numOf(q, qNum)}</span><span class="exam-q-text">${finalQText}</span></div>`;
                if (extractedBox) chunk1 += extractedBox;
                if (combinedPassage) chunk1 += makePBox(combinedPassage);
                
                if(q.options && q.options.some(o=>o.trim())) {
                   let maxVisualLen = 0;
                   q.options.forEach(opt => {
                       const cleanOpt = String(opt).replace(/<[^>]*>?/gm, '');
                       let visualLen = 0;
                       for (let j = 0; j < cleanOpt.length; j++) {
                           visualLen += (cleanOpt.charCodeAt(j) > 127) ? 3 : 1;
                       }
                       if (visualLen > maxVisualLen) maxVisualLen = visualLen;
                   });
                   let gridClass = maxVisualLen <= 5 ? ' grid-5' : (maxVisualLen <= 10 ? ' grid-3' : (maxVisualLen <= 20 ? ' grid-2' : ' grid-1'));
                   
                   let optHtml = `<div class="exam-options${gridClass}">`;
                   q.options.forEach((opt, optIdx)=>{ 
                      if(opt.trim()) optHtml += `<div class="exam-opt-row"><span class="exam-opt-num">${symbols[optIdx]}</span><span class="exam-opt-text">${sanitizeInlineHTML(opt)}</span></div>`; 
                   });
                   optHtml += `</div>`;
                   chunk1 += optHtml;
                }
                bodyHTML += wrapAvoid(chunk1);
            });
        }
        bodyHTML += `</div>`;
      });
  bodyHTML += '</div>';

              // [수정] 테이블 충돌 없이 매 페이지 상단 헤더(제목+QR), 하단 로고, 1페이지 메인 헤더 배치
  let qrUrl = siteQrSrc();
  let qrCap = '';
  if (qrQids && window.QR && typeof qrAssignUrl === 'function') {
    try {
      qrUrl = QR.dataUrl(qrAssignUrl(qrQids), { ecc: 'L', border: 1 });
      const ex = qrAssignExpiry();
      qrCap = isWeekly
        ? `<span class="running-qr-cap wk-qr-cap"><b>QR 찍고 정답 입력</b><br>${ex.getMonth() + 1}/${ex.getDate()}까지</span>`
        : `<span class="running-qr-cap">휴대폰으로 찍어<br>OMR 답 입력<br>(~${ex.getMonth() + 1}/${ex.getDate()})</span>`;
    } catch (e) { /* QR을 못 만들면 기존 그림 */ }
  }
  const logoUrl = 'https://' + 'i.imgur.com/NVHBqH2.png';

  const pageLayoutHTML = `
    <div class="k2-mode ${isWeekly ? 'wk-mode' : 'as-mode'}" style="position: relative; width: 100%; height: auto; --k2c: ${isWeekly ? '#003755' : '#005c82'}; --k2l: ${isWeekly ? '#e6f1f7' : '#e6f0fa'};">
      <div class="print-running-header no-print-img-bug">
        <span class="running-title-txt">${runningTitle}</span>
      </div>

      ${wkHeaderHTML}

      <div class="exam-body-wrap">
        <div class="wk-first-spacer" style="--sp:${spacerMm}mm;"></div>
        ${bodyHTML}
      </div>

      <div class="print-running-footer no-print-img-bug">
        <div class="running-qr-wrap"><img class="running-qr-img" src="${qrUrl}" alt="QR">${qrCap}</div>
        <img class="running-logo-img" src="${logoUrl}" alt="Logo">
      </div>
    </div>
  `;

  if (!buildOnly) printZone.innerHTML = controlsHTML + pageLayoutHTML;

  const printStyle = document.createElement('style');
  printStyle.innerHTML = `
    /* 출력용 강력한 색상 보존 */
    #printSection .txt-red { color: #dc2626 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #printSection .txt-blue { color: #005c82 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #printSection .txt-green { color: #059669 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #printSection .txt-orange { color: #d97706 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }

    .exam-passage, .exam-q-box {
        font-family: "Times New Roman", serif !important;
        font-size: 13px !important;
        line-height: 1.4 !important;
        text-align: justify !important;
        background: transparent !important;
    }

    /* 순서·삽입 유형의 제시문(Box1) */
    .k2-given { border: 1px solid #000 !important; border-radius: 0 !important; padding: 5px 7px !important; margin: 0 !important; background: transparent !important; break-inside: avoid; }

    .k2-box + .k2-box { margin-top: 6px; }

    .exam-q-box {
        border: 1px solid #000 !important;
        padding: 10px !important;
        margin: 10px 0 !important;
        display: block !important;
    }

    /* 미리보기에서도 이미지를 미리 디코딩하도록 display:none 대신 투명 처리 */
    .print-running-header {
        display: flex;
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 12mm;
        padding: 0 20mm; /* 좌우 2cm 여백 */
        box-sizing: border-box;
        opacity: 0;
        pointer-events: none;
        z-index: -1;
    }
    .running-title-txt {
        flex: 1;
        font-size: 10pt;
        font-weight: bold;
        color: #6b7280;
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .print-running-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 20px 0;
        width: 100%;
        box-sizing: border-box;
    }
    #printSection .running-qr-wrap { display: flex; align-items: center; gap: 2mm; }
    #printSection .running-qr-cap { font-size: 7pt; line-height: 1.25; color: #374151; font-family: 'Malgun Gothic', sans-serif; }
    #printSection .running-qr-img,
    #printSection .running-logo-img {
        height: 11mm !important;
        max-height: 11mm !important;
        width: auto !important;
        margin: 0 !important;
        border: none !important;
        display: block !important;
        object-fit: contain !important;
    }

    @media print {
      @page { size: A4; margin: 10mm 10mm 10mm 10mm !important; } /* 좌우 10mm: 한 줄 글자 수를 수능 시험지(약 58~60자)에 맞춤 */
      
      html, body { height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; display: block !important; background: #fff !important; }
      #printSection { display: block !important; position: static !important; height: auto !important; min-height: 0 !important; overflow: visible !important; }

      /* 매 페이지 상단 반복 헤더 (2페이지부터 노출, 좌우 2cm 여백 적용) */
      .print-running-header {
          display: flex !important;
          position: fixed !important;
          top: 0 !important;
          bottom: auto !important;
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
          height: 12mm !important;
          padding: 0 20mm !important;
          opacity: 1 !important;
          background: #ffffff !important;
          justify-content: center !important;
          align-items: center !important;
          border-bottom: 1px solid #ccc !important;
          z-index: 500 !important;
          box-sizing: border-box !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
      }

      /* 매 페이지 최하단 좌측 QR / 우측 학원 로고 고정 (하단 여백 최대 사이즈 11mm) */
      .print-running-footer {
          display: flex !important;
          position: fixed !important;
          top: auto !important;
          bottom: 0 !important;
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
          height: 11mm !important;
          padding: 0 !important;
          margin: 0 !important;
          background: #ffffff !important;
          justify-content: space-between !important;
          align-items: flex-end !important;
          z-index: 500 !important;
          box-sizing: border-box !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
      }

      /* 1페이지 메인 헤더 */
      #printSection .exam-header {
          position: absolute !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
          margin-top: 0 !important;
          margin-bottom: 0 !important;
          padding-top: 0 !important;
          padding-bottom: 8px !important;
          background: #ffffff !important;
          z-index: 1000 !important;
          border-bottom: 2px solid #000 !important;
          box-sizing: border-box !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
      }

      /* 매 페이지 상단(18mm) 및 하단(12mm) 본문 여백 자동 확보 */
      .exam-body-wrap {
          display: block !important;
          width: 100% !important;
          padding-top: 18mm !important;
          padding-bottom: 12mm !important;
          -webkit-box-decoration-break: clone !important;
          box-decoration-break: clone !important;
          box-sizing: border-box !important;
      }

      .exam-columns {
          column-count: 2 !important;
          column-gap: 8mm !important;
          column-rule: 0.5px solid #ccc !important;
          margin-bottom: 0 !important;
          padding-bottom: 0 !important;
          height: auto !important;
          break-inside: auto !important;
          display: block !important;
      }

      .exam-q-block:last-child { margin-bottom: 0 !important; padding-bottom: 0 !important; border-bottom: none !important; }
      .no-print-img-bug img { max-height: 11mm !important; }

      .exam-q-block { 
          position: relative !important;
          margin-bottom: 12px !important;
          padding-left: 0 !important; 
          page-break-inside: avoid !important;
          break-inside: avoid-page !important;
      }

      .exam-q-range-title {
          font-family: "Malgun Gothic", sans-serif !important;
          font-weight: 800 !important;
          font-size: 14px !important;
          margin-left: 0 !important; 
          margin-bottom: 10px !important;
          display: block !important;
      }

      .exam-q-title-row {
          display: flex !important;
          align-items: baseline !important;
          min-height: 24px !important;
          margin-bottom: 2px !important;
          break-inside: avoid-column !important;
          page-break-inside: avoid !important;
      }

      .exam-q-num {
          margin-right: 10px !important;
          flex-shrink: 0 !important;
          text-align: left !important;
          font-family: "Malgun Gothic", sans-serif !important;
          font-weight: 800 !important;
          font-size: 20px !important;
      }

      .exam-q-text {
          font-size: 12px !important;
          display: block !important;
          line-height: 1.3 !important;
          margin-left: 0 !important;
          flex: 1 !important;
          word-break: keep-all !important;
          overflow-wrap: break-word !important;
      }

      .exam-q-id {
          display: flex !important;
          justify-content: space-between !important;
          font-size: 8px !important; color: #666 !important; margin-bottom: 2px !important;
      }

      .exam-passage, .exam-q-box, .exam-options {
          margin-left: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
      }

      .exam-options {
          display: grid !important;
          gap: 4px 10px !important;
          margin-top: 8px !important;
          break-inside: avoid-column !important;
          page-break-inside: avoid !important;
      }
      .exam-options.grid-5 { grid-template-columns: repeat(5, 1fr) !important; }
      .exam-options.grid-3 { grid-template-columns: repeat(3, 1fr) !important; }
      .exam-options.grid-2 { grid-template-columns: repeat(2, 1fr) !important; }
      .exam-options.grid-1 { grid-template-columns: 1fr !important; }

      .exam-opt-row { 
          display: flex !important; 
          align-items: baseline !important;
          break-inside: avoid !important;
      }
      .exam-opt-num { 
          font-weight: bold !important; 
          margin-right: 5px !important;
          flex-shrink: 0 !important;
          font-family: "Malgun Gothic", sans-serif !important;
      }
      .exam-opt-text { 
          font-size: 12px !important;
          font-family: "Times New Roman", serif !important;
          line-height: 1.2 !important;
          word-break: keep-all !important;
          overflow-wrap: break-word !important;
      }
    }

    /* ===== K2 시험지 양식 (주간평가=남색 / 일반 과제=파란색, 색은 --k2c·--k2l) ===== */
    #printSection .wk-header { display: block; border: 2px solid var(--k2c); border-bottom: 2px solid var(--k2c); padding: 0; margin-bottom: 18px; background: #fff; }
    #printSection .wk-band { display: flex; justify-content: space-between; align-items: center; box-sizing: border-box; background: var(--k2c); padding: 0 14px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #printSection .wk-band, #printSection .wk-band * { color: #fff !important; }
    #printSection .k2-title-row { display: flex; align-items: center; box-sizing: border-box; padding: 0 14px; border-bottom: 1px solid var(--k2c); overflow: hidden; }
    #printSection .k2-title { width: 100%; font-family: 'Malgun Gothic', sans-serif; font-weight: 800; line-height: 1.3; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    #printSection .wk-brand { font-family: 'Malgun Gothic', sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 3px; opacity: .85; }
    #printSection .wk-k2 { display: inline-block; background: #fff; color: var(--k2c) !important; padding: 0 5px; border-radius: 3px; letter-spacing: 0; margin-right: 2px; font-weight: 900; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #printSection .wk-band-title { font-family: 'Malgun Gothic', sans-serif; font-size: 14px; line-height: 1; font-weight: 900; letter-spacing: -0.5px; display: flex; align-items: center; gap: 8px; }
    #printSection .wk-lv { font-size: 10px; line-height: 1.2; font-weight: 700; border: 1px solid #fff; border-radius: 10px; padding: 0 7px; letter-spacing: 0; }
    #printSection .wk-info { width: 100%; border-collapse: collapse; table-layout: fixed; font-family: 'Malgun Gothic', sans-serif; }
    #printSection .wk-info th, #printSection .wk-info td { border-left: 1px solid var(--k2c); padding: 0 4px; font-size: 13px; text-align: center; height: 20px; }
    #printSection .wk-info th { width: 10%; background: var(--k2l); font-weight: 700; color: var(--k2c) !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    #printSection .wk-info tr > *:first-child { border-left: none; }
    #printSection .wk-info td { font-weight: 700; }
    #printSection .wk-info td.wk-name { width: 34%; font-size: 15px; }
    #printSection .k2-mode .exam-q-num {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        min-width: 24px !important; height: 24px !important; padding: 0 4px !important; box-sizing: border-box !important;
        background: var(--k2c) !important; color: #fff !important; border-radius: 4px !important;
        font-size: 14px !important; font-weight: 800 !important; margin-right: 8px !important;
        -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
    }
    #printSection .wk-qr-cap { font-size: 8pt !important; color: #003755 !important; }
    /* 선택지 번호(①~⑤)를 본문보다 작게 */
    #printSection .k2-mode .exam-opt-num { font-size: 10.5px !important; font-weight: normal !important; width: auto !important; margin-right: 4px !important; }
    #printSection .k2-mode .exam-q-range-title { border-left: 4px solid var(--k2c); padding-left: 8px; }
    #printSection .k2-mode .exam-q-block { padding-top: 4px; }
    @media print {
      #printSection .k2-mode .exam-header.wk-header { border: 2px solid var(--k2c) !important; padding-bottom: 0 !important; background: #fff !important; }
      #printSection .k2-mode .exam-columns { column-rule: 1px solid var(--k2c) !important; }
      #printSection .k2-mode .running-title-txt { font-family: 'Malgun Gothic', sans-serif; }
      /* 1쪽: 머리글이 기본 양식보다 높아서 본문 시작을 그만큼 내립니다 */
      #printSection .k2-mode .wk-first-spacer { height: var(--sp, 7mm); }
    }
    /* ===== 쪽 나누기 (k2PaginateExam) =====
       한 쪽 = 위 18mm(반복 머리글) + 2단 본문 + 아래 12mm(QR·로고). 문항은 단 사이로는 나뉠 수 있지만 쪽 사이로는 넘기지 않습니다. */
    @media print {
      #printSection .exam-body-wrap.k2-paged { padding: 0 !important; -webkit-box-decoration-break: slice !important; box-decoration-break: slice !important; }
      #printSection .k2-paged .wk-first-spacer { display: none !important; }
      #printSection .exam-page { width: 190mm; height: 276mm; box-sizing: border-box; padding: 18mm 0 12mm; break-after: page; page-break-after: always; overflow: visible; position: relative; }
      #printSection .exam-page:last-child { break-after: auto; page-break-after: auto; }
      #printSection .exam-page.first { padding-top: calc(18mm + var(--sp, 0mm)); }
      #printSection .exam-page > .exam-columns { height: 100% !important; column-fill: auto !important; }
      #printSection .k2-measuring .exam-page > .exam-columns { height: calc(100% - 4mm) !important; } /* 잴 때는 4mm 여유를 둡니다 */
      #printSection .exam-page.oversize { height: auto; }
      #printSection .exam-page.oversize > .exam-columns { height: auto !important; column-fill: balance !important; }
      #printSection .exam-chunk { break-inside: auto !important; }
      /* 지문은 Box1~4 사이에서 단이 나뉠 수 있고(테두리는 _k2SplitPassages가 나눠서 닫음), 번호·제목은 바로 다음 상자와 떨어지지 않습니다. */
      #printSection .exam-chunk .exam-passage { break-inside: auto !important; -webkit-box-decoration-break: clone !important; box-decoration-break: clone !important; }
      #printSection .exam-chunk .k2-box, #printSection .exam-chunk .exam-q-box,
      #printSection .exam-chunk .exam-options, #printSection .exam-chunk .exam-q-title-row { break-inside: avoid-column !important; }
      #printSection .exam-chunk .exam-q-range-title, #printSection .exam-chunk .exam-q-id, #printSection .exam-chunk .exam-q-title-row { break-after: avoid-column !important; }
    }
    /* 화면 미리보기: 쪽 경계를 점선으로 표시 (인쇄에는 영향 없음) */
    @media screen { #printSection .exam-page + .exam-page { border-top: 1px dashed #cbd5e1; margin-top: 10px; padding-top: 10px; } }
    #printSection .k2-mode .exam-q-id { margin-bottom: 3px !important; }
  `;
  if (buildOnly) return { html: pageLayoutHTML, css: printStyle.innerHTML };
  printZone.appendChild(printStyle);
  if (ft) { const cb = printZone.querySelector('.k2-skip-fixed'); if (cb) cb.addEventListener('change', () => ft.onChange(cb.checked)); }

  // 정답지 및 이미지 처리 로직 (기존과 동일)
  const answerBtn = document.getElementById('btnPrintAnswers');
  if(answerBtn) answerBtn.onclick = () => renderAnswerSheetForPrint(qs, pageTitle, dateInput, studentName, qrQids, opts);
  const printBtn = document.getElementById('btnPrintAction');
  if (printBtn) {
      const images = printZone.querySelectorAll('img');
      let loadedCount = 0;
      const totalImages = images.length;
      const checkAllLoaded = () => {
          if (loadedCount >= totalImages) {
              k2PaginateExam(printZone);
              printBtn.disabled = false;
              printBtn.style.background = '#0a7bb0';
              printBtn.style.cursor = 'pointer';
              printBtn.innerHTML = '🖨️ 인쇄하기';
              printBtn.onclick = () => { setTimeout(() => { window.print(); }, 500); };
              if (opts && opts.autoPrint) setTimeout(() => { window.print(); }, 600);   // 쪽 미리보기에서 [배부하고 인쇄]로 온 경우
          }
      };
      if (totalImages === 0) checkAllLoaded();
      else {
          images.forEach(img => {
              if (img.complete) { loadedCount++; } 
              else {
                  img.addEventListener('load', () => { loadedCount++; checkAllLoaded(); }, { once: true });
                  img.addEventListener('error', () => { loadedCount++; checkAllLoaded(); }, { once: true });
              }
          });
          checkAllLoaded();
      }
  }
}

/* ===================== 시험지 쪽 나누기 =====================
 * 크롬은 2단 인쇄에서 "단 사이로는 나눠도 되고 쪽 사이로는 나누지 마라"를 CSS만으로 지켜 주지 않아서,
 * 인쇄 직전에 인쇄용 스타일을 잠깐 화면에 적용해 높이를 재고, 쪽(.exam-page)을 직접 만듭니다.
 *  1) 문항 묶음(연계 세트 포함)이 현재 쪽 남은 공간(왼쪽 단 남은 칸 + 오른쪽 단)에 들어가면 그 쪽에 둡니다.
 *     이때 단 사이로는 상자(지문의 Box1~4·보기 상자·선택지) 단위로 나뉘고, 번호·제목은 바로 다음 상자와 붙어 다닙니다.
 *  2) 안 들어가면 다음 쪽으로 넘깁니다.
 *  3) 묶음이 한 쪽보다 크면(긴 연계 세트) 문항 하나씩 같은 규칙으로 놓고,
 *     문항 하나가 한 쪽보다 크면 그 문항만 크롬이 알아서 나누게 둡니다.
 */
/* 인쇄 환경 흉내 내기: 각 @media 조건을 "인쇄, A4 본문 폭 190mm(718px)" 기준으로 판정해서
 * 인쇄에서 켜질 규칙은 켜고, 꺼질 규칙(화면 전용, 넓은 화면용 등)은 잠깐 끕니다. 되돌리는 함수를 돌려줍니다. */
const K2_PRINT_W = 718, K2_PRINT_H = 1047; // A4 210x297mm - 여백(10mm 좌우, 10mm 위아래)
function _k2MediaMatchesPrint(text) {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return true;
  const one = (q) => {
    q = q.trim();
    let neg = false;
    if (/^not\s/.test(q)) { neg = true; q = q.slice(4).trim(); }
    q = q.replace(/^only\s+/, '');
    let ok = true;
    const typeM = q.match(/^([a-z]+)(\s|$)/);
    if (typeM && typeM[1] !== 'and') {
      const ty = typeM[1];
      if (ty === 'print' || ty === 'all') ok = true;
      else if (ty === 'screen' || ty === 'speech') ok = false;
      else return null;
    }
    const feats = q.match(/\([^)]*\)/g) || [];
    for (const f of feats) {
      const m = f.match(/^\(\s*(min-|max-)?(width|height)\s*:\s*([\d.]+)\s*(px|em|rem)?\s*\)$/);
      if (m) {
        const v = parseFloat(m[3]) * (m[4] === 'em' || m[4] === 'rem' ? 16 : 1);
        const cur = m[2] === 'width' ? K2_PRINT_W : K2_PRINT_H;
        if (m[1] === 'min-' && !(cur >= v)) ok = false;
        else if (m[1] === 'max-' && !(cur <= v)) ok = false;
        else if (!m[1] && cur !== v) ok = false;
        continue;
      }
      const o = f.match(/^\(\s*orientation\s*:\s*(portrait|landscape)\s*\)$/);
      if (o) { if (o[1] !== 'portrait') ok = false; continue; }
      return null; // 모르는 조건이면 손대지 않음
    }
    return neg ? !ok : ok;
  };
  let any = false;
  for (const part of t.split(',')) {
    const r = one(part);
    if (r === null) return null;
    if (r) any = true;
  }
  return any;
}
function _k2EmulatePrintMedia(doc) {
  doc = doc || document;
  const MEDIA = (doc.defaultView && doc.defaultView.CSSRule ? doc.defaultView.CSSRule : CSSRule).MEDIA_RULE;
  const undo = [];
  const walk = (rules) => {
    Array.from(rules || []).forEach(r => {
      if (r.type === MEDIA) {
        const orig = r.media.mediaText;
        const want = _k2MediaMatchesPrint(orig);
        if (want !== null) {
          try { r.media.mediaText = want ? 'all' : 'not all'; undo.push(() => { r.media.mediaText = orig; }); } catch (e) {}
        }
        walk(r.cssRules);
      } else if (r.cssRules && r.type !== CSSRule.PAGE_RULE) {
        walk(r.cssRules); // @supports, @layer 등
      }
    });
  };
  Array.from(doc.styleSheets).forEach(sh => {
    const mt = sh.media && sh.media.mediaText;
    if (mt) {
      const want = _k2MediaMatchesPrint(mt);
      if (want !== null && sh.disabled === want) { const d = sh.disabled; sh.disabled = !want; undo.push(() => { sh.disabled = d; }); }
    }
    let rules; try { rules = sh.cssRules; } catch (e) { return; }
    walk(rules);
  });
  return () => { for (let i = undo.length - 1; i >= 0; i--) { try { undo[i](); } catch (e) {} } };
}
/* 같은 단에 두고 싶은 조각끼리(제목→Box1, 마지막 Box→선택지) 갈라졌으면 앞쪽을 다음 단 맨 위로 보냅니다. */
const K2_UNIT_SEL = '.exam-q-range-title, .exam-q-id, .exam-q-title-row, .k2-box, .exam-q-box, .exam-options';
function _k2KeepTogether(cols) {
  if (!cols) return;
  const overflow = () => cols.scrollWidth > cols.clientWidth + 2;
  if (overflow()) return;
  const colH = cols.clientHeight;
  const half = cols.clientWidth / 2;
  const colOf = (el) => Math.floor((el.getBoundingClientRect().left - cols.getBoundingClientRect().left + 2) / half);
  const isHead = (el) => el.matches('.exam-q-range-title, .exam-q-id, .exam-q-title-row');
  const isBox = (el) => el.matches('.k2-box, .exam-q-box');
  const glued = (a, b) => isHead(a) || (isBox(a) && b.matches('.exam-options'));
  const tooTall = (el) => el.offsetHeight > colH - 30;
  Array.from(cols.querySelectorAll('.exam-chunk')).forEach(chunk => {
    for (let guard = 0; guard < 6; guard++) {
      const units = Array.from(chunk.querySelectorAll(K2_UNIT_SEL)).filter(u => !u.parentElement.closest(K2_UNIT_SEL));
      let moved = false;
      for (let i = 0; i + 1 < units.length; i++) {
        const a = units[i], b = units[i + 1];
        if (!glued(a, b) || tooTall(a) || tooTall(b)) continue;
        const ca = colOf(a);
        if (ca === colOf(b) || ca !== 0) continue; // 왼쪽 단 → 오른쪽 단으로 갈라진 경우만
        // 같은 단에 함께 있는, 붙어 다녀야 하는 앞부분까지 함께 옮깁니다.
        let start = i;
        while (start > 0 && glued(units[start - 1], units[start]) && colOf(units[start - 1]) === ca) start--;
        const first = units[start];
        // 이미 단 맨 위면 옮겨도 소용없습니다.
        if (first.getBoundingClientRect().top - cols.getBoundingClientRect().top < 4) continue;
        first.style.setProperty('break-before', 'column', 'important');
        if (overflow() || colOf(a) !== colOf(b)) { first.style.removeProperty('break-before'); continue; }
        moved = true; break;
      }
      if (!moved) break;
    }
  });
}
/* Box 사이에서 단이 갈라진 지문은 테두리 상자를 둘로 나눕니다. 하나로 두면 왼쪽 테두리가 단 맨 아래까지 빈 채로 늘어납니다. */
function _k2SplitPassages(cols) {
  if (!cols) return;
  const left = cols.getBoundingClientRect().left, half = cols.clientWidth / 2;
  const colOf = (r) => Math.floor((r.left - left + 2) / half);
  Array.from(cols.querySelectorAll('.exam-passage')).forEach(p => {
    const boxes = Array.from(p.children).filter(b => b.classList.contains('k2-box'));
    const at = boxes.findIndex((b, i) => {
      if (i === 0) return false;
      const prev = boxes[i - 1].getClientRects(), cur = b.getClientRects();
      return prev.length && cur.length && colOf(prev[prev.length - 1]) !== colOf(cur[0]);
    });
    if (at < 1) return;
    const rest = p.cloneNode(false);
    boxes.slice(at).forEach(b => rest.appendChild(b));
    boxes[at].style.removeProperty('break-before');
    rest.style.setProperty('break-before', 'column', 'important');
    rest.style.setProperty('margin-top', '0', 'important');
    p.after(rest);
    if (cols.scrollWidth > cols.clientWidth + 2) { // 닫는 테두리 자리가 모자라면 나누지 않고 원래대로
      Array.from(rest.children).forEach(b => p.appendChild(b));
      rest.remove();
      boxes[at].style.setProperty('break-before', 'column', 'important');
    }
  });
}
/* 잴 때 정해진 "오른쪽 단의 첫 조각"을 고정합니다. 실제 인쇄에서는 4mm 여유가 없어져 단 나뉘는 자리가 달라질 수 있기 때문입니다. */
function _k2PinColumn(cols) {
  if (!cols) return;
  const left = cols.getBoundingClientRect().left, half = cols.clientWidth / 2;
  const colOf = (r) => r ? Math.floor((r.left - left + 2) / half) : -1;
  const units = Array.from(cols.querySelectorAll(K2_UNIT_SEL)).filter(u => !u.parentElement.closest(K2_UNIT_SEL));
  for (let i = 1; i < units.length; i++) {
    const prev = units[i - 1].getClientRects(), cur = units[i].getClientRects();
    if (colOf(prev[prev.length - 1]) !== 0 || colOf(cur[0]) !== 1) continue;
    const box = units[i].closest('.exam-passage');
    if (!(box && box.style.getPropertyValue('break-before'))) units[i].style.setProperty('break-before', 'column', 'important');
    return;
  }
}
function k2PaginateExam(printZone, o) {
  let restoreMedia = null;
  // o.keepMedia: 쪽 미리보기 창(iframe)처럼 인쇄 모양을 계속 보여 줄 때 — 인쇄 흉내를 되돌리지 않습니다.
  const doc = (printZone && printZone.ownerDocument) || document;
  const keep = !!(o && o.keepMedia);
  try {
    const wrap = printZone && printZone.querySelector('.exam-body-wrap');
    if (!wrap) return;
    // 처음 그린 상태(문항 묶음 목록)를 보관해 두고, 매번 거기서 다시 나눕니다.
    if (!wrap._k2Pristine) {
      const cols0 = wrap.querySelector(':scope > .exam-columns');
      if (!cols0) return;
      wrap._k2Pristine = Array.from(cols0.children).map(b => b.cloneNode(true));
    }
    // 나누는 동안 묶음을 쪼개 옮기므로, 매번 보관본을 복사해서 씁니다.
    const blocks = wrap._k2Pristine.map(b => b.cloneNode(true));
    const spacer = wrap.querySelector('.wk-first-spacer');
    const sp = spacer ? (spacer.style.getPropertyValue('--sp') || '0mm') : '0mm';

    // 인쇄용 스타일을 잠깐 화면에 적용 (같은 동기 실행 안에서 지우므로 화면에는 보이지 않습니다)
    restoreMedia = _k2EmulatePrintMedia(doc);
    if (keep) restoreMedia = () => {};
    wrap.classList.add('k2-paged', 'k2-measuring');

    // 기존 쪽/단 비우기
    Array.from(wrap.querySelectorAll(':scope > .exam-page, :scope > .exam-columns')).forEach(n => n.remove());

    const pages = [];
    let page = null, cols = null;
    const newPage = () => {
      page = doc.createElement('div');
      page.className = 'exam-page' + (pages.length === 0 ? ' first' : '');
      if (pages.length === 0) page.style.setProperty('--sp', sp);
      cols = doc.createElement('div');
      cols.className = 'exam-columns';
      page.appendChild(cols);
      wrap.appendChild(page);
      pages.push(page);
    };
    const overflow = () => cols.scrollWidth > cols.clientWidth + 2;
    newPage();
    if (cols.clientWidth < 50) { // 화면에 그릴 수 없는 상태 → 쪽 나누기를 하지 않고 원래 흐름으로
      wrap.classList.remove('k2-paged', 'k2-measuring');
      pages.forEach(p => p.remove());
      const c = doc.createElement('div'); c.className = 'exam-columns';
      blocks.forEach(b => c.appendChild(b)); wrap.appendChild(c);
      restoreMedia();
      return;
    }
    // 한 단보다 긴 상자(긴 지문 등)는 '단 안에 통째로' 규칙을 풀어 줍니다. 안 그러면 크롬이 어디에도 못 놓습니다.
    {
      const colH = cols.clientHeight;
      const colW = (cols.clientWidth - 30) / 2; // 단 너비 (단 간격 8mm ≈ 30px)
      const probe = doc.createElement('div');
      probe.style.cssText = 'position:absolute;left:-9999px;top:0;width:' + colW + 'px;';
      wrap.appendChild(probe);
      blocks.forEach(b => {
        probe.appendChild(b);
        b.querySelectorAll('.exam-chunk').forEach(chunk => {
          let headH = 0;   // 바로 앞에 붙어 다니는 번호·제목 높이까지 더해서 봅니다
          Array.from(chunk.querySelectorAll(K2_UNIT_SEL)).filter(u => !u.parentElement.closest(K2_UNIT_SEL)).forEach(u => {
            if (u.matches('.exam-q-range-title, .exam-q-id, .exam-q-title-row')) { headH += u.offsetHeight + 10; return; }
            if (u.offsetHeight + headH > colH - 30) u.style.setProperty('break-inside', 'auto', 'important');
            headH = 0;
          });
        });
        probe.removeChild(b);
      });
      probe.remove();
    }
    const pageEmpty = () => cols.children.length === 0;
    const makeOversize = () => { page.classList.add('oversize'); newPage(); };

    blocks.forEach(block => {
      // 1) 묶음 통째로
      cols.appendChild(block);
      if (!overflow()) return;
      cols.removeChild(block);
      if (!pageEmpty()) {
        newPage();
        cols.appendChild(block);
        if (!overflow()) return;
        cols.removeChild(block);
      }
      // 2) 한 쪽보다 큰 묶음 → 문항(조각) 하나씩
      const parts = Array.from(block.children);
      let shell = null;
      const freshShell = () => { shell = block.cloneNode(false); cols.appendChild(shell); };
      freshShell();
      parts.forEach(part => {
        shell.appendChild(part);
        if (!overflow()) return;
        shell.removeChild(part);
        if (shell.children.length === 0 && cols.children.length === 1) {
          // 빈 쪽에도 안 들어가는 문항: 이 쪽만 크롬이 자연스럽게 나누게 둡니다.
          shell.appendChild(part);
          makeOversize(); freshShell();
          return;
        }
        if (shell.children.length === 0) cols.removeChild(shell);
        newPage(); freshShell();
        shell.appendChild(part);
        if (overflow()) { makeOversize(); freshShell(); }
      });
      if (shell && shell.children.length === 0 && shell.parentNode) shell.parentNode.removeChild(shell);
    });
    // 빈 마지막 쪽 정리
    while (pages.length > 1 && pages[pages.length - 1].querySelector('.exam-columns').children.length === 0) pages.pop().remove();

    // 4) 단 사이 다듬기: 발문(번호·제목)과 지문, 지문과 선택지가 서로 다른 단으로 갈라졌으면
    //    여유가 있을 때만 앞부분을 다음 단으로 넘겨서 같은 단에 모읍니다. 넘쳐 버리면 원래대로 둡니다.
    pages.forEach(pg => {
      if (pg.classList.contains('oversize')) return;
      const c = pg.querySelector(':scope > .exam-columns');
      // 안 들어가는 묶음을 넣었다 뺀 자리에 크롬이 예전 배치를 남겨 두는 일이 있어, 단 배치를 처음부터 다시 계산시킵니다.
      c.style.setProperty('display', 'none', 'important'); void c.offsetHeight; c.style.removeProperty('display'); void c.offsetHeight;
      _k2KeepTogether(c);
      _k2SplitPassages(c);
      _k2PinColumn(c);
    });

    wrap.classList.remove('k2-measuring');
    restoreMedia();
  } catch (e) {
    try { restoreMedia && restoreMedia(); } catch (e2) {}
    console.warn('쪽 나누기 실패, 기본 흐름으로 인쇄합니다.', e);
  }
}
// 인쇄 직전에 한 번 더 (이미지가 늦게 뜬 경우 등)
if (!window.__k2PaginateHooked) {
  window.__k2PaginateHooked = true;
  window.addEventListener('beforeprint', () => {
    const z = document.getElementById('printSection');
    if (z && z.querySelector('.exam-body-wrap')) k2PaginateExam(z);
  });
}

/* 정답지 출력용 렌더링 함수 추가 */
function renderAnswerSheetForPrint(qs, pageTitle, dateInput, studentName, qrQids, opts) {
  const printZone = document.getElementById('printSection');
  printZone.style.cssText = "display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:#fff; z-index:9999; overflow-y:auto;";
  printZone.innerHTML = '';

  // 해설 넣기: 이 브라우저에 기억 (정답표 아래에 문항별 해설을 2단으로)
  let withExpl = false;
  try { withExpl = localStorage.getItem('k2_ans_expl') === '1'; } catch (e) {}

  // [보조 함수] 인쇄용 정답 태그 변환
  const formatPrintAns = (ans) => {
    if (!ans) return '-';
    
    // [추가] 정답지에서도 색상 태그가 렌더링되도록 변환
    let processed = ans
        .replace(/<red>/gi, '<span class="txt-red">').replace(/<\/red>/gi, '</span>')
        .replace(/<blue>/gi, '<span class="txt-blue">').replace(/<\/blue>/gi, '</span>')
        .replace(/<green>/gi, '<span class="txt-green">').replace(/<\/green>/gi, '</span>')
        .replace(/<orange>/gi, '<span class="txt-orange">').replace(/<\/orange>/gi, '</span>');

    // || 구분자가 없는 단일 문장은 기호([]) 포함 그대로 출력
    if (!processed.includes('||')) return processed;
    
    // 서술형 (A) (B) 칸이 나뉜 경우에만 줄바꿈 처리
    const labels = ['(A)', '(B)', '(C)', '(D)', '(E)', '(F)', '(G)'];
    return processed.split('||').map((v, i) => `<div style="margin-top:3px;"><b>${labels[i]}</b> ${v.trim()}</div>`).join('');
  };

  const controlsHTML = `
    <div class="print-controls no-print" style="position: fixed; top: 0; left: 0; right: 0; background: #374151; color: white; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 10000; box-shadow: 0 2px 10px rgba(0,0,0,0.2);">
      <div style="font-size: 16px; font-weight: bold;">🖥️ 정답지 미리보기</div>
      <div style="display:flex; gap:10px;">
        <button id="btnBackToQuestions" style="background: #059669; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; white-space: nowrap;">📄 문제지 보기</button>
        <button id="btnAnsExpl" title="정답 아래에 문항별 해설을 함께 인쇄합니다" style="background: ${withExpl ? '#7c3aed' : '#4b5563'}; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; white-space: nowrap;">${withExpl ? '📑 정답만 보기' : '📝 해설도 넣기'}</button>
        <button onclick="window.print()" style="background: #0a7bb0; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; white-space: nowrap;">🖨️ 인쇄하기</button>
        <button onclick="closePrintPreview()" style="background: #dc2626; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; white-space: nowrap;">닫기</button>
      </div>
    </div>
    <div class="print-controls no-print" style="height: 60px;"></div>
  `;

  // 헤더 및 테이블 구조 (기존 유지하되 내용물 가공)
              let dateStr = dateInput ? dateInput : (new Date().getMonth() + 1) + '월 ' + new Date().getDate() + '일';
              
              // [글자 수 기반 폰트 크기 계산]
              const rawTitle = pageTitle ? pageTitle : '문제 제목';
              const titleLen = (rawTitle + " (정답지)").length;
              let titleFontSize = 18;
              if (titleLen > 85) titleFontSize = 10;
              else if (titleLen > 70) titleFontSize = 12;
              else if (titleLen > 60) titleFontSize = 14;
              else if (titleLen > 50) titleFontSize = 16;

              const headerHTML = `
                <div class="exam-header" style="display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 20px;">
                  <div style="flex: 1; margin-right: 15px; height: 50px; display: flex; align-items: flex-end;">
                    <div style="font-size: ${titleFontSize}px; font-weight: bold; text-align: left; line-height: 1.3; width: 100%; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                      ${sanitizeInlineHTML(rawTitle)} (정답지)
                    </div>
                  </div>
                  <div style="display: flex; flex-direction: column; justify-content: space-between; height: 50px; text-align: right; margin-right: 15px; font-size: 17px; font-weight: bold; line-height: 1.1;">
                    <div>${dateStr}</div>
                    <div>${studentName ? sanitizeInlineHTML(studentName) : '이름: _________'}</div>
                  </div>
                  <div style="font-size:0; height: 50px; width: 50px;"></div>
                </div>
              `;

              let bodyHTML = '<table style="width:100%; border-collapse: collapse; font-size:13px;"><tbody><tr>';
  
  qs.forEach((q, idx) => {
    if (idx > 0 && idx % 5 === 0) bodyHTML += '</tr><tr>'; // 정답이 길어질 수 있으므로 한 행에 4개로 조정 (기존 5개)
    
    const displayAns = formatPrintAns(String(q.answer || '').trim());
    
    bodyHTML += `<td style="padding: 18px 5px; border-bottom: 1px solid #eee; width: 20%; vertical-align: top; word-break: keep-all; overflow-wrap: break-word;">
              <div style="display: flex; align-items: flex-start;">
                <!-- 번호가 들어가는 곳: 25px 너비 고정 -->
                <span style="font-weight:bold; min-width:25px; color:#374151; font-size:13px;">${(q && q._printNum) ? q._printNum : idx + 1}.</span> 
                
                <!-- 정답이 들어가는 곳: 나머지 공간(flex:1)을 다 쓰면서 자동 줄바꿈 -->
                <span style="color:#dc2626; font-weight:bold; font-size:13px; line-height: 1.4; flex: 1;">${displayAns}</span>
              </div>
            </td>`;
  });

  bodyHTML += '</tr></tbody></table>';

  if (withExpl) {
    const isWeekly = !!(opts && opts.weekly);   // 주간평가지는 학부모가 보므로 출처를 숨깁니다
    bodyHTML += '<div class="ans-ex-title">해설</div><div class="ans-ex-cols">' + qs.map((q, idx) => {
      const num = (q && q._printNum) ? q._printNum : idx + 1;
      const ex = String((q && q.explanation) || '').trim();
      const id = !isWeekly && q && q.id ? `<span class="ans-ex-id">${escapeHTML(String(q.id))}</span>` : '';
      return `<div class="ans-ex-item"><div class="ans-ex-head"><b>${num}.</b> <span class="ans-ex-ans">${formatPrintAns(String((q && q.answer) || '').trim())}</span>${id}</div>
        <div class="ans-ex-body">${ex ? sanitizeInlineHTML(ex) : '<span style="color:#9ca3af;">해설 없음</span>'}</div></div>`;
    }).join('') + '</div>';
  }

              // [테이블 반복 기법 적용] 정답지도 표(Table)로 감싸고 1페이지 가림막 삽입
              const tableWrapperHTML = `
                <div style="position: relative; width: 100%; height: auto;">
                    <div class="first-page-cover"></div>
                    <table style="width: 100%; border-collapse: collapse; border: none; margin-bottom: 0;">
                        <thead>
                            <tr>
                                <td style="padding: 0; border: none; height: 12mm;">
                                    <div class="print-table-header no-print-img-bug">
                                        <span style="flex: 1; font-size: 10pt; font-weight: bold; color: #6b7280; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${sanitizeInlineHTML(rawTitle)} (정답지)</span>
                                    </div>
                                </td>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="padding: 0; border: none;">
                                    ${headerHTML}
                                    ${bodyHTML}
                                </td>
                            </tr>
                        </tbody>
                        <tfoot>
                            <tr>
                                <td style="padding: 0; border: none; height: 12mm;">
                                    <div class="print-table-footer no-print-img-bug">
                                        <img src="${siteQrSrc()}" style="height: 11mm !important; width: auto !important; max-height: 11mm !important; object-fit: contain; margin: 0 !important;" alt="QR">
                                        <img src="https://i.imgur.com/NVHBqH2.png" style="height: 11mm !important; width: auto !important; max-height: 11mm !important; object-fit: contain; margin: 0 !important;" alt="Logo">
                                    </div>
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
              `;
              printZone.innerHTML = controlsHTML + tableWrapperHTML;

              // [테이블 반복 기법 적용] 정답지용 CSS
              const ansPrintStyle = document.createElement('style');
              ansPrintStyle.innerHTML = `
                .ans-ex-title { margin: 22px 0 10px; padding-bottom: 4px; border-bottom: 2px solid #000; font-size: 15px; font-weight: bold; }
                .ans-ex-cols { column-count: 2; column-gap: 8mm; column-rule: 1px solid #e5e7eb; }
                .ans-ex-item { break-inside: avoid; page-break-inside: avoid; padding: 0 0 10px; margin-bottom: 10px; border-bottom: 1px dashed #d1d5db; font-size: 12px; line-height: 1.55; color: #111827; }
                .ans-ex-head { display: flex; align-items: baseline; gap: 6px; margin-bottom: 4px; }
                .ans-ex-ans { color: #dc2626; font-weight: bold; }
                .ans-ex-id { margin-left: auto; font-size: 10px; color: #9ca3af; }
                .ans-ex-body { word-break: keep-all; overflow-wrap: break-word; }
                .ans-ex-body img { max-width: 100%; height: auto; }
                .print-table-header {
                    display: flex; align-items: center; justify-content: center; height: 12mm; padding: 0 20mm; box-sizing: border-box; overflow: hidden; border-bottom: 1px solid #ccc;
                }
                .print-table-footer {
                    display: flex; justify-content: space-between; align-items: flex-end; height: 11mm; overflow: hidden;
                }
                @media print {
                  @page { margin: 10mm 15mm 10mm 15mm !important; }
                  /* 빈 페이지 방지용 높이/여백 강제 초기화 */
                  html, body { height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; display: block !important; }
                  #printSection { display: block !important; position: static !important; height: auto !important; min-height: 0 !important; overflow: visible !important; }
                  table { page-break-after: avoid !important; page-break-inside: auto !important; margin-bottom: 0 !important; border-spacing: 0 !important; width: 100% !important; }
                  tr { page-break-inside: avoid !important; page-break-after: auto !important; }
                  
                  /* 빈 페이지 버그 방지: height: max-content 강제 할당 제거 */
                  .exam-columns { margin-bottom: 0 !important; padding-bottom: 0 !important; break-inside: auto !important; display: block !important; }
                  .exam-q-block:last-child { margin-bottom: 0 !important; padding-bottom: 0 !important; border-bottom: none !important; }
                  
                  /* 테이블 내 헤더/푸터 스타일 */
                  .print-table-header {
                      display: flex !important; align-items: center !important; justify-content: center !important; height: 12mm !important; padding: 0 20mm !important; box-sizing: border-box !important; overflow: hidden !important; border-bottom: 1px solid #ccc !important;
                  }
                  .print-table-footer {
                      display: flex !important; justify-content: space-between !important; align-items: flex-end !important; height: 11mm !important; overflow: hidden !important;
                  }
                  
                  /* 1페이지 상단 테이블 헤더 가림막 */
                  .first-page-cover {
                      position: absolute; top: 0; left: 0; right: 0;
                      height: 13mm; background: white !important;
                      -webkit-print-color-adjust: exact; print-color-adjust: exact;
                      z-index: 110;
                  }

                  /* 1페이지 메인 헤더 */
                  .exam-header {
                      position: relative !important; background: transparent !important; z-index: 120 !important;
                      margin-top: -12mm !important; padding-top: 0 !important;
                      -webkit-print-color-adjust: exact; print-color-adjust: exact;
                  }
                  .no-print-img-bug img { max-height: 11mm !important; }
                }
              `;
              printZone.appendChild(ansPrintStyle);
              document.getElementById('btnBackToQuestions').onclick = () => renderQuestionsForPrint(qs, pageTitle, dateInput, studentName, qrQids, opts);
              document.getElementById('btnAnsExpl').onclick = () => {
                try { localStorage.setItem('k2_ans_expl', withExpl ? '' : '1'); } catch (e) {}
                renderAnswerSheetForPrint(qs, pageTitle, dateInput, studentName, qrQids, opts);
              };
}

/* 닫기 버튼용 함수 */
function closePrintPreview(){
  const printZone = document.getElementById('printSection');
  printZone.style.display = 'none';
  printZone.innerHTML = '';
}

// 혹시 모르니 window 객체에 등록
window.closePrintPreview = closePrintPreview;

/* ===================== [신규] 주간평가 리포트 로직 ===================== */
let chartRadarInst = null;
let chartLineInst = null;

function fitReportToOnePage() {
    const paper = document.getElementById('reportPaper');
    const inner = document.getElementById('rpInner');
    if (!paper || !inner) return;
    inner.style.transform = ''; inner.style.width = '';
    const cs = getComputedStyle(paper);
    const avail = paper.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const need = inner.scrollHeight;
    if (need <= avail) return;
    const k = Math.max(0.6, avail / need);
    inner.style.width = (100 / k) + '%';
    inner.style.transform = `scale(${k})`;
}

/* ---------- 이번 주 한눈에 보기 ----------
 * 이번 결과를 바로 앞 주간평가와 비교해 유형을 나눕니다. 한 유형은 한 줄에만 나옵니다.
 *  - 보완할 유형: 이번 정답률 50% 미만(지난번보다 올랐거나 내렸어도 여기에)
 *  - 오른·내린 유형: 이번 정답률 50% 이상이면서 지난 평가와 다른 것 / 모두 맞힌 유형: 오른 유형이 없을 때만 */
function reportFacts(labels, now, before) {
    const rate = s => (s && s.total ? s.correct / s.total : null);
    const up = [], full = [], weak = [], down = [];
    labels.forEach(t => {
        const a = rate(now[t]), b = rate(before[t]);
        if (a == null) return;
        if (a < 0.5) weak.push(t);
        else if (b != null && a < b) down.push(t);
        else if (b != null && a > b) up.push(t);
        if (a === 1) full.push(t);
    });
    const gap = t => rate(now[t]) - (rate(before[t]) || 0);
    up.sort((x, y) => gap(y) - gap(x));
    weak.sort((x, y) => rate(now[x]) - rate(now[y]) || now[y].total - now[x].total);
    const cut = (l, n) => ({ list: l.slice(0, n), more: l.length > n });
    return { up: cut(up, 5), full: cut(up.length ? [] : full, 5), down: cut(down, 5), weak: cut(weak, 5) };
}
function reportGlanceHtml(f) {
    const row = (g, cls, icon, name) => g.list.length ? `<div class="rp-gl ${cls}"><span class="rp-gl-k"><i>${icon}</i>${name}</span><span class="rp-gl-v">${escapeHTML(g.list.join(', ') + (g.more ? ' 등' : ''))}</span></div>` : '';
    return row(f.up, 'rp-gl-up', '▲', '오른 유형') + row(f.full, 'rp-gl-up', '●', '모두 맞힌 유형') + row(f.down, 'rp-gl-down', '▼', '내린 유형') + row(f.weak, 'rp-gl-weak', '!', '보완할 유형') +
        `<div class="rp-gl-note">${f.weak.list.length ? '보완할 유형은 다음 주 수업과 과제에서 집중적으로 다룹니다.' : '이번 평가에서 특별히 보완할 유형은 없습니다.'}</div>`;
}

function openWeeklyReport(assignmentId, isSharedMode = false) {
// 로딩 표시
    const loadEl = document.getElementById('loadingOverlay');
if(loadEl) { 
        loadEl.querySelector('.loading-text').innerHTML = '주간 평가 리포트를 생성 중입니다...';
        loadEl.classList.add('active');
}

    google.script.run.withSuccessHandler(res => {
        if(loadEl) loadEl.classList.remove('active');
        if(res.error) { showCustomAlert(res.error); return; }
        
        // 2. 상단 컨트롤 바 (공유 모드일 때는 버튼 숨김, 관리자일 때는 카톡 버튼 추가)
        let controlsHTML = '';
        if (isSharedMode) {
            controlsHTML = `
              <div class="print-controls no-print" style="position: fixed; top: 0; left: 0; right: 0; background: #374151; color: white; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 10000; box-shadow: 0 2px 10px rgba(0,0,0,0.2);">
                <div style="font-size: 16px; font-weight: bold;">📊 케이투학원 주간 평가 리포트</div>
              </div>
              <div class="print-controls no-print" style="height: 60px;"></div>
            `;
        } else {
            const btnStyle = "width: 88px; padding: 6px 0; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 12px; white-space: nowrap; flex-shrink: 0; text-align: center; box-sizing: border-box;";
            controlsHTML = `
              <div class="print-controls no-print" style="position: fixed; top: 0; left: 0; right: 0; background: #374151; color: white; padding: 10px 15px; display: flex; justify-content: space-between; align-items: center; z-index: 10000; box-shadow: 0 2px 10px rgba(0,0,0,0.2);">
                <div style="font-size: 16px; font-weight: bold;">🖥️ 리포트 미리보기</div>
                <div style="display:flex; gap:6px;">
                  <button onclick="shareKakao(${jsArgAttr(assignmentId)}, ${jsArgAttr(res.meta.name)}, ${jsArgAttr(res.meta.score)})" style="background: #FEE500; color: #000; ${btnStyle}">💬 카톡 공유</button>
                  <button onclick="downloadReportImage(${jsArgAttr(res.meta.title)}, ${jsArgAttr(res.meta.name)}, this)" style="background: #10b981; color: white; ${btnStyle}">🖼️ 이미지 저장</button>
                  <button onclick="window.print()" style="background: #0a7bb0; color: white; ${btnStyle}">🖨️ 인쇄</button>
                  <button onclick="closePrintPreview()" style="background: #dc2626; color: white; ${btnStyle}">닫기</button>
                </div>
              </div>
              <div class="print-controls no-print" style="height: 60px;"></div>
            `;
        }
        drawWeeklyReport(res, controlsHTML);

    }).withFailureHandler(err => {
        if(loadEl) loadEl.classList.remove('active');
        showCustomAlert('리포트 생성 실패: ' + err);
    }).getWeeklyReportData(assignmentId);
}

// 받은 자료(res)로 리포트 한 장을 화면(printSection)에 그립니다. 그래프까지 그려지면 끝나는 Promise를 돌려줍니다.
// 한 명씩 열 때(openWeeklyReport)와 여러 명 이미지 저장(saveWeeklyReportImages)이 함께 씁니다.
function drawWeeklyReport(res, controlsHTML) {
        const printZone = document.getElementById('printSection');
        printZone.style.cssText = "display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:#f3f4f6; z-index:9999; overflow-y:auto;";

// [추가] 과제 제목에서 'N월 N주차' 정보만 추출
        const weekMatch = String(res.meta.title).match(/\d+월\s*\d+주차/);

        // [신규] 과제 제목에서 'Lv.N' 정보 추출 및 난이도 UI 동적 생성
        const levelMatch = String(res.meta.title).match(/Lv\.(\d+)/i);
        const levelVal = levelMatch ? parseInt(levelMatch[1], 10) : 0;
        let levelUIHtml = '';
        
        if (levelVal > 0) {
            const safeLevel = Math.max(1, Math.min(15, levelVal));
            // 1~15단계를 0% ~ 100% 백분율로 매핑 (점 위치 계산)
            const percent = ((safeLevel - 1) / 14) * 100;
            
            // 5단계 명칭 매핑
            let stageName = '';
            if (safeLevel <= 3) stageName = 'Essential';
            else if (safeLevel <= 6) stageName = 'Intermediate';
            else if (safeLevel <= 9) stageName = 'Advanced';
            else if (safeLevel <= 12) stageName = 'Expert';
            else stageName = 'Mastery';
            
            levelUIHtml = `
              <div style="margin: 38px 0 26px 0;">
                  <div style="position: relative; width: 100%; height: 12px; border-radius: 6px; background: linear-gradient(to right, #1a8fc4, #10b981, #f59e0b, #ef4444); box-shadow: inset 0 1px 3px rgba(0,0,0,0.2);">
                      
                      <div style="position: absolute; left: ${percent}%; top: 50%; transform: translate(-50%, -50%); z-index: 10; display: flex; flex-direction: column; align-items: center;">
                          <div class="rp-dark" style="position: absolute; bottom: 18px; background: #111827; color: #fff; font-size: 13px; font-weight: bold; padding: 6px 10px; border-radius: 6px; white-space: nowrap; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">
                              목표 난이도: Lv.${safeLevel} (${stageName})
                              <div style="position: absolute; bottom: -5px; left: 50%; transform: translateX(-50%); width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 5px solid #111827;"></div>
                          </div>
                          <div style="width: 22px; height: 22px; background: #fff; border: 5px solid #111827; border-radius: 50%; box-sizing: border-box; box-shadow: 0 0 0 2px rgba(255,255,255,0.8);"></div>
                      </div>
                  </div>
                  <div style="position: relative; margin-top: 12px; height: 15px; font-size: 11px; font-weight: bold; color: #6b7280;">
                      <div style="position: absolute; left: 0%; transform: translateX(0%);">Essential</div>
                      <div style="position: absolute; left: 25%; transform: translateX(-50%);">Intermediate</div>
                      <div style="position: absolute; left: 50%; transform: translateX(-50%);">Advanced</div>
                      <div style="position: absolute; left: 75%; transform: translateX(-50%);">Expert</div>
                      <div style="position: absolute; left: 100%; transform: translateX(-100%);">Mastery</div>
                  </div>
              </div>
            `;
        }

        // [유형별 결과] 이번 시험에 실제로 나온 유형만 보여 줍니다(시험마다 유형 구성이 다르므로 고정 축을 쓰지 않습니다).
        // 굵은 색 막대 = 이번 평가, 가는 회색 막대 = 바로 앞 주간평가의 같은 유형. 지난 평가에 없던 유형은 이번 막대만 나옵니다.
        const prev = res.prev || null;
        let typeStats = res.typeStats;
        if (!typeStats) {
            typeStats = {};
            res.questions.forEach(q => { const t = q.type || '기타'; (typeStats[t] = typeStats[t] || { total: 0, correct: 0 }).total++; if (q.isCorrect) typeStats[t].correct++; });
        }
        const TYPE_ORDER = ['목적','심경','주장','함축','요지','주제','제목','도표','내용일치','실용문','어법','어휘','빈칸','무관','흐름','순서','삽입','요약','장문'];
        const typeRank = t => { if (/장문/.test(t)) return TYPE_ORDER.length - 1; const i = TYPE_ORDER.findIndex(k => String(t).indexOf(k) >= 0); return i < 0 ? 99 : i; };
        const typeLabels = Object.keys(typeStats).sort((a, b) => typeRank(a) - typeRank(b) || a.localeCompare(b));
        const pct = s => (s && s.total ? Math.round(s.correct / s.total * 100) : null);
        const barColor = v => v >= 80 ? '#10b981' : v >= 50 ? '#f59e0b' : '#ef4444';

        // 이번 주 성취도: 지난 점수 → 이번 점수 → 변화 세 칸. 첫 평가면 이번 점수만.
        const nowDay = String(res.meta.date || '').slice(5).replace('-', '/');
        const scoreCell = (k, v, cls) => `<div class="rp-cell ${cls || ''}"><div class="rp-cell-k">${k}</div><div class="rp-cell-v">${v}</div></div>`;
        let scoreCells = scoreCell(`이번 ${escapeHTML(nowDay)}`, `${res.meta.score}점`, 'rp-cell-now');
        if (prev) {
            const d = res.meta.score - prev.score;
            scoreCells = scoreCell(`지난 ${escapeHTML(prev.date)}`, `${prev.score}점`) + scoreCells +
                scoreCell('변화', d > 0 ? `▲ ${d}점` : d < 0 ? `▼ ${-d}점` : '같음', d > 0 ? 'rp-cell-up' : d < 0 ? 'rp-cell-down' : '');
        }

        const prevTypes = (prev && prev.typeStats) || {};
        const prevOf = t => (prevTypes[t] && prevTypes[t].total) ? prevTypes[t] : null;
        const typeBar = (s, cls, color) => `<span class="rp-line ${cls}"><span class="rp-bar"><b style="width:${Math.max(pct(s), 2)}%; background:${color};"></b></span><span class="rp-type-cnt"><b>${s.correct}</b>/${s.total}</span></span>`;
        const typeRowsHtml = typeLabels.map(t => {
            const s = typeStats[t], ps = prevOf(t);
            return `<div class="rp-type-row">
                <span class="rp-type-name">${escapeHTML(t)}</span>
                <span class="rp-lines">${typeBar(s, 'rp-now', barColor(pct(s)))}${ps ? typeBar(ps, 'rp-was', '#9ca3af') : ''}</span>
            </div>`;
        }).join('');
        const dayLv = (d, lv) => `${escapeHTML(d)}${lv ? ` Lv.${lv}` : ''}`;
        const typeLegendHtml = `<div class="rp-legend">
            <span><i style="background:#10b981;"></i><i style="background:#f59e0b;"></i><i style="background:#ef4444;"></i>이번 평가 ${dayLv(nowDay, levelVal)}</span>
            ${typeLabels.some(prevOf) ? `<span><i class="rp-was-key"></i>지난 평가 ${dayLv(prev.date, prev.level)}</span>` : ''}
            <span>숫자 = 맞은 개수/문항 수</span></div>`;

        const summaryHtml = reportGlanceHtml(reportFacts(typeLabels, typeStats, prevTypes));

        // 문항별 결과: 좌우 두 칸으로 나눠 한 장에 들어가게 합니다.
        const qRow = q => `<tr class="${q.isCorrect ? '' : 'rp-wrong'}">
            <td>${q.no}</td><td style="text-align:left; padding-left:8px;">${escapeHTML(q.type)}</td><td>${escapeHTML(String(q.difficulty))}</td>
            <td>${q.isCorrect ? '<span class="rp-o">O</span>' : '<span class="rp-x">X</span>'}</td></tr>`;
        const half = Math.ceil(res.questions.length / 2);
        const qTable = list => `<table class="rp-qtable"><thead><tr><th style="width:14%;">번호</th><th>유형</th><th style="width:18%;">난이도</th><th style="width:16%;">결과</th></tr></thead><tbody>${list.map(qRow).join('')}</tbody></table>`;

        // 4. 리포트 본문 HTML 구성 (A4 한 장)
        const reportHTML = `
          <style>
             #reportPaper { font-family: 'Noto Sans KR', 'Malgun Gothic', sans-serif; }
             #reportPaper .rp-sec { font-size:15px; font-weight:800; color:#003755; margin:0 0 8px; display:flex; align-items:baseline; gap:8px; }
             #reportPaper .rp-sec:before { content:''; display:inline-block; width:4px; height:14px; background:#003755; border-radius:2px; transform:translateY(2px); }
             #reportPaper .rp-score { background:#f1f5f9; border-radius:10px; padding:12px 20px; display:flex; justify-content:space-between; align-items:center; margin-bottom:18px; }
             #reportPaper .rp-cells { display:flex; gap:8px; }
             #reportPaper .rp-cell { background:#fff; border:1px solid #dbe3ec; border-radius:8px; padding:6px 10px; min-width:98px; box-sizing:border-box; text-align:center; white-space:nowrap; }
             #reportPaper .rp-cell-k { font-size:12px; color:#4b5563; }
             #reportPaper .rp-cell-v { font-size:20px; line-height:32px; font-weight:700; color:#4b5563; }
             #reportPaper .rp-cell-now { border:2px solid #0a7bb0; padding:5px 9px; }
             #reportPaper .rp-cell-now .rp-cell-v { font-size:27px; font-weight:900; color:#0a7bb0; }
             #reportPaper .rp-cell-up .rp-cell-v { color:#047857; }
             #reportPaper .rp-cell-down .rp-cell-v { color:#b91c1c; }
             #reportPaper .rp-types { display:grid; grid-template-columns:1fr 1fr; gap:6px 28px; }
             #reportPaper .rp-type-row { display:flex; align-items:center; gap:8px; font-size:12.5px; min-height:30px; }
             #reportPaper .rp-lines { flex:1; min-width:0; }
             #reportPaper .rp-line { display:flex; align-items:center; gap:8px; }
             #reportPaper .rp-was { font-size:10.5px; line-height:13px; }
             #reportPaper .rp-now { line-height:16px; }
             #reportPaper .rp-was .rp-bar { height:6px; }
             #reportPaper .rp-was .rp-type-cnt b { color:#6b7280; font-weight:600; }
             #reportPaper .rp-type-name { width:74px; flex-shrink:0; font-weight:700; color:#111827; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
             #reportPaper .rp-bar { flex:1; height:10px; background:#e5e7eb; border-radius:5px; position:relative; overflow:visible; }
             #reportPaper .rp-bar > b { display:block; height:100%; border-radius:5px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
             #reportPaper .rp-type-cnt { width:34px; text-align:right; color:#6b7280; flex-shrink:0; }
             #reportPaper .rp-type-cnt b { color:#111827; }
             #reportPaper .rp-legend { font-size:11px; color:#4b5563; margin-bottom:8px; display:flex; flex-wrap:wrap; gap:2px 18px; }
             #reportPaper .rp-legend i { display:inline-block; width:16px; height:8px; border-radius:4px; margin-right:4px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
             #reportPaper .rp-legend i.rp-was-key { height:6px; background:#9ca3af; }
             #reportPaper .rp-box { border:1px solid #e5e7eb; border-radius:10px; padding:12px 14px; box-sizing:border-box; }
             #reportPaper .rp-gl { display:flex; gap:8px; padding:8px 0; border-bottom:1px solid #eef2f6; font-size:13px; line-height:1.5; word-break:keep-all; }
             #reportPaper .rp-gl-k { width:104px; flex-shrink:0; font-weight:800; white-space:nowrap; }
             #reportPaper .rp-gl-k i { display:inline-block; width:16px; font-style:normal; }
             #reportPaper .rp-gl-v { flex:1; min-width:0; font-weight:600; color:#111827; }
             #reportPaper .rp-gl-up .rp-gl-k { color:#047857; }
             #reportPaper .rp-gl-down .rp-gl-k { color:#92400e; }
             #reportPaper .rp-gl-weak .rp-gl-k { color:#b91c1c; }
             #reportPaper .rp-gl-note { font-size:11.5px; line-height:1.5; color:#4b5563; margin-top:10px; word-break:keep-all; }
             #reportPaper .rp-qtable { width:100%; border-collapse:collapse; font-size:12px; text-align:center; }
             #reportPaper .rp-qtable thead tr { background:#f1f5f9; border-top:2px solid #003755; border-bottom:1px solid #003755; height:26px; }
             #reportPaper .rp-qtable tbody tr { border-bottom:1px solid #eee; height:22px; }
             #reportPaper .rp-qtable tr.rp-wrong { background:#fef2f2; }
             #reportPaper .rp-o { color:#059669; font-weight:900; }
             #reportPaper .rp-x { color:#dc2626; font-weight:900; }
             @media print {
                 @page { size: A4; margin: 10mm; }
                 body, html { margin: 0; padding: 0; }
                 #printSection { overflow: hidden !important; }
                 #reportPaper { margin: 0 !important; box-shadow: none !important; width: 190mm !important; height: 277mm !important; padding: 0 !important; overflow: hidden !important; page-break-after: avoid; page-break-inside: avoid; }
                 /* print.css가 모든 글자를 검정으로 바꾸므로 어두운 바탕 위 글자는 흰색으로 되돌립니다 */
                 #printSection #reportPaper .rp-head-band, #printSection #reportPaper .rp-head-band *,
                 #printSection #reportPaper .rp-dark, #printSection #reportPaper .rp-dark * { color: #fff !important; }
                 #printSection #reportPaper * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                 #printSection #reportPaper .rp-o { color: #059669 !important; }
                 #printSection #reportPaper .rp-x { color: #dc2626 !important; }
             }
          </style>
          <div id="reportPaper" style="background:#fff; width:210mm; height:297mm; padding:10mm; margin:20px auto; box-shadow:0 0 20px rgba(0,0,0,0.2); position:relative; box-sizing:border-box; color:#111827; overflow:hidden;">
            <div id="rpInner" style="transform-origin:top left;">

              <div class="rp-head-band" style="background:#003755; border-radius:10px; padding:14px 20px; display:flex; justify-content:space-between; align-items:center; color:#fff;">
                  <div>
                      <div style="font-size:11px; font-weight:700; letter-spacing:3px; opacity:.8;">K2 WEEKLY REPORT</div>
                      <div style="font-size:25px; font-weight:900; letter-spacing:-1px; margin-top:2px;">주간 평가 리포트${weekMatch ? ` <span style="font-size:17px; font-weight:700; opacity:.85;">${escapeHTML(weekMatch[0])}</span>` : ''}</div>
                  </div>
                  <div style="text-align:right;">
                      <div style="font-size:11px; opacity:.8;">${escapeHTML(res.meta.date || '')}</div>
                      <div style="font-size:25px; font-weight:900;">${escapeHTML(res.meta.name)}</div>
                  </div>
              </div>

              ${levelUIHtml || '<div style="height:18px;"></div>'}

              <div class="rp-score">
                  <div>
                      <div style="font-size:17px; font-weight:800; color:#003755;">이번 주 성취도</div>
                      <div style="font-size:13px; color:#4b5563; margin-top:3px;">${res.meta.totalCount}문항 중 <strong style="color:#111827;">${res.meta.correctCount}문항</strong> 정답</div>
                  </div>
                  <div class="rp-cells">${scoreCells}</div>
              </div>

              <div style="margin-bottom:18px;">
                  <div class="rp-sec">유형별 결과</div>
                  <div class="rp-box">
                      ${typeLegendHtml}
                      <div class="rp-types">${typeRowsHtml}</div>
                  </div>
              </div>

              <div style="display:flex; gap:16px; margin-bottom:18px; align-items:stretch;">
                  <div class="rp-box" style="width:55%;">
                      <div class="rp-sec" style="margin-bottom:4px;">최근 성적 변화</div>
                      <div style="height:170px; position:relative;"><canvas id="chartLine"></canvas></div>
                  </div>
                  <div class="rp-box" style="width:45%;">
                      <div class="rp-sec">이번 주 한눈에 보기</div>
                      ${summaryHtml}
                  </div>
              </div>

              <div>
                  <div class="rp-sec">문항별 결과</div>
                  <div style="display:flex; gap:16px; align-items:flex-start;">
                      <div style="flex:1;">${qTable(res.questions.slice(0, half))}</div>
                      <div style="flex:1;">${qTable(res.questions.slice(half))}</div>
                  </div>
              </div>
            </div>
          </div>
        `;

        // 5. 생성한 HTML을 화면(printSection)에 투입
        printZone.innerHTML = controlsHTML + reportHTML;

        // 6. 최근 성적 변화 그래프
        if(chartRadarInst) { chartRadarInst.destroy(); chartRadarInst = null; }
        if(chartLineInst) chartLineInst.destroy();
        // 차트 라이브러리는 리포트를 처음 열 때 받습니다(k2NeedLib).
        const chartReady = k2NeedLib('chart').then(() => {
        // 점마다 바로 위에 점수를 적습니다(이미지로 받아도 바로 읽히게). 이번 점수는 더 크게. 100점도 잘리지 않게 위쪽 여백(layout.padding)을 둡니다.
        const last = res.trend.length - 1;
        const scoreText = { id: 'k2ScoreText', afterDatasetsDraw(chart) {
            const c = chart.ctx;
            c.save();
            c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#fff';
            chart.getDatasetMeta(0).data.forEach((pt, i) => {
                const v = res.trend[i].score;
                if (v == null) return;
                c.font = `${i === last ? '800 17px' : '700 13px'} 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
                c.fillStyle = i === last ? '#0a7bb0' : '#003755';
                const y = pt.y - (i === last ? 8 : 6);
                c.strokeText(v + '점', pt.x, y); c.fillText(v + '점', pt.x, y);
            });
            c.restore();
        } };
        const ctxLine = document.getElementById('chartLine').getContext('2d');
        chartLineInst = new Chart(ctxLine, {
            type: 'line',
            plugins: [scoreText],
            data: {
                labels: res.trend.map(t => t.label),
                datasets: [{
                    label: '점수',
                    data: res.trend.map(t => t.score),
                    borderColor: '#003755', backgroundColor: '#003755', borderWidth: 2, tension: 0.1, clip: 10,
                    pointRadius: res.trend.map((t, i) => i === last ? 6 : 4),
                    pointBackgroundColor: res.trend.map((t, i) => i === last ? '#0a7bb0' : '#003755')
                }]
            },
            options: { animation: false, responsive: true, maintainAspectRatio: false, layout: { padding: { top: 26 } }, scales: { y: { beginAtZero: true, max: 100, ticks: { stepSize: 50 }, grid: { borderDash: [2, 2] } }, x: { offset: true, grid: { display: false } } }, plugins: { legend: { display: false } } }
        });
        }).catch(() => {});

        // 7. 한 장 맞춤: 유형·문항이 많아 A4(여백 제외 277mm)를 넘으면 내용 전체를 비율대로 줄입니다.
        fitReportToOnePage();
        return chartReady;
}


// [추가] 카카오톡 공유 API 실행 함수
function shareKakao(assignmentId, studentName, score) {
    const KAKAO_KEY = '여기에_발급받을_자바스크립트_키를_넣으세요'; // 추후 변경 필요
    
    if (KAKAO_KEY === '여기에_발급받을_자바스크립트_키를_넣으세요') {
        showCustomAlert('카카오 API 키가 아직 설정되지 않았습니다.\n코드를 수정한 뒤 다시 시도해 주십시오.');
        return;
    }

    k2NeedLib('kakao').then(() => {
    if (!Kakao.isInitialized()) {
        Kakao.init(KAKAO_KEY);
    }

    google.script.url.getLocation(function(location) {
        // 현재 배포된 웹앱 주소에서 파라미터 부분을 제외한 순수 Base URL 추출
        const baseUrl = location.href.split('?')[0]; 
        const shareUrl = baseUrl + '?report=' + assignmentId;

        Kakao.Share.sendDefault({
          objectType: 'feed',
          content: {
            title: '케이투학원 주간 평가 리포트',
            description: studentName + ' 학생의 이번 주 평가 결과가 도착했습니다. (점수: ' + score + '점)',
            imageUrl: 'https://i.imgur.com/aXAiKUV.jpeg', // 현재 난이도 가이드용 이미지를 임시 썸네일로 사용
            link: {
              mobileWebUrl: shareUrl,
              webUrl: shareUrl,
            },
          },
          buttons: [
            {
              title: '결과 리포트 확인하기',
              link: {
                mobileWebUrl: shareUrl,
                webUrl: shareUrl,
              },
            },
          ],
        });
    });
    }).catch(() => showCustomAlert('카카오 공유 기능을 불러오지 못했습니다.'));
}

// 지금 그려진 리포트를 그림(canvas)으로. 리포트와 상관없는 화면 요소는 빼고 그려 빠르게 합니다.
function reportCanvas() {
    const target = document.getElementById('reportPaper');
    return k2NeedLib('html2canvas').then(() => html2canvas(target, { scale: 2, useCORS: true, backgroundColor: '#ffffff',
        ignoreElements: el => el.parentNode === document.body && !el.contains(target) && !/^(STYLE|LINK)$/.test(el.tagName) }));
}
function reportFileName(title, studentName) {
    const m = String(title).match(/(\d+)주차/), t = new Date(), p = n => String(n).padStart(2, '0');
    const day = String(t.getFullYear()).slice(-2) + p(t.getMonth() + 1) + p(t.getDate());
    return `${m ? m[1] + '주차' : ''}주간평가리포트_${String(studentName).replace(/[\\/:*?"<>|]/g, ' ').trim()}(${day}).png`;
}

/* ---------- 여러 학생 리포트 이미지 한꺼번에 저장 (배부기록 → 주간평가) ----------
 * list: [{ id: 과제ID, name: 학생 이름 }]. 한 명씩 화면에 그려 PNG로 저장합니다(학생마다 파일 하나).
 * 자료는 앞으로 볼 2명 것까지 미리 받습니다. 실패한 학생은 끝난 뒤 그 학생들만 다시 받을 수 있습니다. */
let WR_BATCH = null;   // { stop } 저장 중일 때만
async function saveWeeklyReportImages(list) {
    if (WR_BATCH || !list.length) return;
    const job = WR_BATCH = { stop: false }, user = CURRENT_USER;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const bar = document.createElement('div');
    bar.id = 'wrBatchBar';
    bar.className = 'no-print';
    bar.style.cssText = 'position:fixed; top:0; left:0; right:0; z-index:10001; background:#374151; color:#fff; padding:10px 15px; display:flex; justify-content:space-between; align-items:center; gap:12px; box-shadow:0 2px 10px rgba(0,0,0,.2);';
    bar.innerHTML = '<div style="font-size:15px; font-weight:bold;" aria-live="polite"></div><button type="button" style="width:88px; margin:0; padding:6px 0; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px; background:#dc2626; color:#fff;">중지</button>';
    const say = t => { bar.firstChild.textContent = t; };
    bar.lastChild.onclick = () => { job.stop = true; bar.lastChild.disabled = true; bar.lastChild.textContent = '중지하는 중'; };
    document.body.appendChild(bar);
    const zone = document.getElementById('printSection');
    zone.innerHTML = '';
    zone.style.cssText = 'display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:#f3f4f6; z-index:9999; overflow-y:auto;';

    const got = [];   // 순번 → Promise({ res } | { err })
    const load = i => {
        if (i >= list.length || got[i]) return got[i];
        return got[i] = Promise.race([gsCall('getWeeklyReportData', [list[i].id]), wait(120000).then(() => { throw new Error('응답이 너무 늦음'); })])
            .then(res => (res && res.success ? { res } : { err: (res && res.error) || '자료 없음' }), e => ({ err: String(e && e.message || e) }));
    };
    const failed = [], used = new Set();
    let saved = 0, fatal = '';
    try {
        say('리포트 이미지 저장 준비 중...');
        await Promise.all([k2NeedLib('chart'), k2NeedLib('html2canvas')]);
        for (let i = 0; i < list.length && !job.stop; i++) {
            say(`리포트 이미지 저장 중 ${i + 1}/${list.length} · ${list[i].name}`);
            load(i); load(i + 1); load(i + 2);
            const r = await load(i);
            if (CURRENT_USER !== user) { fatal = 'logout'; break; }
            if (job.stop) break;
            if (r.err) { failed.push(Object.assign({ why: r.err }, list[i])); continue; }
            try {
                await drawWeeklyReport(r.res, '<div style="height:60px;"></div>');
                if (!chartLineInst || chartLineInst.canvas !== document.getElementById('chartLine')) throw new Error('그래프를 그리지 못함');
                if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, wait(3000)]);
                await wait(60);
                const canvas = await reportCanvas();
                const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
                if (!blob) throw new Error('이미지를 만들지 못함');
                let name = reportFileName(r.res.meta.title, r.res.meta.name);
                for (let k = 2; used.has(name); k++) name = reportFileName(r.res.meta.title, r.res.meta.name + '_' + k);   // 이름이 같은 학생
                used.add(name);
                const a = document.createElement('a'), url = URL.createObjectURL(blob);
                a.download = name; a.href = url; a.click();
                setTimeout(() => URL.revokeObjectURL(url), 60000);
                saved++;
                await wait(350);   // 너무 빨리 이어서 받으면 브라우저가 파일을 빠뜨립니다
            } catch (e) { failed.push(Object.assign({ why: String(e && e.message || e) }, list[i])); }
        }
    } catch (e) { fatal = '필요한 파일을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주십시오.'; }
    WR_BATCH = null;
    bar.remove();
    closePrintPreview();
    if (fatal === 'logout') return;
    if (fatal) { showCustomAlert(fatal); return; }
    const done = `리포트 이미지 <b>${saved}개</b>를 저장했습니다.` + (saved > 1 ? '<br><span style="font-size:13px; color:#64748b;">다운로드 폴더에 파일이 모자라면 주소창 오른쪽에서 "여러 파일 다운로드"를 허용한 뒤 다시 저장해 주십시오.</span>' : '');
    if (failed.length) {
        showCustomConfirm(`${done}<br><br><b>${failed.length}명은 실패했습니다.</b> 이 학생들만 다시 저장할까요?<br><span style="font-size:13px;">` +
            failed.map(x => `${escapeHTML(x.name)} (${escapeHTML(x.why)})`).join('<br>') + '</span>', () => saveWeeklyReportImages(failed.map(x => ({ id: x.id, name: x.name }))));
    } else showCustomAlert((job.stop && saved < list.length ? '중지했습니다. ' : '') + done);
}

function downloadReportImage(title, studentName, btnEl) {
    const target = document.getElementById('reportPaper');
    if (!target) return;

    const btn = btnEl || (window.event && window.event.currentTarget);
    if (!btn) return;
    const originalText = btn.innerHTML;
    btn.innerHTML = '⏳ 처리 중...';
    btn.disabled = true;

    const fileName = reportFileName(title, studentName);

    reportCanvas().then(canvas => {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = canvas.toDataURL('image/png');
        link.click();
        
        btn.innerHTML = originalText;
        btn.disabled = false;
    }).catch(err => {
        showCustomAlert('이미지 렌더링 중 오류가 발생했습니다.');
        btn.innerHTML = originalText;
        btn.disabled = false;
    });
}

/* ===================== 출제 전 쪽 미리보기 (아직 배부 전) =====================
 * [출제]를 누르면 과제를 바로 만들지 않고 이 화면을 먼저 띄웁니다.
 *  - 왼쪽: 실제 인쇄 모양(2단·쪽 나누기)을 iframe 안에 그립니다. 인쇄 흉내(_k2EmulatePrintMedia)를 그 창에만 켜 둡니다.
 *  - 오른쪽: 쪽별 문항 목록. 끌어서 / ▲▼로 순서를 바꾸면 쪽을 다시 나눕니다. 지문 세트는 한 덩어리로 움직입니다.
 *  - 빈 단(다음 묶음이 남은 자리에 안 들어가 쪽 끝이 비는 곳)을 노란 빗금으로 표시하고,
 *    🪄 빈칸 채우기는 뒤쪽의 짧은 단독 문항을 그 자리로 당겨 옵니다(실제로 다시 나눠 보고 줄어들 때만 적용).
 *  - [배부하고 인쇄]를 누르면 그때 보이는 순서로 h.onConfirm(qids, done)을 부릅니다. 번호·OMR은 이 순서를 따릅니다.
 *  - 주간평가(info.weekly)는 주간평가 시험지 모양으로 쪽을 나누고, 빈칸 채우기는 버튼을 눌렀을 때만 합니다(섞기를 골라도 자동으로 안 함).
 *  - '유형별'은 모의고사 유형 순서(admin-maker.js mkCompareType)를 따릅니다.
 * info: { title, name, rule: 'mix' | 'cart', weekly }  h: { onConfirm(qids, done(err)), onCancel() } */
function k2PlanPreview(qs, info, h) {
  info = info || {}; h = h || {};
  const zone = document.getElementById('printSection');
  zone.style.cssText = 'display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:#e5e7eb; z-index:9999; overflow:hidden;';
  const esc = (s) => escapeHTML(s == null ? '' : String(s));
  // 묶음(지문 세트) 단위로 나눔 — 인쇄 화면과 같은 규칙(groupHash)
  const groups = [], gi = new Map();
  qs.forEach((q, i) => {
    const k = q.groupHash ? 'G:' + q.groupHash : 'Q:' + (q.qid || i);
    if (!gi.has(k)) { gi.set(k, groups.length); groups.push({ key: k, qs: [] }); }
    groups[gi.get(k)].qs.push(q);
  });
  const S = { groups, pulled: new Set(), first: {}, pages: [], gh: {}, busy: false, seq: 0, sel: null, zoom: 1 };
  const total = qs.length;
  const weekly = !!info.weekly;

  zone.innerHTML = `
  <style>
    #printSection .pp-bar { display:flex; align-items:center; gap:10px; height:54px; padding:0 18px; background:#374151; color:#fff; font-family:'Malgun Gothic',sans-serif; box-sizing:border-box; }
    #printSection .pp-h { font-size:16px; white-space:nowrap; }
    #printSection .pp-pill { background:#fbbf24; color:#78350f; font-size:11.5px; font-weight:700; padding:2px 8px; border-radius:99px; white-space:nowrap; }
    #printSection .pp-sub { font-size:12.5px; color:#cbd5e1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
    #printSection .pp-sp { flex:1; }
    #printSection .pp-lb { font-size:12.5px; color:#cbd5e1; white-space:nowrap; }
    #printSection .pp-lb select { font-family:inherit; font-size:13px; padding:5px 6px; border-radius:6px; border:0; margin-left:4px; width:auto; height:auto; }
    #printSection .pp-b { border:0; border-radius:6px; padding:8px 14px; font-weight:700; font-size:13.5px; color:#fff; white-space:nowrap; cursor:pointer; width:auto; height:auto; margin:0; }
    #printSection .pp-b:disabled { opacity:.55; cursor:wait; }
    #printSection .pp-b.magic { background:#7c3aed; } #printSection .pp-b.blue { background:#0a7bb0; } #printSection .pp-b.red { background:#dc2626; }
    #printSection .pp-main { display:grid; grid-template-columns:minmax(0,1fr) 340px; height:calc(100% - 54px); }
    #printSection .pp-pv { position:relative; min-width:0; }
    #printSection .pp-pv iframe { width:100%; height:100%; border:0; display:block; background:#e5e7eb; }
    #printSection .pp-wait { position:absolute; top:12px; left:50%; transform:translateX(-50%); background:#1f2937; color:#fff; font-size:13px; padding:7px 14px; border-radius:8px; display:none; font-family:'Malgun Gothic',sans-serif; }
    #printSection .pp-pv.busy .pp-wait { display:block; }
    #printSection .pp-side { background:#fff; border-left:1px solid #d1d5db; display:flex; flex-direction:column; min-height:0; font-family:'Malgun Gothic',sans-serif; color:#1f2937; }
    #printSection .pp-sh { padding:12px 14px 10px; border-bottom:1px solid #e5e7eb; font-size:14.5px; }
    #printSection .pp-sh span { font-size:11.5px; color:#64748b; }
    #printSection .pp-sum { font-size:12px; color:#64748b; margin-top:3px; }
    #printSection .pp-sum .warn { color:#b45309; font-weight:700; } #printSection .pp-sum .ok { color:#047857; font-weight:700; }
    #printSection .pp-list { flex:1; overflow:auto; padding:4px 10px 14px; }
    #printSection .pp-ph { display:flex; align-items:center; gap:6px; margin:12px 2px 5px; font-size:11.5px; font-weight:700; color:#475569; }
    #printSection .pp-ph::after { content:''; flex:1; border-top:1px solid #e5e7eb; }
    #printSection .pp-row { display:flex; align-items:center; gap:7px; padding:7px 8px; margin:3px 0; border:1px solid #e5e7eb; border-radius:8px; background:#fff; font-size:12.5px; cursor:grab; user-select:none; }
    #printSection .pp-row:hover, #printSection .pp-row.hl { border-color:#0a7bb0; background:#f0f9ff; }
    #printSection .pp-row.drag { opacity:.4; }
    #printSection .pp-row.pulled { border-color:#c4b5fd; background:#f5f3ff; }
    #printSection .pp-row.set { flex-wrap:wrap; background:#f8fbfd; border-color:#bcd6e4; }
    #printSection .pp-hdl { color:#94a3b8; letter-spacing:-2px; }
    #printSection .pp-no { min-width:38px; font-weight:800; color:#005c82; }
    #printSection .pp-mid { flex:1; min-width:0; }
    #printSection .pp-ty { font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    #printSection .pp-src { font-size:10.5px; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    #printSection .pp-lv { font-size:10.5px; color:#64748b; white-space:nowrap; }
    #printSection .pp-tag { font-size:10px; background:#ede9fe; color:#5b21b6; border-radius:99px; padding:1px 6px; font-weight:700; white-space:nowrap; }
    #printSection .pp-ud { display:flex; flex-direction:column; gap:1px; }
    #printSection .pp-ud button { border:0; background:#f1f5f9; color:#475569; font-size:9px; line-height:1; padding:2px 5px; border-radius:3px; cursor:pointer; width:auto; height:auto; margin:0; min-width:0; }
    #printSection .pp-subs { flex-basis:100%; margin:3px 0 0 52px; font-size:11px; color:#64748b; line-height:1.5; }
    #printSection .pp-line { height:3px; background:#0a7bb0; border-radius:2px; margin:-1px 0; }
    #printSection .pp-bw { margin:4px 0 2px; padding:7px 9px; border-radius:8px; background:#fffbeb; border:1px dashed #f59e0b; font-size:11.5px; color:#92400e; line-height:1.5; }
    #printSection .pp-bw button { display:block; margin-top:5px; border:0; background:#7c3aed; color:#fff; border-radius:5px; padding:4px 9px; font-size:11px; font-weight:700; cursor:pointer; width:auto; height:auto; }
    #printSection .pp-sf { border-top:1px solid #e5e7eb; padding:10px 14px; font-size:11.5px; color:#64748b; line-height:1.6; background:#f8fafc; }
    #printSection .pp-toast { position:absolute; left:50%; bottom:22px; transform:translateX(-50%); background:#1f2937; color:#fff; padding:9px 16px; border-radius:8px; font-size:13px; opacity:0; transition:opacity .2s; pointer-events:none; font-family:'Malgun Gothic',sans-serif; z-index:5; }
    #printSection .pp-toast.on { opacity:1; }
  </style>
  <div class="pp-bar">
    <b class="pp-h">📄 쪽 미리보기${weekly ? ' · 주간평가' : ''}</b><span class="pp-pill">아직 배부 전</span>
    <span class="pp-sub">${esc(String(info.name || ''))} · ${esc(String(info.title || '').replace(/<[^>]*>/g, ''))} · ${total}문항</span>
    <span class="pp-sp"></span>
    <label class="pp-lb">순서<select data-pp="rule">
      <option value="">지금 순서</option><option value="mix">섞기 (지문 세트 단위)</option><option value="number">번호순</option><option value="type">유형별 (모의고사 순서)</option><option value="diff">쉬운 것부터</option>
    </select></label>
    <button type="button" class="pp-b magic" data-pp="fill">🪄 빈칸 채우기</button>
    <button type="button" class="pp-b blue" data-pp="go">✅ 배부하고 인쇄</button>
    <button type="button" class="pp-b red" data-pp="close">닫기</button>
  </div>
  <div class="pp-main">
    <div class="pp-pv"><iframe title="쪽 미리보기"></iframe><div class="pp-wait">쪽을 나누는 중…</div><div class="pp-toast"></div></div>
    <div class="pp-side">
      <div class="pp-sh"><b>문항 순서</b> <span>끌어서 옮기기 · ▲▼</span><div class="pp-sum"></div></div>
      <div class="pp-list"></div>
      <div class="pp-sf">번호는 <b>[배부하고 인쇄]</b>를 누를 때 이 순서로 정해지고, 학생 OMR도 같은 번호가 됩니다.<br>[닫기]를 누르면 배부하지 않고 ${weekly ? '주간평가 화면' : '바구니'}로 돌아갑니다.</div>
    </div>
  </div>`;
  const $q = (s) => zone.querySelector(s);
  const frame = $q('.pp-pv iframe'), pv = $q('.pp-pv'), list = $q('.pp-list');
  // 사이트의 스타일(글꼴 포함)을 모두 그대로 넣어야 실제 인쇄와 같은 높이로 쪽이 나뉩니다.
  const headCss = () => Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .filter(el => !zone.contains(el)).map(el => el.tagName === 'LINK' ? '<link rel="stylesheet" href="' + esc(el.href) + '">' : el.outerHTML).join('');
  const PV_CSS = `
    html, body { margin:0 !important; background:#e5e7eb !important; }
    #printSection { position:static !important; display:block !important; background:transparent !important; }
    #printSection .print-running-header, #printSection .print-running-footer { display:none !important; }
    #printSection .k2-mode { position:relative !important; }
    #printSection .exam-body-wrap.k2-paged { display:flex !important; flex-wrap:wrap; gap:24mm 22mm; padding:14mm !important; align-items:flex-start; width:auto !important; box-sizing:border-box !important; }
    #printSection .exam-header { top:14mm !important; left:14mm !important; right:auto !important; width:190mm !important; }
    #printSection .exam-page { flex:none; background:#fff; box-shadow:0 0 0 10mm #fff, 0 0 0 calc(10mm + 1px) #cbd5e1; counter-increment:pp; }
    #printSection .exam-page::before { content:counter(pp) '쪽'; position:absolute; top:-8.5mm; left:-8mm; font:700 12px 'Malgun Gothic',sans-serif; color:#64748b; }
    #printSection .pp-run { position:absolute; top:3mm; left:0; right:0; text-align:center; font:700 10pt 'Malgun Gothic',sans-serif; color:#6b7280; border-bottom:1px solid #ccc; padding-bottom:2mm; }
    #printSection .pp-blank { position:absolute; z-index:3; pointer-events:none; border:2px dashed #f59e0b; border-radius:4px; box-sizing:border-box; background:repeating-linear-gradient(-45deg, rgba(255,251,235,.92), rgba(255,251,235,.92) 8px, rgba(254,243,199,.92) 8px, rgba(254,243,199,.92) 16px); display:flex; align-items:center; justify-content:center; text-align:center; font:700 15px/1.6 'Malgun Gothic',sans-serif; color:#92400e; }
    #printSection .pp-blank small { display:block; font-weight:400; font-size:13px; }
    #printSection .exam-q-block { cursor:pointer; }
    #printSection .pp-hl { outline:3px solid #0a7bb0; outline-offset:3px; border-radius:2px; }
    #printSection .exam-q-block.pp-pulled { background:#f5f3ff; box-shadow:0 0 0 2mm #f5f3ff; }
  `;
  const toast = (t) => { const e = $q('.pp-toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => e.classList.remove('on'), 2200); };
  const flat = () => S.groups.flatMap(g => g.qs);
  const nums = () => { const m = []; let n = 0; S.groups.forEach(g => { m.push(g.qs.length > 1 ? (n + 1) + '~' + (n + g.qs.length) : String(n + 1)); n += g.qs.length; }); return m; };
  const meta = (q) => {
    const row = (typeof INVENTORY_DATA !== 'undefined' && Array.isArray(INVENTORY_DATA)) ? INVENTORY_DATA.find(r => r.qid === q.qid) : null;
    return { type: q.type || (row && row.type) || '', src: q.source || (row && [row.grade, row.year, row.month].filter(Boolean).join(' ')) || q.extId || '',
             lv: Number(q.difficulty || (row && row.difficulty)) || 0, num: (row && row.number) || q.extId || q.qid || '' };
  };
  const setBusy = (b) => { S.busy = b; pv.classList.toggle('busy', b); zone.querySelectorAll('[data-pp="fill"], [data-pp="go"], [data-pp="rule"]').forEach(x => { x.disabled = b; }); };

  // 쪽 그리기: iframe에 인쇄 모양을 그리고, 나누고, 잽니다.
  async function draw() {
    const my = ++S.seq;
    setBusy(true);
    try {
      const built = renderQuestionsForPrint(flat(), info.title, null, info.name, null, { buildOnly: true, weekly: weekly });
      const doc = frame.contentDocument;
      const oldY = doc && doc.scrollingElement ? doc.scrollingElement.scrollTop : 0;
      doc.open();
      doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><base href="' + esc(location.href) + '">' +
        headCss() +
        '<style>' + built.css + '</style><style>' + PV_CSS + '</style></head><body><div id="printSection">' + built.html + '</div></body></html>');
      doc.close();
      // 스타일·그림이 뜰 때까지 (최대 4초)
      const t0 = Date.now();
      while (Date.now() - t0 < 4000) {
        const cssOk = Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).every(l => !!l.sheet);
        const imgsOk = Array.from(doc.images).every(im => im.complete);
        if (cssOk && imgsOk) break;
        await new Promise(r => setTimeout(r, 60));
      }
      try { if (doc.fonts && doc.fonts.ready) await Promise.race([doc.fonts.ready, new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
      if (my !== S.seq) return;
      const z = doc.getElementById('printSection');
      k2PaginateExam(z, { keepMedia: true });
      measure(doc);
      decorate(doc);
      fitZoom(doc);
      bindFrame(doc);
      renderList();
      if (doc.scrollingElement) doc.scrollingElement.scrollTop = oldY;
    } catch (e) {
      console.warn('쪽 미리보기 실패', e);
      toast('쪽 미리보기를 그리지 못했습니다. 그래도 배부·인쇄는 할 수 있어요.');
    } finally {
      if (my === S.seq) setBusy(false);
    }
  }
  // 묶음별 첫 쪽, 쪽마다 끝에 남는 빈자리(빈 단), 묶음 높이
  function measure(doc) {
    const pages = Array.from(doc.querySelectorAll('#printSection .exam-page'));
    S.first = {}; S.pages = [];
    pages.forEach((pg, pi) => {
      const cols = pg.querySelector(':scope > .exam-columns');
      const cr = cols.getBoundingClientRect(), half = cr.width / 2;
      const bot = [cr.top, cr.top];
      cols.querySelectorAll(K2_UNIT_SEL).forEach(u => {
        Array.from(u.getClientRects()).forEach(r => { if (r.height < 1) return; const c = (r.left - cr.left) < half ? 0 : 1; if (r.bottom > bot[c]) bot[c] = r.bottom; });
        const b = u.closest('[data-g]'); if (b) { const g = Number(b.dataset.g); if (!(g in S.first)) S.first[g] = pi; }
      });
      const info2 = { el: pg, cols, blank: 0 };
      if (pi < pages.length - 1 && !pg.classList.contains('oversize')) {
        const rightUsed = bot[1] > cr.top + 1;
        const free = rightUsed ? (cr.bottom - bot[1]) : (cr.bottom - bot[0]) + cr.height;
        if (free / cr.height >= 0.2) Object.assign(info2, { blank: free, pct: free / cr.height, rightUsed, from: rightUsed ? bot[1] : cr.top, colH: cr.height, cr });
      }
      S.pages.push(info2);
    });
    // 묶음 높이 (한 단 너비에서)
    const wrap = doc.querySelector('#printSection .exam-body-wrap');
    if (wrap && wrap._k2Pristine && S.pages[0]) {
      const cr = S.pages[0].cols.getBoundingClientRect();
      const probe = doc.createElement('div');
      probe.style.cssText = 'position:absolute;left:-9999px;top:0;width:' + ((cr.width - 30) / 2) + 'px;';
      wrap.appendChild(probe);
      S.gh = {};
      wrap._k2Pristine.forEach(b => { const c = b.cloneNode(true); probe.appendChild(c); S.gh[Number(b.dataset.g)] = c.offsetHeight + 12; probe.removeChild(c); });
      probe.remove();
    }
  }
  function decorate(doc) {
    const title = String(info.title || '').replace(/<[^>]*>/g, '');
    S.pages.forEach((p, pi) => {
      if (pi > 0) { const r = doc.createElement('div'); r.className = 'pp-run'; r.textContent = title; p.el.appendChild(r); }
      if (!p.blank) return;
      const pr = p.el.getBoundingClientRect(), cr = p.cr, colW = (cr.width - 30) / 2;
      const d = doc.createElement('div'); d.className = 'pp-blank';
      d.style.left = (cr.left - pr.left + colW + 30) + 'px';
      d.style.width = colW + 'px';
      d.style.top = (p.from - pr.top + (p.rightUsed ? 6 : 0)) + 'px';
      d.style.height = Math.max(40, cr.bottom - p.from - (p.rightUsed ? 6 : 0)) + 'px';
      d.innerHTML = '<div>' + blankText(p) + '<small>다음 문항(세트)이<br>이 쪽에 다 안 들어가요</small></div>';
      p.el.appendChild(d);
    });
    S.groups.forEach((g, i) => { if (S.pulled.has(g.key)) doc.querySelectorAll('[data-g="' + i + '"]').forEach(x => x.classList.add('pp-pulled')); });
  }
  function fitZoom(doc) {
    const W = pv.clientWidth - 24;
    const two = W / 1640, one = W / 830;
    S.zoom = two >= 0.6 ? Math.min(1, two) : Math.min(1, one);
    doc.documentElement.style.zoom = S.zoom;
  }
  function bindFrame(doc) {
    doc.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-g]'); if (!b) return;
      select(Number(b.dataset.g), 'list');
    });
  }
  function select(i, scrollWhere) {
    S.sel = i;
    const doc = frame.contentDocument;
    doc.querySelectorAll('.pp-hl').forEach(x => x.classList.remove('pp-hl'));
    const blocks = doc.querySelectorAll('[data-g="' + i + '"]');
    blocks.forEach(x => x.classList.add('pp-hl'));
    list.querySelectorAll('.pp-row').forEach(r => r.classList.toggle('hl', Number(r.dataset.i) === i));
    if (scrollWhere === 'list') { const r = list.querySelector('.pp-row[data-i="' + i + '"]'); if (r) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    if (scrollWhere === 'page' && blocks[0]) blocks[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function renderList() {
    const N = nums();
    let h = '', last = -1, blanks = 0;
    const warn = (pi) => {
      const p = S.pages[pi]; if (!p || !p.blank) return '';
      return '<div class="pp-bw">⚠ ' + (pi + 1) + '쪽: ' + blankText(p) + '. 다음 문항(세트)이 이 쪽에 다 안 들어가요.<button type="button" data-pp="fill">🪄 뒤 문항으로 채우기</button></div>';
    };
    S.groups.forEach((g, i) => {
      const pi = S.first[i] != null ? S.first[i] : last;
      if (pi !== last) { if (last >= 0) h += warn(last); h += '<div class="pp-ph">' + (pi + 1) + '쪽</div>'; last = pi; }
      const m = meta(g.qs[0]), set = g.qs.length > 1;
      const types = set ? g.qs.map(q => meta(q).type).filter(Boolean) : [];
      h += '<div class="pp-row' + (set ? ' set' : '') + (S.pulled.has(g.key) ? ' pulled' : '') + (S.sel === i ? ' hl' : '') + '" draggable="true" data-i="' + i + '">' +
        '<span class="pp-hdl">⋮⋮</span><span class="pp-no">' + N[i] + '</span>' +
        '<div class="pp-mid"><div class="pp-ty">' + (set ? '📚 지문 세트' : esc(m.type || '문항')) + '</div><div class="pp-src">' + esc(m.src) + '</div></div>' +
        (S.pulled.has(g.key) ? '<span class="pp-tag">🪄 당겨옴</span>' : '') +
        (m.lv ? '<span class="pp-lv">Lv.' + m.lv + '</span>' : '') +
        '<div class="pp-ud"><button type="button" data-mv="-1" aria-label="위로">▲</button><button type="button" data-mv="1" aria-label="아래로">▼</button></div>' +
        (set ? '<div class="pp-subs">' + g.qs.map((q, k) => (Number(N[i].split('~')[0]) + k) + '. ' + esc(meta(q).type || '문항')).join(' · ') + '<br>세트는 함께 움직여요</div>' : '') +
        '</div>';
    });
    if (last >= 0) h += warn(last);
    list.innerHTML = h;
    S.pages.forEach(p => { if (p.blank) blanks++; });
    $q('.pp-sum').innerHTML = S.pages.length + '쪽 · ' + (blanks ? '<span class="warn">빈 단 ' + blanks + '곳</span>' : '<span class="ok">빈 단 없음</span>');
  }
  // 빈 단 문구: 오른쪽 단이 통째로 비면 그렇게, 아니면 오른쪽 단의 몇 %가 비는지
  const blankText = (p) => p.rightUsed ? '오른쪽 단 ' + Math.min(100, Math.round(p.pct * 100)) + '% 비어 있음' : '오른쪽 단 전체가 비어 있음';
  const blankSum = () => S.pages.reduce((a, p) => a + (p.blank || 0), 0);
  // 🪄 빈칸 채우기: 빈 단이 있는 쪽마다, 그 쪽에 못 들어간 묶음 뒤에서 짧은 단독 문항을 골라 당겨 옵니다.
  async function fill(quiet) {
    if (S.busy) return;
    let moved = 0, fromPage = 0;
    for (let guard = 0; guard < 12; guard++) {
      const pi = S.pages.findIndex((p, k) => k >= fromPage && p.blank);
      if (pi < 0) break;
      const p = S.pages[pi];
      const nextAt = S.groups.findIndex((g, i) => S.first[i] > pi);
      if (nextAt < 0) { fromPage = pi + 1; continue; }
      let room = p.blank - 8;
      const cands = S.groups.map((g, i) => ({ g, i })).filter(x => x.i > nextAt && x.g.qs.length === 1 && S.gh[x.i] && S.gh[x.i] <= room)
        .sort((a, b) => S.gh[b.i] - S.gh[a.i]);
      const pick = [];
      cands.forEach(x => { if (S.gh[x.i] <= room) { pick.push(x); room -= S.gh[x.i]; } });
      if (!pick.length) { fromPage = pi + 1; continue; }
      const before = S.groups.slice(), beforeSum = blankSum(), beforePages = S.pages.length;
      const pickSet = new Set(pick.map(x => x.g));
      const rest = S.groups.filter(g => !pickSet.has(g));
      const at = rest.indexOf(S.groups[nextAt]);
      const ins = pick.sort((a, b) => a.i - b.i).map(x => x.g);
      S.groups = rest.slice(0, at).concat(ins, rest.slice(at));
      await draw();
      if (blankSum() < beforeSum - 4 || S.pages.length < beforePages) {
        ins.forEach(g => S.pulled.add(g.key)); moved += ins.length; fromPage = pi + 1;
      } else {
        S.groups = before; await draw(); fromPage = pi + 1;
      }
    }
    if (moved) { const doc = frame.contentDocument; decorate2(doc); renderList(); }
    if (!quiet) toast(moved ? '짧은 문항 ' + moved + '개를 빈 단으로 당겼어요. 번호가 다시 매겨졌어요.' : '빈 단을 채울 수 있는 짧은 문항이 없어요. 오른쪽 목록에서 직접 옮겨 보세요.');
    return moved;
  }
  function decorate2(doc) { S.groups.forEach((g, i) => { if (S.pulled.has(g.key)) doc.querySelectorAll('[data-g="' + i + '"]').forEach(x => x.classList.add('pp-pulled')); }); }
  function sortBy(rule) {
    const key = (g) => meta(g.qs[0]);
    if (rule === 'mix') { const a = S.groups.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } S.groups = a; }
    else if (rule === 'type') S.groups.sort((a, b) => typeof mkCompareType === 'function' ? mkCompareType(key(a).type, key(b).type) : String(key(a).type).localeCompare(String(key(b).type), 'ko'));
    else if (rule === 'diff') S.groups.sort((a, b) => key(a).lv - key(b).lv);
    else if (rule === 'number') S.groups.sort((a, b) => String(key(a).src + ' ' + key(a).num).localeCompare(String(key(b).src + ' ' + key(b).num), 'ko', { numeric: true }));
  }
  function move(i, j) {
    if (S.busy || i === j || j < 0 || j >= S.groups.length) return;
    const g = S.groups.splice(i, 1)[0];
    S.groups.splice(j, 0, g);
    S.sel = j;
    draw();
  }

  // 오른쪽 목록: 클릭·▲▼·끌기
  list.addEventListener('click', e => {
    if (e.target.closest('[data-pp="fill"]')) return;   // 아래 zone 처리
    const mv = e.target.closest('[data-mv]');
    const row = e.target.closest('.pp-row');
    if (!row) return;
    const i = Number(row.dataset.i);
    if (mv) { move(i, i + Number(mv.dataset.mv)); return; }
    select(i, 'page');
  });
  let dragI = null; const line = document.createElement('div'); line.className = 'pp-line';
  list.addEventListener('dragstart', e => { const r = e.target.closest('.pp-row'); if (!r || S.busy) { e.preventDefault(); return; } dragI = Number(r.dataset.i); r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragI)); } catch (x) {} });
  list.addEventListener('dragend', () => { dragI = null; line.remove(); list.querySelectorAll('.drag').forEach(x => x.classList.remove('drag')); });
  list.addEventListener('dragover', e => {
    if (dragI == null) return; e.preventDefault();
    const rows = Array.from(list.querySelectorAll('.pp-row')); let before = null;
    for (const r of rows) { const rc = r.getBoundingClientRect(); if (e.clientY < rc.top + rc.height / 2) { before = r; break; } }
    if (before) before.before(line); else rows[rows.length - 1].after(line);
    line.dataset.before = before ? before.dataset.i : '';
  });
  list.addEventListener('drop', e => {
    e.preventDefault(); if (dragI == null) return;
    const b = line.dataset.before === '' ? S.groups.length : Number(line.dataset.before);
    const from = dragI; line.remove();
    let to = b > from ? b - 1 : b;
    move(from, to);
  });
  // 위 줄 버튼·빈칸 채우기. zone(#printSection)은 닫아도 남는 칸이라 여기에 달면 열 때마다 쌓여서,
  // 한 번 눌러도 예전에 열었던 과제까지 함께 배부됩니다. 창을 닫으면 같이 없어지는 안쪽 칸에만 답니다.
  const onBtn = async e => {
    const b = e.target.closest('[data-pp]'); if (!b || b.tagName === 'SELECT') return;
    const a = b.dataset.pp;
    if (a === 'fill') { if (!S.busy) await fill(false); return; }
    if (a === 'close') { S.seq++; closePrintPreview(); if (h.onCancel) h.onCancel(); return; }
    if (a === 'go') {
      if (S.busy) return;
      setBusy(true); b.textContent = '⏳ 배부하는 중...';
      const qids = flat().map(q => q.qid);
      if (h.onConfirm) h.onConfirm(qids, (err) => { setBusy(false); b.textContent = '✅ 배부하고 인쇄'; if (err) toast(String(err)); });
    }
  };
  zone.querySelectorAll('.pp-bar, .pp-main').forEach(el => el.addEventListener('click', onBtn));
  zone.querySelector('[data-pp="rule"]').addEventListener('change', async e => {
    const v = e.target.value; if (!v || S.busy) return;
    sortBy(v); S.pulled = new Set(); S.sel = null;
    await draw();
    const auto = v === 'mix' && !weekly;   // 주간평가는 빈칸 채우기를 버튼으로만
    if (auto) await fill(true);
    e.target.value = '';
    toast(auto ? '섞었어요. 빈 단은 짧은 문항으로 자동으로 채웠어요.' : '순서를 다시 정했어요.');
  });
  let rz = null;
  window.addEventListener('resize', function onRz() {
    if (!document.body.contains(frame)) { window.removeEventListener('resize', onRz); return; }
    clearTimeout(rz); rz = setTimeout(() => { const d = frame.contentDocument; if (d && d.documentElement) fitZoom(d); }, 150);
  });

  (async () => {
    await draw();
    if (info.rule === 'mix' && !weekly) { const n = await fill(true); if (n) toast('섞은 순서에서 빈 단을 짧은 문항 ' + n + '개로 채웠어요.'); }
  })();
}
window.k2PlanPreview = k2PlanPreview;
