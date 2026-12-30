/* ===== QB_PARSER_START: 붙여넣기 분석기 (화면과 무관한 순수 함수) ===== */
// 모의고사 18~45번 기본 유형 (최근 원문 시트 기준)
const QB_STD_TYPES = {
  18: '목적', 19: '심경, 분위기', 20: '주장', 21: '함축의미', 22: '요지', 23: '주제', 24: '제목', 25: '도표',
  26: '설명문', 27: '실용문', 28: '실용문', 29: '어법', 30: '어휘', 31: '빈칸', 32: '빈칸', 33: '빈칸', 34: '빈칸',
  35: '흐름', 36: '순서', 37: '순서', 38: '삽입', 39: '삽입', 40: '요약',
  41: '장문(41-42)', 42: '장문(41-42)', 43: '장문(43-45)', 44: '장문(43-45)', 45: '장문(43-45)'
};
// ①~⑤가 지문 안에 들어 있고 선택지 칸은 비우는 유형 (기존 문제은행 저장 방식)
const QB_INLINE_TYPES = ['도표', '어법', '어휘', '흐름', '삽입'];
const QB_CIRCLED = ['①', '②', '③', '④', '⑤'];

function qbGuessType(stem, num) {
  const s = String(stem || '');
  if (/목적/.test(s)) return '목적';
  if (/심경|분위기/.test(s)) return '심경, 분위기';
  if (/주장/.test(s)) return '주장';
  if (/밑줄\s*친.*(의미|뜻)/.test(s)) return '함축의미';
  if (/요지/.test(s)) return '요지';
  if (/주제/.test(s)) return '주제';
  if (/제목/.test(s)) return '제목';
  if (/도표|그래프/.test(s)) return '도표';
  if (/안내문|광고문?/.test(s) && /일치/.test(s)) return '실용문';
  if (/일치하지\s*않는|적절하지\s*않은/.test(s) && /내용/.test(s)) return num === 26 ? '설명문' : '불일치';
  if (/일치하는/.test(s)) return '일치';
  if (/어법/.test(s)) return '어법';
  if (/(낱말|어휘)/.test(s) && /쓰임|적절하지/.test(s)) return '어휘';
  if (/가리키는\s*대상/.test(s)) return '지칭';
  if (/요약/.test(s)) return '요약';
  if (/빈칸/.test(s)) return '빈칸';
  if (/주어진\s*문장이\s*들어가기/.test(s)) return '삽입';
  if (/순서/.test(s)) return '순서';
  if (/흐름과\s*(관계\s*없는|무관한)|관계\s*없는\s*문장/.test(s)) return '흐름';
  return (num && QB_STD_TYPES[num]) || '';
}

// 질문 문구를 문제은행 저장 방식에 맞춥니다: "다음 글의" → "글의", "[3점]" 삭제, "윗글의" 정리
// 줄바꿈 때문에 붙어 버린 질문 속 낱말을 띄어 줍니다. (예: "내용과일치하지" → "내용과 일치하지")
const QB_STEM_WORDS = ['일치하지', '일치하는', '적절한', '적절하지', '가장', '것은', '것을', '것으로', '고르시오', '글의', '글에서', '다음', '밑줄', '부분', '어법상', '문맥상', '낱말의', '쓰임이', '배열한', '순서에', '맞게', '주어진', '가리키는', '대상이', '나머지', '넷과', '다른', '의미하는', '들어갈', '말로', '내용으로', '관한', '않은', '않는', '틀린', '없는', '흐름과', '관계', '요약하고자', '빈칸', '안내문의', '도표의', '글을', '곳은', '곳을', '문장은', '문장이', '내용과', '내용을'];
function qbFixKoSpacing(s) {
  let out = String(s || '');
  QB_STEM_WORDS.forEach(w => { out = out.replace(new RegExp('([가-힣)])(' + w + ')(?=[\\s?.,]|$)', 'g'), (m, a, b, off, all) => {
    // '의미하는'처럼 낱말 안쪽이면 그대로 둡니다: 앞 글자까지 합친 말이 낱말 목록에 있으면 붙어 있는 게 맞습니다.
    return QB_STEM_WORDS.some(x => x !== w && x.endsWith(a + w)) ? m : a + ' ' + b;
  }); });
  return out;
}
function qbNormalizeStem(stem) {
  let s = String(stem || '').replace(/\s*\[\s*\d\s*점\s*\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  // 함축의미: "밑줄 친 <u>live in …</u>가 다음 글에서" → "밑줄 친 부분이 글에서" (밑줄은 지문에 있습니다)
  s = s.replace(/밑줄\s*친\s*(?:<u>)?\s*[A-Za-z][^가-힣]*?(?:<\/u>)?\s*(?:이|가)\s*(?:<\/u>)?\s+(?:다음\s+)?글에서/, '밑줄 친 부분이 글에서');
  // 질문에는 기울임만 남기고 밑줄 등 서식 태그는 뺍니다 (문제은행 질문 칸 형식)
  s = s.replace(/<\/?(u|b|red|blue|green|orange)>/gi, '');
  s = qbFixKoSpacing(s).replace(/낱\s+말/g, '낱말').replace(/[～∼]/g, '~');
  s = s.replace(/^\d{1,2}\s*[.．]\s*/, '');
  s = s.replace(/(^|\s)다음\s+(?=(글|도표|빈칸|안내문|광고|대화|그래프|표|밑줄))/g, '$1');
  // "윗글의 제목으로" → "글의 제목으로", "윗글의 Dorothy에 관한" → "Dorothy에 관한"
  s = s.replace(/^윗\s*글(의|에|을|에서)?\s*(?=[A-Za-z‘'"“(])/, '').replace(/^윗\s*글/, '글');
  return s.trim();
}

// PDF에서 복사해 줄이 중간에 끊긴 글을 문단으로 다시 잇습니다.
// - 다른 줄보다 눈에 띄게 짧은 줄(문단 끝·제목·인사말)과 150자 넘는 긴 줄(이미 한 문단인 줄) 뒤에서만 줄을 바꿉니다.
// 이어진 각주 줄(*, **, *** …)은 <r> 하나로 묶습니다. (줄바꿈은 안에 그대로)
function qbMergeFootnotes(text) {
  const lines = String(text || '').split('\n');
  const out = [];
  let group = null;
  const isFoot = l => /^\s*(<r>\s*)?\*/.test(l);
  lines.forEach(l => {
    if (isFoot(l)) {
      const t = l.trim().replace(/^<r>\s*/, '').replace(/\s*<\/r>$/, '');
      if (group) group.push(t); else { group = [t]; out.push(group); }
    } else { group = null; out.push(l); }
  });
  return out.map(x => Array.isArray(x) ? '<r>' + x.join('\n') + '</r>' : x).join('\n');
}
function qbJoinLines(text, joinPdf) {
  return qbMergeFootnotes(qbJoinLines0(text, joinPdf));
}
function qbJoinLines0(text, joinPdf) {
  const lines = String(text || '').split('\n').map(l => l.replace(/\s+$/, ''));
  if (!joinPdf) return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const lens = lines.map(l => l.trim().length).filter(n => n > 0).sort((a, b) => a - b);
  const median = lens.length ? lens[Math.floor(lens.length / 2)] : 0;
  const out = [];
  let cur = '';
  const flush = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) { flush(); return; }
    if ((/^[•·\-▪■□◦‣]\s/.test(line) || /^(<r>)?\*/.test(line)) && cur) flush();             // 글머리표는 새 줄
    if (!cur) cur = line;
    else if (/[A-Za-z]-$/.test(cur)) cur += line;                     // 줄 끝 하이픈: 붙여 씀 (self-\nesteem → self-esteem)
    else cur += ' ' + line;
    const next = (lines[i + 1] || '').trim();
    const short = median >= 40 && line.length < median * 0.72;
    const long = line.length > 150;
    const bullet = /^[•·\-▪■□◦‣]\s/.test(next) || /^(<r>)?\*/.test(next);
    if (!next || short || long || bullet || median < 40) flush();
  });
  flush();
  return out.join('\n');
}

// 페이지 머리말·쪽 번호 같은 군더더기 줄 제거
// 마지막 쪽 아래 "※ 확인 사항 ◦답안지의 해당란에 … 확인하시오." 안내를 지웁니다.
function qbStripFooter(text) {
  const lines = String(text || '').split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const k = l.search(/(<r>)?\s*[*※]?\s*확인\s*사항\s*(<\/r>)?\s*$/);
    if (k >= 0 && /확인\s*사항/.test(l) && (i + 1 >= lines.length || /답안지|기입|표기/.test(lines[i + 1]) || /답안지/.test(l))) {
      const keep = l.slice(0, k).replace(/\s+$/, '');
      if (keep) out.push(keep);
      // 이어지는 안내 줄들(답안지… / 했는지 확인하시오.)도 뺍니다.
      while (i + 1 < lines.length && /답안지|기입\(표기\)|했는지\s*확인|확인\s*하시오|^\s*하시오\.?\s*$/.test(lines[i + 1])) i++;
      continue;
    }
    if (/답안지의\s*해당란/.test(l)) { const keep = l.replace(/\s*[◦○•]?\s*답안지의\s*해당란.*$/, '').replace(/\s*(<r>)?\s*[*※]?\s*확인\s*사항\s*(<\/r>)?\s*$/, ''); if (keep.trim()) out.push(keep); continue; }
    out.push(l);
  }
  return out.join('\n');
}
function qbStripNoise(text) {
  return qbStripFooter(text).split('\n').filter(l => !/^\s*(\d+\s*\/\s*\d+|\d{1,2}|영어\s*영역|홀수형|짝수형|제\s*\d\s*교시|\d+\s*쪽|\d+\s*page)\s*$/i.test(l)).join('\n');
}

// "18 ④ 19 ② …", "18.④", "18-4" 같은 정답표를 {18:'4', 19:'2'}로
function qbParseAnswerKey(text) {
  const out = {};
  const re = /(\d{1,2})\s*번?\s*[.:)\-]?\s*([①②③④⑤]|[1-5](?!\d))/g;
  let m;
  while ((m = re.exec(String(text || '')))) {
    const n = Number(m[1]);
    const a = QB_CIRCLED.indexOf(m[2]) >= 0 ? String(QB_CIRCLED.indexOf(m[2]) + 1) : m[2];
    if (n > 0 && !(n in out)) out[n] = a;
  }
  return out;
}

// 끝에서부터 ① ② ③ ④ ⑤가 차례로 나오는 마지막 묶음을 선택지로 떼어 냅니다.
function qbSplitOptions(text) {
  const t = String(text || '');
  let start = t.lastIndexOf('①');
  while (start >= 0) {
    let pos = start, ok = true;
    const cuts = [start];
    for (let k = 1; k < 5; k++) {
      const p = t.indexOf(QB_CIRCLED[k], pos + 1);
      if (p < 0) { ok = false; break; }
      cuts.push(p); pos = p;
    }
    if (ok) {
      const opts = cuts.map((c, i) => t.slice(c + 1, i < 4 ? cuts[i + 1] : t.length).replace(/\s+/g, ' ').trim());
      return { body: t.slice(0, start).replace(/\s+$/, ''), options: opts };
    }
    start = t.lastIndexOf('①', start - 1);
  }
  return { body: t, options: [] };
}

function qbCleanOption(opt, type) {
  let o = String(opt || '').trim();
  if (type === '순서' || type === '장문(43-45)') o = o.replace(/\s*[-–—~]\s*/g, '-');
  if (type === '요약') {
    const parts = o.split(/\s*(?:…+|\.{3,}|·{2,}|\s{3,}|\t+)\s*/).filter(Boolean);
    if (parts.length === 2 && !/^\(A\)/.test(o)) o = '(A) ' + parts[0] + '   (B) ' + parts[1];
  }
  return o;
}

// (A) (B) (C) (D)로 시작하는 줄을 기준으로 나눕니다. → { head: 앞부분, parts: ['(A) …', '(B) …'] }
function qbSplitLettered(text) {
  const t = String(text || '');
  const re = /(^|\n)\s*\(([A-D])\)\s*/g;
  const marks = [];
  let m;
  while ((m = re.exec(t))) marks.push({ at: m.index + m[1].length, letter: m[2], end: re.lastIndex });
  if (!marks.length) return { head: t.trim(), parts: [] };
  const head = t.slice(0, marks[0].at).trim();
  const parts = marks.map((mk, i) => '(' + mk.letter + ') ' + t.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : t.length).trim());
  return { head: head, parts: parts };
}

/**
 * 시험지 텍스트 → 문항 목록
 * 반환: [{ num, type, v: [17칸], link: {head, rows} | null, warnings: [] }]
 *   v 칸 순서: 0 ID, 1 출처, 2 유형, 3 연계, 4 난이도, 5 질문, 6~9 Box1~4, 10~14 선택지, 15 정답, 16 해설
 */
function qbParsePaste(text, keyText, opts) {
  opts = opts || {};
  const joinPdf = opts.joinPdf !== false;
  let src = String(text || '').replace(/\r\n?/g, '\n').replace(/ |　/g, ' ').replace(/[​﻿]/g, '');
  // 붙여 넣은 글 끝에 정답표가 있으면 떼어 냅니다.
  let key = String(keyText || '');
  const keyAt = src.search(/\n\s*(\[?\s*(빠른\s*)?정답(\s*표)?\s*\]?)\s*(\n|$)/);
  if (keyAt >= 0) { key += '\n' + src.slice(keyAt); src = src.slice(0, keyAt); }
  src = qbStripNoise(src);
  const answers = qbParseAnswerKey(key);

  const lines = src.split('\n');
  // 1) 문항 시작 줄·묶음 머리말([41~42]) 찾기
  const marks = [];
  let lastNum = 0;
  let openGroup = null;   // [31~34] 다음 빈칸에 … 처럼 질문을 묶음 머리말에 한 번만 적은 경우
  lines.forEach((line, i) => {
    const g = line.match(/^\s*\[\s*(\d{1,2})\s*[~∼～\-–]\s*(\d{1,2})\s*\]\s*(.*)$/);
    if (g) {
      const from = Number(g[1]), to = Number(g[2]);
      let instr = g[3].trim();
      for (let k = i + 1; k < lines.length && k < i + 3 && instr && !/시오\.?$|[?？]$/.test(instr); k++) {
        const nx = lines[k].trim();
        if (!/^[가-힣(]/.test(nx) || /^\d{1,2}\s*[.．]/.test(nx)) break;
        instr += ' ' + nx;
      }
      const shared = /읽고/.test(instr) ? '' : instr;          // "다음 글을 읽고, 물음에 답하시오"는 지문 묶음
      openGroup = { from, to, shared };
      marks.push({ kind: 'group', line: i, from, to, shared });
      return;
    }
    const q = line.match(/^\s*(\d{1,2})\s*[.．]\s*(.*)$/);
    if (!q) return;
    const n = Number(q[1]), rest = q[2];
    if (!rest.trim() && !(openGroup && openGroup.shared && n >= openGroup.from && n <= openGroup.to)) return;
    if (n <= lastNum || (lastNum && n > lastNum + 15)) return;
    const inShared = openGroup && openGroup.shared && n >= openGroup.from && n <= openGroup.to;
    // 질문 줄은 한글이 들어 있어야 합니다(영어 지문 속 "1. In the …"과 구분). 묶음 머리말에 질문이 있으면 예외.
    if (!/[가-힣]/.test(rest) && !inShared) return;
    marks.push({ kind: 'q', line: i, num: n, rest: rest, shared: inShared ? openGroup.shared : '' });
    lastNum = n;
  });

  const blockText = (from, to) => lines.slice(from, to).join('\n');
  const groups = [];
  const items = [];
  marks.forEach((mk, idx) => {
    const end = idx + 1 < marks.length ? marks[idx + 1].line : lines.length;
    if (mk.kind === 'group') {
      if (!mk.shared) groups.push({ from: mk.from, to: mk.to, passage: blockText(mk.line + 1, end) });
      return;
    }
    if (mk.shared) {
      // 질문은 머리말, 번호 줄부터는 지문
      items.push({ num: mk.num, stemRaw: mk.shared, raw: blockText(mk.line, end).replace(/^\s*\d{1,2}\s*[.．]\s*/, '').replace(/^\s*\n/, ''), group: null });
      return;
    }
    // 질문이 두 줄로 이어진 경우 (첫 줄이 ?나 '시오.'로 끝나지 않으면 다음 한글 줄을 붙임)
    let stem = mk.rest, bodyFrom = mk.line + 1;
    for (let k = 0; k < 2 && !/[?？]|시오\.?\s*(\[\s*\d\s*점\s*\])?\s*$/.test(stem) && bodyFrom < end; k++) {
      const nx = lines[bodyFrom].trim();
      if (!nx || !/[가-힣]/.test(nx) || /①/.test(nx)) break;
      stem += ' ' + nx; bodyFrom++;
    }
    const group = groups.find(g => mk.num >= g.from && mk.num <= g.to) || null;
    items.push({ num: mk.num, stemRaw: stem, raw: blockText(bodyFrom, end), group: group });
  });

  const minNum = Number(opts.minNum) || 0;
  return items.filter(it => it.num >= minNum).map(it => {
    const v = new Array(18).fill('');
    const warnings = [];
    const num = it.num;
    const stem = qbNormalizeStem(it.stemRaw);
    const g = it.group;
    let type;
    if (g && g.from === 41 && g.to === 42) type = '장문(41-42)';
    else if (g && g.from === 43 && g.to === 45) type = '장문(43-45)';
    else type = qbGuessType(stem, num);
    v[2] = type; v[5] = stem;

    const inline = !g && QB_INLINE_TYPES.indexOf(type) >= 0;
    const raw = it.raw.replace(/\s*\[\s*\d\s*점\s*\]/g, '');      // 지문 끝에 붙은 배점 표시
    const sp = inline ? { body: raw, options: [] } : qbSplitOptions(raw);
    let body = sp.body;
    if (type === '요약') body = body.replace(/\n\s*\(A\)\s*\(B\)\s*$/, '');
    if (sp.options.length) sp.options.forEach((o, i) => { v[10 + i] = qbCleanOption(o, type); });
    else if (!inline && type !== '서술형') {
      if (/[①②③④⑤]/.test(it.raw)) warnings.push('선택지 ①~⑤를 다 찾지 못했습니다.');
      else { v[2] = type = (type ? type : '서술형'); if (type !== '서술형') warnings.push('선택지가 없습니다. 서술형이면 유형을 서술형으로 바꿔 주세요.'); }
    }

    // 지문(Box) 나누기
    const isHead = g && num === g.from;
    let link = null;
    if (g && !isHead) {
      // 묶음의 둘째·셋째 문항: 지문은 첫 문항 칸을 수식으로 가져옵니다(기존 시트와 같은 방식).
      link = { head: g.from, rows: g.from === 43 ? [3, 6, 7, 8, 9, 16] : [3, 6, 16] };
      if (body.trim()) warnings.push('묶음 문항인데 지문이 따로 있어 Box1에 넣었습니다.');
      if (body.trim()) { v[6] = qbJoinLines(body, joinPdf); link.rows = [3]; }
    } else {
      const passage = isHead ? (g.passage + '\n' + body) : body;
      if (type === '장문(43-45)') {
        const sl = qbSplitLettered(passage);
        sl.parts.slice(0, 4).forEach((p, i) => { v[6 + i] = qbJoinLines(p, joinPdf); });
        if (sl.head) v[6] = qbJoinLines(sl.head + '\n' + v[6], joinPdf);
        if (sl.parts.length < 4) warnings.push('(A)~(D) 단락을 다 찾지 못했습니다.');
      } else if (type === '순서') {
        const sl = qbSplitLettered(passage);
        v[6] = qbJoinLines(sl.head, joinPdf);
        sl.parts.slice(0, 3).forEach((p, i) => { v[7 + i] = qbJoinLines(p, joinPdf); });
        if (sl.parts.length < 3) warnings.push('(A)~(C) 단락을 다 찾지 못했습니다.');
      } else if (type === '요약') {
        const arrow = passage.search(/\n\s*[↓⇩⬇▼]\s*(\n|$)/);
        if (arrow >= 0) {
          v[6] = qbJoinLines(passage.slice(0, arrow), joinPdf);
          v[7] = '<c>⇩</c>';
          v[8] = qbJoinLines(passage.slice(arrow).replace(/^\s*\n?\s*[↓⇩⬇▼]\s*/, ''), joinPdf);
        } else {
          const paras = qbJoinLines(passage, joinPdf).split('\n');
          const k = paras.map((p, i) => (/\(A\)/.test(p) && /\(B\)/.test(p) && /_{3,}|<u>/.test(p)) ? i : -1).filter(i => i > 0).pop();
          if (k != null && k > 0) {
            v[6] = paras.slice(0, k).filter(p => !/^<r>/.test(p) || true).join('\n');
            v[7] = '<c>⇩</c>';
            v[8] = paras.slice(k).join('\n').replace(/\n\s*\(A\)\s*\(B\)\s*$/, '');
          } else { v[6] = paras.join('\n'); warnings.push('요약문(↓ 아래 문장)을 찾지 못해 지문에 함께 넣었습니다.'); }
        }
      } else if (type === '삽입') {
        // 주어진 문장은 맨 앞의 한 문장입니다. 줄이 나뉘어 붙여졌으면 첫 줄바꿈, 아니면 첫 문장 끝에서 나눕니다.
        const joined = qbJoinLines(passage, joinPdf);
        const mark = joined.search(/\(\s*①\s*\)/);
        const pre = mark > 0 ? joined.slice(0, mark) : '';
        let cut = pre.indexOf('\n');
        if (cut < 0) {
          const m = /[.!?]["”’)]?(?=\s+["“‘(]?[A-Z0-9])/.exec(pre);
          cut = m ? m.index + m[0].length : -1;
        }
        if (cut > 0) { v[6] = joined.slice(0, cut).trim(); v[7] = joined.slice(cut).trim(); }
        else { v[6] = joined; warnings.push('주어진 문장과 지문을 나누지 못했습니다. 주어진 문장은 Box1, 지문은 Box2에 넣어 주세요.'); }
      } else if (type === '도표') {
        v[7] = qbJoinLines(passage, joinPdf);
        warnings.push('도표 이미지를 Box1에 넣어 주세요. (예: <c>이미지 주소</c>)');
      } else {
        v[6] = qbJoinLines(passage, joinPdf);
      }
    }
    if (!v[6] && !link) warnings.push('지문이 비어 있습니다.');
    if (!opts.noAnswers) { if (answers[num]) v[15] = answers[num]; else warnings.push('정답이 없습니다.'); }
    // PDF 파일로 가져와 밑줄이 살아 있으면 안내하지 않습니다.
    if (['함축의미', '어법', '어휘', '장문(41-42)', '장문(43-45)', '지칭'].indexOf(type) >= 0 && !/<u>/.test(String(text))) warnings.push('밑줄은 복사되지 않으니 <u> 태그로 다시 표시해 주세요.');
    return { num: num, type: type, v: v, link: link, warnings: warnings };
  });
}

/* ===== EBS 교재(수능특강 등) =====
 * 문항마다 교재 문항 코드(26005-0001)가 붙어 있어서, 코드를 기준으로 문항을 찾습니다.
 *  - Gateway → 강 번호 +1, 이름 "강-G" (장문 Gateway는 "강-G1", "강-G2")
 *  - Exercises 01, 02 … → "강-1", "강-2"
 *  - 테스트편: 번호가 다시 01부터 시작하면 다음 Test → "T1-1" … "T1-28"
 * 한 PDF에 「정답과 해설」이 함께 있으면 그 부분은 qbParseEbsKey로 읽습니다.
 */
const QB_EBS_CODE = /\b(\d{5}-\d{4})\b/;
// EBS 강 번호 → 같은 유형의 수능 번호 (유형 추측용)
const QB_EBS_UNIT_NUM = { 1: 18, 2: 19, 3: 21, 4: 22, 5: 20, 6: 23, 7: 24, 8: 25, 9: 26, 10: 27, 11: 29, 12: 30, 13: 31, 14: 33, 15: 35, 16: 36, 17: 38, 18: 40 };
function qbIsEbsText(text) {
  const t = String(text || '');
  return (t.match(/\b\d{5}-\d{4}\b/g) || []).length >= 8 && /ateway/.test(t);
}
// 「정답과 해설」이 시작되는 줄 (Gateway·Exercises 빠른 정답 줄)
function qbEbsKeyStart(lines) {
  return lines.findIndex(l => /^(?:<b>)?G\s*ateway(?:\s*0?1)?(?:<\/b>)?\s*[①②③④⑤]/.test(l));
}
function qbEbsStem(rows) {
  if (rows === 3) return '주어진 글 (A)에 이어질 내용을 순서에 맞게 배열한 것으로 가장 적절한 것은?';
  return '윗글의 제목으로 가장 적절한 것은?';
}
// 판형이 다른 EBS 교재(2026 수능특강 등)를 2027 판과 같은 줄 모양으로 맞춥니다.
//  - "Gateway 2025학년도 수능 18번 25005-0001 다음 글의 …" 한 줄 → "Gateway" / "25005-0001 다음 글의 …"
//  - 각주·옆면 단원 표시가 앞에 붙은 줄("∙craving: 갈망 Gateway …", "∙rote: 암기한윗글의 제목으로 …")은 나눕니다.
//  - 질문 줄 다음에 번호만 있는 줄("01")이 오고 그다음이 문항 코드이면 → "<b>01</b> 질문"
function qbEbsNormalize(lines) {
  const out = [];
  const QRE = /(윗글|다음 글|다음 도표|밑줄 친|주어진 글|글의 흐름|빈칸|\(A\)|[A-Z0-9][A-Za-z0-9.' ]+에 관한)/;
  const qAt = (t, from) => { const re = new RegExp(QRE.source, 'g'); re.lastIndex = from || 0; let m; while ((m = re.exec(t))) { if (/[?？]\s*(\d{2})?\s*$/.test(t.slice(m.index))) return m.index; } return -1; };
  lines = lines.slice();
  for (let i = 0; i < lines.length; i++) {
    let t = lines[i];
    // 각주 줄 끝에 붙은 Gateway 풀이 머리말("∙crude: 투박한 Words & Phrases in Use")은 나눕니다.
    const hm = t.match(/^(.+?)\s+((?:<[a-z]>)*(?:Words\s*&\s*Phrases in Use|Solving Strategies|Academic Vocabulary).*)$/);
    if (hm) { out.push(hm[1]); t = hm[2]; }
    // 질문 줄 가운데에 문항 코드가 끼어든 경우: "… 의미하는 바로 26005-0014 가장 적절한 것은?" → 질문 / 코드
    const mc = t.match(/^(.*[가-힣].*?)\s+(\d{5}-\d{4})\s+([가-힣][^.!]{0,40}[?？])\s*$/);
    if (mc && !/G\s?a\s?t\s?e\s?w\s?a\s?y/.test(mc[1]) && !/학년도/.test(mc[1])) { out.push(mc[1] + ' ' + mc[3]); out.push(mc[2]); continue; }
    // 질문이 두 줄로 나뉘고 번호가 첫 줄 끝에 붙은 경우: "… 가장 적 01" / "절한 것은?"
    const w = t.match(/^(.*[가-힣])\s+(\d{2})$/);
    if (w && !/[?？]/.test(w[1]) && i + 1 < lines.length && /^[가-힣][^?？]{0,30}[?？]\s*$/.test(lines[i + 1].trim()) && qAt(w[1] + lines[i + 1].trim()) >= 0) {
      lines[i + 1] = w[1] + lines[i + 1].trim() + ' ' + w[2]; continue;
    }
    // "… 것은? 02" (번호가 질문 뒤에): 앞에 선택지 ⑤가 붙어 있으면 떼어 냅니다.
    const e = t.match(/^(.*[가-힣].*[?？])\s*(\d{2})\s*$/);
    if (e) {
      let q = e[1];
      const k = q.lastIndexOf('⑤');
      if (k >= 0) { const at = qAt(q, k + 1); if (at > 0) { out.push(q.slice(0, at).trim()); q = q.slice(at); } }
      out.push(q.trim()); out.push(e[2]);
      continue;
    }
    // "Gateway"(띄어 쓰거나 굵게 한 것 포함)가 줄 안에 있으면: 앞 글 / Gateway / (출처 "2025학년도 수능 18번" 뒤) 나머지
    const g = t.match(/^(.*?)(?:^|\s)(?:<b>)?G(?:<\/b>)?\s?a\s?t\s?e\s?w\s?a\s?y(?:<\/b>)?(?=\s|$)\s*(?:\d{4}학년도\s*(?:\S+\s+){0,3}?\d{1,2}(?:\s*~\s*\d{1,2})?번)?\s*(.*)$/);
    if (g && (!g[1].trim() || /[가-힣∙•:]|^\S{0,20}$/.test(g[1]) || QB_EBS_CODE.test(g[2]) || !g[2].trim())) {
      if (g[1].trim() && !/•/.test(g[1])) out.push(g[1].trim());   // 앞에 붙은 각주 (옆면 단원 표시 "01•글의 목적 파"는 버림)
      out.push('Gateway');
      if (g[2].trim()) out.push(g[2].trim());
      continue;
    }
    // 각주 줄 끝에 질문이 붙은 경우
    if (/^[∙•]/.test(t) && /[?？]\s*$/.test(t)) {
      const plain = t;
      let at = -1, m; const re = new RegExp(QRE.source, 'g');
      while ((m = re.exec(plain))) { const rest = plain.slice(m.index); if (/[가-힣]/.test(rest) && /[?？]\s*$/.test(rest)) { at = m.index; break; } }
      if (at > 0) { out.push(t.slice(0, at).trim()); out.push(t.slice(at).trim()); continue; }
    }
    out.push(t);
  }
  // 번호만 있는 줄을 앞 질문에 붙입니다.
  const res = [];
  out.forEach((t, i) => {
    const n = t.trim().match(/^(?:<b>)?(\d{2})(?:<\/b>)?$/);
    const prev = res[res.length - 1], next = out[i + 1] || '';
    const isQ = x => x != null && /[가-힣]/.test(x) && /([?？]|시오\.)\s*(\[\s*\d\s*점\s*\])?\s*$/.test(x) && !/^(<b>)?\d{2}(<\/b>)?\s/.test(x);
    if (n && isQ(prev) && QB_EBS_CODE.test(next.trim())) {
      res[res.length - 1] = '<b>' + n[1] + '</b> ' + prev.trim();
      return;
    }
    // 번호가 코드 다음 줄에 온 경우: 질문 / 코드 / 01
    const prev2 = res[res.length - 2];
    if (n && prev != null && /^\d{5}-\d{4}$/.test(prev.trim()) && isQ(prev2)) {
      res[res.length - 2] = '<b>' + n[1] + '</b> ' + prev2.trim();
      return;
    }
    res.push(t);
  });
  return res;
}
function qbParseEbs(text, opts) {
  opts = opts || {};
  let lines = String(text || '').replace(/\r\n?/g, '\n')
    .replace(/^(?:<c>)?\s*⊛\s*(?:<\/c>)?$/gm, '↓')          // 요약문 화살표 글꼴 기호
    // 줄 중간에서 시작하는 문항·묶음 머리말은 새 줄로
    .replace(/[ \t]+(?=<b>\d{2}<\/b>\s+(?:<u>)?[^\s<]*?[가-힣A-Za-z‘'“"])/g, '\n')
    .replace(/[ \t]+(?=\d{2}\s*~\s*\d{2}\s+다음 글을 읽고)/g, '\n')
    .split('\n');
  // 해설 부분은 원래 줄 그대로 두고, 문항 부분만 줄 모양을 맞춥니다.
  const ks = qbEbsKeyStart(lines);
  const keyLines = ks >= 0 ? lines.slice(Math.max(0, ks - 2)) : [];
  if (ks >= 0) lines = lines.slice(0, Math.max(0, ks - 2));
  lines = qbEbsNormalize(lines);
  // 해설이 없는 교재: 맨 끝 「빠른 정답」 표(Part I 유형편 / G 01 02 … / 01 ① ③ …)
  let quickLines = [];
  if (ks < 0) {
    const plain = l => String(l || '').replace(/<[^>]+>/g, '').trim();
    let lastCode = -1; lines.forEach((l, i) => { if (QB_EBS_CODE.test(l)) lastCode = i; });
    let qs = -1;
    for (let i = Math.max(0, lastCode); i < lines.length; i++) {
      const t = plain(lines[i]);
      if (/^Part\s*I\s*유형편$/.test(t) || /^G(\s+\d{2}){3,}/.test(t)) { qs = i; break; }
    }
    if (qs >= 0) {
      // 마지막 문항(⑤ 선택지) 뒤 같은 줄에 붙은 표 머리는 버립니다.
      quickLines = lines.slice(qs).map(plain);
      lines = lines.slice(0, qs);
    }
  }
  // 책 끝 「빠른 정답」 표(<b>17</b> ⑤②③… / G 01 02 …)와 깨진 머리글(%68w…)에서도 멈춥니다.
  const isAnsTable = t => /^%68w/.test(t) || /^(<[a-z]>)*<b>G(\s+\d{2})+<\/b>/.test(t) ||
    /^(<b>[\d\s]+<\/b>\s*)?[①②③④⑤](\s*[①②③④⑤]){2,}/.test(t) || /^<b>\d{2}<\/b>\s*[①②③④⑤]\s*$/.test(t);
  const STOP = /^(Words\s*&\s*Phrases in Use|Solving Strategies|STEP\b|STEP <b>|Academic Vocabulary|□\s|정답과 해설\s*\d+쪽|<b>Part<\/b>|<b>I{1,3}<\/b>$|테스트편$|Exercises$|Gateway$)/;
  const isG = l => /^<b>G<\/b>\s*ateway|^G\s*ateway\b/.test(l);
  const isE = l => /^<b>E<\/b>\s*xercises|^E\s*xercises\s*$/.test(l);
  const grpRe = /^\[?\s*(\d{2})\s*~\s*(\d{2})\s*\]?\s*다음 글을 읽고/;
  // 문항 머리: "<b>01</b> 다음 글의 …" (굵게가 아니어도 질문 모양이면 인정)
  const stemRe = /^(?:<b>)?(\d{2})(?:<\/b>)?\s+(.*)$/;
  const isStem = (t, m, i) => m && /[가-힣]/.test(m[2]) && (/^<b>\d{2}<\/b>/.test(t) ||
    /([?？]|시오\.)\s*(\[\s*\d\s*점\s*\])?\s*$/.test(m[2].replace(QB_EBS_CODE, '').trim()) || QB_EBS_CODE.test(m[2]) || QB_EBS_CODE.test(lines[i + 1] || ''));
  // 1) 문항 덩어리 찾기
  const blocks = [];
  let cur = null, pendG = false, pendE = false, lastQ = null;
  const close = () => { if (cur) blocks.push(cur); cur = null; };
  const qLike = t => /[가-힣]/.test(t) && /([?？]|시오\.)\s*(\[\s*\d\s*점\s*\])?\s*$/.test(t) && !QB_EBS_CODE.test(t) && t.length < 200;
  lines.forEach((l, i) => {
    const t = l.trim();
    if (!t) return;
    if (qLike(t) && !stemRe.test(t)) lastQ = { t: t, i: i, target: cur && cur.kind === 'group' ? (cur.open || cur) : cur };
    if (isG(t)) { close(); pendG = true; pendE = false; return; }
    if (isE(t)) { close(); pendE = true; pendG = false; return; }
    let m;
    if ((m = t.match(grpRe))) {
      close();
      cur = { kind: 'group', from: Number(m[1]), to: Number(m[2]), line: i, body: [], g: pendG, e: pendE };
      pendG = pendE = false;
      return;
    }
    const code = t.match(QB_EBS_CODE);
    if ((m = t.match(stemRe)) && isStem(t, m, i)) {
      if (cur && cur.kind === 'group' && !cur.qs) cur.qs = [];
      const q = { kind: 'q', n: Number(m[1]), stem: m[2].replace(QB_EBS_CODE, '').trim(), code: code ? code[1] : '', line: i, body: [] };
      if (cur && cur.kind === 'group' && Number(m[1]) >= cur.from && Number(m[1]) <= cur.to) { cur.qs.push(q); cur.open = q; }
      else { close(); cur = q; cur.g = pendG; cur.e = pendE; pendG = pendE = false; }
      return;
    }
    if (code) {
      const rest = t.replace(QB_EBS_CODE, '').replace(/<\/?b>/g, '').trim();
      const target = cur && cur.kind === 'group' ? cur.open : cur;
      if (target && !target.code && (!rest || !/[가-힣].*[?？]$/.test(rest))) {
        target.code = code[1];
        if (rest) target.body.push(rest);
        return;
      }
      if (cur && cur.kind === 'group' && !cur.open) {
        // 장문 Gateway처럼 첫 문항의 질문 줄이 없는 경우: 묶음 지문 다음 첫 문항
        cur.qs = cur.qs || [];
        const q = { kind: 'q', n: cur.from, stem: rest || qbEbsStem(cur.to - cur.from + 1), code: code[1], line: i, body: [] };
        cur.qs.push(q); cur.open = q; return;
      }
      // Gateway: "26005-0001 다음 글의 목적으로 …"
      // 질문이 코드 앞 줄에 있는데 번호를 읽지 못한 경우: 그 질문 줄을 이 문항의 질문으로 가져옵니다.
      let stem = rest;
      if (!stem && lastQ && i - lastQ.i <= 3) {
        stem = lastQ.t;
        const tb = lastQ.target && lastQ.target.body;
        if (tb && tb[tb.length - 1] === lastQ.t) tb.pop();
        lastQ = null;
      }
      close();
      cur = { kind: 'q', n: 0, stem: stem, code: code[1], line: i, body: [], g: pendG, e: pendE };
      pendG = pendE = false;
      return;
    }
    if (STOP.test(t) || isAnsTable(t)) { if (cur) { (cur.kind === 'group' && cur.open ? cur.open : cur).stopped = true; } return; }
    const target = cur && cur.kind === 'group' ? (cur.open || cur) : cur;
    if (target && !target.stopped) target.body.push(t);
  });
  close();
  // 2) 같은 코드가 여러 번 나오면(앞쪽 '이 책의 구성' 예시) 마지막 것만
  const lastAt = {};
  blocks.forEach((b, bi) => { (b.kind === 'group' ? (b.qs || []) : [b]).forEach(q => { if (q.code) lastAt[q.code] = bi; }); });
  // 3) 강·번호 붙이기
  let unit = 0, test = 0, mode = '', prevN = 0, pendingG = false, pendingE = false, seq = 0;
  const out = [];
  blocks.forEach((b, bi) => {
    if (b.g) pendingG = true;
    if (b.e) pendingE = true;
    const qs = (b.kind === 'group' ? (b.qs || []) : [b]).filter(q => q.code && lastAt[q.code] === bi);
    if (!qs.length) return;
    if (pendingG) { unit++; mode = 'G'; prevN = 0; }
    else if (pendingE || mode === 'G') { mode = 'E'; prevN = 0; }      // Gateway 다음 번호 문항 = Exercises
    else if (qs[0].n && qs[0].n <= prevN && mode !== '') { mode = 'T'; test++; }
    pendingG = pendingE = false;
    // 번호를 읽지 못한 문항(Exercises·Test): 앞 문항 다음 번호로 추정하고 확인 경고를 붙입니다.
    if (mode !== 'G' && b.kind !== 'group') qs.forEach(q => { if (!q.n) { q.n = prevN + 1; q.guessed = true; } });
    const label = q => mode === 'T' ? 'T' + test + '-' + q.n : mode === 'G' ? unit + '-G' + (b.kind === 'group' ? q.n : '') : unit + '-' + q.n;
    // 2) qbParsePaste로 넘길 글 만들기 (수능 번호 체계를 빌려 씀: 장문은 41~42 / 43~45)
    const cut = body => {
      // 선택지 ⑤가 있는 줄 다음(바로 이어지는 각주 제외)은 버립니다.
      let k = -1; body.forEach((l, i) => { if (/⑤/.test(l)) k = i; });
      if (k < 0) return body;
      let e = k + 1; while (e < body.length && /^<r>/.test(body[e])) e++;
      return body.slice(0, e);
    };
    // 도표 문항: 그림 속 글자(제목·축 이름·숫자·Note)는 빼고 "The graph/charts above …"부터가 지문입니다. (그림은 직접 넣기)
    const CHART_START = /\b(The|This|These) (\w+ ){0,2}(graphs?|charts?|tables?|figures?) (above|below)|\b(The|This) (above|below) (graphs?|charts?|tables?)/i;
    const stripChart = body => {
      for (let i = 0; i < body.length; i++) {
        const m = body[i].replace(/<[^>]+>/g, '').match(CHART_START);
        if (!m) continue;
        const plainAt = body[i].replace(/<[^>]+>/g, '').indexOf(m[0]);
        let line = body[i];
        if (plainAt > 0) { const at = line.indexOf(m[0]); line = at >= 0 ? line.slice(at) : line.replace(/<[^>]+>/g, '').slice(plainAt); }
        return [line].concat(body.slice(i + 1));
      }
      return body;
    };
    let src, nums;
    if (b.kind === 'group') {
      const size = b.to - b.from + 1, base = size >= 3 ? 43 : 41;
      nums = qs.map(q => base + (q.n - b.from));
      src = `[${base}~${base + size - 1}] 다음 글을 읽고, 물음에 답하시오.\n` + b.body.join('\n') + '\n' +
        qs.map((q, i) => `${nums[i]}. ${q.stem || qbEbsStem(size)}\n` + cut(q.body).join('\n')).join('\n');
    } else {
      const q = qs[0];
      const n = mode === 'T' ? q.n + 17 : (QB_EBS_UNIT_NUM[unit] || 1);
      nums = [n];
      const isChart = /도표/.test(q.stem) || (mode !== 'T' && unit === 8) || (mode === 'T' && q.n === 8);
      src = `${n}. ${q.stem}\n` + cut(isChart ? stripChart(q.body) : q.body).join('\n');
    }
    const parsed = qbParsePaste(src, '', { noAnswers: true, joinPdf: false });
    const headSeq = seq + 1;
    qs.forEach((q, i) => {
      const r = parsed.find(x => x.num === nums[i]);
      seq++;
      if (!r) { out.push({ label: label(q), code: q.code, seq, num: seq, type: '', v: new Array(18).fill(''), link: null, warnings: ['문항을 나누지 못했습니다.'].concat(q.guessed ? ['문항 번호도 읽지 못해 ' + label(q) + '로 추정했습니다.'] : []), unit, test, mode }); prevN = q.n; return; }
      if (r.type === '불일치' && /관한/.test(r.v[5]) && !/안내문|광고/.test(r.v[5])) r.v[2] = r.type = '설명문';
      if (r.link) r.link = Object.assign({}, r.link, { head: headSeq });
      prevN = q.n;
      const warnings = r.warnings.slice();
      if (q.guessed) warnings.unshift('문항 번호를 읽지 못해 앞 문항 다음 번호(' + label(q) + ')로 추정했습니다. 확인해 주세요.');
      out.push({ label: label(q), code: q.code, seq, num: seq, type: r.type, v: r.v, link: r.link, warnings: warnings, unit, test, mode });
    });
  });
  const key = keyLines.length ? qbParseEbsKey(keyLines.join('\n')) : (quickLines.length ? qbEbsQuickKey(quickLines, out) : null);
  return { items: out, key: key, keyQuick: !keyLines.length && !!key, report: qbEbsReport(lines, out, key) };
}
// 가져오기 점검: 본문에 있는데 문항으로 못 만든 코드, 코드 번호 건너뜀, 같은 이름 중복, 정답 없는 문항
function qbEbsReport(lines, items, key) {
  const got = new Set(items.map(x => x.code));
  const seen = [];
  lines.forEach(l => { const re = /\b(\d{5}-\d{4})\b/g; let m; while ((m = re.exec(l))) if (seen.indexOf(m[1]) < 0) seen.push(m[1]); });
  // 책의 문항 코드 앞부분(가장 많은 것)과 같은 코드만 봅니다. ('이 책의 구성' 예시 00000-0001 등 제외)
  const pc = {}; items.forEach(x => { if (x.code) pc[x.code.slice(0, 5)] = (pc[x.code.slice(0, 5)] || 0) + 1; });
  const main = Object.keys(pc).sort((a, b) => pc[b] - pc[a])[0];
  const notMade = seen.filter(c => !got.has(c) && c.slice(0, 5) === main);
  const nums = items.map(x => x.code).filter(Boolean).map(c => ({ p: c.slice(0, 5), n: Number(c.slice(6)) }));
  const gaps = [];
  if (nums.length) {
    const p = nums[0].p, ns = nums.filter(x => x.p === p).map(x => x.n).sort((a, b) => a - b);
    for (let k = 1; k < ns.length; k++) for (let n = ns[k - 1] + 1; n < ns[k] && gaps.length < 30; n++) gaps.push(p + '-' + String(n).padStart(4, '0'));
  }
  const cnt = {}; items.forEach(x => { cnt[x.label] = (cnt[x.label] || 0) + 1; });
  const dup = Object.keys(cnt).filter(l => cnt[l] > 1);
  const noAns = key ? items.filter(x => !(key[x.label] && key[x.label].ans)).map(x => x.label) : [];
  const warned = items.filter(x => x.warnings.some(w => /추정|나누지 못/.test(w))).map(x => x.label);
  return { notMade: notMade, gaps: gaps.filter(c => notMade.indexOf(c) < 0), dup: dup, noAns: noAns, guessed: warned };
}
// 「빠른 정답」 표 → { '1-G': {ans}, '1-1': {ans}, …, 'T1-1': {ans} }
//  유형편·주제소재편: "01 ① ③ ③ ⑤ ⑤"(강 번호 뒤 Gateway, Exercises 순)
//  장문 강처럼 Gateway가 여러 문항이면 "01 ②" "02 ⑤"처럼 따로 적힌 칸을 순서대로 씁니다.
//  테스트편: 남은 원문자를 Test 1부터 28개씩.
function qbEbsQuickKey(lines, items) {
  const C = '①②③④⑤';
  const toks = lines.join(' ').split(/\s+/).filter(Boolean).flatMap(t => /^[①②③④⑤]{2,}$/.test(t) ? t.split('') : [t]);
  const isC = t => t && t.length === 1 && C.indexOf(t) >= 0;
  const units = {};
  items.forEach(it => { if (it.mode !== 'T') { (units[it.unit] = units[it.unit] || []).push(it.label); } });
  const gCount = u => (units[u] || []).filter(l => /-G/.test(l)).length;
  const groupedUnits = Object.keys(units).map(Number).filter(u => gCount(u) > 1).sort((a, b) => a - b);
  const rows = {}, subs = [];
  let i = 0, lastUnit = Math.max(0, ...Object.keys(units).map(Number)), doneUnits = false;
  const circlesFrom = j => { const a = []; while (isC(toks[j])) a.push(toks[j++]); return { a, j }; };
  while (i < toks.length && !doneUnits) {
    const t = toks[i];
    if (/^\d{1,2}$/.test(t)) {
      const n = Number(t);
      if (isC(toks[i + 1])) {
        const r = circlesFrom(i + 1);
        if (r.a.length === 1 && n <= 3 && groupedUnits.length) { subs.push([n, r.a[0]]); i = r.j; continue; }   // 장문 Gateway 칸 "01 ②"
        if (units[n] && !rows[n]) { rows[n] = r.a; i = r.j; if (n === lastUnit) doneUnits = true; continue; }
        i = r.j; continue;
      }
      // "20 02 ③ ⑤ …": 장문 강 번호 + Gateway 칸 번호
      if (/^\d{2}$/.test(toks[i + 1] || '') && isC(toks[i + 2]) && units[n] && gCount(n) > 1 && Number(toks[i + 1]) <= 3) {
        const r = circlesFrom(i + 2);
        subs.push([Number(toks[i + 1]), r.a[0]]); rows[n] = r.a.slice(1); i = r.j; continue;
      }
    }
    i++;
  }
  // Gateway 여러 칸을 장문 강에 나눠 줍니다(01이 다시 나오면 다음 강).
  const subGroups = [];
  subs.forEach(([n, c]) => { if (n === 1 || !subGroups.length) subGroups.push({}); subGroups[subGroups.length - 1][n] = c; });
  const key = {};
  const put = (label, c) => { if (label && c) key[label] = { ans: C.indexOf(c) + 1, topic: '', trans: '', expl: '', struct: '', note: '', group: null, head: null }; };
  Object.keys(units).map(Number).forEach(u => {
    const labels = units[u], g = labels.filter(l => /-G/.test(l)), ex = labels.filter(l => !/-G/.test(l));
    const row = rows[u] || [];
    if (g.length > 1) {
      const sg = subGroups[groupedUnits.indexOf(u)] || {};
      g.forEach((l, k) => put(l, sg[k + 1]));
      ex.forEach((l, k) => put(l, row[k]));
    } else {
      g.forEach(l => put(l, row[0]));
      ex.forEach((l, k) => put(l, row[k + 1]));
    }
  });
  // 테스트편
  const rest = toks.slice(i).filter(isC);
  const tests = {};
  items.forEach(it => { if (it.mode === 'T') (tests[it.test] = tests[it.test] || []).push(it); });
  let p = 0;
  Object.keys(tests).map(Number).sort((a, b) => a - b).forEach(t => {
    const list = tests[t].slice().sort((a, b) => Number(a.label.split('-')[1]) - Number(b.label.split('-')[1]));
    const nMax = Math.max(...list.map(x => Number(x.label.split('-')[1])));
    const ans = rest.slice(p, p + nMax); p += nMax;
    list.forEach(x => put(x.label, ans[Number(x.label.split('-')[1]) - 1]));
  });
  return Object.keys(key).length ? key : null;
}

/* EBS 「정답과 해설」 → { '1-G': {ans, topic, trans, expl, struct}, '1-1': …, 'T1-5': … }
 * 강 머리말 "<b>01</b> 글의 목적 파악", 문항 "<b>G</b> ateway" / "<b>01</b>" / "<b>01~02</b>",
 * 칸: 정답 · 소재 · 해석 · Solution Guide · Structure in Focus · Culture Note
 */
// 판형이 다른 「정답과 해설」(2026 수능특강 등)을 2027 판 줄 모양으로 맞춥니다.
//  - 밑줄 태그(<u>)가 머리말에 섞인 것("<u>01\n정답</u> ③<u>소재</u> …")을 걷어 내고
//  - "정답 ③ 소재 …"처럼 한 줄에 붙은 칸을 나누고
//  - 굵게 표시가 없는 강 머리말·번호·Gateway·Exercises를 2027 판 모양(<b>01</b> …)으로 바꿉니다.
function qbEbsKeyNormalize(text) {
  // 줄 끝에 붙은 문항 번호("…분사구문이다. <u>03" + 다음 줄 "정답</u> ③")는 떼어 냅니다.
  // 머리말 낱말·번호에 걸친 밑줄만 걷어 냅니다. (해석 속 밑줄 친 표현은 그대로)
  const HW = '(?:정답|소재|해석|Exercises|Solution Guide|Structure in Focus|Culture Note)';
  const unU = l => l.replace(new RegExp('<u>(\\s*' + HW + ')', 'g'), '$1').replace(new RegExp('(' + HW + ')\\s*</u>', 'g'), '$1')
    .replace(/^\s*<u>(\d{2}(?:\s*~\s*\d{2})?)\s*(<\/u>)?\s*$/, '$1').replace(/<u>\s*<\/u>/g, '');
  const raw = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const src = [];
  raw.forEach((l, i) => {
    const m = l.match(/^(.*[^\s\d~])\s*(?:<u>)?(\d{2}(?:\s*~\s*\d{2})?)(?:<\/u>)?\s*$/);
    if (m && /^(<u>)?정답/.test((raw[i + 1] || '').trim())) { src.push(unU(m[1])); src.push(m[2]); }
    else src.push(unU(l));
  });
  const out = [];
  const SEC = '(소재|해석|Solution Guide|Structure in Focus|Culture Note)';
  for (let i = 0; i < src.length; i++) {
    let t = src[i].trim();
    if (!t) continue;
    // TEST 1 본문 170~191쪽 01 ② … 28 ⑤01  → 끝에 붙은 첫 문항 번호를 떼어 냅니다.
    let m = t.match(/^(TEST\s*(?:<b>)?\d(?:<\/b>)?.*[①②③④⑤])\s*(\d{2})$/i);
    if (m) { out.push(m[1]); out.push('<b>' + m[2] + '</b>'); continue; }
    // 강 머리말: "01 글의 목적 파악" 다음 줄이 Gateway
    m = t.match(/^(\d{2})\s+([가-힣][가-힣·,()\s\d]*)$/);
    if (m && /^(<b>)?G\s*ateway/.test((src[i + 1] || '').trim())) { out.push('<b>' + m[1] + '</b> ' + m[2]); continue; }
    // Gateway 본문 10쪽
    if (/^G\s*ateway\s+본문\s*\d+/.test(t)) { out.push('<b>G</b> ateway ' + t.replace(/^G\s*ateway\s+/, '')); continue; }
    // 본문 12~15쪽 Exercises
    if (/^본문\s*[\d~\s]+쪽\s*E\s*xercises$/.test(t)) { out.push('<b>E</b> xercises'); continue; }
    // 번호만 있는 줄: 01 / 01~03
    m = t.match(/^(\d{2}(?:\s*~\s*\d{2})?)$/);
    if (m && /^정답/.test((src[i + 1] || '').replace(/<\/?u>/g, '').trim())) { out.push('<b>' + m[1].replace(/\s/g, '') + '</b>'); continue; }
    if (m && /^(\d{2}~\d{2})$/.test(m[1].replace(/\s/g, ''))) { out.push('<b>' + m[1].replace(/\s/g, '') + '</b>'); continue; }
    // "정답 ③소재 …" / "정답 01 ⑤ 02 ②소재 …"
    m = t.match(new RegExp('^(정답\\s*(?:[①②③④⑤]|(?:\\d{2}\\s*[①②③④⑤]\\s*)+))\\s*' + SEC + '\\s*(.*)$'));
    if (m) { out.push(m[1].trim()); out.push((m[2] + ' ' + m[3]).trim()); continue; }
    m = t.match(new RegExp('^(.+?)\\s*' + '(Solution Guide|Structure in Focus|Culture Note)$'));
    if (m && /[가-힣]/.test(m[1])) { out.push(m[1]); out.push(m[2]); continue; }
    out.push(t);
  }
  return out.join('\n');
}
function qbParseEbsKey(text) {
  text = qbEbsKeyNormalize(text);
  const lines = String(text || '').replace(/\r\n?/g, '\n')
    .replace(/[ \t]+(?=<b>\d{2}(?:~\d{2})?<\/b>\s*$)/gm, '\n')
    .replace(/[ \t]+(?=<b>\d{2}<\/b>\s+[가-힣][가-힣·,()\s\d]*$)/gm, '\n')      // 줄 끝에 붙은 강 머리말
    .split('\n').map(l => l.trim()).filter(Boolean);
  const out = {};
  let unit = 0, test = 0, mode = '', item = null, field = null;
  const SECT = { '소재': 'topic', '해석': 'trans', 'Solution Guide': 'expl', 'Structure in Focus': 'struct', 'Culture Note': 'note' };
  const start = (labels, nums) => { item = { labels, nums, ans: {}, topic: [], trans: [], expl: [], struct: [], note: [] }; field = null; labels.forEach(l => { out[l] = item; }); };
  const lab = n => mode === 'T' ? 'T' + test + '-' + n : mode === 'G' ? unit + '-G' + n : unit + '-' + n;
  lines.forEach(l => {
    let m;
    if ((m = l.match(/^TEST\s*(?:<b>)?(\d)(?:<\/b>)?/i))) { test = Number(m[1]); mode = 'T'; item = null; return; }
    if ((m = l.match(/^(?:해설\s*)?<b>(\d{2})<\/b>\s+([가-힣][가-힣·,()\s\d]*)$/)) && !/정답/.test(m[2])) { unit = Number(m[1]); mode = 'U'; item = null; return; }
    if (/^(?:<b>)?G\s*ateway(?:\s*0?1)?(?:<\/b>)?\s*[①②③④⑤]|^(?:<b>)?E\s*xercises\s*0?1(?:<\/b>)?\s*[①②③④⑤]/.test(l)) return;    // 빠른 정답 줄
    if (/^<b>G<\/b>\s*ateway/.test(l) && mode !== 'T') {
      if (out[unit + '-G'] || out[unit + '-G1']) unit++;      // 강 머리말을 놓쳤으면 Gateway로 다음 강
      mode = 'G'; start([unit + '-G'], []); return;
    }
    if (/^<b>E<\/b>\s*xercises$/.test(l)) { mode = 'U'; item = null; return; }
    if ((m = l.match(/^<b>(\d{2})(?:~(\d{2}))?<\/b>$/)) && unit + test > 0) {
      if (mode === 'G') mode = 'U';
      const a = Number(m[1]), b = m[2] ? Number(m[2]) : a, nums = [];
      for (let n = a; n <= b; n++) nums.push(n);
      start(nums.map(n => (mode === 'T' ? 'T' + test : unit) + '-' + n), nums); return;
    }
    if (!item) return;
    if ((m = l.match(/^정답\s+(.*)$/))) {
      const pairs = [...m[1].matchAll(/(\d{2})\s*([①②③④⑤])/g)];
      if (pairs.length) {
        if (mode === 'G') {   // 장문 Gateway: 정답 01 ② 02 ⑤ → 강-G1, 강-G2
          const labels = pairs.map(p => lab(Number(p[1])));
          delete out[unit + '-G']; item.labels = labels; item.nums = pairs.map(p => Number(p[1])); labels.forEach(x => { out[x] = item; });
        }
        pairs.forEach(p => { item.ans[Number(p[1])] = '①②③④⑤'.indexOf(p[2]) + 1; });
      } else { const c = m[1].match(/[①②③④⑤]/); if (c) item.ans[0] = '①②③④⑤'.indexOf(c[0]) + 1; }
      field = null; return;
    }
    const sk = Object.keys(SECT).find(k => l === k || l.indexOf(k + ' ') === 0);
    if (sk) { field = SECT[sk]; const rest = l.slice(sk.length).trim(); if (rest) item[field].push(rest); return; }
    if (/^본문\s*\d+/.test(l) || /^Quick Review/.test(l)) { field = null; return; }
    if (field) item[field].push(l);
  });
  // 문항별로 정리: 묶음의 Solution Guide는 "01 …" "02 …"로 나뉩니다.
  const res = {};
  Object.keys(out).forEach(label => {
    const it = out[label];
    const n = Number(label.split('-').pop().replace(/^G/, '')) || 0;
    const multi = it.labels.length > 1;
    let expl = it.expl.join('\n');
    if (multi) {
      // 앞 문항 풀이 끝에 다음 번호가 이어 붙은 경우("…적절하다. 05 (a), (b)…")도 나눕니다.
      (it.nums || []).forEach(k => { expl = expl.replace(new RegExp('([.다)])\\s+(' + String(k).padStart(2, '0') + ')\\s', 'g'), '$1\n$2 '); });
      const parts = expl.split(/\n?(?=^\d{2}\s)/m);
      const mine = parts.find(p => Number(p.slice(0, 2)) === n);
      expl = mine ? mine.replace(/^\d{2}\s+/, '') : '';
    }
    res[label] = {
      ans: multi ? it.ans[n] : (it.ans[0] || it.ans[n] || Object.values(it.ans)[0]),
      topic: it.topic.join(' '), trans: it.trans.join('\n'), expl: expl.trim(), struct: it.struct.join('\n'), note: it.note.join('\n'),
      group: multi ? it.labels : null, head: multi ? it.labels[0] : null
    };
  });
  return res;
}
// EBS 해설 칸 만들기 (묶음 첫 문항은 묶음 전체 풀이를 함께)
function qbEbsKeyCell(key, label, parts) {
  const k = key[label];
  if (!k) return '';
  const want = [];
  if (parts.topic && k.topic) want.push(['소재', k.topic]);
  if (parts.trans && k.trans) want.push(['해석', k.trans]);
  let expl = k.expl;
  if (k.group && k.head === label) expl = k.group.map(l => key[l] && key[l].expl ? l.split('-').pop().replace(/^G/, '') + '번) ' + key[l].expl : '').filter(Boolean).join('\n');
  if (parts.expl && expl) want.push(['풀이', expl]);
  if (parts.struct && k.struct) want.push(['구문', k.struct]);
  if (!want.length) return '';
  if (want.length === 1 && want[0][0] === '해석') return want[0][1];
  return want.map(([h, t]) => '<b>[' + h + ']</b> ' + t).join('\n');
}
/* ===== QB_HWP_START: 한글(HWP) 학교 기출 시험지 =====
 * 업체 양식(문항마다 발문 끝 [출처 꼬리표], 정답은 발문의 미주, 지문은 테두리 문단)을 문항별로 나눕니다.
 *  - HWP 파일 = 복합 문서(CFB) 안의 BodyText/Section*, DocInfo 스트림 (압축: raw deflate)
 *  - 밑줄·기울임은 글자 모양에서 살리고, 굵게는 문단 일부일 때만 살립니다.
 *  - 테두리가 이어진 문단은 상자 하나 → Box1~4 (5번째 상자부터는 Box4에 <box>…</box>로 이어 붙임)
 *  - "다음 글을 읽고 물음에 답하시오"로 시작하는 묶음: 첫 문항이 지문을 갖고, 나머지는 지문·연계를 연결합니다.
 *    묶음 문항에만 붙는 상자(조건·요약문 등)는 그 문항 질문 칸에 <box>…</box>로 넣습니다(화면은 첫 문항 지문만 보여 주기 때문).
 */
function qbCfbOpen(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const sig = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
  if (!sig.every((b, i) => u8[i] === b)) throw new Error('HWP(한글) 파일이 아닙니다. HWPX라면 한글에서 "다른 이름으로 저장 → HWP"로 바꿔 주세요.');
  const u16 = o => dv.getUint16(o, true), u32 = o => dv.getUint32(o, true);
  const ssz = 1 << u16(30), mssz = 1 << u16(32);
  const nfat = u32(44), dirStart = u32(48), miniCut = u32(56), miniFatStart = u32(60), nMini = u32(64), difStart = u32(68), nDif = u32(72);
  const secOff = i => 512 + i * ssz;
  const difat = [];
  for (let i = 0; i < 109; i++) difat.push(u32(76 + i * 4));
  let x = difStart;
  for (let k = 0; k < nDif && x < 0xFFFFFFFA; k++) { const o = secOff(x); for (let i = 0; i < ssz / 4 - 1; i++) difat.push(u32(o + i * 4)); x = u32(o + ssz - 4); }
  const fat = [];
  difat.slice(0, nfat).forEach(s => { const o = secOff(s); for (let i = 0; i < ssz / 4; i++) fat.push(u32(o + i * 4)); });
  const chain = (start, table) => { const out = []; let c = start, guard = 0; while (c < 0xFFFFFFFA && guard++ < 1e6) { out.push(c); c = table[c]; } return out; };
  const readBig = (start, size) => {
    const ids = chain(start, fat), out = new Uint8Array(ids.length * ssz);
    ids.forEach((s, i) => out.set(u8.subarray(secOff(s), secOff(s) + ssz), i * ssz));
    return size == null ? out : out.subarray(0, size);
  };
  const dir = readBig(dirStart), ddv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
  const ents = [];
  for (let i = 0; i < dir.length / 128; i++) {
    const o = i * 128, nl = ddv.getUint16(o + 64, true);
    let name = ''; for (let k = 0; k < Math.max(0, nl - 2); k += 2) name += String.fromCharCode(ddv.getUint16(o + k, true));
    ents.push({ name, type: dir[o + 66], l: ddv.getUint32(o + 68, true), r: ddv.getUint32(o + 72, true), c: ddv.getUint32(o + 76, true), start: ddv.getUint32(o + 116, true), size: ddv.getUint32(o + 120, true) });
  }
  const root = ents[0];
  const ministream = root.size ? readBig(root.start, root.size) : new Uint8Array(0);
  const minifat = [];
  if (nMini) chain(miniFatStart, fat).forEach(s => { const o = secOff(s); for (let i = 0; i < ssz / 4; i++) minifat.push(u32(o + i * 4)); });
  const readMini = (start, size) => {
    const ids = chain(start, minifat), out = new Uint8Array(ids.length * mssz);
    ids.forEach((s, i) => out.set(ministream.subarray(s * mssz, (s + 1) * mssz), i * mssz));
    return out.subarray(0, size);
  };
  const paths = {};
  const walk = (idx, prefix, depth) => {
    if (idx === 0xFFFFFFFF || idx >= ents.length || depth > 64) return;
    const e = ents[idx];
    walk(e.l, prefix, depth + 1); walk(e.r, prefix, depth + 1);
    const p = prefix + e.name;
    if (e.type === 2) paths[p] = e;
    if (e.type === 1) walk(e.c, p + '/', depth + 1);
    if (e.type === 5) walk(e.c, '', depth + 1);
  };
  walk(0, '', 0);
  return {
    names: Object.keys(paths),
    get: p => { const e = paths[p]; if (!e) return null; return e.size < miniCut ? readMini(e.start, e.size) : readBig(e.start, e.size); }
  };
}
// raw deflate 풀기 (순수 JS). 브라우저 DecompressionStream은 HWP 압축 끝의 군더더기 바이트에서 오류를 내며
// 마지막 조각을 버리므로, 작은 풀기 함수를 직접 둡니다. (시험(node)에서는 window.QB_INFLATE_RAW로 바꿔 끼울 수 있음)
function qbInflateRaw(u8) {
  if (typeof window !== 'undefined' && window.QB_INFLATE_RAW) return Promise.resolve(window.QB_INFLATE_RAW(u8));
  try { return Promise.resolve(qbInflateSync(u8)); } catch (e) { return Promise.reject(e); }
}
const QB_INF = (() => {
  const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const CLORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  // 허프만 표: counts[len], symbols[] (정규 허프만)
  const build = (lens, n) => {
    const counts = new Uint16Array(16), offs = new Uint16Array(16), syms = new Uint16Array(n);
    for (let i = 0; i < n; i++) counts[lens[i]]++;
    counts[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + counts[i - 1];
    for (let i = 0; i < n; i++) if (lens[i]) syms[offs[lens[i]]++] = i;
    return { counts, syms };
  };
  const fixedL = (() => { const l = new Uint8Array(288); l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288); return build(l, 288); })();
  const fixedD = (() => { const l = new Uint8Array(30).fill(5); return build(l, 30); })();
  return { LBASE, LEXT, DBASE, DEXT, CLORD, build, fixedL, fixedD };
})();
function qbInflateSync(src) {
  const I = QB_INF;
  let pos = 0, bit = 0, bitCnt = 0;
  let out = new Uint8Array(Math.max(1024, src.length * 4)), op = 0;
  const need = n => { if (op + n > out.length) { let sz = out.length * 2; while (sz < op + n) sz *= 2; const o = new Uint8Array(sz); o.set(out.subarray(0, op)); out = o; } };
  const bits = n => {
    while (bitCnt < n) { if (pos >= src.length) throw new Error('EOF'); bit |= src[pos++] << bitCnt; bitCnt += 8; }
    const v = bit & ((1 << n) - 1); bit >>>= n; bitCnt -= n; return v;
  };
  const decode = t => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = t.counts[len];
      if (code - c < first) return t.syms[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error('허프만 코드 오류');
  };
  try {
    let last = 0;
    while (!last) {
      last = bits(1);
      const type = bits(2);
      if (type === 0) {
        bit = 0; bitCnt = 0;
        if (pos + 4 > src.length) break;
        const len = src[pos] | (src[pos + 1] << 8); pos += 4;
        need(len); out.set(src.subarray(pos, pos + len), op); op += len; pos += len;
        continue;
      }
      let lt, dt;
      if (type === 1) { lt = I.fixedL; dt = I.fixedD; }
      else if (type === 2) {
        const hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
        const cl = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) cl[I.CLORD[i]] = bits(3);
        const ct = I.build(cl, 19);
        const lens = new Uint8Array(hlit + hdist);
        for (let i = 0; i < hlit + hdist;) {
          const sym = decode(ct);
          if (sym < 16) lens[i++] = sym;
          else {
            let rep = 0, val = 0;
            if (sym === 16) { val = lens[i - 1]; rep = 3 + bits(2); }
            else if (sym === 17) rep = 3 + bits(3);
            else rep = 11 + bits(7);
            while (rep-- && i < hlit + hdist) lens[i++] = val;
          }
        }
        lt = I.build(lens.subarray(0, hlit), hlit); dt = I.build(lens.subarray(hlit), hdist);
      } else throw new Error('압축 형식 오류');
      for (;;) {
        let sym = decode(lt);
        if (sym < 256) { need(1); out[op++] = sym; continue; }
        if (sym === 256) break;
        sym -= 257;
        const len = I.LBASE[sym] + bits(I.LEXT[sym]);
        const ds = decode(dt);
        const dist = I.DBASE[ds] + bits(I.DEXT[ds]);
        need(len);
        for (let k = 0; k < len; k++, op++) out[op] = out[op - dist];
      }
    }
  } catch (e) { if (!op) throw e; }     // 끝의 군더더기에서 멈춰도 그때까지 푼 내용은 씁니다
  return out.subarray(0, op);
}
function qbHwpRecords(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = [];
  let i = 0;
  while (i + 4 <= u8.length) {
    const h = dv.getUint32(i, true); i += 4;
    let size = (h >>> 20) & 0xFFF;
    if (size === 0xFFF) { size = dv.getUint32(i, true); i += 4; }
    out.push({ tag: h & 0x3FF, lvl: (h >>> 10) & 0x3FF, b: u8.subarray(i, i + size) });
    i += size;
  }
  return out;
}
const QB_HWP_EXT = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
// 문단 글자 + 글자 모양(밑줄·기울임·굵게) → '<u>…</u>' 태그가 들어간 한 줄 글
function qbHwpParaText(b, shapes, charAttr) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = b.length >> 1;
  const chars = [];      // { ch, pos }
  for (let i = 0; i < n;) {
    const c = dv.getUint16(i * 2, true);
    if (c < 32) {
      if (c === 9) chars.push({ ch: ' ', pos: i });
      else if (c === 10) chars.push({ ch: '\n', pos: i });
      else if (c === 24 || c === 30) chars.push({ ch: c === 24 ? '-' : ' ', pos: i });
      else if (c === 31) chars.push({ ch: ' ', pos: i });
      i += QB_HWP_EXT.has(c) ? 8 : 1;
      continue;
    }
    // 글 속 <보기>·<조건>이 태그로 읽히지 않게 꺾쇠를 한글 꺾쇠로 바꿉니다.
    const ch = c === 60 ? '〈' : c === 62 ? '〉' : String.fromCharCode(c);
    chars.push({ ch: ch, pos: i });
    i++;
  }
  const attrAt = pos => { let a = 0; for (const s of shapes) { if (s.pos <= pos) a = charAttr[s.id] || 0; else break; } return a; };
  const marks = chars.map(c => { const a = attrAt(c.pos); return { u: ((a >> 2) & 3) === 1 || ((a >> 2) & 3) === 3, i: !!(a & 1), b: !!(a & 2) }; });
  const vis = chars.map((c, k) => /\S/.test(c.ch) ? k : -1).filter(k => k >= 0);
  // 굵게가 문단 대부분(90% 이상)이면 문단 서식이라 보고 버립니다.
  const boldAll = vis.length && vis.filter(k => marks[k].b).length >= vis.length * 0.9;
  let out = '', open = { u: false, i: false, b: false };
  const order = ['b', 'i', 'u'];
  chars.forEach((c, k) => {
    const m = marks[k], want = { u: m.u, i: m.i, b: m.b && !boldAll };
    // 공백만 바뀌는 곳에서는 태그를 바꾸지 않습니다(밑줄이 단어 사이 공백까지 이어지게).
    if (/\s/.test(c.ch)) { out += c.ch; return; }
    order.slice().reverse().forEach(t => { if (open[t] && !want[t]) { out += '</' + t + '>'; open[t] = false; } });
    order.forEach(t => { if (!open[t] && want[t]) { out += '<' + t + '>'; open[t] = true; } });
    out += c.ch;
  });
  // 닫는 태그를 끝 공백 앞에
  const tail = out.match(/\s*$/)[0];
  out = out.slice(0, out.length - tail.length);
  order.slice().reverse().forEach(t => { if (open[t]) out += '</' + t + '>'; });
  return (out + tail).replace(/<(u|i|b)>(\s*)<\/\1>/g, '$2');
}
// HWP → 문단 목록: { text, border, endnote(정답 글) | null, header(머리말 글) }
async function qbHwpRead(buf) {
  const cfb = qbCfbOpen(new Uint8Array(buf));
  const fh = cfb.get('FileHeader');
  if (!fh) throw new Error('HWP 파일 머리를 읽지 못했습니다.');
  const flags = new DataView(fh.buffer, fh.byteOffset, fh.byteLength).getUint32(36, true);
  if (flags & 2) throw new Error('암호가 걸린 HWP 파일입니다. 한글에서 암호를 풀고 저장해 주세요.');
  if (flags & 4) throw new Error('배포용 HWP 파일이라 읽을 수 없습니다.');
  const comp = !!(flags & 1);
  const raw = async p => { const d = cfb.get(p); return d && comp ? qbInflateRaw(d) : d; };
  // 글자 모양(밑줄 등)·문단 테두리
  const di = qbHwpRecords(await raw('DocInfo'));
  const charAttr = [], paraBorder = [], borderLines = [];
  di.forEach(r => {
    const dv = new DataView(r.b.buffer, r.b.byteOffset, r.b.byteLength);
    if (r.tag === 21) charAttr.push(r.b.length >= 50 ? dv.getUint32(46, true) : 0);
    if (r.tag === 25) paraBorder.push(r.b.length >= 34 ? dv.getUint16(32, true) : 0);
    if (r.tag === 20) borderLines.push([0, 1, 2, 3].map(k => r.b[2 + k * 6]));
  });
  const hasBorder = psId => { const bid = paraBorder[psId]; const l = bid > 0 ? borderLines[bid - 1] : null; return !!(l && l.some(x => x)); };
  const secs = cfb.names.filter(n => /^BodyText\/Section\d+$/.test(n)).sort((a, b) => Number(a.slice(16)) - Number(b.slice(16)));
  const paras = [], header = [];
  for (const sp of secs) {
    const recs = qbHwpRecords(await raw(sp));
    let cur = null;            // 지금 문단(맨 위 단계)
    let ctx = null;            // 문단 안 조종(미주·머리말·표)의 { kind, lvl }
    let innerShapes = [], innerPs = 0;   // (안쪽 문단은 글자 모양 없이 글만 씁니다)
    for (let k = 0; k < recs.length; k++) {
      const r = recs[k], dv = new DataView(r.b.buffer, r.b.byteOffset, r.b.byteLength);
      if (ctx && r.lvl <= ctx.lvl) ctx = null;
      if (r.tag === 66) {                      // 문단 머리
        const ps = r.b.length >= 10 ? dv.getUint16(8, true) : 0;
        if (r.lvl === 0) { cur = { text: '', border: hasBorder(ps), shapes: [], endnote: null, inTable: false }; paras.push(cur); }
        else innerPs = ps;
        continue;
      }
      if (r.tag === 68) {                      // 글자 모양 위치
        const sh = [];
        for (let i = 0; i + 8 <= r.b.length; i += 8) sh.push({ pos: dv.getUint32(i, true), id: dv.getUint32(i + 4, true) });
        if (r.lvl === 1 && cur && !ctx) cur.shapes = sh; else innerShapes = sh;
        continue;
      }
      if (r.tag === 71) {                      // 조종 머리
        const id = String.fromCharCode(r.b[3], r.b[2], r.b[1], r.b[0]);
        if (!ctx) {
          if (id === 'en  ') { ctx = { kind: 'en', lvl: r.lvl }; if (cur) cur.endnote = []; }
          else if (id === 'head' || id === 'foot') ctx = { kind: id, lvl: r.lvl };
          else if (id === 'tbl ') { ctx = { kind: 'tbl', lvl: r.lvl }; if (cur) cur.table = []; }
          else if (id === 'gso ') { ctx = { kind: 'gso', lvl: r.lvl }; if (cur) cur.picture = true; }
        }
        continue;
      }
      if (r.tag === 67) {                      // 문단 글자
        if (ctx) {
          const t = qbHwpParaText(r.b, [], charAttr).trim();
          if (ctx.kind === 'en' && cur) cur.endnote.push(t);
          else if (ctx.kind === 'head') header.push(t);
          else if (ctx.kind === 'tbl' && cur) cur.table.push(t);
          else if (ctx.kind === 'gso' && cur && t) (cur.gsoText = cur.gsoText || []).push(t);
          innerShapes = [];
        } else if (cur && r.lvl === 1) {
          cur.rawText = r.b;
        }
        continue;
      }
    }
    // 문단 글자는 글자 모양 위치가 함께 있어야 하므로 마지막에 만듭니다.
    paras.forEach(p => { if (p.rawText) { p.text = qbHwpParaText(p.rawText, p.shapes, charAttr); delete p.rawText; } });
  }
  return { paras: paras, header: header.filter(Boolean) };
}

// 꼬리표 정리: "올림포스 기출1 16강 1번" 등. 문항 끝 [..]만 떼어 냅니다([A]·[B] 같은 지문 표시는 제외).
function qbHwpTakeTag(stem) {
  const m = String(stem).match(/^(.*?)\s*\[([^\[\]]{2,60})\]?\s*$/);
  if (!m || /^[A-E]$/.test(m[2].trim())) return { stem: String(stem).trim(), tag: '' };
  return { stem: m[1].trim(), tag: m[2].replace(/\s+/g, ' ').trim() };
}
// 시험 정보: 머리말 "2024년 고1 영어 2학기 기말기출 광문고등학교" + "YBM(박준언)" (없으면 파일 이름)
function qbHwpExamInfo(header, fileName) {
  const h = header.join(' ').replace(/\s+/g, ' ');
  const fn = String(fileName || '').replace(/\.hwp$/i, '');
  const year = (h.match(/(20\d{2})\s*년/) || fn.match(/(20\d{2})\s*년/) || [])[1] || '';
  const grade = (h.match(/([고중])\s*([1-3])/) || fn.match(/([고중])\s*([1-3])/) || []);
  const term = (h.match(/([12])\s*학기\s*(중간|기말)/) || fn.match(/([12])\s*학기_?\s*(중간|기말)/) || []);
  const school = (h.match(/([가-힣A-Za-z]+(?:고등학교|여자고등학교|중학교))/) || fn.match(/([가-힣A-Za-z]+(?:고등학교|중학교))/) || [])[1] || '';
  // 교과서: 머리말 두 번째 줄 "YBM(박준언)" 또는 파일 이름 끝 "영어_YBM박준언" · 부교재만 내는 학교는 "부교재"
  let book = (header[1] || '').trim();
  if (!book || book.length > 30) { const fm = fn.match(/_영어_([^_]+)$/) || fn.match(/_(부교재)$/); book = fm ? fm[1] : ''; }
  const g = grade[1] ? grade[1] + grade[2] : '';
  const label = [year, g, term[1] ? term[1] + '학기 ' + term[2] : '', school].filter(Boolean).join(' ') + (book ? ' · ' + book : '');
  return { year: year, grade: g, gradeCode: g ? (g[0] === '고' ? 'h' : 'm') + g[1] : '', term: term[1] ? term[1] + '학기 ' + term[2] : '', school: school, book: book, label: label };
}
// 정답(미주) → 정답 칸: ④ → 4, "②, ④" → 2,4, 서술형은 줄을 " / "로
function qbHwpAnswer(lines) {
  const t = lines.map(x => String(x || '').replace(/<\/?[a-z]+>/g, '').trim()).filter(Boolean);
  const all = t.join(' ');
  if (/^[\s①②③④⑤,·/와과및]+$/.test(all) && /[①②③④⑤]/.test(all)) return [...all.matchAll(/[①②③④⑤]/g)].map(m => '①②③④⑤'.indexOf(m[0]) + 1).join(',');
  return t.join(' / ');
}
// 학교 시험 문구까지 보는 유형 짐작 (모의고사 문구는 qbGuessType이 먼저 봅니다)
function qbHwpGuessType(stem) {
  const s = String(stem || '').replace(/<[^>]+>/g, '');
  if (/들어갈\s*곳|들어가기에\s*가장/.test(s)) return '삽입';
  if (/어법/.test(s)) return '어법';
  if (/영영\s*(풀이|뜻풀이|의미)/.test(s)) return '영영풀이';
  if (/문맥상\s*쓰임|쓰임이\s*적절하지|의미상.*(단어|낱말)|낱말|어휘/.test(s)) return '어휘';
  if (/나열|배열한\s*것|순서/.test(s)) return '순서';
  if (/일치하지\s*않는/.test(s)) return '불일치';
  if (/쓰임이\s*같은/.test(s)) return '어법';
  const t = qbGuessType(s, 0);
  if (t) return t;
  if (/답할\s*수\s*없는|언급되지\s*않은|알\s*수\s*없는/.test(s)) return '불일치';
  if (/알\s*수\s*있는|답할\s*수\s*있는/.test(s)) return '일치';
  if (/(들어갈|알맞은).*(말|표현|것)|짝지어진|짝지은/.test(s)) return '빈칸';
  if (/가리키는/.test(s)) return '지칭';
  if (/(적절하지|옳지|맞지)\s*않은|어색한|틀린|추론할\s*수\s*없는|벗어난/.test(s)) return '불일치';
  if (/(적절한|옳은|바르게|맞는)\s*(것|설명|발언|학생)|추론할\s*수\s*있는/.test(s)) return '일치';
  if (/않은|없는/.test(s)) return '불일치';
  return '';
}
// 서술형 정답 → 사이트 채점 형식
//   빈칸이 여럿이면 || 로 나눔 (학생 화면에 (A)(B)(C) 입력칸이 따로 생김 — 앞의 "(A)"·"(1)"·"ⓐ:" 표시는 뺌)
//   한 칸의 다른 정답은 / 로 나눔 ("study 또는 try" → "study / try", "classifying(or classification)" → "classifying / classification")
//   낱말 하나만 바꿔도 되면 [ ] ("would [will]" → "[would/will]", "assess(judge)" → "[assess/judge]")
//   문장 가운데 괄호 낱말은 넣어도 안 넣어도 정답 ("posted (all) the" → "posted [all/] the")
function qbHwpEssayAnswer(lines) {
  const warn = [];
  const parts = lines.map(x => String(x || '').replace(/<\/?[a-z]+>/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim()).filter(Boolean)
    .map(l => l.replace(/^\s*(?:\(\s*[A-Za-z0-9]\s*\)|[ⓐ-ⓩ①-⑳㉠-㉻])(?![-–~])\s*[:：,.]?\s*/, ''));   // "(B)-(D)-(A)" 순서 답은 그대로
  const out = parts.map(l => {
    let x = l;
    if (/\S\/\S/.test(x.replace(/\[[^\]]*\]/g, '').replace(/\([^)]*\)/g, ''))) warn.push('서술형 정답에 띄어 쓰지 않은 / 가 있습니다. / 는 "다른 정답" 구분이라 [가/나]로 고쳐 주세요: ' + l);
    x = x.replace(/\s*\(\s*or\s+([^)]+)\)/gi, (m, a) => ' / ' + a.trim());
    x = x.replace(/\s+또는\s+/g, ' / ');
    x = x.replace(/([A-Za-z']+)\s*\[\s*([A-Za-z' ]+?)\s*\]/g, '[$1/$2]');
    x = x.replace(/([A-Za-z']+)\(([A-Za-z' ]+)\)/g, '[$1/$2]');
    x = x.replace(/(\s)\(([A-Za-z' ]+)\)(?=\s+[A-Za-z])/g, '$1[$2/]');
    if (/\([^)]*[A-Za-z가-힣]{2,}[^)]*\)/.test(x)) warn.push('서술형 정답의 ( )는 "빼도 되는 말"로 채점됩니다. 다른 정답이라는 뜻이면 [가/나]로 고쳐 주세요: ' + l);
    if (/[가-힣]{2,}/.test(x) && !/[A-Za-z]{3,}/.test(x)) warn.push('우리말 답은 글자가 조금만 달라도 오답이 됩니다. 확인해 주세요.');
    return x.replace(/\s+/g, ' ').trim();
  });
  return { answer: out.join(' || '), warn: warn };
}
const QB_HWP_WRITE = /쓰시오|완성하시오|서술하시오|고쳐\s*쓰|배열하시오|찾아\s*(쓰|적)|영작|영어로\s*(옮기|쓰)|조건.*맞게|답하시오\.?$/;
function qbHwpParse(doc, fileName, opts) {
  opts = opts || {};
  const info = qbHwpExamInfo(doc.header, fileName);
  const paras = doc.paras;
  // 출제 범위 표 다음부터 문항
  let i0 = paras.findIndex(p => p.table && p.table.some(t => /출제\s*범위/.test(t)));
  i0 = i0 >= 0 ? i0 + 1 : 0;
  // 맨 끝 '정답' 쪽: 한글이 미주(정답)를 모아 찍는 쪽의 제목("2024년 고1 … 기말" + "정답")입니다.
  // 정답은 미주에서 이미 읽으므로, 이 제목부터 끝까지는 문항으로 읽지 않습니다(마지막 문항에 붙지 않게).
  const plainOf = p => String(p.text || '').replace(/<\/?[a-z]+>/g, '').trim();
  let iEnd = paras.length;
  for (let k = paras.length - 1; k >= i0; k--) {
    if (paras[k].endnote) break;
    if (/^정\s*답$/.test(plainOf(paras[k]))) {
      iEnd = k;
      let t = k - 1;
      while (t >= i0 && !paras[t].endnote && (!plainOf(paras[t]) || /^20\d{2}\s*년.*(기말|중간|학기)/.test(plainOf(paras[t])))) t--;
      iEnd = t + 1;
      break;
    }
  }
  if (iEnd === paras.length) {        // '정답' 글자 없이 시험 제목만 남은 경우
    let k = paras.length - 1;
    while (k >= i0 && !paras[k].endnote && !plainOf(paras[k])) k--;
    if (k >= i0 && !paras[k].endnote && /^20\d{2}\s*년.*(기말|중간|학기)/.test(plainOf(paras[k]))) iEnd = k;
  }
  const items = [];
  let group = null;            // { tag, head: 첫 문항, boxes }
  let pending = null;          // 묶음 머리말 뒤, 첫 문항 앞의 지문 상자
  let q = null;
  let lastBorder = false;
  const isOpt = t => /^\s*①/.test(t);
  const isAnswerLine = t => /^\s*(\(?[A-Ea-eⓐ-ⓔ]\)?\s*)?[_＿]{4,}/.test(t) || /^\s*(\([A-E]\)\s*[_＿]{3,}\s*)+$/.test(t) || /^\s*[_＿]{4,}\s*$/.test(t);
  const isLabel = t => /^\s*[<\[〈＜(]\s*(보기|조건|예시|Example|보 기|조 건)\s*[>\]〉＞)]/.test(t.replace(/<\/?[a-z]+>/g, ''));
  const pushBox = (list, text, join) => { if (join && list.length && !isLabel(text)) list[list.length - 1] += '\n' + text; else list.push(text); };
  for (let i = i0; i < iEnd; i++) {
    const p = paras[i];
    // 서술형 답 칸 "정답: It ______"은 답 쓰는 틀만 남깁니다("정답:" 글자는 학생 화면에서 헷갈림).
    const text = String(p.text || '').replace(/\s+$/g, '').replace(/(^|\s)정\s*답\s*[:：]\s*(?=.*[_＿]{3,})/g, '$1');
    const plain = text.replace(/<\/?[a-z]+>/g, '').trim();
    if (p.endnote) {                                        // 문항 시작
      const tg = qbHwpTakeTag(text);
      // 묶음 뒤에 "다음 …"으로 시작하는 새 문항이 오면 묶음이 끝난 것입니다("윗글"을 가리키면 묶음 문항).
      // 묶음 문항은 꼬리표가 없거나 "윗글"을 가리킵니다. 제 꼬리표를 단 새 문항이 오면 묶음이 끝납니다.
      if (group && group.head && tg.tag && !/윗\s*글|위\s*글/.test(tg.stem)) group = null;
      q = { stemRaw: tg.stem, tag: tg.tag, answer: qbHwpAnswer(p.endnote), answerLines: p.endnote, boxes: [], own: [], options: [], group: group, picture: !!p.picture };
      if (!q.tag && group) q.tag = group.tag;
      if (group && !group.head) { group.head = q; q.boxes = pending || []; pending = null; }
      items.push(q);
      lastBorder = false;
      continue;
    }
    if (!plain && !p.table && !p.picture) { lastBorder = false; continue; }
    if (!p.border && /물음에\s*답하시오|읽고.*답하시오/.test(plain) && !isOpt(plain)) {   // 묶음 머리말
      const tg = qbHwpTakeTag(text);
      group = { tag: tg.tag, head: null, intro: tg.stem };
      pending = []; q = null; lastBorder = false;
      continue;
    }
    if (p.table && !plain) {                                // 표: 칸을 | 로 이어 한 상자로
      const box = '<table>' + p.table.join(' | ') + '</table>';
      const into = q ? (q.group && q.group.head !== q ? q.own : q.boxes) : pending;
      if (into) into.push(box);
      if (q) q.warn = (q.warn || []).concat(['표가 있습니다. 칸 나눔을 확인해 주세요.']);
      lastBorder = false; continue;
    }
    if (p.picture && !plain) { if (q) q.warn = (q.warn || []).concat(['그림이 있습니다. 그림은 직접 넣어 주세요.']); continue; }
    if (!q && pending) {                                    // 묶음 지문
      if (p.border) pushBox(pending, text, lastBorder);
      else if (/^[↓⇩]$/.test(plain)) pending.push('<c>⇩</c>');
      else pushBox(pending, text, false);
      lastBorder = p.border; continue;
    }
    if (!q) continue;
    if (!p.border && (isOpt(plain) || (q.options.length && /^\s*[②③④⑤]/.test(plain)))) {                        // 선택지 (한 줄에 여러 개일 수도)
      const parts = plain.split(/(?=[①②③④⑤])/).map(s => s.trim()).filter(Boolean);
      const rawParts = text.split(/(?=[①②③④⑤])/).map(s => s.trim()).filter(Boolean);
      (rawParts.length === parts.length ? rawParts : parts).forEach(s => q.options.push(s.replace(/^[①②③④⑤]\s*/, '')));
      lastBorder = false; continue;
    }
    if (isAnswerLine(plain) || /^\s*(정답|답)\s*[:：]?\s*[_＿\s]+$/.test(plain)) { lastBorder = false; continue; }   // 서술형 답 쓰는 칸
    const target = (q.group && q.group.head !== q) ? q.own : q.boxes;
    if (p.border) pushBox(target, text, lastBorder);
    else if (/^[↓⇩]$/.test(plain)) target.push('<c>⇩</c>');
    else if (!target.length && !q.options.length && /[가-힣]/.test(plain) && plain.length < 120 && !/[A-Za-z]{4,}.*[A-Za-z]{4,}/.test(plain)) q.stemRaw += ' ' + text;   // 발문 다음 줄
    else pushBox(target, text, false);
    lastBorder = p.border;
  }
  // 문항 → 문제은행 칸
  const base = Number(opts.numBase) || 0;
  items.forEach((it, k) => { it.num = base + k + 1; });
  return items.map(it => {
    const v = new Array(18).fill('');
    const warnings = (it.warn || []).slice();
    let stem = qbNormalizeStem(it.stemRaw);
    const isMember = it.group && it.group.head && it.group.head !== it;
    let own = it.own || [];
    let boxes = it.boxes || [];
    let link = null;
    if (isMember) {
      // 묶음 문항에 붙은 긴 글(새 지문)은 따로 서는 문항으로, 짧은 상자는 질문 칸에 넣습니다.
      const longOwn = own.filter(b => b.replace(/<[^>]+>/g, '').length > 400);
      if (longOwn.length && !/윗\s*글|위\s*글/.test(it.stemRaw)) { boxes = own; own = []; warnings.push('묶음 문항인데 지문이 따로 있어 연계하지 않고 따로 넣었습니다. 확인해 주세요.'); }
      else {
        link = { head: it.group.head.num, rows: [3].concat(it.group.head.boxes.slice(0, 4).map((_, i) => 6 + i)) };
        if (own.length) stem += own.map(b => '\n<box>' + b + '</box>').join('');
      }
    }
    // 상자 4개 초과: 5번째부터 Box4에 <box>로 이어 붙임
    if (boxes.length > 4) {
      const rest = boxes.slice(3);
      boxes = boxes.slice(0, 3).concat([rest.map(b => /^<c>/.test(b) ? b : '<box>' + b + '</box>').join('\n')]);
      // (상자 4개 초과는 흔하므로 경고 대신 그대로 이어 붙입니다)
    }
    boxes = boxes.map(b => b.replace(/^[ \t\u3000]+/gm, '').trim());
    boxes.forEach((b, i) => { v[6 + i] = b; });
    v[5] = stem;
    // 유형
    let type = qbHwpGuessType(stem);
    const passageHasMarks = /[①②③④⑤]/.test(boxes.join('\n'));
    if (!it.options.length && !passageHasMarks && (QB_HWP_WRITE.test(stem) || !type)) type = '서술형';
    else if (QB_HWP_WRITE.test(stem) && !it.options.length) type = '서술형';
    if (!type) { type = it.options.length ? '' : '서술형'; if (!type) warnings.push('유형을 정하지 못했습니다.'); }
    v[2] = type;
    it.options.slice(0, 5).forEach((o, i) => { v[10 + i] = qbCleanOption(o, type); });
    if (it.options.length > 5) warnings.push('선택지가 5개보다 많습니다.');
    if (it.options.length && it.options.length < 5 && type !== '서술형') warnings.push('선택지를 ' + it.options.length + '개만 찾았습니다.');
    // 객관식(①~⑤)이 아니면 서술형 채점 형식으로 바꿉니다.
    if (it.answerLines && !/^[\d,]+$/.test(it.answer || '')) {
      const ea = qbHwpEssayAnswer(it.answerLines);
      it.answer = ea.answer;
      ea.warn.forEach(w => warnings.push(w));
      // 사이트는 유형이 '서술형'일 때만 글로 채점하므로, 글 답이면 유형을 서술형으로 맞춥니다.
      if (type !== '서술형') { if (type) warnings.push('정답이 글이라 유형을 "' + type + '" → 서술형으로 바꿨습니다.'); type = '서술형'; v[2] = type; const k = warnings.indexOf('유형을 정하지 못했습니다.'); if (k >= 0) warnings.splice(k, 1); }
    }
    v[15] = it.answer || '';
    if (!v[15]) warnings.push('정답(미주)이 없습니다.');
    if (!v[6] && !link) warnings.push('지문이 비어 있습니다.');
    v[17] = info.label;
    return { num: it.num, type: type, v: v, link: link, warnings: warnings, tag: it.tag, exam: info, file: fileName };
  });
}
/* ===== QB_HWP_END ===== */

/* ===== QB_PARSER_END ===== */

/* ===== QB_PDF_START: PDF 파일에서 시험지 글 꺼내기 =====
 * 복사·붙여넣기는 기울임·밑줄·문단 정보를 버리지만, PDF 파일 안에는 남아 있습니다.
 *  - 기울임: 글자 모양 행렬의 기울기(transform[2])가 0이 아님 → <i>
 *  - 밑줄: 글자 바로 아래에 그려진 가는 가로선 → <u> (단어 단위로 맞춤)
 *  - 문단: 첫 줄 들여쓰기·짧은 줄 끝 → 줄바꿈 / 나머지 줄은 이어 붙임
 *  - 좌우 2단: 가운데 세로선(없으면 페이지 가운데) 기준으로 왼쪽 단 → 오른쪽 단 순서
 *  - 머리말·쪽 번호는 본문 영역(가운데 세로선의 위아래 끝) 밖이라 뺍니다.
 *  - 작은 글씨로 *로 시작하는 줄(각주) → <r>*…</r>
 */
const QB_PDFJS_VER = '6.2.108';
function qbPdfJsBase() { return window.QB_PDFJS_BASE || ('https://cdn.jsdelivr.net/npm/pdfjs-dist@' + QB_PDFJS_VER + '/build/'); }
let _qbPdfJs = null;
function qbLoadPdfJs() {
  if (_qbPdfJs) return _qbPdfJs;
  const base = qbPdfJsBase();
  _qbPdfJs = import(base + 'pdf.min.mjs').then(lib => { lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs'; return lib; })
    .catch(err => { _qbPdfJs = null; throw new Error('PDF 읽기 도구를 불러오지 못했습니다(인터넷 연결 확인): ' + (err.message || err)); });
  return _qbPdfJs;
}

// PDF 열기: 한글 글꼴(CMap)·표준 글꼴 자료 위치를 함께 알려 줍니다.
function qbPdfOpen(pdfjs, data) {
  const base = typeof window !== 'undefined' ? qbPdfJsBase() : (globalThis.QB_PDFJS_BASE || '');
  const root = base.replace(/build\/?$/, '');
  const o = { data: data, disableFontFace: true, isEvalSupported: false };
  if (root) { o.cMapUrl = root + 'cmaps/'; o.cMapPacked = true; o.standardFontDataUrl = root + 'standard_fonts/'; o.wasmUrl = root + 'wasm/'; }
  return pdfjs.getDocument(o).promise;
}
// 글꼴 이름에 Italic·Oblique가 있으면 기울임 글꼴
function qbFontStyleFn(page) {
  const memo = {};
  return id => {
    if (id in memo) return memo[id];
    let it = false, bd = false;
    try {
      if (page.commonObjs.has(id)) {
        const f = page.commonObjs.get(id), n = (f && f.name) || '';
        it = !!(f && (f.italic || /italic|oblique/i.test(n)));
        bd = !!(f && (f.bold || f.black || /bold|black|heavy|demi/i.test(n)));
      }
    } catch (e) { /* 모르면 보통 글꼴 */ }
    return (memo[id] = { it, bd });
  };
}
// 행렬 곱 (PDF 변환 행렬 [a b c d e f])
function qbMul(m, n) {
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}
// 그리기 명령에서 가는 가로선(밑줄 후보)과 긴 세로선(단 구분선)을 모읍니다. 좌표는 PDF 좌표(아래가 0).
function qbPdfSegments(ops, OPS) {
  const hs = [], vs = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const P = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
  const addLine = (a, b) => {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    if (y1 - y0 <= 1.6 && x1 - x0 >= 1.5) hs.push({ x0, x1, y: (y0 + y1) / 2 });
    else if (x1 - x0 <= 1.6 && y1 - y0 >= 200) vs.push({ x: (x0 + x1) / 2, y0, y1 });
  };
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], args = ops.argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === OPS.transform) ctm = qbMul(ctm, args);
    else if (fn === OPS.paintFormXObjectBegin && args && args[0]) { stack.push(ctm); const m = args[0]; ctm = qbMul(ctm, [0, 1, 2, 3, 4, 5].map(k => Number(m[k]))); }
    else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === OPS.constructPath) {
      const mm = args && args[2];
      if (!mm || mm.length < 4) continue;
      const p1 = P(mm[0], mm[1]), p2 = P(mm[2], mm[3]);
      const bx0 = Math.min(p1[0], p2[0]), bx1 = Math.max(p1[0], p2[0]), by0 = Math.min(p1[1], p2[1]), by1 = Math.max(p1[1], p2[1]);
      if (by1 - by0 <= 1.6 || bx1 - bx0 <= 1.6) { addLine([bx0, by0], [bx1, by1]); continue; }      // 얇은 선·얇은 사각형
      // 여러 선이 한 묶음인 경로: 열린 꺾은선의 가로 조각만 봅니다. (닫힌 큰 사각형 = 상자 테두리는 뺍니다)
      const d = args[1] && args[1][0];
      if (!d || typeof d.length !== 'number') continue;
      let k = 0, cur = null, start = null, segs = [], closed = false;
      const flushSub = () => { if (!closed) segs.forEach(([a, b]) => addLine(a, b)); segs = []; closed = false; };
      while (k < d.length) {
        const op = d[k];
        if (op === 0) { flushSub(); cur = start = P(d[k + 1], d[k + 2]); k += 3; }
        else if (op === 1) { const nx = P(d[k + 1], d[k + 2]); if (cur) segs.push([cur, nx]); cur = nx; k += 3; }
        else if (op === 2) { cur = P(d[k + 5], d[k + 6]); k += 7; }
        else if (op === 3) { cur = P(d[k + 3], d[k + 4]); k += 5; }
        else if (op === 4) { closed = true; cur = start; k += 1; }
        else break;
      }
      flushSub();
    }
  }
  // 조각난 가로선(점선처럼 짧게 이어 그린 빈칸 밑줄)을 하나로 잇습니다.
  hs.sort((a, b) => (a.y - b.y) || (a.x0 - b.x0));
  const merged = [];
  hs.forEach(h => {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.y - h.y) < 0.4 && h.x0 <= last.x1 + 1.2) last.x1 = Math.max(last.x1, h.x1);
    else merged.push({ x0: h.x0, x1: h.x1, y: h.y });
  });
  return { hs: merged.filter(h => h.x1 - h.x0 >= 6), vs };
}
// 글자 폭 어림값(em 단위): 밑줄이 덮는 글자 범위를 찾을 때만 씁니다. (결과는 단어 경계에 맞춥니다)
function qbGlyphW(ch) {
  if (/[ᄀ-ᇿ　-鿿가-힯＀-￯①-⑳ⓐ-ⓩ]/.test(ch)) return 1;
  if (ch === ' ') return 0.25;
  if (/[iljtfrI.,:;'’‘!|()\[\]]/.test(ch)) return 0.3;
  if (/[mwMW]/.test(ch)) return 0.8;
  if (/[A-Z]/.test(ch)) return 0.68;
  return 0.5;
}
// 한 조각(item) 안에서 밑줄이 덮는 글자 범위들 → [[시작, 끝], …] (단어 단위)
function qbUnderlineRanges(str, x0, width, segs) {
  if (!segs.length || !str.trim()) return [];
  const ws = [...str].map(qbGlyphW);
  const total = ws.reduce((a, b) => a + b, 0) || 1;
  const pos = [];
  let acc = 0;
  ws.forEach(w => { pos.push(x0 + acc / total * width); acc += w; });
  pos.push(x0 + width);
  const words = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(str))) words.push([m.index, m.index + m[0].length]);
  const hit = words.filter(([a, b]) => {
    const cx0 = pos[a], cx1 = pos[b], cw = Math.max(cx1 - cx0, 1);
    return segs.some(s => Math.min(s.x1, cx1) - Math.max(s.x0, cx0) >= cw * 0.5);
  });
  // 붙어 있는 밑줄 단어는 하나로 묶습니다.
  const out = [];
  hit.forEach(([a, b]) => {
    const last = out[out.length - 1];
    if (last && /^\s*$/.test(str.slice(last[1], a))) last[1] = b; else out.push([a, b]);
  });
  return out;
}
const qbTagEsc = s => String(s);

// 그리기 명령을 따라가며 글자마다 위치·크기·기울기를 계산합니다. (PDF 좌표: 아래가 0)
function qbPdfChars(ops, OPS, fontStyle) {
  const chars = [];
  let ctm = [1, 0, 0, 1, 0, 0], tm = [1, 0, 0, 1, 0, 0], tlm = [1, 0, 0, 1, 0, 0];
  let fs = 10, h = 1, cs = 0, ws = 0, lead = 0, fit = false, fbd = false, mode = 0, fid = '';
  const stack = [];
  const arr6 = a => { const m = (a && a.length === 1 && a[0] && typeof a[0] === 'object') ? a[0] : a; return [0, 1, 2, 3, 4, 5].map(k => Number(m[k])); };
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], a = ops.argsArray[i];
    if (fn === OPS.save) stack.push({ ctm, fs, h, cs, ws, lead, fit, fbd, mode });
    else if (fn === OPS.restore) { const st = stack.pop(); if (st) ({ ctm, fs, h, cs, ws, lead, fit, fbd, mode } = st); }
    else if (fn === OPS.transform) ctm = qbMul(ctm, arr6(a));
    else if (fn === OPS.beginText) { tm = [1, 0, 0, 1, 0, 0]; tlm = tm; }
    else if (fn === OPS.setFont) { fid = String(a[0]); fs = Number(a[1]) || fs; const st = fontStyle ? fontStyle(a[0]) : null; fit = !!(st && st.it); fbd = !!(st && st.bd); }
    else if (fn === OPS.setTextRenderingMode) mode = Number(a[0]) || 0;      // 2 = 채우기+윤곽선(가짜 굵게)
    else if (fn === OPS.setHScale) h = (Number(a[0]) || 100) / 100;
    else if (fn === OPS.setCharSpacing) cs = Number(a[0]) || 0;
    else if (fn === OPS.setWordSpacing) ws = Number(a[0]) || 0;
    else if (fn === OPS.setLeading) lead = Number(a[0]) || 0;
    else if (fn === OPS.setTextMatrix) { tm = arr6(a); tlm = tm; }
    else if (fn === OPS.moveText) { tlm = qbMul(tlm, [1, 0, 0, 1, Number(a[0]), Number(a[1])]); tm = tlm; }
    else if (fn === OPS.setLeadingMoveText) { lead = -Number(a[1]); tlm = qbMul(tlm, [1, 0, 0, 1, Number(a[0]), Number(a[1])]); tm = tlm; }
    else if (fn === OPS.nextLine) { tlm = qbMul(tlm, [1, 0, 0, 1, 0, -lead]); tm = tlm; }
    else if (fn === OPS.showText || fn === OPS.showSpacedText || fn === OPS.nextLineShowText || fn === OPS.nextLineSetSpacingShowText) {
      if (fn === OPS.nextLineShowText || fn === OPS.nextLineSetSpacingShowText) { tlm = qbMul(tlm, [1, 0, 0, 1, 0, -lead]); tm = tlm; }
      const glyphs = a[a.length - 1] || [];
      let tx = 0;
      for (const g of glyphs) {
        if (typeof g === 'number') { tx -= g / 1000 * fs * h; continue; }
        if (!g) continue;
        const adv = ((Number(g.width) || 0) / 1000 * fs + cs + (g.isSpace ? ws : 0)) * h;
        const M = qbMul(ctm, qbMul(tm, [1, 0, 0, 1, tx, 0]));
        const sx = Math.hypot(M[0], M[1]) || 1, sy = Math.hypot(M[2], M[3]) || 1;
        const u = g.unicode != null ? String(g.unicode) : '';
        if (u) chars.push({ fid: fid, rot: Math.abs(M[1]) > Math.abs(M[0]) * 2 + 0.01, ch: u, x0: M[4], x1: M[4] + adv * sx, y: M[5], size: fs * sy, bold: fbd || mode === 2, italic: fit || (Math.abs(M[2]) > Math.abs(M[0]) * 0.12 && Math.abs(M[1]) < Math.abs(M[0]) * 0.05) });
        tx += adv;
      }
      tm = qbMul(tm, [1, 0, 0, 1, tx, 0]);
    }
  }
  qbFixHwpHangul(chars);
  return chars;
}

/* 한글(HWP)에서 만든 PDF 중 일부는 한글 글꼴에 문자표(ToUnicode)가 없어서, 한글이 '뭲뗲 딮ꆚ'처럼 엉뚱한 글자로 읽힙니다.
 * 이런 글꼴은 글자 번호가 가~힣 순서대로 일정한 간격만큼 밀려 있으므로(함초롬바탕: 가 = 0x99D6),
 * 글꼴마다 자주 쓰는 한글 음절(이·다·의·는…)이 가장 많이 나오는 간격을 찾아 바로잡습니다.
 * 정상적인 글꼴은 이미 자주 쓰는 음절이 많아 손대지 않습니다.
 */
const QB_KO_COMMON = '이다의는에을하고가지서한로를기도사리그인있으해수적것대자시나여게어들아라면부상정전성일보만와주우제과없중';
function qbFixHwpHangul(chars) {
  const byFont = {};
  chars.forEach(c => { if (c.ch.length === 1) (byFont[c.fid] = byFont[c.fid] || []).push(c); });
  const common = new Set(QB_KO_COMMON);
  Object.keys(byFont).forEach(fid => {
    const list = byFont[fid].filter(c => c.ch.charCodeAt(0) >= 0x3400);
    if (list.length < 20) return;
    const codes = list.map(c => c.ch.charCodeAt(0));
    const scoreOf = base => codes.reduce((n, code) => {
      const k = code - base;
      return n + (k >= 0 && k < 11172 && common.has(String.fromCharCode(0xAC00 + k)) ? 1 : 0);
    }, 0) / codes.length;
    const raw = scoreOf(0xAC00);
    if (raw >= 0.15) return;                       // 이미 정상적인 한글
    const freq = {};
    codes.forEach(code => { freq[code] = (freq[code] || 0) + 1; });
    const top = Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 8).map(Number);
    let best = 0, bestScore = 0;
    top.forEach(code => [...QB_KO_COMMON.slice(0, 10)].forEach(syl => {
      const base = code - (syl.charCodeAt(0) - 0xAC00);
      if (base === 0xAC00) return;
      const sc = scoreOf(base);
      if (sc > bestScore) { bestScore = sc; best = base; }
    }));
    if (bestScore < 0.25 || bestScore < raw * 2) return;
    list.forEach(c => {
      const k = c.ch.charCodeAt(0) - best;
      if (k >= 0 && k < 11172) c.ch = String.fromCharCode(0xAC00 + k);
    });
  });
}

// 줄(같은 높이 글자)의 30% 이상이 페이지 가운데를 끊김 없이 지나가면 1단 페이지로 봅니다.
function qbIsOneColPage(chars, mid, height) {
  const rows = [];
  chars.forEach(c => {
    if (!c.ch.trim() || c.y > height * 0.9 || c.y < height * 0.05) return;
    const r = rows.find(l => Math.abs(l.y - c.y) < Math.max(1.5, c.size * 0.3));
    if (r) r.cs.push(c); else rows.push({ y: c.y, cs: [c] });
  });
  const text = rows.filter(r => r.cs.length >= 8);
  if (text.length < 5) return false;
  const crossing = text.filter(r => {
    const cs = r.cs.sort((a, b) => a.x0 - b.x0);
    const L = cs.filter(c => c.x1 <= mid + 1), R = cs.filter(c => c.x0 >= mid - 1);
    if (cs.some(c => c.x0 < mid - 1 && c.x1 > mid + 1)) return true;
    if (!L.length || !R.length) return false;
    const gap = R[0].x0 - L[L.length - 1].x1;
    return gap < Math.max(4, R[0].size * 0.8);
  }).length;
  return crossing >= text.length * 0.3;
}

// 다음 줄이 새 항목(번호·글머리표·굵은 제목·가운데 줄·각주·①)이 아닌 평범한 영어 글인지
function qbPlainNextLine(n, bodySize) {
  const p = n.plain.trim();
  if (!/^[A-Za-z(“‘"'$0-9]/.test(p)) return false;
  if (/^(\d{1,2}\s*[.．]\s*\S|\(\s*[A-E]\s*\)|[\u00ad\-–]\s)/.test(p) || n.wholeBold || n.startsBold) return false;
  const centered = n.x0 > n.colLeft + n.size * 2 && n.x1 < n.colRight - n.size * 2 && Math.abs((n.x0 + n.x1) / 2 - (n.colLeft + n.colRight) / 2) < n.size * 1.5;
  return !centered && !(n.size < bodySize * 0.95);
}
/**
 * PDF(ArrayBuffer) → 시험지 텍스트(태그 포함). 반환: { text, stats, bodySize }
 */
async function qbPdfToText(pdfjs, data, opts) {
  opts = opts || {};
  const doc = await qbPdfOpen(pdfjs, data);
  const stats = { pages: doc.numPages, italic: 0, underline: 0, footnote: 0 };
  const allLines = [];
  for (let pn = 1; pn <= doc.numPages; pn++) {
    const page = await doc.getPage(pn);
    const vp = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList();
    const seg = qbPdfSegments(ops, pdfjs.OPS);
    const chars = qbPdfChars(ops, pdfjs.OPS, qbFontStyleFn(page));
    // 페이지 상자가 (0,0)에서 시작하지 않는 PDF(재단 여백이 있는 인쇄용 등)는 좌표를 상자 기준으로 옮깁니다.
    const ox = (page.view && page.view[0]) || 0, oy = (page.view && page.view[1]) || 0;
    if (ox || oy) {
      chars.forEach(c => { c.x0 -= ox; c.x1 -= ox; c.y -= oy; });
      seg.vs.forEach(v => { v.x -= ox; v.y0 -= oy; v.y1 -= oy; });
      seg.hs.forEach(h => { h.x0 -= ox; h.x1 -= ox; h.y -= oy; });
    }
    // 단 구분선: 페이지 가운데 근처의 가장 긴 세로선
    const mid = vp.width / 2;
    const gut = seg.vs.filter(v => Math.abs(v.x - mid) < vp.width * 0.12).sort((a, b) => (b.y1 - b.y0) - (a.y1 - a.y0))[0];
    // 가운데 세로선이 없고 글줄 대부분이 페이지 가운데를 가로지르면 1단 페이지입니다. (EBS 교재 등)
    const oneCol = !gut && qbIsOneColPage(chars, mid, vp.height);
    const gx = gut ? gut.x : oneCol ? Infinity : mid;
    const bodyTop = gut ? gut.y1 + 6 : vp.height * 0.9;
    const bodyBottom = gut ? gut.y0 - 6 : vp.height * 0.05;
    // 1단 페이지: 오른쪽 끝 세로 띠(단원 표시 탭)는 뺍니다.
    // 세로로 쓴 글자(옆면 단원 탭 'Part I 유형편' 등)는 본문이 아닙니다.
    const body = chars.filter(c => c.y <= bodyTop && c.y >= bodyBottom && !c.rot && !(oneCol && c.x0 > vp.width * 0.93));
    // 밑줄: 글자 바로 아래(기준선 아래 0.2~0.45 글자 크기)에 있는 가는 가로선
    // 빈칸: 글자가 위에 없는 가는 가로선이 같은 줄 글자 옆에 있으면 빈칸 밑줄(______)로 넣습니다.
    const sz = body.map(c => c.size).sort((a, b) => a - b)[Math.floor(body.length / 2)] || 11;
    const minX = Math.min(...body.map(c => c.x0));
    const colW = (vp.width - 2 * minX) / 2;          // 단 하나의 너비
    seg.hs.forEach(s => {
      // 단 너비에 가까운 선은 상자 테두리·표 선이므로 빈칸이 아닙니다.
      if (s.y > bodyTop || s.y < bodyBottom || s.x1 - s.x0 < sz * 2 || s.x1 - s.x0 > colW * 0.98) return;
      const lineChars = body.filter(c => c.y - s.y > 0.3 && c.y - s.y < c.size * 0.5 && c.ch.trim());
      const covered = lineChars.some(c => { const cx = (c.x0 + c.x1) / 2; return cx > s.x0 && cx < s.x1; });
      const near = lineChars.some(c => c.x1 > s.x0 - sz * 3 && c.x0 < s.x1 + sz * 3);
      if (covered || !near) return;
      // 단 너비에 가까운 긴 선은 상자 테두리일 수 있어, 글자가 선 끝에 바로 붙어 있을 때만 빈칸으로 봅니다. (예: "____________ .")
      if (s.x1 - s.x0 > colW * 0.85 && !lineChars.some(c => (c.x0 >= s.x1 - sz * 0.5 && c.x0 <= s.x1 + sz) || (c.x1 <= s.x0 + sz * 0.5 && c.x1 >= s.x0 - sz))) return;
      const y = lineChars.filter(c => c.x1 > s.x0 - sz * 3 && c.x0 < s.x1 + sz * 3)[0].y;
      const n = Math.max(5, Math.min(20, Math.round((s.x1 - s.x0) / (sz * 0.5))));
      body.push({ ch: '_'.repeat(n), x0: s.x0 + 0.5, x1: s.x1 - 0.5, y: y, size: sz, italic: false, blank: true });
      stats.blank = (stats.blank || 0) + 1;
    });
    // 밑줄: 선 위에 놓인 글자 범위보다 선이 훨씬 길면 표·상자 테두리이므로 뺍니다.
    const inBand = (s, c) => s.y < c.y - c.size * 0.02 && s.y > c.y - c.size * 0.45;
    const ulSegs = seg.hs.filter(s => {
      if ((s.x1 - s.x0) >= sz * 60) return false;
      const above = body.filter(c => !c.blank && c.ch.trim() && inBand(s, c) && c.x1 > s.x0 && c.x0 < s.x1);
      if (!above.length) return false;
      const ax0 = Math.min(...above.map(c => c.x0)), ax1 = Math.max(...above.map(c => c.x1));
      if (/^\(?[A-E]\)?[.,;:]?$/.test(above.sort((a, b) => a.x0 - b.x0).map(c => c.ch).join('').replace(/\s/g, ''))) return true;   // 요약문 빈칸 (A)______
      return s.x0 >= ax0 - sz * 1.5 && s.x1 <= ax1 + sz * 1.5;
    });
    body.forEach(c => {
      if (c.blank) { c.ul = false; c.col = (c.x0 + c.x1) / 2 < gx ? 0 : 1; return; }
      const cx = (c.x0 + c.x1) / 2;
      c.ul = c.ch.trim() !== '' && ulSegs.some(s => inBand(s, c) && s.x0 <= cx && s.x1 >= cx);
      c.col = cx < gx ? 0 : 1;
    });
    for (const col of [0, 1]) {
      const cs = body.filter(c => c.col === col).sort((a, b) => (b.y - a.y) || (a.x0 - b.x0));
      const lines = [];
      cs.forEach(c => {
        const ln = lines.find(l => Math.abs(l.y - c.y) < Math.max(1.5, c.size * 0.3));
        if (ln) ln.cs.push(c); else lines.push({ y: c.y, cs: [c] });
      });
      lines.sort((a, b) => b.y - a.y);
      const built = lines.map(l => {
        l.cs.sort((a, b) => a.x0 - b.x0);
        // 글자 → 단어 (공백 글자 또는 글자 사이 틈으로 구분)
        const words = [];
        let w = null, prev = null;
        l.cs.forEach(c => {
          const gap = prev ? c.x0 - prev.x1 : 0;
          if (/\s/.test(c.ch)) { w = null; prev = c; return; }
          if (!w || gap > c.size * 0.2) { w = { cs: [] }; words.push(w); }
          w.cs.push(c); prev = c;
        });
        let html = '', plain = '';
        let openI = false, openU = false, openB = false, nBold = 0;
        words.forEach((wd, wi) => {
          const txt = wd.cs.map(c => c.ch).join('');
          const ital = wd.cs.filter(c => c.italic && /[A-Za-z]/.test(c.ch)).length >= Math.max(1, wd.cs.filter(c => /[A-Za-z]/.test(c.ch)).length * 0.6);
          const und = wd.cs.filter(c => c.ul).length >= wd.cs.length * 0.5;
          const lat = wd.cs.filter(c => /[A-Za-z0-9]/.test(c.ch));
          const bold = lat.length ? lat.filter(c => c.bold).length >= lat.length * 0.6 : (wd.cs.every(c => c.bold) && openB);
          if (bold) nBold++;
          const sep = wi ? ' ' : '';
          // 태그는 단어 사이 공백 바깥에서 열고 닫습니다.
          let pre = '';
          if (openU && !und) { pre += '</u>'; openU = false; }
          if (openI && !ital) { pre += '</i>'; openI = false; }
          if (openB && !bold) { if (openI) { pre += '</i>'; openI = false; } pre += '</b>'; openB = false; }
          html += pre + sep;
          if (bold && !openB) { if (openI) { html += '</i>'; openI = false; } html += '<b>'; openB = true; stats.bold = (stats.bold || 0) + 1; }
          if (ital && !openI) { html += '<i>'; openI = true; stats.italic++; }
          if (und && !openU) { html += '<u>'; openU = true; stats.underline++; }
          html += txt; plain += sep + txt;
        });
        if (openU) html += '</u>';
        if (openI) html += '</i>';
        if (openB) html += '</b>';
        // 글꼴 전용 기호로 된 글머리표(줄 맨 앞) → ∙
        const PUA = /[\uE000-\uF8FF]|[\uDB80-\uDBFF][\uDC00-\uDFFF]/;
        // 글꼴 전용 기호로 된 각주 별표: 본문보다 작은 글씨 줄이 기호로 시작하고 "낱말: 뜻" 꼴이면 기호 개수만큼 *로 (예: * soft shoulder: … ** duple: …)
        const lineSz = l.cs.map(c => c.size).sort((a, b) => a - b)[Math.floor(l.cs.length / 2)];
        const starRun = new RegExp('(?:' + PUA.source + ')(?:\\s?(?:' + PUA.source + '))*', 'g');
        // "낱말: 뜻"이든 "낱말 뜻"이든: 기호 다음이 영어로 시작하고 줄에 한글 뜻이 있으면 각주입니다. (한글로 시작하는 풀이 글머리표 ∙는 그대로)
        const afterStar = plain.replace(new RegExp('^(?:' + PUA.source + '|\\s)+'), '');
        // 영어 낱말 뒤에 띄어 쓰고 한글 뜻(조사로 바로 붙은 "Enberg는 …" 같은 문장, 마침표로 끝나는 "~다." 풀이는 제외)
        const footLike = /:/.test(plain) || (/^[A-Za-z(‘'"“][A-Za-z\s\-'’.,()/]*\s+[~(]?\s*[가-힣(~]/.test(afterStar) && !/다\.\s*$/.test(afterStar));
        if (words.length > 1 && PUA.test(words[0].cs[0].ch) && lineSz < sz * 0.95 && footLike) {
          const toStars = t => t.replace(starRun, r => '*'.repeat((r.match(new RegExp(PUA.source, 'g')) || []).length) + ' ');
          html = toStars(html).replace(/\* {2,}/g, '* '); plain = toStars(plain).replace(/\* {2,}/g, '* ');
        } else if (words.length > 1 && PUA.test(words[0].cs.map(c => c.ch).join('')) && words[0].cs.length <= 2) { html = html.replace(new RegExp('^((?:<[a-z]+>)*)(?:' + PUA.source + ')+\\s*'), '$1∙'); plain = plain.replace(new RegExp('^(?:' + PUA.source + ')+\\s*'), '∙'); }
        const wholeBold = words.length > 0 && nBold === words.length;
        const startsBold = /^<b>/.test(html);
        const x0 = l.cs[0].x0, x1 = l.cs[l.cs.length - 1].x1;
        const size = l.cs.map(c => c.size).sort((a, b) => a - b)[Math.floor(l.cs.length / 2)];
        const trail = /\s/.test(l.cs[l.cs.length - 1].ch);      // 줄 끝 공백 = 낱말 사이에서 줄이 바뀜
        return { page: pn, col, html, plain, x0, x1, size, trail, wholeBold, startsBold };
      }).filter(l => l.plain.trim());
      // 단의 본문 왼쪽·오른쪽 끝: 가장 흔한 줄 시작·끝 위치
      const mode = arr => { const m = {}; arr.forEach(v => { const k = Math.round(v); m[k] = (m[k] || 0) + 1; }); return Number(Object.keys(m).sort((a, b) => m[b] - m[a])[0]); };
      const left = mode(built.map(l => l.x0));
      const maxR = Math.max(...built.map(l => l.x1));
      const right = mode(built.map(l => l.x1).filter(x => x > left + (maxR - left) * 0.75));   // 짧은 줄(선택지 등)은 빼고 셉니다
      built.forEach(l => { l.colRight = right; l.colLeft = left; });
      allLines.push(...built);
    }
  }
  // 본문 글자 크기(가장 흔한 크기)
  const sizes = {};
  allLines.forEach(l => { const k = Math.round(l.size * 2) / 2; sizes[k] = (sizes[k] || 0) + l.plain.length; });
  const bodySize = Number(Object.keys(sizes).sort((a, b) => sizes[b] - sizes[a])[0]) || 11;

  // 줄 → 문단: 들여쓴 줄·문항 시작 줄에서 새 문단, 단 오른쪽 끝까지 차지 않은 줄 뒤에서 끊기, 나머지는 이어 붙입니다.
  const out = [], outTrail = [];
  let cur = '', curLeft = null, curTrail = false, contPrev = false, curCirc = 0;
  const flush = () => { if (cur.trim()) { out.push(cur.trim()); outTrail.push(curTrail); } cur = ''; curLeft = null; };
  allLines.forEach((l, idx) => {
    let html = l.html.trim();
    const plain = l.plain.trim();
    html = html.replace(/^<b>(\d{1,2}\s*[.．])<\/b>\s*/, '$1 ').replace(/^<b>(\d{1,2}\s*[.．])\s+/, '$1 <b>').replace(/^<i>(\d{1,2}\s*[.．])<\/i>\s*/, '$1 ').replace(/^<i>(\d{1,2}\s*[.．])\s+/, '$1 <i>').replace(/^(\d{1,2}[.．])\s*<i><\/i>/, '$1');
    if (/^(\[\s*\d{1,2}\s*[~∼～\-–]|\d{1,2}\s*[.．]\s*[가-힣])/.test(plain) || /^[가-힣]/.test(plain)) html = html.replace(/<\/?b>/g, '');   // 문항 머리·한글 줄의 굵게는 뺍니다
    const isFoot = /^\*/.test(plain) && l.size < bodySize * 0.95;
    // ①~⑤로 시작하는 줄은 선택지 줄일 때만 새 줄입니다. 지문 속 원문자(도표·어법·어휘·흐름)가 우연히 줄 맨 앞에 온 경우는 앞 줄에 이어 씁니다.
    const circ = t => { const m = String(t || '').trim().match(/^([①②③④⑤])/); return m ? '①②③④⑤'.indexOf(m[1]) + 1 : 0; };
    const ck = circ(plain);
    const optionLine = ck > 0 && (() => {
      const pk = idx > 0 ? circ(allLines[idx - 1].plain) : 0, nk = allLines[idx + 1] ? circ(allLines[idx + 1].plain) : 0;
      if ((pk && pk < ck) || (nk && nk > ck) || (cur && curCirc && curCirc < ck)) return true;   // 위·아래 줄(또는 지금 문단 첫머리)도 순서대로 원문자 → 선택지·풀이 목록
      return ck === 1 && (plain.match(/[①②③④⑤]/g) || []).length >= 3;          // 한 줄에 선택지 여러 개
    })();
    const startsBlock = /^(\d{1,2}\s*[.．]\s*\S|\[\s*\d{1,2}\s*[~∼～\-–]\s*\d{1,2}\s*\]|\(\s*[A-D]\s*\)|정답)/.test(plain) || optionLine;
    if (isFoot) { flush(); out.push('<r>' + html + '</r>'); outTrail.push(false); stats.footnote++; return; }
    const indented = curLeft != null && l.x0 > curLeft + bodySize * 0.6;
    // 안내문 같은 글: 글머리표(∙ ※)·가운데 줄·굵은 제목으로 시작하는 줄은 새 줄입니다.
    const bullet = /^([∙•·※▪■□◦‣]|[\u00ad\-–]\s)/.test(plain);
    if (/^\u00ad\s/.test(plain)) html = html.replace(/\u00ad/, '-').replace(/\s\u00ad\s/g, '\n- ');      // 글머리표로 쓴 기호 (한 줄에 여러 개면 나눕니다)
    const centered = l.x0 > l.colLeft + l.size * 2 && l.x1 < l.colRight - l.size * 2 && Math.abs((l.x0 + l.x1) / 2 - (l.colLeft + l.colRight) / 2) < l.size * 1.5;
    const boldHead = (l.wholeBold || l.startsBold) && /[A-Za-z]/.test(plain) && !/^\d{1,2}\s*[.．]/.test(plain);
    if (centered && !startsBlock) { flush(); cur = '<c>' + html + '</c>'; curTrail = !!l.trail; flush(); return; }
    if (startsBlock || (indented && !contPrev) || bullet || boldHead || !cur) {
      flush(); cur = html; curCirc = ck; curLeft = startsBlock && /^\d/.test(plain) ? null : l.x0;
      if (/^\d{1,2}\s*[.．]/.test(plain) && /[가-힣]/.test(plain)) { flush(); }       // 문항 첫 줄(질문)은 따로 둡니다
    } else {
      if (curLeft == null || l.x0 < curLeft) curLeft = l.x0;
      const tail = cur.replace(/(<\/[a-z]+>)+$/, '');
      if (/­$/.test(tail)) cur = cur.replace(/­((<\/[a-z]+>)*)$/, '-$1') + html;   // 줄 끝 소프트 하이픈 = 하이픈
      else if (/[A-Za-z]-$/.test(tail)) cur += html;                                          // 줄 끝 하이픈: 붙여 씀
      else if (/[가-힣]$/.test(tail) && /^[가-힣]/.test(plain)) cur += (curTrail || /[다요]\.?$/.test(tail) ? ' ' : '') + html;  // 한글 문장이 줄에서 끊김
      else cur += ' ' + html;
    }
    curTrail = !!l.trail;
    const next = allLines[idx + 1];
    const short = l.x1 < l.colRight - bodySize * 1.5;
    if (l.wholeBold && /[A-Za-z]/.test(plain)) { flush(); return; }        // 굵은 제목 줄은 그 줄로 끝
    // 상자 안 안내문처럼 단보다 좁은 글: 영어 소문자·쉼표로 끝나고 다음 줄이 평범한 글이면 이어지는 문장입니다.
    const cont = next && next.col === l.col && next.page === l.page && /[a-z,]$/.test(plain) && (l.x1 - l.x0) > (l.colRight - l.colLeft) * 0.6 && !/[가-힣]/.test(plain) && qbPlainNextLine(next, bodySize);
    contPrev = !!cont && !!cur;
    if ((short && !cont) || !next) { if (!(/^\d{1,2}\s*[.．]/.test(plain) && /[가-힣]/.test(plain))) flush(); }
  });
  flush();
  // 질문이 두 줄에 걸친 경우(예: "… 적절한 것을 고 / 르시오.") 한 줄로 합칩니다.
  const merged = [];
  let mergedTrail = false;
  out.forEach((line, oi) => {
    const prev = merged[merged.length - 1];
    // 문항 질문 줄·묶음 지시문([36~37] …)이 다음 줄로 넘어간 경우
    if (prev && /^(\d{1,2}\s*[.．]|\[\s*\d{1,2}\s*[~∼～\-–])/.test(prev) && /[가-힣]/.test(prev) && !/[?？]|시오\.|\[\s*\d\s*점\s*\]$/.test(prev) && /^[가-힣(]/.test(line) && line.length < 60) merged[merged.length - 1] = prev + (mergedTrail || /[,.)]$/.test(prev) || /^\(/.test(line) ? ' ' : '') + line;
    else merged.push(line);
    mergedTrail = outTrail[oi];
  });
  let text = merged.join('\n').replace(/<(i|u)>\s*<\/\1>/g, '').replace(/[ \t]{2,}/g, ' ');
  text = text
    .replace(/<\/(i|u)>(\s+)<\1>/g, '$2')                                   // 이어진 같은 태그는 하나로
    .replace(/([.,;:!?’”"']+)<\/(i|u)>/g, '</$2>$1')                          // 끝 문장부호는 태그 밖으로
    .replace(/<u>\s*([①②③④⑤]|\([a-e]\))\s*/g, '$1<u>')                  // ①<u>단어</u> 형식
    .replace(/([①②③④⑤]|\([a-e]\))\s+<u>/g, '$1<u>')
    .replace(/<u>([^<]*?[A-Za-z0-9.,’'"”)])\s?(이|가|을|를|은|는|의)<\/u>/g, '<u>$1</u>$2')   // 조사는 밑줄 밖으로
    .replace(/^<u>\s*\(([A-E])\)\s*<\/u>$/gm, '($1)')                          // 상자에 든 단락 표시 (B) (C) (D)
    .replace(/<u>([*\s]+)<\/u>/g, '$1')                                         // 각주 별표의 밑줄
    .replace(/<u>\s*\(([A-E])\)\s*<\/u>/g, '($1)______________')            // 요약문 빈칸 (A)
    .replace(/<(i|u)>\s*<\/\1>/g, '')
    .replace(/^\s*$/gm, '').replace(/\n{2,}/g, '\n').trim();
  text = text.replace(/^(?:<[a-z]+>)*[\uE000-\uF8FF\u{F0000}-\u{FFFFD}]+(?:<\/[a-z]+>)*$/gmu, '↓').replace(/[\uE000-\uF8FF\u{F0000}-\u{FFFFD}]/gu, '');   // 글꼴 전용 기호(요약 화살표 등)
  for (let k = 0; k < 2; k++) text = text.replace(/<(i|u|b|c)>[\s\u00a0]*<\/\1>/g, '');
  text = text.replace(/^\s*$/gm, '').replace(/\n{2,}/g, '\n').trim();
  text = qbMergeFootnotes(qbStripFooter(text));
  return { text: text, stats: stats, bodySize: bodySize };
}
/* ===== QB_PDF_END ===== */

/* ===== QB_KEY_START: 해설지 PDF → 정답·해석·풀이·어휘 =====
 * 두 가지 해설지 형식을 읽습니다.
 *  - 교육청형: 3단, "18. [출제의도] …" 아래 해석 → (어법·어휘 문항은 ①/(a)로 시작하는 풀이) → 한 줄에 하나씩 어휘
 *  - 문항별 표시형: 1단, "18. [출제 의도] …" 아래 [해석] / [풀이] / [Words and Phrases]
 *  - 장문은 [41~42] 아래에 공통 해석·어휘, 41. 42. 아래에 각 문항 풀이가 있습니다.
 *  - 정답표: "1 ③ 2 ② …" 또는 "01. ⑤ 02. ① …"
 * 줄 끝 공백이 있으면 띄어 쓰고, 없으면 낱말이 줄에서 끊긴 것으로 보고 붙여 씁니다.
 */
const QB_CIRC = '①②③④⑤';
const QB_KEY_LABEL = /^\[\s*(해석|본문 해석|풀이|해설|정답 풀이|Words\s*(?:and|&)\s*Phrases|어휘|Vocabulary)\s*\]\s*(.*)$/i;

// PDF → 페이지·단 순서의 줄 목록
async function qbKeyLines(pdfjs, data) {
  const doc = await pdfjs.getDocument({ data: data, disableFontFace: true, isEvalSupported: false }).promise;
  let lines = [];
  for (let pn = 1; pn <= doc.numPages; pn++) {
    const page = await doc.getPage(pn);
    const vp = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList();
    const seg = qbPdfSegments(ops, pdfjs.OPS);
    const chars = qbPdfChars(ops, pdfjs.OPS);
    const ox = (page.view && page.view[0]) || 0, oy = (page.view && page.view[1]) || 0;
    if (ox || oy) {
      chars.forEach(c => { c.x0 -= ox; c.x1 -= ox; c.y -= oy; });
      seg.vs.forEach(v => { v.x -= ox; v.y0 -= oy; v.y1 -= oy; });
      seg.hs.forEach(h => { h.x0 -= ox; h.x1 -= ox; h.y -= oy; });
    }
    // 단 구분: 길게 그어진 세로선들 (없으면 1단)
    const cuts = [];
    seg.vs.filter(v => v.y1 - v.y0 > vp.height * 0.4 && v.x > vp.width * 0.15 && v.x < vp.width * 0.85)
      .sort((a, b) => a.x - b.x).forEach(v => { if (!cuts.length || v.x - cuts[cuts.length - 1] > 20) cuts.push(v.x); });
    const colOf = x => { let k = 0; while (k < cuts.length && x > cuts[k]) k++; return k; };
    // 단 구분선이 있으면 그 선보다 위(머리말: "2022학년도 7월 전국연합학력평가 … 고3")는 뺍니다.
    const colLines = seg.vs.filter(v => v.y1 - v.y0 > vp.height * 0.4 && v.x > vp.width * 0.15 && v.x < vp.width * 0.85);
    const bodyTop = colLines.length ? Math.max(...colLines.map(v => v.y1)) + 14 : Infinity;
    const bodyBottom = -Infinity;   // 아래쪽은 쪽 번호뿐이라 자르지 않습니다 (본문 마지막 줄이 선보다 아래로 내려가는 경우가 있음)
    for (let col = 0; col <= cuts.length; col++) {
      const cs = chars.filter(c => c.y <= bodyTop && c.y >= bodyBottom && colOf((c.x0 + c.x1) / 2) === col).sort((a, b) => (b.y - a.y) || (a.x0 - b.x0));
      const ls = [];
      cs.forEach(c => {
        const ln = ls.find(l => Math.abs(l.y - c.y) < Math.max(1.5, c.size * 0.3));
        if (ln) ln.cs.push(c); else ls.push({ y: c.y, cs: [c] });
      });
      ls.sort((a, b) => b.y - a.y);
      const built = [];
      ls.forEach(l => {
        l.cs.sort((a, b) => a.x0 - b.x0);
        let s = '', prev = null;
        l.cs.forEach(c => {
          if (prev && !/\s$/.test(s) && !/^\s/.test(c.ch) && c.x0 - prev.x1 > c.size * 0.2) s += ' ';
          s += c.ch; prev = c;
        });
        const vis = l.cs.filter(c => c.ch.trim());
        if (!vis.length) return;
        const text = s.replace(/[\s ]+/g, ' ').trim();
        // 쪽 번호·머리말
        if (/^\d{1,3}$/.test(text) || /^[•·]\s*영어\s*영역\s*[•·]$/.test(text)) return;
        const size = vis.map(c => c.size).sort((a, b) => a - b)[Math.floor(vis.length / 2)];
        built.push({ page: pn, yr: l.y / vp.height, col, text: text.replace(/­/g, '-'), trail: /\s$/.test(s), x0: vis[0].x0, x1: vis[vis.length - 1].x1, size });
      });
      // 이 단의 왼쪽·오른쪽 기준선 (가장 흔한 값)
      const mode = arr => { const m = {}; arr.forEach(v => { const k = Math.round(v); m[k] = (m[k] || 0) + 1; }); return Number(Object.keys(m).sort((a, b) => m[b] - m[a])[0]); };
      const left = mode(built.map(l => l.x0));
      const maxR = Math.max(...built.map(l => l.x1));
      const right = mode(built.map(l => l.x1).filter(x => x > left + (maxR - left) * 0.75));
      built.forEach(l => { l.left = left; l.right = right; l.short = l.x1 < right - l.size * 1.5; });
      lines.push(...built);
    }
  }
  // 여러 쪽에 똑같이 되풀이되는 짧은 줄(시험 이름·학년 같은 머리말)은 뺍니다.
  if (doc.numPages >= 2) {
    const pagesOf = {};
    lines.forEach(l => { if (l.text.length <= 30 && (l.yr > 0.85 || l.yr < 0.08)) (pagesOf[l.text] = pagesOf[l.text] || new Set()).add(l.page); });   // 쪽 맨 위·맨 아래에 있는 줄만
    const rep = new Set(Object.keys(pagesOf).filter(t => pagesOf[t].size >= Math.max(2, Math.ceil(doc.numPages * 0.5)) && !/^\[|^\d{1,2}\s*[.~∼]/.test(t)));
    lines = lines.filter(l => !(rep.has(l.text) && (l.yr > 0.85 || l.yr < 0.08)) && !/^(\d{4}\s*학년도.*|.*전국연합학력평가|정답\s*및\s*해설|고\s*[1-3]|[•·]?\s*영어\s*영역\s*[•·]?)$/.test(l.text));
  }
  return { lines, pages: doc.numPages };
}

// 줄들 → 문단 (줄 끝 공백 규칙으로 이어 붙이기)
function qbKeyParas(ls) {
  const out = [];
  let cur = null;
  ls.forEach(l => {
    const t = l.text;
    const marker = /^([①②③④⑤]|\([A-E]\)\s|[(（][a-e][)）]|[남여]\s*:|[WM]\s*:|\*)/.test(t);
    if (!cur || marker || cur.short || (!cur.trail && /[.?!]$/.test(cur.s) && /^[가-힣※∙•]/.test(t))) {
      if (cur) out.push(cur.s);
      cur = { s: t, short: l.short, trail: l.trail };
    } else {
      const glue = cur.trail ? ' ' : (/[A-Za-z0-9,.;:)]$/.test(cur.s) && /^[A-Za-z(]/.test(t) && !/-$/.test(cur.s) ? ' ' : '');
      cur.s += glue + t; cur.short = l.short; cur.trail = l.trail;
    }
  });
  if (cur) out.push(cur.s);
  return out.map(s => s.replace(/\s{2,}/g, ' ').trim()).filter(Boolean);
}

// 어휘 줄들 → "낱말 뜻 / 낱말 뜻"
function qbKeyVocab(ls, oneLineEach) {
  const items = [];
  ls.forEach(l => {
    const t = l.text;
    if (oneLineEach) {
      if (items.length && !qbKeyIsVocabStart(t)) items[items.length - 1] += (items[items.length - 1].endsWith(' ') ? '' : (/[가-힣]$/.test(items[items.length - 1]) && /^[가-힣]/.test(t) ? '' : ' ')) + t;
      else items.push(t);
    } else {
      // 한 줄에 여러 개: 일단 이어 붙인 뒤 아래에서 나눕니다.
      const last = items.length ? items[items.length - 1] : null;
      if (last == null) items.push(t);
      else items[items.length - 1] = last + (/[가-힣]$/.test(last) && /^[가-힣]/.test(t) && !l.prevTrail ? '' : ' ') + t;
    }
  });
  if (!oneLineEach && items.length) {
    // 한글 뜻(또는 괄호) 뒤에 영어 낱말이 오면 새 항목입니다. (예: "기여하다 responsibility 책임")
    const all = items.pop();
    items.push(...all.split(/(?<=[^A-Za-z\s\-–,\/~∼'’])\s+(?=[A-Za-z])/));
  }
  return items.map(s => s.replace(/\s+/g, ' ').trim()).filter(s => /[가-힣]/.test(s) && /[A-Za-z]/.test(s));
}
// "maintenance 유지, 관리" 처럼 영어 낱말 + 띄어쓰기 + 한글 뜻으로 시작하는 줄
function qbKeyIsVocabStart(t) {
  const m = t.match(/^([A-Za-z~∼(][^가-힣]*?)([가-힣(~∼])/);
  if (!m) return false;
  return /[\s~∼]$/.test(m[1]) || /\s$/.test(m[1].replace(/[~∼(]+$/, ''));
}

/**
 * 해설지 PDF 분석. 반환:
 * { answers:{번호:1~5}, items:{번호:{intent, trans, expl, vocab}}, groups:[{from,to,trans,vocab}], pages, format }
 */
async function qbPdfKeyParse(pdfjs, data) {
  const { lines, pages } = await qbKeyLines(pdfjs, data);
  const answers = {};
  lines.forEach(l => {
    const ms = [...l.text.matchAll(/(?:^|[^\d])(\d{1,2})\s*\.?\s*([①②③④⑤])/g)];
    if (ms.length >= 3) ms.forEach(m => { const n = Number(m[1]); if (n >= 1 && n <= 50 && answers[n] == null) answers[n] = QB_CIRC.indexOf(m[2]) + 1; });
  });
  // 덩어리 나누기
  const blocks = [];
  let cur = null;
  lines.forEach(l => {
    const t = l.text;
    let m;
    if ((m = t.match(/^(\d{1,2})\s*[~∼～\-–]\s*(\d{1,2})\s*\.\s*\[\s*출제\s*의도\s*\]\s*(.*)$/))) { cur = { kind: 'group', from: Number(m[1]), to: Number(m[2]), intent: m[3].trim(), ls: [] }; blocks.push(cur); return; }
    if ((m = t.match(/^(\d{1,2})\s*\.\s*\[\s*출제\s*의도\s*\]\s*(.*)$/))) { cur = { kind: 'item', num: Number(m[1]), intent: m[2].trim(), ls: [] }; blocks.push(cur); return; }
    if ((m = t.match(/^\[\s*(\d{1,2})\s*[~∼～\-–]\s*(\d{1,2})\s*\]\s*(.*)$/)) && !/[가-힣]{6,}/.test(m[3])) { cur = { kind: 'group', from: Number(m[1]), to: Number(m[2]), ls: [] }; blocks.push(cur); return; }
    // 교육청 해설지의 장문 머리말: "41~42 장문의 이해" (대괄호 없음)
    if ((m = t.match(/^(\d{1,2})\s*[~∼～\-–]\s*(\d{1,2})\s*(?:장문\s*(?:의\s*)?(?:이해|독해))?\s*$/)) && Number(m[2]) > Number(m[1]) && Number(m[2]) - Number(m[1]) <= 4) { cur = { kind: 'group', from: Number(m[1]), to: Number(m[2]), ls: [] }; blocks.push(cur); return; }
    if (cur) cur.ls.push(l);
  });
  const labeled = blocks.some(b => b.ls.some(l => /^\[(해석|풀이|해설|Words and Phrases|어휘)\]$/.test(l.text)));
  const items = {}, groups = [];
  blocks.forEach(b => {
    let trans = [], expl = [], vocab = [];
    if (labeled) {
      let sec = 'trans';
      const bucket = { trans: [], expl: [], vocab: [] };
      // 첫 표시([해석] 등) 앞의 줄은 두 줄로 넘어간 출제의도입니다.
      const firstLabel = b.ls.findIndex(l => QB_KEY_LABEL.test(l.text));
      if (firstLabel > 0 && firstLabel <= 2 && b.ls.slice(0, firstLabel).every(l => !/[.?!]$/.test(l.text) && l.text.length < 40)) { b.intent = (b.intent || '') + ' ' + b.ls.slice(0, firstLabel).map(l => l.text).join(' '); b.ls = b.ls.slice(firstLabel); }
      b.ls.forEach(l => {
        const lb = l.text.match(QB_KEY_LABEL);
        if (lb) {
          sec = /해석|본문/.test(lb[1]) ? 'trans' : /풀이|해설/.test(lb[1]) ? 'expl' : 'vocab';
          if (lb[2] && lb[2].trim()) bucket[sec].push(Object.assign({}, l, { text: lb[2].trim() }));     // "[풀이] 내용…"처럼 표시 뒤에 바로 글이 오는 경우
          return;
        }
        bucket[sec].push(l);
      });
      bucket.vocab.forEach((l, i) => { l.prevTrail = i ? bucket.vocab[i - 1].trail : true; });
      trans = qbKeyParas(bucket.trans); expl = qbKeyParas(bucket.expl); vocab = qbKeyVocab(bucket.vocab, false);
    } else {
      // 표시 없는 형식: 문단 끝 다음에 오는 "영어 낱말 뜻" 줄부터 어휘
      const text = [], vs = [];
      let inVocab = false, prev = null;
      b.ls.forEach(l => {
        if (!inVocab && text.length && prev && qbKeyIsVocabStart(l.text) && (prev.short || (/[.?!’”")]$/.test(prev.text) && l.x1 < l.right - l.size * 3))) inVocab = true;
        else if (inVocab && !qbKeyIsVocabStart(l.text) && !/^[가-힣()\s,~∼·]+$/.test(l.text)) inVocab = false;   // 어휘 뒤에 이어진 글(드묾)
        (inVocab ? vs : text).push(l);
        prev = l;
      });
      const paras = qbKeyParas(text);
      if (b.kind === 'item') {
        // 해석 다음에 ①/(a)로 시작하는 문단부터는 풀이
        const k = paras.findIndex(p => /^([①②③④⑤]|[(（][a-e][)）])/.test(p));
        if (k === 0 && paras.length === 1) expl = paras;
        else if (k >= 0) { trans = paras.slice(0, k); expl = paras.slice(k); }
        else trans = paras;
      } else trans = paras;
      vocab = qbKeyVocab(vs, true);
    }
    if (b.kind === 'item') {
      const it = items[b.num] || (items[b.num] = { intent: b.intent, trans: [], expl: [], vocab: [] });
      it.trans.push(...trans); it.expl.push(...expl); it.vocab.push(...vocab);
    } else groups.push({ from: b.from, to: b.to, trans: trans, expl: expl, vocab: vocab });
  });
  // 표시 없는 형식에서 장문 문항 덩어리에 붙은 어휘는 묶음 쪽으로 옮깁니다.
  groups.forEach(g => {
    for (let n = g.from; n <= g.to; n++) {
      const it = items[n];
      if (!it) continue;
      g.vocab.push(...it.vocab); it.vocab = [];
      if (it.trans.length && !g.trans.length) { g.trans = it.trans; it.trans = []; }
    }
  });
  return { answers, items, groups, pages, format: labeled ? 'labeled' : 'plain' };
}

// 해설칸에 넣을 글. parts: {trans, expl, vocab}
function qbKeyCell(key, num, parts, isGroupHead) {
  const it = key.items[num] || { trans: [], expl: [], vocab: [] };
  const g = key.groups.find(x => num >= x.from && num <= x.to);
  const sec = [];
  const trans = g && g.trans.length ? g.trans : it.trans;
  let expl;
  if (g && isGroupHead) {
    expl = [];
    for (let n = g.from; n <= g.to; n++) { const m = key.items[n]; if (m && m.expl.length) expl.push(n + '번) ' + m.expl.join('\n')); }
    if (!expl.length && g.expl && g.expl.length) expl = [g.expl.join('\n')];
  } else expl = it.expl.length ? [it.expl.join('\n')] : [];
  const vocab = (g && g.vocab.length ? g.vocab : []).concat(it.vocab);
  const want = [];
  if (parts.trans && trans.length) want.push(['해석', trans.join('\n')]);
  if (parts.expl && expl.length) want.push(['풀이', expl.join('\n')]);
  if (parts.vocab && vocab.length) want.push(['어휘', vocab.join(' / ')]);
  if (!want.length) return '';
  if (want.length === 1 && want[0][0] === '해석') return want[0][1];    // 해석만이면 기존 시트처럼 표시 없이
  want.forEach(([h, t]) => sec.push('<b>[' + h + ']</b> ' + t));
  return sec.join('\n');
}
/* ---------- 학교 시험지(출처가 섞인 내신 기출) ---------- */
const qbIsStaging = name => /^분류_/.test(String(name || ''));
// "1. 다음 글의 제목으로 가장 적절한 것은?1) [23년 11월 37번]"처럼 질문 끝에 미주 번호가 붙고, 끝에 "1) ③" 정답표가 있는 양식
function qbIsSchoolExam(text) {
  const t = String(text || '');
  const marks = (t.match(/[?？.]\s*\d{1,2}\)\s*(\[|<b>\[|$)/gm) || []).length;
  const keys = (t.match(/^\d{1,2}\)\s*[①②③④⑤]\s*$/gm) || []).length;
  return marks >= 3 && keys >= 3;
}
// 질문 줄을 한 줄로 합치고, 미주 번호와 출처 꼬리표([…])를 떼어 냅니다. → { text, tags: {번호: '25년 9월 39번'} }
function qbPrepSchoolExam(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const strip = x => String(x || '').replace(/<\/?[a-z]+>/g, '');
  const out = [], tags = {}, notes = {};
  let qStart = -1, qInsert = false, qNum = 0, qSummary = false;
  // "① (A) ② (B) ③ (C) ④ (D) ⑤ (E)" / "① ⓐ ② ⓑ …" 처럼 선택지가 지문 속 표시를 가리키는 줄
  const LBL = '(ⓐ|ⓑ|ⓒ|ⓓ|ⓔ|\\([A-Ea-e]\\))';
  const mapRe = new RegExp('^\\s*①\\s*' + LBL + '\\s*②\\s*' + LBL + '\\s*③\\s*' + LBL + '\\s*④\\s*' + LBL + '\\s*⑤\\s*' + LBL + '\\s*$');
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const mm = qStart >= 0 && strip(line).match(mapRe);
    if (mm) {
      // 지문 속 표시를 문제은행 양식(①~⑤, 삽입은 ( ① ))으로 바꾸고 이 줄은 버립니다.
      const nums = ['①', '②', '③', '④', '⑤'];
      for (let k = qStart + 1; k < out.length; k++) {
        let t = out[k];
        for (let q = 0; q < 5; q++) {
          const lb = mm[q + 1].replace(/[()]/g, '\\$&');
          t = t.replace(new RegExp(lb, 'g'), qInsert ? '( ' + nums[q] + ' )' : nums[q]);
        }
        out[k] = t;
      }
      continue;
    }
    const m0 = strip(line).match(/^(\d{1,2})\.\s*\S/);
    if (m0 && /[가-힣]/.test(line)) {
      const n = Number(m0[1]);
      const markRe = new RegExp('^(.*?[?？.])\\s*' + n + '\\)\\s*(.*)$');
      let buf = strip(line).trim(), j = i, found = buf.match(markRe);
      while (!found && j - i < 3 && j + 1 < lines.length) {
        j++;
        const nx = strip(lines[j]).trim();
        // 한글 낱말이 줄에서 끊긴 경우(의미하/는, 들어가/기에)는 붙여 씁니다.
        buf += (/[가-힣]$/.test(buf) && /^[는은기게며를을의에도]/.test(nx) ? '' : ' ') + nx;
        found = buf.match(markRe);
      }
      if (found) {
        let stem = found[1].replace(/^\d{1,2}\.\s*/, '').trim(), rest = found[2].trim(), tag = '';
        if (!rest && j + 1 < lines.length && /^\s*\[/.test(strip(lines[j + 1]))) { j++; rest = strip(lines[j]).trim(); }
        if (/^\[/.test(rest)) {
          while (rest.indexOf(']') < 0 && j + 1 < lines.length && j - i < 6) { j++; rest += ' ' + strip(lines[j]).trim(); }
          const tm = rest.match(/^\[([^\]]*)\]\s*(.*)$/);
          if (tm) { tag = tm[1].replace(/\s+/g, ' ').replace(/(\d)\s+(?=[년월번과])/g, '$1').trim(); rest = tm[2].trim(); }
        }
        tags[n] = tag;
        qStart = out.length; qInsert = /주어진\s*문장이\s*들어가기/.test(stem); qNum = n; qSummary = /요약/.test(stem);
        out.push(n + '. ' + stem);
        if (rest) out.push(rest);
        i = j;
        continue;
      }
    }
    if (/^\s*(<c>)?\s*[↓⇩⬇▼]\s*(<\/c>)?\s*$/.test(line)) {
      if (qSummary || qStart < 0) line = '↓';     // 요약문 화살표
      else {
        // 요약 문제가 아닌데 나온 글꼴 기호(위첨자 90²⁰ 등)는 읽을 수 없어 빼고, 확인하라고 알립니다.
        (notes[qNum] = notes[qNum] || []).push('PDF 글꼴 기호(위첨자 등)를 읽지 못해 뺀 곳이 있습니다. 원본과 비교해 주세요.');
        if (out.length && i + 1 < lines.length && /[A-Za-z,]$/.test(out[out.length - 1]) && /^[A-Za-z0-9]/.test(strip(lines[i + 1]).trim())) { out[out.length - 1] += ' ' + lines[++i].trim(); }
        continue;
      }
    }
    // 줄 머리의 대시(– as many models assume –)는 앞 문장에 이어 붙입니다.
    if (qStart >= 0 && out.length > qStart + 1 && /^\s*[–—]\s/.test(line) && /[A-Za-z,]$/.test(out[out.length - 1])) { out[out.length - 1] += ' ' + line.trim(); continue; }
    out.push(line);
  }
  return { text: out.join('\n'), tags: tags, notes: notes };
}

// 꼬리표 → 옮길 시트·새 ID 앞부분·출처
//   "25년 9월 39번" → h2_25_09기출 · h2_25_09_39_GC · 고2 2025 09월 기출   (학년은 위에서 고른 값 또는 18행 '시험'의 학년)
//   "24년 10월 41~42번", "23년 6월 39번, 20년 9월 39번" → 첫 번째 시험·번호
//   "1과", "7과 추가 읽기 자료" → {교과서}_1기출 · {교과서}_1_GC · {교과서 출처} 1과 기출   (교과서는 시험의 교과서별로 정할 수 있음)
//   부교재 "올림포스 기출1 16강 1번" → h1_24_올림포스기출1_16기출 · h1_24_올림포스기출1_16_GC · 고1 2024 올림포스 기출1 16강 기출
//   "외부지문"·"원서"·"범위외"·"학교프린트" → h1_24_외부기출 · h1_24_외부_GC · 고1 2024 외부지문 기출
// 18행 '시험'("2024 고1 2학기 기말 ○○고등학교 · YBM(박준언)")에서 학년·연도·교과서를 읽습니다.
function qbExamParts(exam) {
  const e = String(exam || '');
  const y = (e.match(/(20\d{2})/) || [])[1] || '';
  const g = e.match(/([고중])\s*([1-3])/);
  const book = (e.split(' · ')[1] || '').trim();
  return { yy: y ? y.slice(2) : '', grade: g ? (g[1] === '고' ? 'h' : 'm') + g[2] : '', book: book };
}
// 부교재 꼬리표 → { key(시트용), name(출처용), unit, unitLabel }
function qbBookTag(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  const cut = s.search(/\s(?:\d+\s*강|Unit\s*\d+|\d+\s*-\s*\d+|chapter\b|\d+\s*회)/i);
  let name = cut > 0 ? s.slice(0, cut).trim() : '';
  let rest = cut > 0 ? s.slice(cut).trim() : '';
  // "올림포스2 3-4"처럼 책 이름 바로 뒤에 붙은 경우
  if (!name) { const m = s.match(/^([^\d\s][^\s]*?)\s+(\d+-\d+.*)$/); if (m) { name = m[1]; rest = m[2]; } }
  if (!name || !/[가-힣A-Za-z]/.test(name)) return null;
  let unit = '', label = '', m;
  const hoe = [...rest.matchAll(/(\d+)\s*회/g)];
  if ((m = rest.match(/^(\d+)\s*강/))) { unit = m[1]; label = unit + '강'; }
  else if ((m = rest.match(/^Unit\s*(\d+)/i))) { unit = m[1]; label = unit + '강'; }   // 같은 책을 "Unit 12"·"12강"으로 섞어 써서 강으로 맞춥니다
  else if ((m = rest.match(/^(\d+)\s*-\s*\d+/))) { unit = String(Number(m[1])); label = unit + '강'; }
  else if ((m = rest.match(/^chapter\s*review\s*(\d+)/i))) { unit = 'CR' + m[1]; label = 'chapter review ' + m[1]; }
  else if (hoe.length) { unit = hoe[hoe.length - 1][1]; label = unit + '회'; }
  if (!unit) return null;
  name = name.replace(/\s*모의고사$/, '');     // "첫단추 독해실전편 모의고사 12회 - 11회" = "첫단추 독해실전편 12회 - 모의고사 3회"
  return { key: name.replace(/[\s/\\?*\[\]:]/g, ''), name: name, unit: unit, unitLabel: label };
}
/* ---------- 교재 이름표 (서버 qbGetBooks / qbSaveBooks) ----------
 * 교과서·부교재마다 시트 이름 부분(code)·출처 이름(label)·다른 표기(aliases)를 한 번 정해 두면
 * 다음 시험지부터 자동으로 채웁니다. "NE능률(양형권)"처럼 한 글자 다른 이름은 비슷한 이름으로 찾아 줍니다.
 */
function qbBookNorm(s) { return String(s || '').toLowerCase().replace(/[\s·.,:\-_()\[\]{}]/g, ''); }
function qbEditDist(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; for (let j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
  return d[a.length][b.length];
}
// 이름표에서 찾기 → { b: 항목, exact: 정확히 같은 이름인지 } 또는 null
function qbBookFind(kind, name, books, noFuzzy) {
  const n = qbBookNorm(name);
  if (!n || !Array.isArray(books)) return null;
  const list = books.filter(b => b.kind === kind);
  const hit = list.find(b => [b.name].concat(b.aliases || []).some(x => qbBookNorm(x) === n));
  if (hit) return { b: hit, exact: true };
  if (n.length < 5 || (noFuzzy && noFuzzy.has(name))) return null;
  const near = list.filter(b => [b.name].concat(b.aliases || []).some(x => qbEditDist(qbBookNorm(x), n) <= 1));
  return near.length === 1 ? { b: near[0], exact: false } : null;
}
// 교과서 이름 + 학년·연도 → 시트 앞부분·출처 이름
function qbBookTb(book, g, yy, books, noFuzzy) {
  const f = qbBookFind('tb', book, books, noFuzzy);
  if (!f || !f.b.code || !g || !yy) return null;
  const gk = (g[0] === 'h' ? '고' : '중') + g[1];
  return { tb: `${g}_${yy}_${f.b.code}`, label: `${gk} 20${yy} ${f.b.label || f.b.name}` };
}
// 문제은행 시트 이름에서 쓰고 있는 교재 부분(code) 모음: h1_25_CE1NE(M)_1 → CE1NE(M)
function qbBookCodesInUse() {
  const set = new Set();
  (QB.sheets || []).forEach(s => { const m = s.name.match(/^[hm][1-3]_\d{2}_(.+?)_(?:\d{1,2}|외부)(?:기출|변형)?$/); if (m && !/^\d{2}$/.test(m[1])) set.add(m[1]); });
  return [...set].sort();
}
function qbLoadBooks(force) {
  if (QB.books && !force) return Promise.resolve(QB.books);
  return qbCall('qbGetBooks', []).then(r => { QB.books = (r && r.books) || []; return QB.books; })
    .catch(err => { if (/새 버전으로 배포/.test(err && err.message || '')) { QB.booksOff = true; QB.books = []; return QB.books; } throw err; });
}
function qbStageGuess(tag, o) {
  const t = String(tag || '').replace(/\s+/g, ' ').trim();
  const pad = n => String(n).padStart(2, '0');
  const ex = qbExamParts(o.exam);
  const g = ex.grade || o.grade;      // 18행 '시험'의 학년이 먼저 (중1 시험을 고1 분류 시트에 넣어도 m1로)
  const gk = g ? (g[0] === 'h' ? '고' : '중') + g[1] : '';
  let m = t.match(/^(\d{2})년\s*(\d{1,2})월\s*(\d{1,2})/);
  if (m && g) {
    const yy = m[1], mm = pad(m[2]), num = pad(m[3]);
    return { target: `${g}_${yy}_${mm}기출`, base: `${g}_${yy}_${mm}_${num}_GC`, source: `${gk} 20${yy} ${mm}월 기출` };
  }
  // "3과", "3,4과", "3과, 4과", "6~8과", "6과~7과", "7과 추가 읽기 자료" → 첫 과
  m = t.match(/^(\d{1,2})(?=[\s,~∼\-]*\d*\s*과)/) || t.match(/^Lesson\s*(\d{1,2})$/i);
  if (m) {
    let bm = (o.tbMap && ex.book && o.tbMap[ex.book]) || {};
    if (!bm.tb && ex.book) bm = qbBookTb(ex.book, g, ex.yy, o.books, o.noFuzzy) || bm;   // 교재 이름표
    const tb = bm.tb || o.tb, label = bm.label || o.tbLabel;
    const n = Number(m[1]);
    // 본문·대화문·기타: 과제출제 목록에서 따로 고를 수 있게 출처에 넣습니다.
    const kind = o.kind ? o.kind + ' ' : '';
    if (!tb) return { target: '', base: '', source: '' };
    // 교과서 하나를 한 시트로 모을 때: "m1_25_E1동아(윤)기출"처럼 '기출'로 끝나는 이름을 적으면 그 시트로 모읍니다.
    if (/기출$/.test(tb)) return { target: tb, base: `${tb.replace(/_?기출$/, '')}_${n}_GC`, source: `${label ? label + ' ' : ''}${n}과 ${kind}기출` };
    return { target: `${tb}_${n}기출`, base: `${tb}_${n}_GC`, source: `${label ? label + ' ' : ''}${n}과 ${kind}기출` };
  }
  const yy = ex.yy;
  if (/외부|학교\s*프린트|원서|범위\s*외/.test(t) && g && yy) {
    return { target: `${g}_${yy}_외부기출`, base: `${g}_${yy}_외부_GC`, source: `${gk} 20${yy} 외부지문 기출` };
  }
  const bk = qbBookTag(t);
  if (bk && g && yy) {
    // 교재 이름표에 있으면 그 이름으로 ("올림포스1" = "올림포스 기출1" → 한 시트로 모임)
    let f = qbBookFind('sub', bk.name, o.books, o.noFuzzy);
    if (f && !f.b.code) f = null;
    const key = f ? f.b.code : bk.key, name = f ? (f.b.label || f.b.name) : bk.name;
    return { target: `${g}_${yy}_${key}_${bk.unit}기출`, base: `${g}_${yy}_${key}_${bk.unit}_GC`, source: `${gk} 20${yy} ${name} ${bk.unitLabel} 기출` };
  }
  return { target: '', base: '', source: '' };
}
// 교과서 문항 나누기: 본문 / 대화문 / 기타
//  ① 문제은행에 넣어 둔 교과서 본문(원문 시트)과 글이 겹치면 본문 (대본 모양 본문도 본문으로 잡힘)
//  ② 아니고 "A: … / B: …"처럼 말하는 사람이 있는 줄이 두 줄 이상이거나 질문에 '대화'가 있으면 대화문
//  ③ 그 밖(문법·어휘 단독 문항, 학교 프린트 글 등)은 기타
//  본문 시트를 못 찾으면 ①을 건너뛰고, 긴 영어 글을 본문으로 짐작합니다.
function qbWords(text) {
  return String(text || '').replace(/<[^>]+>/g, ' ').replace(/[ⓐ-ⓩ①-⑳㉠-㉻]/g, ' ').replace(/\([A-Za-z가-힣]\)/g, ' ')
    .replace(/[’‘]/g, "'").toLowerCase().match(/[a-z][a-z']*/g) || [];
}
function qbGrams(words, n) { const out = []; for (let i = 0; i + n <= words.length; i++) out.push(words.slice(i, i + n).join(' ')); return out; }
const QB_SPEAKER = /^(?:[A-Z]|[A-Z][a-z]+(?:\s[A-Z][a-z]+)?|M[rs]s?\.\s?[A-Z][a-z]+)\s*:\s*\S/;
function qbStageKind(pass, stem, ref) {
  const w = qbWords(pass);
  if (ref && ref.size && w.length >= 12) {
    const g = qbGrams(w, 4);
    const hit = g.filter(x => ref.has(x)).length;
    if (g.length && hit / g.length >= 0.3) return '본문';
  }
  const lines = String(pass || '').replace(/<[^>]+>/g, '').split('\n').map(x => x.trim());
  if (lines.filter(l => QB_SPEAKER.test(l)).length >= 2 || /대화/.test(String(stem || ''))) return '대화문';
  if ((!ref || !ref.size) && w.length >= 40) return '본문';
  return '기타';
}
// 교과서 시트 앞부분(또는 '…기출' 시트 이름) → 같은 교과서의 원문 시트들에서 본문 4단어 묶음을 모읍니다.
function qbStageRefKey(tb) { return String(tb || '').replace(/_?(기출|변형)$/, '').replace(/_\d{1,2}$/, ''); }
function qbStageEnsureRef(tb) {
  const key = qbStageRefKey(tb);
  if (!key || !QB_STAGE) return;
  QB_STAGE.refs = QB_STAGE.refs || {};
  if (QB_STAGE.refs[key]) return;
  const names = QB.sheets.map(x => x.name).filter(n => n.indexOf(key) === 0 && !/(기출|변형)$/.test(n) && !qbIsStaging(n));
  const ref = QB_STAGE.refs[key] = { set: new Set(), sheets: names, loading: names.length > 0 };
  if (!names.length) { qbStageRender(); return; }
  qbStageRender();
  names.reduce((p, n) => p.then(() => qbCall('qbLoadSheet', [n]).then(sh => {
    (sh.cols || []).forEach(c => { if (!c.hidden) qbGrams(qbWords([6, 7, 8, 9].map(k => c.v[k]).join(' ')), 4).forEach(x => ref.set.add(x)); });
  }).catch(() => {})), Promise.resolve()).then(() => {
    ref.loading = false;
    if (QB_STAGE && QB_STAGE.refs[key] === ref) qbStageRender();
  });
}
// 이 문항(교과서 '과' 꼬리표)의 교과서 시트 앞부분: 직접 적은 값 → 교재 이름표 → 위 칸 값
function qbStageTbOf(r) {
  const ex = qbExamParts(r.exam), bm = (QB_STAGE.tbMap && QB_STAGE.tbMap[ex.book]) || {};
  if (bm.tb) return bm.tb;
  const reg = ex.book && qbBookTb(ex.book, ex.grade || QB_STAGE.grade, ex.yy, QB_STAGE.books, QB_STAGE.noFuzzy);
  return (reg && reg.tb) || QB_STAGE.tb;
}
function qbStageRowKind(r) {
  if (!/^\d{1,2}(?=[\s,~∼\-]*\d*\s*과)/.test(String(r.tag || '').trim())) return '';
  const tb = qbStageTbOf(r);
  const ref = tb && QB_STAGE.refs && QB_STAGE.refs[qbStageRefKey(tb)];
  return qbStageKind(r.pass, r.stemFull, ref && !ref.loading ? ref.set : null);
}
/* ===== QB_KEY_END ===== */

/* ===================== 문제은행 편집기 화면 (관리자) =====================
 * 왼쪽: 시험지(시트) 고르기 · 문항 목록 / 가운데: 항목 입력칸 + 태그 버튼 / 오른쪽: 학생 화면 미리보기
 * - 고친 내용은 문항마다 따로 기억하다가 [저장]을 누르면 바뀐 칸만 시트에 씁니다.
 * - 새 문항은 시트 오른쪽 끝에 붙습니다. (열을 지우거나 끼워 넣지 않아 기존 풀이 기록이 안전합니다)
 * - 장문 42·44·45번처럼 다른 문항 칸을 수식(=Y7)으로 가져오는 칸은 '연결'로 표시합니다.
 */
const QB_FIELDS = [
  { row: 0, key: 'id', label: 'ID' }, { row: 1, key: 'source', label: '출처' }, { row: 2, key: 'type', label: '유형' },
  { row: 3, key: 'link', label: '연계' }, { row: 4, key: 'diff', label: '난이도' }, { row: 5, key: 'q', label: '질문' },
  { row: 6, key: 'b1', label: 'Box1' }, { row: 7, key: 'b2', label: 'Box2' }, { row: 8, key: 'b3', label: 'Box3' }, { row: 9, key: 'b4', label: 'Box4' },
  { row: 10, key: 'o1', label: '①' }, { row: 11, key: 'o2', label: '②' }, { row: 12, key: 'o3', label: '③' }, { row: 13, key: 'o4', label: '④' }, { row: 14, key: 'o5', label: '⑤' },
  { row: 15, key: 'ans', label: '정답' }, { row: 16, key: 'exp', label: '해설' },
  { row: 17, key: 'exam', label: '시험' }
];
const QB_NROWS = QB_FIELDS.length;   // 18칸 (18행 '시험': 학교 기출이 나온 시험, 기록용)
const QB_TAGS = [
  { t: 'u', label: '<u>밑줄</u>', title: '밑줄 <u>…</u> (Ctrl+U)' },
  { t: 'b', label: '<b>굵게</b>', title: '굵게 <b>…</b> (Ctrl+B)' },
  { t: 'i', label: '<i>기울임</i>', title: '기울임 <i>…</i> (Ctrl+I)' },
  { t: 'red', label: '<span class="txt-red">빨강</span>', title: '빨간 글자 <red>…</red>' },
  { t: 'blue', label: '<span class="txt-blue">파랑</span>', title: '파란 글자 <blue>…</blue>' },
  { t: 'green', label: '<span class="txt-green">초록</span>', title: '초록 글자 <green>…</green>' },
  { t: 'orange', label: '<span class="txt-orange">주황</span>', title: '주황 글자 <orange>…</orange>' },
  { sep: true },
  { t: 'c', label: '가운데', title: '가운데 정렬 <c>…</c>' },
  { t: 'r', label: '오른쪽', title: '오른쪽 정렬·작은 글자 <r>…</r> (출처·각주용)' },
  { t: 'box', label: '▭ 상자', title: '네모 상자 <box>…</box>' },
  { t: 'sup', label: 'x²', title: '위첨자 <sup>…</sup>' },
  { t: 'sub', label: 'x₂', title: '아래첨자 <sub>…</sub>' },
  { sep: true },
  { act: 'table', label: '▦ 표', title: '표 <table> (칸은 | 로, 칸 안 줄바꿈은 ;; 로 구분)' },
  { act: 'blank', label: '빈칸 ___', title: '빈칸 밑줄 넣기' },
  { act: 'arrow', label: '⇩', title: '요약문 화살표 <c>⇩</c>' },
  { act: 'img', label: '🖼 이미지', title: '이미지 주소 또는 구글 드라이브 파일 ID 넣기' },
  { act: 'qimg', label: '🖼 img폴더', title: '사이트 img 폴더의 그림 <image> — 이 문항 ID와 같은 이름의 jpg (변형 문항은 없으면 원본 그림)' },
  { act: 'circ', label: '①~⑤', title: '원문자 넣기' },
  { act: 'strip', label: '태그 지우기', title: '고른 부분의 태그를 모두 지웁니다' }
];

// 목록에서 비어 있으면 노란 점으로 알려 줄 칸 (행 번호, 이름)
// 꼭 있어야 하는 칸(빨간 점). 난이도는 나중에 한꺼번에 넣는 경우가 많아 따로(회색 '난이도 –') 보여 줍니다.
const QB_REQUIRED = [[6, 'Box1'], [15, '정답']];
function qbNoDiff(w) { return !String(w.v[4] == null ? '' : w.v[4]).trim() && !(w.f && w.f[4]); }

/* ---------- 가져오기 '확인할 점' (그림·표·정답 형식 등) ----------
 * PDF·한글에서 가져올 때 나온 확인할 점을 저장한 뒤에도 목록에 ⚠로 남깁니다.
 * 이 컴퓨터(브라우저)에 시트·문항 ID별로 기억하고, [✓ 확인 완료]를 누르면 지웁니다.
 * 분류 시트에서 시험 시트로 옮기면 새 시트·새 ID로 따라갑니다.
 */
const QB_CHK_KEY = 'k2qbchk';
function qbChkAll() { try { return JSON.parse(localStorage.getItem(QB_CHK_KEY) || '{}') || {}; } catch (e) { return {}; } }
function qbChkSave(a) { try { Object.keys(a).forEach(k => { if (!a[k] || !Object.keys(a[k]).length) delete a[k]; }); localStorage.setItem(QB_CHK_KEY, JSON.stringify(a)); } catch (e) {} }
function qbChkGet(sheet, id) { const a = qbChkAll(); return (a[sheet] && a[sheet][id]) || []; }
function qbChkSet(sheet, id, list) {
  if (!sheet || !id) return;
  const a = qbChkAll();
  a[sheet] = a[sheet] || {};
  if (list && list.length) a[sheet][id] = list; else delete a[sheet][id];
  qbChkSave(a);
}
function qbChkSheetCount(sheet) { const a = qbChkAll(); return a[sheet] ? Object.keys(a[sheet]).length : 0; }
// 채워서 해결된 것은 빼고 보여 줍니다.
function qbChkLive(list, w) {
  return (list || []).filter(x => {
    if (/정답.*없습니다/.test(x) && String(w.v[15] || '').trim()) return false;
    if (/지문이 비어/.test(x) && (String(w.v[6] || '').trim() || w.f[6])) return false;
    if (/유형을 정하지/.test(x) && String(w.v[2] || '').trim()) return false;
    return true;
  });
}
function qbChecksOf(it) {
  const w = QB.work[it.key] || (it.col ? { v: it.col.v, f: it.col.f } : it.draft.base);
  const list = it.draft ? it.draft.warnings : (QB.sheet ? qbChkGet(QB.sheet.name, String(w.v[0] || '')) : []);
  return qbChkLive(list, w);
}
function qbChkIcon(x) {
  if (/그림|이미지/.test(x)) return '🖼';
  if (/표가/.test(x)) return '▦';
  if (/서술형|우리말|정답/.test(x)) return '✎';
  if (/유형/.test(x)) return '🏷';
  if (/묶음|연결|연계/.test(x)) return '🔗';
  return '⚠';
}
function qbChkDone(key) {
  if (key == null) return;
  if (qbIsDraft(key)) { const d = QB.drafts.find(x => x.key === key); if (d) d.warnings = []; }
  else { const w = QB.work[key] || qbOrig(key); if (w) qbChkSet(QB.sheet.name, String(w.v[0] || ''), []); }
  qbRenderSheetSelect(QB.sheet && QB.sheet.name);
  qbRenderList(); qbRenderForm();
}
function qbMissing(w) {
  return QB_REQUIRED.filter(([r]) => !String(w.v[r] == null ? '' : w.v[r]).trim() && !(w.f && w.f[r])).map(x => x[1]);
}

const QB = {
  missCount: {}, multi: new Set(), anchor: null, drag: null,
  noDiff: null, noDiffOnly: false, noDiffErr: false,
  sheets: [], sheet: null, sel: null, work: {}, drafts: [], seq: 0, busy: false, showAns: true, bound: false, focus: null, prevMode: 'print'
};

/* ---------- 작은 도구 ---------- */
const qbEsc = s => escapeHTML(s == null ? '' : String(s));
const qbAttr = s => escapeAttr(s == null ? '' : String(s));
function qbColLetter(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function qbCall(func, args) {
  return gsCall(func, args || []).catch(err => {
    if (isMissingServerFunction(err)) throw new Error('서버(Code.gs)를 새 버전으로 배포해야 문제은행 편집기를 쓸 수 있습니다.');
    throw err;
  });
}
function qbBusy(on, msg) {
  QB.busy = on;
  const el = document.getElementById('qbBusy');
  if (el) { el.hidden = !on; el.textContent = msg || '처리 중...'; }
  document.querySelectorAll('#qbankPage [data-qb-busy]').forEach(b => { b.disabled = on; });
}
// 한 문항의 작업본: v(값) + f(수식) 17칸. 원본은 sheet.cols에 있습니다.
function qbOrig(key) {
  if (String(key).indexOf('d') === 0) { const d = QB.drafts.find(x => x.key === key); return d ? d.base : null; }
  const c = QB.sheet && QB.sheet.cols.find(x => x.col === Number(key));
  return c ? { v: c.v.slice(), f: c.f.slice() } : null;
}
function qbWork(key) {
  if (!QB.work[key]) { const o = qbOrig(key); if (!o) return null; QB.work[key] = { v: o.v.slice(), f: o.f.slice() }; }
  return QB.work[key];
}
function qbChangedRows(key) {
  const w = QB.work[key], o = qbOrig(key);
  if (!w || !o) return [];
  const rows = [];
  for (let r = 0; r < QB_NROWS; r++) if ((w.f[r] || w.v[r]) !== (o.f[r] || o.v[r]) || !!w.f[r] !== !!o.f[r]) rows.push(r);
  return rows;
}
const qbIsDraft = key => String(key).indexOf('d') === 0;
const qbIsDirty = key => qbIsDraft(key) || qbChangedRows(key).length > 0;
function qbDirtyKeys() {
  const keys = Object.keys(QB.work).filter(k => !qbIsDraft(k) && qbChangedRows(k).length);
  return keys.concat(QB.drafts.map(d => d.key));
}

/* ---------- 시트 이름 → 기본 출처·ID 규칙 ---------- */
// 시트마다 직접 정한 기본 출처 (예: h3_23_11 → "고3 2024 수능"). 이 브라우저에 기억합니다.
function qbSrcOverrides() { try { return JSON.parse(localStorage.getItem('qb_src_override') || '{}') || {}; } catch (e) { return {}; } }
function qbSetSrcOverride(name, src) {
  const all = qbSrcOverrides();
  if (src) all[name] = src; else delete all[name];
  try { localStorage.setItem('qb_src_override', JSON.stringify(all)); } catch (e) { /* 저장 못 해도 이번 화면에서는 씁니다 */ }
  QB.srcOverride = all;
}
function qbAutoSourceFromName(name) {
  const m = String(name || '').match(/^([hm])([1-3])_(\d{2})_(\d{2})(기출|변형)?$/);
  if (!m) return '';
  return (m[1] === 'h' ? '고' : '중') + m[2] + ' 20' + m[3] + ' ' + m[4] + '월 ' + (m[5] || '원문');
}
function qbDefaultSource(sheetName) {
  const ov = (QB.srcOverride || (QB.srcOverride = qbSrcOverrides()))[sheetName];
  if (ov) return ov;
  const sh = QB.sheet;
  if (sh) {
    const cnt = {};
    sh.cols.forEach(c => { const s = (c.f[1] ? '' : c.v[1]) || c.hiddenSource; if (s) cnt[s] = (cnt[s] || 0) + 1; });
    const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    if (best) return best;
  }
  return qbAutoSourceFromName(sheetName);
}
function qbAllIds() {
  const ids = new Set();
  if (QB.sheet) QB.sheet.cols.forEach(c => { const w = QB.work[c.col]; const id = (w ? w.v[0] : c.v[0]); if (id) ids.add(id); });
  QB.drafts.forEach(d => { const w = QB.work[d.key]; if (w && w.v[0]) ids.add(w.v[0]); });
  return ids;
}
function qbSuggestId(num) {
  const name = QB.sheet ? QB.sheet.name : '';
  const ids = [...qbAllIds()];
  const pad = n => (n < 10 ? '0' : '') + n;
  const uniq = id => { if (!ids.includes(id)) return id; let k = 2; while (ids.includes(id + '_' + k)) k++; return id + '_' + k; };
  // 원문 시트: 시트명_번호 (예: h1_26_06_18)
  if (num && ids.some(id => id === name + '_' + pad(Number(String(id).split('_').pop())))) return uniq(name + '_' + pad(num));
  // 기출·변형·교과서 시트: 접두어_번호_글자+일련번호 (예: h1_24_03_21_GC001 → 다음 일련번호)
  const pat = ids.map(id => String(id).match(/^(.*)_(\d{1,2})_([A-Za-z]*)(\d{2,})$/)).filter(Boolean);
  if (pat.length) {
    const last = pat[pat.length - 1];
    const prefix = last[1], letters = last[3], width = last[4].length;
    const n = num ? pad(num) : last[2];
    const same = pat.filter(p => p[1] === prefix && p[2] === n && p[3] === letters).map(p => Number(p[4]));
    const seq = String((same.length ? Math.max(...same) : 0) + 1).padStart(width, '0');
    return uniq(prefix + '_' + n + '_' + letters + seq);
  }
  // 끝 숫자 하나 늘리기
  const tail = ids.map(id => String(id).match(/^(.*?)(\d+)$/)).filter(Boolean).pop();
  if (tail && !num) return uniq(tail[1] + String(Number(tail[2]) + 1).padStart(tail[2].length, '0'));
  return uniq((name || 'Q') + '_' + pad(num || (QB.sheet ? QB.sheet.cols.length + QB.drafts.length + 1 : 1)));
}
// 목록에 보일 짧은 번호 (ID에서 시트 이름 부분을 뺀 나머지)
function qbShortId(id) {
  const s = String(id || '');
  const base = QB.sheet ? QB.sheet.name.replace(/[가-힣]+$/, '') : '';
  return base && s.indexOf(base + '_') === 0 ? s.slice(base.length + 1) : s;
}
// ID에서 문항 번호 읽기: h1_26_09_18 → 18, h1_24_03_21_GC001 → 21, h1_25_CE1YBM(P)_13_002 → 13
function qbNumOf(id) {
  const seg = String(id || '').split('_');
  const last = seg[seg.length - 1] || '', prev = seg[seg.length - 2] || '';
  if (/^\d{1,2}$/.test(last)) return Number(last);
  if ((/^[A-Za-z]+\d+$/.test(last) || /^\d{3,}$/.test(last)) && /^\d{1,2}$/.test(prev)) return Number(prev);
  return 0;
}

/* ---------- 화면 틀 ---------- */
function qbRenderShell() {
  const page = document.getElementById('qbankPage');
  if (!page || page.dataset.ready === '1') return;
  page.dataset.ready = '1';
  page.innerHTML = `
  <div class="qb-top">
    <h2 class="qb-title">문제은행</h2>
    <nav id="qbSteps" class="qb-steps" aria-label="작업 단계"></nav>
    <span id="qbBusy" class="qb-busy" hidden>처리 중...</span>
    <button type="button" class="qb-btn qb-btn-sm qb-keys-btn" data-qb="keys" title="키보드 단축키 (?)">⌨ 단축키</button>
    <span class="qb-top-save"><span id="qbDirtyInfo">저장할 변경 없음</span>
      <button type="button" class="qb-btn qb-btn-primary" data-qb="save-all" data-qb-busy disabled title="고친 문항을 모두 시트에 저장합니다 (열을 지우지 않으므로 풀이 기록은 그대로)">모두 저장</button></span>
  </div>
  <div class="qb-layout" id="qbLayout">
    <aside class="qb-side">
      <div class="qb-sheetbox">
        <button type="button" class="qb-sheet-cur" data-qb="sheet-toggle" aria-expanded="false" aria-controls="qbSheetPanel">
          <span class="qb-sheet-cur-t"><span class="qb-muted">시험지</span><b id="qbSheetName">시험지를 고르세요</b></span>
          <span class="qb-sheet-cur-a" id="qbSheetToggleLbl">시트 바꾸기 ▾</span>
        </button>
        <div id="qbSheetPanel" class="qb-sheet-panel" hidden>
          <div class="qb-side-row">
            <input type="search" id="qbSheetFind" placeholder="시트 찾기" aria-label="시트 찾기">
            <button type="button" class="qb-btn" data-qb="reload-sheets" data-qb-busy title="시트 목록 새로 받기">↻</button>
          </div>
          <div id="qbNoDiffBar" class="qb-side-row"></div>
          <select id="qbSheetSelect" aria-label="시험지 선택" hidden><option value="">시험지(시트) 선택</option></select>
          <div id="qbSheetTree" class="qb-sheet-tree"></div>
          <button type="button" class="qb-btn qb-btn-sm" data-qb="new-sheet" data-qb-busy>＋ 새 시험지</button>
        </div>
      </div>
      <div class="qb-side-row qb-side-tools">
        <button type="button" class="qb-btn qb-btn-sm" data-qb="add" data-qb-busy title="새 문항 추가">＋ 문항</button>
        <button type="button" class="qb-btn qb-btn-sm" data-qb="import" data-qb-busy title="문제·정답(해설지)·난이도를 PDF·한글·글로 가져옵니다">📥 가져오기</button>
        <span class="qb-seg qb-viewseg" role="group" aria-label="보기 방식">
          <button type="button" class="qb-seg-btn" data-qb="view" data-v="list" title="한 문항씩 고치기">하나씩</button>
          <button type="button" class="qb-seg-btn" data-qb="view" data-v="table" title="여러 문항을 표로 한꺼번에 고치기">표</button>
        </span>
      </div>
      <div id="qbSrcBar" class="qb-srcbar" hidden></div>
      <div class="qb-side-row qb-findrow">
        <input type="search" id="qbFilter" class="qb-filter" placeholder="문항 찾기" title="번호·유형·질문·지문으로 찾기 (J / K: 이전·다음 문항)">
        <select id="qbGroupBy" aria-label="묶어 보기" title="목록 묶어 보기"><option value="auto">묶기: 자동</option><option value="none">묶지 않음</option><option value="exam">시험별</option><option value="tag">출처별</option><option value="type">유형별</option></select>
      </div>
      <div id="qbListFilter" class="qb-listfilter" role="toolbar" aria-label="문항 걸러 보기"></div>
      <div id="qbList" class="qb-list"><div class="qb-empty">위에서 시험지를 고르세요.</div></div>
    </aside>
    <section class="qb-main" id="qbMain"><div class="qb-empty">문항을 고르거나 새 문항을 추가하세요.</div></section>
    <section class="qb-prev">
      <button type="button" class="qb-prev-open" data-qb="prev-toggle" title="미리보기 펼치기">미리보기 ◂</button>
      <div class="qb-prev-head">
        <b>미리보기</b>
        <button type="button" class="qb-btn qb-btn-sm" data-qb="prev-toggle" title="미리보기를 접어 편집 칸을 넓힙니다">접기 ▸</button>
        <span class="qb-seg" role="tablist">
          <button type="button" class="qb-seg-btn active" data-qb="prev-print" title="과제 출제 후 인쇄할 때와 같은 단 너비·글자 크기">🖨 인쇄 크기</button>
          <button type="button" class="qb-seg-btn" data-qb="prev-online" title="학생 온라인 풀이 화면">💻 온라인</button>
        </span>
        <label class="qb-check"><input type="checkbox" id="qbShowAns" checked> 정답·해설</label>
      </div>
      <div id="qbPreview" class="qb-prev-body"><div class="qb-empty">문항을 고르면 여기에 보입니다.</div></div>
    </section>
  </div>
  <div id="qbModal" class="qb-modal" hidden><div class="qb-modal-box" role="dialog" aria-modal="true"></div></div>`;
}

/* ---------- 진입 ---------- */
function initQbankPage() {
  qbRenderShell();
  qbBind();
  try { QB.prevClosed = localStorage.getItem('k2qbPrevClosed') === '1'; QB.groupBy = localStorage.getItem('k2qbGroupBy') || 'auto'; } catch (e) {}
  qbApplyLayoutState();
  const gb = document.getElementById('qbGroupBy'); if (gb) gb.value = QB.groupBy || 'auto';
  if (!QB.sheet) qbSheetPanel(true);
  if (!QB.sheets.length) qbLoadSheets();
  requestAnimationFrame(qbFitLayout);
}
// 편집기를 화면 높이에 딱 맞춥니다. 목록·입력칸·미리보기가 각자 스크롤되고, 페이지 전체는 늘어나지 않습니다.
// (좁은 화면 820px 이하는 예전처럼 위아래로 이어서 스크롤)
function qbFitLayout() {
  const lay = document.querySelector('#qbankPage .qb-layout');
  if (!lay || !lay.offsetParent) return;
  if (window.innerWidth <= 820) { lay.style.removeProperty('--qb-fit-h'); return; }
  const top = lay.getBoundingClientRect().top + window.scrollY;
  const page = document.getElementById('qbankPage');
  const cs = getComputedStyle(page), bs = getComputedStyle(document.body);
  const bottom = (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.marginBottom) || 0) + (parseFloat(bs.paddingBottom) || 0) + 1;
  lay.style.setProperty('--qb-fit-h', Math.max(460, Math.floor(window.innerHeight - top - bottom)) + 'px');
}
function qbLoadSheets(keepSel) {
  qbBusy(true, '시트 목록을 받는 중...');
  return qbCall('qbListSheets').then(res => {
    QB.sheets = (res && res.sheets) || [];
    qbRenderSheetSelect(keepSel);
    qbLoadNoDiff();
  }).catch(err => showToast('시트 목록을 받지 못했습니다: ' + qbEsc(err.message || err), 'error'))
    .finally(() => qbBusy(false));
}
// 시트 고르기: 평소에는 지금 시트 이름 한 줄로 접어 두고, 누르면 학년·종류별 나무 목록이 펼쳐집니다.
function qbSheetPanel(open) {
  const pnl = document.getElementById('qbSheetPanel'), btn = document.querySelector('#qbankPage [data-qb="sheet-toggle"]');
  if (!pnl) return;
  pnl.hidden = !open;
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  const l = document.getElementById('qbSheetToggleLbl'); if (l) l.textContent = open ? '접기 ▴' : '시트 바꾸기 ▾';
  if (open) { qbRenderSheetTree(); const f = document.getElementById('qbSheetFind'); if (f && QB.sheets.length > 12) setTimeout(() => f.focus(), 0); }
}
function qbSheetKind(n) {
  if (qbIsStaging(n)) return '분류 시트';
  if (/^[hm][1-3]_\d{2}_\d{2}(기출|변형)?$/.test(n)) return '모의고사';
  if (/외부기출$/.test(n)) return '외부기출';
  if (/^[hm][1-3]_\d{2}_[^_]*[A-Za-z][^_]*/.test(n)) return '교과서·교재';
  return '기타';
}
function qbRecentSheets(add) {
  let r = [];
  try { r = JSON.parse(localStorage.getItem('k2qbRecent') || '[]') || []; } catch (e) {}
  if (add) { r = [add].concat(r.filter(x => x !== add)).slice(0, 4); try { localStorage.setItem('k2qbRecent', JSON.stringify(r)); } catch (e) {} }
  return r;
}
/* ---------- 난이도 없는 시트 ----------
 * 문항 목록(과제출제와 함께 쓰는 loadQuestionMeta)에서 시트마다 난이도가 빈 문항을 셉니다. 분류 시트·숨긴 문항은 그 목록에 없어 빠집니다.
 * 지금 열어 둔 시트는 화면이 가진 저장된 값으로 세어, 난이도를 넣고 저장하면 바로 줄어듭니다.
 * QB.noDiff: { 시트이름: [빈 문항 수, 전체 문항 수] } · null = 아직 모름
 */
function qbLoadNoDiff() {
  QB.noDiffErr = false;
  try { QMETA_MEM = null; } catch (e) {}   // 서버에 목록이 바뀌었는지 다시 확인(안 바뀌었으면 저장해 둔 것을 씀)
  return loadQuestionMeta().then(rows => {
    const m = {};
    rows.forEach(r => {   // r: [qid, 학년, 연도, 월, 세부, 유형, 난이도, …]
      const q = String(r[0]), n = q.slice(0, q.lastIndexOf('!')), c = m[n] || (m[n] = [0, 0]);
      c[1]++;
      if (!String(r[6] == null ? '' : r[6]).trim()) c[0]++;
    });
    QB.noDiff = m;
  }).catch(() => { QB.noDiffErr = true; }).then(qbRenderSheetTree);
}
function qbNoDiffSheets() {
  if (!QB.noDiff) return [];
  if (QB.sheet && !qbIsStaging(QB.sheet.name)) {
    const real = QB.sheet.cols.filter(c => !c.hidden && !c.empty && (c.v[1] || c.f[1] || c.v[5]));
    QB.noDiff[QB.sheet.name] = [real.filter(qbNoDiff).length, real.length];
  }
  return QB.sheets.filter(s => !qbIsStaging(s.name) && (QB.noDiff[s.name] || [0])[0] > 0);
}
function qbRenderNoDiffBar(list) {
  const bar = document.getElementById('qbNoDiffBar');
  if (!bar) return;
  bar.innerHTML = QB.noDiffErr ? '<button type="button" class="qb-lf" data-qb="nodiff-retry">난이도 없는 시트를 확인하지 못했습니다 · 다시</button>'
    : !QB.noDiff ? '<span class="qb-muted">난이도 없는 시트 확인 중…</span>'
    : `<button type="button" class="qb-lf${QB.noDiffOnly ? ' on' : ''}" data-qb="nodiff" aria-pressed="${!!QB.noDiffOnly}" title="난이도가 빈 문항이 있는 시트만 보기 (분류 시트·숨긴 문항 제외)">난이도 없는 시트 <b>${list.length}</b></button>`;
}
function qbRenderSheetTree() {
  const box = document.getElementById('qbSheetTree');
  const nm = document.getElementById('qbSheetName');
  if (nm) nm.textContent = QB.sheet ? QB.sheet.name : '시험지를 고르세요';
  if (!box || (document.getElementById('qbSheetPanel') || {}).hidden) return;
  const find = ((document.getElementById('qbSheetFind') || {}).value || '').trim().toLowerCase();
  const cur = QB.sheet ? QB.sheet.name : '';
  const noDiff = qbNoDiffSheets();
  qbRenderNoDiffBar(noDiff);
  const item = s => {
    const chk = qbChkSheetCount(s.name), miss = QB.missCount[s.name];
    return `<button type="button" class="qb-st-item${s.name === cur ? ' on' : ''}" data-qb="sheet-open" data-name="${qbAttr(s.name)}" title="${qbAttr(s.name)}">
      <span class="qb-st-n">${qbEsc(s.name)}</span>${chk ? `<span class="qb-chip qb-chip-chk">${chk}</span>` : ''}${miss ? '<span class="qb-miss-dot" title="빈 칸 있음"></span>' : ''}<span class="qb-st-c">${s.count}</span></button>`;
  };
  if (QB.noDiffOnly && QB.noDiff) {
    const hits = noDiff.filter(s => !find || s.name.toLowerCase().indexOf(find) >= 0);
    const row = s => {
      const [n, all] = QB.noDiff[s.name];
      return `<button type="button" class="qb-st-item${s.name === cur ? ' on' : ''}" data-qb="sheet-open" data-name="${qbAttr(s.name)}" title="${qbAttr(s.name)}: ${all}문항 중 ${n}문항 난이도 없음">
      <span class="qb-st-n">${qbEsc(s.name)}</span><span class="qb-chip ${n === all ? 'qb-chip-off' : 'qb-chip-dirty'}">${n === all ? n : n + ' / ' + all}</span></button>`;
    };
    const sec = (t, l) => l.length ? `<div class="qb-st-sec">${t} · ${l.length}개</div>${l.map(row).join('')}` : '';
    const isAll = s => QB.noDiff[s.name][0] === QB.noDiff[s.name][1];
    box.innerHTML = sec('모든 문항에 난이도 없음', hits.filter(isAll)) + sec('일부 문항만 없음 (없는 수 / 전체)', hits.filter(s => !isAll(s)))
      || `<div class="qb-empty">${find && noDiff.length ? '난이도 없는 시트 중에 찾는 이름이 없습니다.' : '난이도가 빈 시트가 없습니다.'}</div>`;
    return;
  }
  if (find) {
    const hits = QB.sheets.filter(s => s.name.toLowerCase().indexOf(find) >= 0);
    box.innerHTML = hits.length ? hits.slice(0, 80).map(item).join('') : '<div class="qb-empty">찾는 시트가 없습니다.</div>';
    return;
  }
  const recent = qbRecentSheets().map(n => QB.sheets.find(s => s.name === n)).filter(Boolean);
  const grade = n => { if (qbIsStaging(n)) return '분류'; const m = n.match(/^([hm])([1-3])_/); return m ? (m[1] === 'h' ? '고' : '중') + m[2] : '기타'; };
  const tree = {};
  QB.sheets.forEach(s => { const g = grade(s.name), k = qbSheetKind(s.name); ((tree[g] = tree[g] || {})[k] = tree[g][k] || []).push(s); });
  const order = ['분류', '중1', '중2', '중3', '고1', '고2', '고3', '기타'];
  const kinds = ['분류 시트', '모의고사', '교과서·교재', '외부기출', '기타'];
  const curG = cur ? grade(cur) : '';
  let html = recent.length ? `<div class="qb-st-sec">최근</div>${recent.map(item).join('')}` : '';
  order.filter(g => tree[g]).forEach(g => {
    const total = Object.values(tree[g]).reduce((a, l) => a + l.length, 0);
    html += `<details class="qb-st-g"${g === curG || g === '분류' ? ' open' : ''}><summary>${g === '분류' ? '📦 분류 시트' : g} <span class="qb-muted">${total}</span></summary>`;
    const ks = kinds.filter(k => tree[g][k]);
    ks.forEach(k => {
      const list = tree[g][k];
      if (g === '분류' || ks.length === 1) { html += list.map(item).join(''); return; }
      html += `<details class="qb-st-k"${list.some(s => s.name === cur) ? ' open' : ''}><summary>${k} <span class="qb-muted">${list.length}</span></summary>${list.map(item).join('')}</details>`;
    });
    html += '</details>';
  });
  box.innerHTML = html || '<div class="qb-empty">시트가 없습니다.</div>';
}
function qbRenderSheetSelect(keep) {
  const sel = document.getElementById('qbSheetSelect');
  if (!sel) return;
  const groups = {};
  const label = n => { if (qbIsStaging(n)) return '📦 분류'; const m = n.match(/^([hm])([1-3])_/); return m ? (m[1] === 'h' ? '고' : '중') + m[2] : '기타'; };
  QB.sheets.forEach(s => { (groups[label(s.name)] = groups[label(s.name)] || []).push(s); });
  const order = ['📦 분류', '중1', '중2', '중3', '고1', '고2', '고3', '기타'];
  sel.innerHTML = '<option value="">시험지(시트) 선택</option>' + order.filter(g => groups[g]).map(g =>
    `<optgroup label="${g}">` + groups[g].map(s => `<option value="${qbAttr(s.name)}">${qbChkSheetCount(s.name) ? '⚠ ' : ''}${QB.missCount[s.name] ? '🔴 ' : ''}${qbEsc(s.name)} (${s.count})</option>`).join('') + '</optgroup>'
  ).join('');
  const want = keep || (QB.sheet && QB.sheet.name) || '';
  if (want) sel.value = want;
  qbRenderSheetTree();
}
function qbOpenSheet(name) {
  const go = () => {
    QB.work = {}; QB.drafts = []; QB.sel = null;
    if (!name) { QB.sheet = null; qbRenderList(); qbRenderForm(); return; }
    qbBusy(true, name + ' 시트를 여는 중...');
    qbCall('qbLoadSheet', [name]).then(sh => {
      QB.sheet = sh;
      QB.listFilter = QB.noDiffOnly ? 'diff' : 'all'; QB.groupClosed = {};   // '난이도 없는 시트'에서 열면 빈 문항만 먼저
      qbRecentSheets(name);
      qbSheetPanel(false);
      qbRenderSheetTree();
      qbRenderList(); qbRenderForm();
      qbAiApplyPending(name);   // 다른 시트에 있는 동안 끝난 AI 난이도 판정
    }).catch(err => showToast('시트를 열지 못했습니다: ' + qbEsc(err.message || err), 'error'))
      .finally(() => qbBusy(false));
  };
  if (qbDirtyKeys().length) {
    // 확인 전까지는 고르기 상자를 지금 시트로 되돌려 둡니다. (취소하면 그대로)
    const sel = document.getElementById('qbSheetSelect');
    sel.value = QB.sheet ? QB.sheet.name : '';
    showCustomConfirm('저장하지 않은 변경이 있습니다.<br>다른 시험지를 열면 <b>변경이 사라집니다.</b> 계속할까요?', () => { sel.value = name; go(); });
  } else go();
}

/* ---------- 문항 목록 ---------- */
// 목록: 시트 열 순서대로. 틀 칸을 채울 새 문항은 그 틀 칸 자리에, 끝에 붙일 새 문항은 맨 아래에 보입니다.
function qbListItems() {
  if (!QB.sheet) return [];
  const items = QB.sheet.cols.map(c => {
    const d = QB.drafts.find(x => x.target === c.col);
    return d ? { key: d.key, draft: d } : { key: String(c.col), col: c };
  });
  QB.drafts.filter(d => d.target == null).forEach(d => items.push({ key: d.key, draft: d }));
  return items;
}
function qbRenderSrcBar() {
  const bar = document.getElementById('qbSrcBar');
  if (!bar) return;
  if (!QB.sheet) { bar.hidden = true; return; }
  bar.hidden = false;
  if (qbIsStaging(QB.sheet.name)) { bar.hidden = true; return; }   // 분류 시트: 위쪽 단계 '4 시험 시트로 옮기기'로
  const src = qbDefaultSource(QB.sheet.name);
  bar.innerHTML = `<span class="qb-muted">출처</span> <b title="새로 넣는 문항에 이 출처가 들어갑니다">${qbEsc(src || '(없음)')}</b>
    <button type="button" class="qb-btn qb-btn-sm" data-qb="src-edit" data-qb-busy>출처 바꾸기</button>`;
}
function qbSrcDialog() {
  if (!QB.sheet) return;
  const cur = qbDefaultSource(QB.sheet.name);
  const items = qbListItems().map(it => qbWork(it.key));
  const same = items.filter(w => !w.f[1] && w.v[1] && w.v[1] === cur).length;
  const other = items.filter(w => !w.f[1] && w.v[1] && w.v[1] !== cur).length;
  const hidden = QB.sheet.cols.filter(c => c.hidden).length;
  qbOpenModal(`
    <div class="qb-modal-head"><b>출처 바꾸기 → ${qbEsc(QB.sheet.name)}</b><button type="button" class="qb-x" data-qb="close-modal" aria-label="닫기">×</button></div>
    <div class="qb-modal-body">
      <div class="qb-muted">지금 출처: <b>${qbEsc(cur || '(없음)')}</b></div>
      <label class="qb-label qb-mt" for="qbSrcNew">새 출처</label>
      <div class="qb-ns-src">
        <input type="text" id="qbSrcNew" value="${qbAttr(cur)}" placeholder="예: 고3 2024 수능">
      </div>
      <label class="qb-check qb-mt"><input type="checkbox" id="qbSrcApply" checked${same ? '' : ' disabled'}> 이미 들어 있는 문항 ${same}개의 출처도 함께 바꾸기</label>
      <div class="qb-muted">학생 출제 목록의 출처 이름이 바뀝니다. 문항 번호(열)는 그대로라 풀이 기록은 유지됩니다.${other ? `<br>출처가 다른 문항 ${other}개는 그대로 둡니다.` : ''}${hidden ? `<br>숨긴 문항 ${hidden}개는 되살릴 때 원래 출처로 돌아옵니다.` : ''}</div>
    </div>
    <div class="qb-modal-foot"><button type="button" class="qb-btn qb-btn-primary" data-qb="src-apply">바꾸기</button>
      <button type="button" class="qb-btn" data-qb="close-modal">취소</button></div>`);
  const el = document.getElementById('qbSrcNew'); el.focus(); el.select();
}
function qbSrcApply() {
  const cur = qbDefaultSource(QB.sheet.name);
  const nv = document.getElementById('qbSrcNew').value.trim();
  if (!nv) { showToast('새 출처를 입력하세요.', 'error'); return; }
  let n = 0;
  if (document.getElementById('qbSrcApply').checked && nv !== cur) {
    qbListItems().forEach(it => { const w = qbWork(it.key); if (!w.f[1] && w.v[1] && w.v[1] === cur) { w.v[1] = nv; n++; } });
  }
  qbSetSrcOverride(QB.sheet.name, nv !== qbAutoSourceFromName(QB.sheet.name) ? nv : '');
  qbCloseModal();
  qbRenderList();
  if (QB.sel != null) qbRenderForm();
  showToast(n ? `${n}문항의 출처를 '${qbEsc(nv)}'(으)로 바꿨습니다. [모두 저장]을 눌러야 시트에 들어갑니다.` : `앞으로 넣는 문항의 출처를 '${qbEsc(nv)}'(으)로 씁니다.`, 'info');
}
function qbRenderList() {
  qbRenderSrcBar();
  const box = document.getElementById('qbList');
  if (!box) return;
  if (!QB.sheet) { box.innerHTML = '<div class="qb-empty">위에서 시험지를 고르세요.</div>'; QB.visibleKeys = []; qbRenderSteps(null, 0); qbUpdateDirty(); return; }
  const q = (document.getElementById('qbFilter') || {}).value || '';
  const needle = q.trim().toLowerCase();
  // 난이도·Box1·정답 중 빈 칸이 있는 문항 수 → 시트 고르기 상자에 🟡 표시
  const missOf = it => {
    if (it.col && (it.col.hidden || it.col.empty)) return [];
    const w = QB.work[it.key] || (it.col ? { v: it.col.v, f: it.col.f } : it.draft.base);
    if (it.col && !w.v[1] && !w.f[1] && !w.v[5]) return [];   // 출처·질문이 모두 없는 틀 칸은 빼기
    return qbMissing(w);
  };
  const missN = qbListItems().filter(it => missOf(it).length).length;
  if (!!QB.missCount[QB.sheet.name] !== !!missN) {
    QB.missCount[QB.sheet.name] = missN;
    const s = QB.sheets.find(x => x.name === QB.sheet.name), sel = document.getElementById('qbSheetSelect');
    const opt = s && sel ? [...sel.options].find(o => o.value === s.name) : null;
    if (opt) opt.textContent = (qbChkSheetCount(s.name) ? '⚠ ' : '') + (missN ? '🔴 ' : '') + s.name + ' (' + s.count + ')';
  } else QB.missCount[QB.sheet.name] = missN;
  const allKeys = new Set(qbListItems().map(it => it.key));
  QB.multi = new Set([...QB.multi].filter(k => allKeys.has(k)));
  // 걸러 보기: 전체 / ⚠ 확인할 점 / 빈 칸(지문·정답) / 난이도 없음
  const live = qbListItems().filter(it => !(it.col && (it.col.hidden || it.col.empty)));
  const wOf = it => QB.work[it.key] || (it.col ? { v: it.col.v, f: it.col.f } : it.draft.base);
  const isReal = it => { const w = wOf(it); return !(it.col && !w.v[1] && !w.f[1] && !w.v[5]); };
  const cnt = {
    all: qbListItems().length,
    chk: live.filter(it => qbChecksOf(it).length).length,
    miss: live.filter(it => missOf(it).length).length,
    diff: live.filter(it => isReal(it) && qbNoDiff(wOf(it))).length
  };
  if (!QB.listFilter || (QB.listFilter !== 'all' && !cnt[QB.listFilter])) QB.listFilter = 'all';
  const fb = document.getElementById('qbListFilter');
  if (fb) fb.innerHTML = [['all', '전체', ''], ['chk', '⚠ 확인', 'chk'], ['miss', '빈 칸', 'miss'], ['diff', '난이도 –', 'diff']]
    .filter(([k]) => k === 'all' || cnt[k])
    .map(([k, t, c]) => `<button type="button" class="qb-lf${c ? ' qb-lf-' + c : ''}${QB.listFilter === k ? ' on' : ''}" data-qb="list-filter" data-f="${k}">${t} <b>${cnt[k]}</b></button>`).join('');
  const passFilter = it => QB.listFilter === 'chk' ? qbChecksOf(it).length > 0 : QB.listFilter === 'miss' ? missOf(it).length > 0 :
    QB.listFilter === 'diff' ? (!(it.col && (it.col.hidden || it.col.empty)) && isReal(it) && qbNoDiff(wOf(it))) : true;
  if (QB.sel != null && !allKeys.has(QB.sel)) QB.sel = null;
  qbRenderSteps(cnt, live.length);
  const many = QB.multi.size > 1;
  const shown = qbListItems().filter(it => {
    if (!passFilter(it)) return false;
    if (!needle) return true;
    const w = QB.work[it.key] || (it.col ? it.col : it.draft.base);
    return w.v.join(' ').toLowerCase().indexOf(needle) >= 0;
  });
  QB.visibleKeys = shown.map(it => it.key);
  const rowHtml = it => {
    const w = QB.work[it.key] || (it.col ? { v: it.col.v, f: it.col.f } : it.draft.base);
    const chips = [];
    if (it.draft) chips.push(`<span class="qb-chip qb-chip-new">${it.draft.target != null ? qbColLetter(it.draft.target + 1) + '열 채움' : '새 문항'}</span>`);
    else {
      if (it.col.hidden) chips.push('<span class="qb-chip qb-chip-hide">숨김</span>');
      else if (!w.v[1] && !w.f[1]) chips.push('<span class="qb-chip qb-chip-off" title="출처가 비어 있어 출제 목록에 나오지 않습니다">빈 칸</span>');
      if (w.f.some(Boolean)) chips.push('<span class="qb-chip qb-chip-link" title="다른 문항 칸을 수식으로 가져옵니다">🔗</span>');
      if (qbChangedRows(it.key).length) chips.push('<span class="qb-chip qb-chip-dirty">수정됨</span>');
    }
    const label = qbShortId(w.v[0]) || (it.col ? qbColLetter(it.col.col + 1) + '열' : '(새 문항)');
    const miss = missOf(it);
    const dot = miss.length ? `<span class="qb-miss-dot" title="비어 있음: ${qbAttr(miss.join(', '))}" aria-label="비어 있음: ${qbAttr(miss.join(', '))}"></span>` : '';
    const chk = qbChecksOf(it);
    const chkChip = chk.length ? `<span class="qb-chip qb-chip-chk" title="${qbAttr(chk.join('\n'))}">${[...new Set(chk.map(qbChkIcon))].join('')} ${chk.length}</span>` : '';
    const noDiff = !(it.col && (it.col.hidden || it.col.empty)) && isReal(it) && qbNoDiff(w);
    const stem = String(w.v[5] || '').replace(/<[^>]+>/g, '').slice(0, 40);
    const picked = many ? QB.multi.has(it.key) : QB.sel === it.key;
    return `<button type="button" class="qb-item${picked ? ' active' : ''}${many && QB.sel === it.key ? ' is-current' : ''}${it.col && it.col.hidden ? ' is-hidden' : ''}" data-qb-item="${qbAttr(it.key)}"${it.col ? ' data-drag="1"' : ''}>
      <span class="qb-item-top">${dot}<b>${qbEsc(label)}</b><span class="qb-item-type">${qbEsc(w.v[2] || '유형 없음')}</span>${w.v[4] ? `<span class="qb-item-diff">난이도 ${qbEsc(w.v[4])}</span>` : (noDiff ? '<span class="qb-item-diff qb-item-nodiff">난이도 –</span>' : '')}${chkChip}${chips.join('')}</span>
      <span class="qb-item-stem">${qbEsc(stem || '(질문 없음)')}</span></button>`;
  };
  // 묶어 보기: 시험(18행)·출처·유형별로 접는 묶음. 자동 = 시험 정보가 있으면 시험별
  let gb = QB.groupBy || 'auto';
  if (gb === 'auto') gb = shown.some(it => String(wOf(it).v[17] || '').trim()) ? 'exam' : 'none';
  let rows;
  if (gb === 'none' || !shown.length) rows = shown.map(rowHtml);
  else {
    const keyOf = it => { const w = wOf(it); return gb === 'exam' ? qbExamShort(w.v[17]) : gb === 'tag' ? String(w.v[1] || '').trim() || '(출처 없음)' : String(w.v[2] || '').trim() || '(유형 없음)'; };
    const groups = [], at = {};
    shown.forEach(it => { const k = keyOf(it); if (!(k in at)) { at[k] = groups.length; groups.push({ k: k, items: [] }); } groups[at[k]].items.push(it); });
    QB.groupClosed = QB.groupClosed || {};
    rows = [];
    groups.forEach(g => {
      const closed = !!QB.groupClosed[gb + '|' + g.k] && !g.items.some(it => it.key === QB.sel);
      const nChk = g.items.filter(it => qbChecksOf(it).length).length;
      rows.push(`<button type="button" class="qb-grp" data-qb="grp-toggle" data-g="${qbAttr(gb + '|' + g.k)}" aria-expanded="${closed ? 'false' : 'true'}"><span>${closed ? '▸' : '▾'} ${qbEsc(g.k)}</span><span class="qb-grp-n">${nChk ? `<span class="qb-grp-chk">확인 ${nChk}</span> / ` : ''}${g.items.length}</span></button>`);
      if (!closed) g.items.forEach(it => rows.push(rowHtml(it)));
    });
  }
  box.innerHTML = rows.length ? rows.join('') : '<div class="qb-empty">' + (needle || QB.listFilter !== 'all' ? '찾는 문항이 없습니다.' : '문항이 없습니다. [＋ 문항 추가]나 [📥 가져오기]로 넣으세요.') + '</div>';
  qbUpdateDirty();
}
// "2024 고1 2학기 기말 광문고등학교 · YBM(박준언)" → "광문고 · 2024 고1 2학기 기말"
function qbExamShort(exam) {
  const e = String(exam || '').split(' · ')[0].trim();
  if (!e) return '(시험 정보 없음)';
  const m = e.match(/^(.*?)\s*([가-힣A-Za-z]+?)(?:여자)?(고등학교|중학교)$/);
  if (!m) return e;
  return m[2] + (m[3] === '고등학교' ? '고' : '중') + ' · ' + m[1];
}
// 위쪽 작업 단계: 1 가져오기 → 2 검토(확인할 점) → 3 난이도·정답(표) → 4 시험 시트로 옮기기(분류 시트만)
function qbRenderSteps(cnt, liveN) {
  const nav = document.getElementById('qbSteps');
  if (!nav) return;
  const staging = QB.sheet && qbIsStaging(QB.sheet.name);
  const cur = QB.view === 'table' ? 3 : (QB.listFilter === 'chk' ? 2 : 0);
  const left = cnt ? (cnt.diff + cnt.miss) : 0;
  const st = [
    [1, '가져오기', '', 'import'],
    [2, '검토', cnt && cnt.chk ? String(cnt.chk) : (cnt ? '끝' : ''), 'review'],
    [3, '난이도·정답', cnt ? (left ? left + ' 남음' : '끝') : '', 'fill'],
    [4, '시험 시트로 옮기기', staging && liveN ? liveN + '문항' : '', 'move']
  ];
  nav.innerHTML = st.map(([n, t, badge, act]) => {
    const dis = !QB.sheet || (n === 4 && !staging);
    const hot = n === 2 && cnt && cnt.chk;
    return `<button type="button" class="qb-step${cur === n ? ' on' : ''}" data-qb="step" data-step="${act}"${dis ? ' disabled' : ''}${n === 4 && !staging ? ' title="분류 시트(분류_…)에서만 씁니다"' : ''}>
      <span class="qb-step-n">${n}</span>${t}${badge ? ` <span class="qb-step-b${hot ? ' hot' : ''}">${qbEsc(badge)}</span>` : ''}</button>`;
  }).join('');
}
function qbApplyLayoutState() {
  const lay = document.getElementById('qbLayout');
  if (!lay) return;
  lay.classList.toggle('prev-closed', !!QB.prevClosed && QB.view !== 'table');
  lay.classList.toggle('is-table', QB.view === 'table');
  document.querySelectorAll('#qbankPage [data-qb="view"]').forEach(b => b.classList.toggle('active', (QB.view || 'list') === b.dataset.v));
}
// 지금 목록에 보이는 순서로 이전·다음 문항
function qbNav(d) {
  const ks = QB.visibleKeys || [];
  if (!ks.length) return;
  let i = ks.indexOf(QB.sel);
  i = i < 0 ? (d > 0 ? 0 : ks.length - 1) : Math.min(ks.length - 1, Math.max(0, i + d));
  qbSelect(ks[i]);
  const el = document.querySelector(`#qbList [data-qb-item="${CSS.escape(ks[i])}"]`);
  if (el) el.scrollIntoView({ block: 'nearest' });
}
function qbChkDoneNext() {
  const ks = QB.visibleKeys || [], i = ks.indexOf(QB.sel);
  const next = i >= 0 ? (ks[i + 1] || ks[i - 1] || null) : null;
  qbChkDone(QB.sel);
  if (next != null && next !== QB.sel) qbSelect(next);
}
/* ---------- 키보드 단축키 ----------
 * 입력 칸에서 글을 쓰는 중에는 Ctrl 조합만 듣습니다(Delete·J·K는 글자 지우기·입력으로 그대로).
 */
const QB_KEYS = [
  ['J / ↓', '다음 문항'], ['K / ↑', '이전 문항'],
  ['Delete', '고른 문항 지우기 (분류 시트: 열 삭제 · 보통 시트: 숨기기 · 새 문항: 버리기)'],
  ['Ctrl + Enter', '확인 완료하고 다음 문항 (글 쓰는 중에도)'],
  ['Ctrl + S', '이 문항 저장'], ['Ctrl + Shift + S', '모두 저장'],
  ['/', '문항 찾기 칸으로'], ['T', '하나씩 보기 ↔ 표 보기'], ['P', '미리보기 접기·펼치기'],
  ['N', '새 문항 추가'], ['I', '가져오기 (PDF·한글)'], ['S', '시트 바꾸기 목록 열기·닫기'],
  ['1 · 2 · 3 · 4', '단계로 가기: 가져오기 · 검토 · 난이도·정답 · 옮기기'],
  ['F', '걸러 보기 바꾸기: 전체 → 확인 → 빈 칸 → 난이도 –'],
  ['Esc', '여러 개 고른 것 풀기 · 찾기 칸에서 나오기'],
  ['Ctrl + U / B / I', '(편집 칸에서) 밑줄 · 굵게 · 기울임'], ['?', '이 도움말']
];
function qbKeysHelp() {
  qbOpenModal(`<div class="qb-modal-head"><b>⌨ 문제은행 단축키</b><button type="button" class="qb-x" data-qb="close-modal" aria-label="닫기">×</button></div>
    <div class="qb-modal-body"><table class="qb-keys-table">${QB_KEYS.map(([k, d]) => `<tr><td><kbd>${qbEsc(k)}</kbd></td><td>${qbEsc(d)}</td></tr>`).join('')}</table>
    <div class="qb-muted" style="margin-top:8px">입력 칸에 글을 쓰는 중에는 Delete·J·K 같은 글쇠는 글자 입력으로 쓰입니다. 칸 밖(목록·빈 곳)을 한 번 누른 뒤 쓰세요.</div></div>`);
}
function qbOnShortcut(e) {
  const page = document.getElementById('qbankPage');
  if (!page || !page.offsetParent) return;
  if (document.querySelector('.popup-overlay')) return;                 // 확인 창이 떠 있으면 그 창이 받음
  if (!document.getElementById('qbModal').hidden) { if (e.key === 'Escape' && !page.contains(e.target)) qbCloseModal(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;                        // Ctrl 조합은 페이지 keydown에서
  const t = e.target, tag = t && t.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable);
  if (typing) {
    if (e.key === 'Escape' && t.id === 'qbFilter') { t.blur(); }
    return;
  }
  const k = e.key;
  if (k === 'Delete') { e.preventDefault(); qbDeleteSelected(); return; }
  if (k === 'Escape') { if (QB.multi.size > 1 || (QB.tsel && QB.tsel.size)) { QB.multi = new Set(); QB.tsel = new Set(); qbRenderList(); qbRenderForm(); } else qbSheetPanel(false); return; }
  if (k === 'n' || k === 'N') { e.preventDefault(); const b = document.querySelector('#qbankPage [data-qb="add"]'); if (b && !b.disabled) b.click(); return; }
  if (k === 'i' || k === 'I') { e.preventDefault(); const b = document.querySelector('#qbankPage [data-qb="import"]'); if (b && !b.disabled) b.click(); return; }
  if (k === 's' || k === 'S') { e.preventDefault(); qbSheetPanel((document.getElementById('qbSheetPanel') || {}).hidden); return; }
  if (/^[1-4]$/.test(k)) { const b = document.querySelector(`#qbSteps .qb-step:nth-child(${k})`); if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
  if (k === 'f' || k === 'F') {
    const opts = [...document.querySelectorAll('#qbListFilter [data-f]')].map(b => b.dataset.f);
    if (opts.length) { e.preventDefault(); QB.listFilter = opts[(opts.indexOf(QB.listFilter || 'all') + 1) % opts.length]; qbRenderList(); if (QB.view === 'table') qbRenderForm(); }
    return;
  }
  if (k === '?') { e.preventDefault(); qbKeysHelp(); return; }
  if (k === '/') { e.preventDefault(); const f = document.getElementById('qbFilter'); if (f) { f.focus(); f.select(); } return; }
  if (k === 't' || k === 'T') { e.preventDefault(); QB.view = QB.view === 'table' ? 'list' : 'table'; qbApplyLayoutState(); qbRenderList(); qbRenderForm(); return; }
  if (k === 'p' || k === 'P') { e.preventDefault(); QB.prevClosed = !QB.prevClosed; try { localStorage.setItem('k2qbPrevClosed', QB.prevClosed ? '1' : '0'); } catch (er) {} qbApplyLayoutState(); if (!QB.prevClosed) qbRenderPreview(); return; }
  if (QB.view === 'table') return;
  if (k === 'j' || k === 'J' || k === 'ArrowDown') { e.preventDefault(); qbNav(1); }
  else if (k === 'k' || k === 'K' || k === 'ArrowUp') { e.preventDefault(); qbNav(-1); }
}
// 확인 창의 [확인]에 초점을 두어 Enter로 바로 확인, Esc로 취소
function qbConfirm(msg, run) {
  showCustomConfirm(msg, run);
  const ov = document.querySelectorAll('.popup-overlay');
  const o = ov[ov.length - 1];
  if (!o) return;
  const yes = o.querySelector('.popup-btn.yes'), no = o.querySelector('.popup-btn.no');
  if (yes) setTimeout(() => yes.focus(), 0);
  o.addEventListener('keydown', ev => { if (ev.key === 'Escape' && no) { ev.preventDefault(); no.click(); } });
}
// Delete: 표 보기에서 고른 줄 → 여러 개 고른 문항 → 지금 문항
function qbDeleteSelected() {
  if (!QB.sheet) return;
  let keys = [];
  if (QB.view === 'table' && QB.tsel && QB.tsel.size) keys = (QB.tableKeys || []).filter(k => QB.tsel.has(k));
  else if (QB.multi.size > 1) keys = qbMultiKeys();
  else if (QB.sel != null) keys = [QB.sel];
  if (!keys.length) { showToast('지울 문항을 먼저 고르세요.', 'info'); return; }
  const drafts = keys.filter(qbIsDraft);
  const cols = keys.filter(k => !qbIsDraft(k)).map(Number).filter(c => { const x = QB.sheet.cols.find(y => y.col === c); return x && !x.empty; });
  const staging = qbIsStaging(QB.sheet.name);
  const ks = QB.visibleKeys || [];
  const after = ks.filter(k => !keys.includes(k));
  const nextKey = (() => { const i = ks.indexOf(QB.sel); for (let j = i + 1; j < ks.length; j++) if (!keys.includes(ks[j])) return ks[j]; for (let j = i - 1; j >= 0; j--) if (!keys.includes(ks[j])) return ks[j]; return after[0] || null; })();
  const label = keys.length === 1 ? '이 문항' : keys.length + '문항';
  if (!cols.length) {
    qbConfirm(`${label}을(를) 버릴까요?<br>아직 저장하지 않은 새 문항입니다.`, () => {
      drafts.forEach(k => qbDropDraft(k, true)); QB.multi = new Set(); if (QB.tsel) drafts.forEach(k => QB.tsel.delete(k));
      if (nextKey != null && !qbIsDraft(nextKey) || QB.drafts.find(d => d.key === nextKey)) QB.sel = nextKey;
      qbRenderList(); qbRenderForm(); showToast(`${drafts.length}문항을 버렸습니다.`, 'info');
    });
    return;
  }
  if (!staging) {
    // 보통 시트: 열을 지우면 뒤 문항 QID가 밀려 학생 풀이 기록이 어긋나므로 숨기기
    const hideCols = cols.filter(c => !QB.sheet.cols.find(y => y.col === c).hidden);
    if (!hideCols.length && !drafts.length) { showToast('이미 숨긴 문항입니다. 되살리려면 [되살리기]를 누르세요.', 'info'); return; }
    qbConfirm(`${label}을(를) 숨길까요?<br>보통 시트에서는 지우는 대신 <b>숨깁니다</b>. 출제 목록에서 빠지고, 학생 풀이 기록·과제는 그대로 남습니다.${drafts.length ? '<br>저장 안 한 새 문항 ' + drafts.length + '개는 버립니다.' : ''}`, () => {
      drafts.forEach(k => qbDropDraft(k, true));
      let i = 0;
      const next = () => {
        if (i >= hideCols.length) { qbBusy(false); QB.multi = new Set(); if (nextKey != null) QB.sel = nextKey; qbRenderList(); qbRenderForm(); qbAfterBankChange(); showToast(`${hideCols.length + drafts.length}문항을 정리했습니다.`, 'info'); return Promise.resolve(); }
        const c = hideCols[i++];
        qbBusy(true, `숨기는 중... (${i}/${hideCols.length})`);
        return qbCall('qbSetHidden', [QB.sheet.name, c, true]).then(res => { QB.sheet = res.sheet; delete QB.work[String(c)]; return next(); });
      };
      next().catch(err => { qbBusy(false); qbRenderList(); qbRenderForm(); showToast(qbEsc(err.message || err), 'error'); });
    });
    return;
  }
  // 분류 시트: 열을 정말 지웁니다. 열 번호가 밀리므로 저장 안 한 다른 수정이 있으면 먼저 저장하게 합니다.
  const pending = qbDirtyKeys().filter(k => !keys.includes(k));
  if (pending.length) { showToast(`저장하지 않은 수정이 ${pending.length}문항 있습니다. 먼저 [모두 저장]을 누른 뒤 지우세요.`, 'error'); return; }
  const ids = cols.map(c => String((QB.sheet.cols.find(y => y.col === c) || { v: [] }).v[0] || ''));
  qbConfirm(`${label}을(를) 분류 시트에서 <b>지울까요?</b><br>분류 시트는 출제 목록에 나오지 않아 풀이 기록이 없습니다. 지우면 되돌릴 수 없습니다.`, () => {
    const name = QB.sheet.name;
    drafts.forEach(k => qbDropDraft(k, true));
    qbBusy(true, '지우는 중...');
    qbCall('qbDeleteStagingCols', [name, cols]).then(res => {
      QB.sheet = res.sheet; QB.work = {}; QB.multi = new Set(); QB.tsel = new Set();
      ids.forEach(id => { if (id) qbChkSet(name, id, []); });
      // 지운 뒤 다음 문항: 열 번호가 밀렸으므로 ID로 다시 찾습니다.
      const nextId = nextKey != null && !qbIsDraft(nextKey) ? String((qbOrig(nextKey) || { v: [] }).v[0] || '') : '';
      const nc = nextId ? QB.sheet.cols.find(c => String(c.v[0]) === nextId) : null;
      QB.sel = nc ? String(nc.col) : null;
      qbRenderSheetSelect(name); qbRenderList(); qbRenderForm(); qbAfterBankChange();
      showToast(`${res.deleted}문항을 지웠습니다.`, 'info');
    }).catch(err => showToast(qbEsc(err.message || err), 'error')).finally(() => qbBusy(false));
  });
}
function qbStep(act) {
  if (act === 'import') { qbImportDialog(); return; }
  if (act === 'review') { QB.view = 'list'; QB.listFilter = 'chk'; qbApplyLayoutState(); qbRenderList(); if (QB.visibleKeys && QB.visibleKeys.length && !QB.visibleKeys.includes(QB.sel)) qbSelect(QB.visibleKeys[0]); else qbRenderForm(); return; }
  if (act === 'fill') { QB.view = 'table'; QB.listFilter = 'diff'; qbApplyLayoutState(); qbRenderList(); qbRenderForm(); return; }
  if (act === 'move') qbStageMoveDialog();
}
function qbUpdateDirty() {
  const n = qbDirtyKeys().length;
  const info = document.getElementById('qbDirtyInfo');
  if (info) info.textContent = n ? `저장할 문항 ${n}개` : '저장할 변경 없음';
  const btn = document.querySelector('#qbankPage [data-qb="save-all"]');
  if (btn) btn.disabled = !n || QB.busy;
}

/* ---------- 입력칸 ---------- */
function qbFieldHtml(key, r, w, o) {
  const f = QB_FIELDS[r];
  const formula = w.f[r];
  const changed = o && ((w.f[r] || w.v[r]) !== (o.f[r] || o.v[r]));
  const cls = 'qb-field' + (changed ? ' changed' : '');
  if (formula) {
    // 연결(수식) 칸: 값은 다른 열에서 가져오므로 직접 고치지 않습니다.
    const m = formula.match(/^=\s*\$?([A-Z]{1,3})\$?(\d+)$/);
    const from = m ? QB.sheet && QB.sheet.cols.find(c => qbColLetter(c.col + 1) === m[1]) : null;
    const fromLabel = from ? `${qbShortId(from.v[0]) || m[1] + '열'} 문항의 ${QB_FIELDS[Number(m[2]) - 1] ? QB_FIELDS[Number(m[2]) - 1].label : m[2] + '행'}` : formula;
    const preview = String((qbOrig(key) || { v: [] }).v[r] || '').replace(/<[^>]+>/g, '').slice(0, 120);
    return `<div class="${cls} qb-linked" data-row="${r}"><div class="qb-label">${f.label}</div>
      <div class="qb-link-box"><span class="qb-chip qb-chip-link">🔗 ${qbEsc(fromLabel)}에서 가져옴</span>
        <code>${qbEsc(formula)}</code><span class="qb-link-prev">${qbEsc(preview)}${preview.length >= 120 ? '…' : ''}</span>
        <button type="button" class="qb-btn qb-btn-sm" data-qb="unlink" data-row="${r}" title="연결을 끊고 지금 값을 직접 입력할 수 있게 바꿉니다">직접 입력으로</button></div></div>`;
  }
  const val = qbAttr(w.v[r]);
  if (r === 0 || r === 1 || r === 3) {
    const list = r === 1 ? ' list="qbSourceList"' : '';
    return `<div class="${cls}" data-row="${r}"><label class="qb-label" for="qbF${r}">${f.label}</label><input id="qbF${r}" type="text" data-row="${r}" value="${val}"${list}${r === 3 ? ' placeholder="같은 지문을 쓰는 첫 문항 ID (장문 등)"' : ''}></div>`;
  }
  if (r === 2) return `<div class="${cls}" data-row="2"><label class="qb-label" for="qbF2">유형</label><input id="qbF2" type="text" data-row="2" value="${val}" list="qbTypeList"></div>`;
  if (r === 4) return `<div class="${cls}" data-row="4"><label class="qb-label" for="qbF4">난이도</label><input id="qbF4" type="number" min="1" max="15" data-row="4" value="${val}" placeholder="1~15"></div>`;
  if (r === 15) {
    const btns = [1, 2, 3, 4, 5].map(n => `<button type="button" class="qb-ans${String(w.v[15]).trim() === String(n) ? ' on' : ''}" data-qb="ans" data-n="${n}">${'①②③④⑤'[n - 1]}</button>`).join('');
    return `<div class="${cls}" data-row="15"><label class="qb-label" for="qbF15">정답</label><div class="qb-ans-row">${btns}<input id="qbF15" type="text" data-row="15" value="${val}" placeholder="번호 또는 서술형 답 (예: [A/B])"></div></div>`;
  }
  const rowsN = r === 5 ? 2 : (r >= 10 && r <= 14) ? 1 : r === 16 ? 4 : 5;
  return `<div class="${cls}" data-row="${r}"><label class="qb-label" for="qbF${r}">${f.label}</label><textarea id="qbF${r}" data-row="${r}" rows="${rowsN}" class="qb-ta" spellcheck="false">${qbEsc(w.v[r])}</textarea></div>`;
}
function qbRenderForm() {
  const main = document.getElementById('qbMain');
  if (!main) return;
  if (QB.view === 'table') { qbRenderTable(main); return; }
  if (QB.multi.size > 1) { qbRenderMultiForm(main); qbRenderPreview(); return; }
  const key = QB.sel;
  const w = key != null ? qbWork(key) : null;
  if (!w) { main.innerHTML = '<div class="qb-empty">문항을 고르거나 새 문항을 추가하세요.</div>'; qbRenderPreview(); return; }
  const o = qbIsDraft(key) ? null : qbOrig(key);
  const col = qbIsDraft(key) ? null : QB.sheet.cols.find(c => c.col === Number(key));
  const draft = qbIsDraft(key) ? QB.drafts.find(d => d.key === key) : null;
  const where = col ? `${QB.sheet.name} · ${qbColLetter(col.col + 1)}열 · QID ${qbEsc(col.qid)}` :
    (draft && draft.target != null ? `${QB.sheet.name} · ${qbColLetter(draft.target + 1)}열(빈 칸)에 채움` : `${QB.sheet.name} · 저장하면 오른쪽 끝에 새 열로 추가`);
  const tb = QB_TAGS.map(t => t.sep ? '<span class="qb-tb-sep"></span>' :
    `<button type="button" class="qb-tb" data-qb-tag="${t.t || ''}" data-qb-act="${t.act || ''}" title="${qbAttr(t.title)}">${t.label}</button>`).join('');
  const fields = r => qbFieldHtml(key, r, w, o);
  const showBox = r => w.v[r] || w.f[r] || r === 6 || (w.extraBoxes || 0) >= r - 6;
  const warns = qbValidate(key);
  const it0 = qbListItems().find(x => x.key === String(key));
  const checks = it0 ? qbChecksOf(it0) : [];
  main.innerHTML = `
    <div class="qb-sticky">
    <div class="qb-form-head">
      <div><div class="qb-form-title">${qbEsc(qbShortId(w.v[0]) || '(ID 없음)')} <span class="qb-muted">${qbEsc(w.v[2] || '')}</span></div>
        <div class="qb-muted qb-where">${where}</div></div>
      <div class="qb-form-actions">
        <button type="button" class="qb-btn" data-qb="nav" data-d="-1" title="이전 문항 (K)">← 이전</button>
        <button type="button" class="qb-btn" data-qb="nav" data-d="1" title="다음 문항 (J)">다음 →</button>
        ${col && !col.empty ? `<button type="button" class="qb-btn" data-qb="${col.hidden ? 'unhide' : 'hide'}" data-qb-busy title="${col.hidden ? '출처를 되살려 출제 목록에 다시 나오게 합니다' : '출처를 메모로 옮겨 출제 목록에서 뺍니다 (열은 지우지 않음)'}">${col.hidden ? '되살리기' : '숨기기'}</button>` : ''}
        ${draft ? '<button type="button" class="qb-btn" data-qb="drop-draft">이 새 문항 버리기</button>' : `<button type="button" class="qb-btn" data-qb="revert" ${qbChangedRows(key).length ? '' : 'disabled'}>되돌리기</button>`}
        <button type="button" class="qb-btn qb-btn-primary" data-qb="save-one" data-qb-busy ${qbIsDirty(key) ? '' : 'disabled'}>저장</button>
      </div>
    </div>
    <div class="qb-toolbar" id="qbToolbar">${tb}</div>
    <div id="qbToolPop" class="qb-toolpop" hidden></div>
    </div>
    ${col && col.hidden ? `<div class="qb-note">숨긴 문항입니다. 원래 출처: <b>${qbEsc(col.hiddenSource)}</b></div>` : ''}
    ${checks.length ? `<div class="qb-checks"><div class="qb-checks-head"><b>⚠ 가져오기에서 확인할 점</b><span class="qb-checks-btns"><button type="button" class="qb-btn qb-btn-sm" data-qb="chk-done" title="⚠ 표시만 지웁니다">✓ 확인 완료</button><button type="button" class="qb-btn qb-btn-sm qb-btn-warn" data-qb="chk-next" title="⚠ 표시를 지우고 다음 문항으로">확인 완료하고 다음 →</button></span></div>
      <ul>${checks.map(x => `<li><span class="qb-chk-ic">${qbChkIcon(x)}</span>${qbEsc(x)}</li>`).join('')}</ul></div>` : ''}
    ${warns.length ? `<div class="qb-warn">${warns.map(x => '• ' + qbEsc(x)).join('<br>')}</div>` : ''}
    <div class="qb-grid4">${fields(0)}${fields(1)}${fields(2)}${fields(4)}</div>
    ${fields(3)}
    ${fields(5)}
    ${[6, 7, 8, 9].map(r => showBox(r) ? fields(r) : '').join('')}
    ${[7, 8, 9].some(r => !showBox(r)) ? '<button type="button" class="qb-btn qb-btn-sm qb-addbox" data-qb="add-box">＋ 상자(Box) 추가</button>' : ''}
    <div class="qb-opts">${[10, 11, 12, 13, 14].map(fields).join('')}</div>
    ${fields(15)}
    ${/서술형/.test(w.v[2] || '') ? `<div class="qb-essay-rule"><b>서술형 정답 규칙</b> <code>||</code> 빈칸 구분 · <code>/</code> 그 칸의 다른 정답 · <code>[가/나]</code> 그 자리 아무거나 · <code>(말)</code> 빼도 되는 말 · 대소문자·마침표·띄어쓰기는 안 봄
      <div class="qb-muted">예) <code>[She/Minji] met some friends. || [She/Minji] is going to play soccer (tomorrow).</code></div></div>` : ''}
    ${fields(16)}
    <details class="qb-help"><summary>태그 사용법</summary>
      <div><code>&lt;u&gt;밑줄&lt;/u&gt;</code> <code>&lt;b&gt;굵게&lt;/b&gt;</code> <code>&lt;i&gt;기울임&lt;/i&gt;</code> <code>&lt;red&gt; &lt;blue&gt; &lt;green&gt; &lt;orange&gt;</code> 글자색,
      <code>&lt;c&gt;가운데&lt;/c&gt;</code> <code>&lt;r&gt;오른쪽&lt;/r&gt;</code> <code>&lt;box&gt;상자&lt;/box&gt;</code> <code>&lt;sup&gt;</code> <code>&lt;sub&gt;</code><br>
      표: <code>&lt;table&gt;</code> 다음 줄부터 한 줄에 한 행, 칸은 <code>|</code>로 나눕니다. 칸 안 줄바꿈은 <code>;;</code>, 위 칸과 합치려면 칸을 비워 둡니다. 표 전체를 <code>&lt;c&gt;…&lt;/c&gt;</code>로 감싸면 모든 칸이 가운데 정렬됩니다.<br>
      이미지: <code>&lt;c&gt;https://…jpg&lt;/c&gt;</code> 또는 <code>drive:구글드라이브파일ID</code><br>
      img 폴더 그림: <code>&lt;image&gt;</code> = 이 문항 ID와 같은 이름의 jpg (<code>img/h1_24_03_21.jpg</code>). 변형 문항(<code>_GC001</code> 등)은 그 파일이 없으면 원본 그림을 씁니다.<br>
      &nbsp;&nbsp;그림은 <code>img/h1/24/</code>처럼 학년/연도 세부 폴더에 넣어도 되고 <code>img</code> 바로 아래에 넣어도 됩니다(세부 폴더를 먼저 찾습니다).<br>
      &nbsp;&nbsp;다른 파일: <code>&lt;image:파일이름&gt;</code> → <code>img/파일이름.jpg</code>, 경로·확장자를 적으면 그대로(<code>&lt;image:h1/24/chart1&gt;</code>, <code>&lt;image:chart.png&gt;</code>). 파일 이름은 영문·숫자·<code>_ - .</code>만 됩니다.<br>
      질문에 <code>&lt;box&gt;…&lt;/box&gt;</code>를 넣으면 질문 아래 네모 상자로 따로 보입니다.</div>
    </details>
    <datalist id="qbTypeList">${qbTypeOptions()}</datalist>
    <datalist id="qbSourceList">${qbSourceOptions()}</datalist>`;
  main.querySelectorAll('textarea.qb-ta').forEach(qbAutoGrow);
  qbRenderPreview();
}
/* ---------- 표 보기: 여러 문항을 한꺼번에 ----------
 * 왼쪽 목록과 같은 걸러 보기·찾기를 따릅니다. 난이도·유형·정답·출처는 칸에서 바로 고치고,
 * 줄을 골라(Shift로 범위) 위 줄에서 한꺼번에 넣습니다. 저장은 [모두 저장].
 */
function qbTableWork(key) { return QB.work[key] || qbOrig(key); }
// keep: 넣기·고르기 뒤에는 줄을 그대로 둡니다(걸러 보기에서 빠져도 바로 사라지지 않게).
function qbRenderTable(main, keep) {
  const all = new Set(qbListItems().filter(it => !(it.col && it.col.empty)).map(it => it.key));
  const keys = (keep && QB.tableKeys ? QB.tableKeys : (QB.visibleKeys || [])).filter(k => all.has(k));
  QB.tableKeys = keys;
  QB.tsel = new Set([...(QB.tsel || [])].filter(k => keys.includes(k)));
  const types = qbTypeOptions();
  const nSel = QB.tsel.size;
  const row = k => {
    const w = qbTableWork(k), it = qbListItems().find(x => x.key === k);
    const label = qbShortId(w.v[0]) || (it && it.col ? qbColLetter(it.col.col + 1) + '열' : '(새 문항)');
    const chk = it ? qbChecksOf(it) : [];
    const essay = /서술형/.test(w.v[2] || '');
    const cell = (r, cls, ph) => w.f[r] ? `<span class="qb-muted" title="${qbAttr(w.f[r])}">🔗 연결</span>`
      : `<input type="text" class="${cls}" data-tbk="${qbAttr(k)}" data-row="${r}" value="${qbAttr(w.v[r] || '')}" placeholder="${ph || ''}" aria-label="${qbAttr(label + ' ' + QB_FIELDS[r].label)}">`;
    const changed = qbChangedRows(k).length || qbIsDraft(k);
    const state = [chk.length ? `<span class="qb-chip qb-chip-chk" title="${qbAttr(chk.join('\n'))}">${[...new Set(chk.map(qbChkIcon))].join('')} ${chk.length}</span>` : '',
      !String(w.v[15] || '').trim() && !w.f[15] ? '<span class="qb-chip qb-chip-off">정답 없음</span>' : '',
      changed ? '<span class="qb-chip qb-chip-dirty">수정됨</span>' : ''].join('');
    return `<tr class="${QB.tsel.has(k) ? 'on' : ''}">
      <td><input type="checkbox" data-tsel="${qbAttr(k)}"${QB.tsel.has(k) ? ' checked' : ''} aria-label="${qbAttr(label)} 고르기"></td>
      <td><button type="button" class="qb-tb-link" data-qb="tb-open" data-k="${qbAttr(k)}" title="이 문항 열기">${qbEsc(label)}</button></td>
      <td>${w.f[2] ? '🔗' : `<input type="text" class="qb-tc-type" data-tbk="${qbAttr(k)}" data-row="2" value="${qbAttr(w.v[2] || '')}" list="qbTbTypes" aria-label="유형">`}</td>
      <td>${cell(4, 'qb-tc-num', '–')}</td>
      <td>${cell(15, essay ? 'qb-tc-ans wide' : 'qb-tc-ans', '?')}</td>
      <td><div class="qb-tc-stem" title="${qbAttr(String(w.v[5] || '').replace(/<[^>]+>/g, ''))}">${qbEsc(String(w.v[5] || '').replace(/<[^>]+>/g, '').slice(0, 80))}</div></td>
      <td>${cell(1, 'qb-tc-src', '')}</td>
      <td class="qb-tc-state">${state}</td></tr>`;
  };
  main.innerHTML = `
    <div class="qb-tb-bar">
      <b>${nSel ? '고른 ' + nSel + '문항' : '줄을 고르면 한꺼번에 넣을 수 있어요'}</b>
      <label>난이도 <input type="text" id="qbTbDiff" class="qb-tc-num" placeholder="1~15"></label>
      <label>유형 <input type="text" id="qbTbType" class="qb-tc-type" list="qbTbTypes" placeholder="그대로"></label>
      <label>출처 <input type="text" id="qbTbSrc" class="qb-tc-src" placeholder="그대로"></label>
      <button type="button" class="qb-btn qb-btn-primary" data-qb="tb-apply"${nSel ? '' : ' disabled'}>한꺼번에 넣기</button>
      <button type="button" class="qb-btn" data-qb="tb-done"${nSel ? '' : ' disabled'} title="고른 문항의 ⚠ 확인할 점을 지웁니다">확인 완료로 표시</button>
      <span class="qb-muted">${keys.length}문항 · Shift+클릭으로 범위 고르기 · 칸은 바로 입력 · 저장은 [모두 저장]</span>
      <span class="qb-ai-diff"><button type="button" class="qb-btn" data-qb="ai-diff" title="Gemini로 난이도 판정: 고른 문항, 고른 게 없으면 난이도가 빈 문항">🎯 AI 난이도${nSel ? ' (고른 ' + nSel + ')' : ''}</button>
        <button type="button" class="qb-btn qb-btn-sm" data-qb="ai-set" title="AI 난이도 설정 (API 키·모델·프롬프트)">⚙</button></span>
    </div>
    <datalist id="qbTbTypes">${types}</datalist>
    <div class="qb-tb-wrap"><table class="qb-tb-table">
      <thead><tr><th><input type="checkbox" data-tsel="*" aria-label="모두 고르기"${keys.length && nSel === keys.length ? ' checked' : ''}></th><th>문항</th><th>유형</th><th>난이도</th><th>정답</th><th>질문</th><th>출처</th><th>상태</th></tr></thead>
      <tbody>${keys.length ? keys.map(row).join('') : '<tr><td colspan="8" class="qb-empty">보여 줄 문항이 없습니다. 왼쪽 걸러 보기를 바꿔 보세요.</td></tr>'}</tbody>
    </table></div>
    <div class="qb-muted" style="margin-top:6px">서술형 정답: <b>||</b> 빈칸 구분 · <b>/</b> 같은 칸의 다른 정답 · <b>[가/나]</b> 낱말만 바꿔도 정답 · <b>(말)</b> 빼도 되는 말</div>`;
}
function qbTableCell(el) {
  const k = el.dataset.tbk, r = Number(el.dataset.row);
  const w = qbWork(k);
  if (!w || w.f[r]) return;
  w.v[r] = el.value;
  const tr = el.closest('tr');
  if (tr && !tr.querySelector('.qb-chip-dirty')) { const st = tr.querySelector('.qb-tc-state'); if (st) st.insertAdjacentHTML('beforeend', '<span class="qb-chip qb-chip-dirty">수정됨</span>'); }
  qbUpdateDirty();
  qbRefreshListItem(k);
}
function qbTableSel(el, e) {
  const keys = [...document.querySelectorAll('#qbMain [data-tsel]')].map(x => x.dataset.tsel).filter(x => x !== '*');
  QB.tsel = QB.tsel || new Set();
  if (el.dataset.tsel === '*') { QB.tsel = el.checked ? new Set(keys) : new Set(); }
  else {
    const k = el.dataset.tsel;
    if (e && e.shiftKey && QB.tAnchor != null && keys.includes(QB.tAnchor)) {
      const a = keys.indexOf(QB.tAnchor), b = keys.indexOf(k);
      keys.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => { if (el.checked) QB.tsel.add(x); else QB.tsel.delete(x); });
    } else { if (el.checked) QB.tsel.add(k); else QB.tsel.delete(k); }
    QB.tAnchor = k;
  }
  const y = document.getElementById('qbMain').scrollTop, wrap = document.querySelector('#qbMain .qb-tb-wrap'), wy = wrap ? wrap.scrollTop : 0;
  qbRenderTable(document.getElementById('qbMain'), true);
  document.getElementById('qbMain').scrollTop = y;
  const w2 = document.querySelector('#qbMain .qb-tb-wrap'); if (w2) w2.scrollTop = wy;
}
function qbTableApply() {
  const vals = {};
  [[4, 'qbTbDiff'], [2, 'qbTbType'], [1, 'qbTbSrc']].forEach(([r, id]) => { const el = document.getElementById(id); const v = el ? el.value.trim() : ''; if (v) vals[r] = v; });
  if (!Object.keys(vals).length) { showToast('넣을 값(난이도·유형·출처)을 하나 이상 적어 주세요.', 'error'); return; }
  if (vals[4] && !(Number(vals[4]) >= 1 && Number(vals[4]) <= 15)) { showToast('난이도는 1~15로 적어 주세요.', 'error'); return; }
  let n = 0, skipped = 0;
  [...(QB.tsel || [])].forEach(k => { const w = qbWork(k); if (!w) return; let t = false; Object.keys(vals).forEach(r => { if (w.f[r]) { skipped++; return; } w.v[r] = vals[r]; t = true; }); if (t) n++; });
  qbRenderList(); qbRenderTable(document.getElementById('qbMain'), true);
  showToast(`${n}문항에 넣었습니다.${skipped ? ' (🔗 연결 칸 ' + skipped + '개는 건너뜀)' : ''} [모두 저장]을 눌러야 시트에 들어갑니다.`, 'info');
}
function qbTableDone() {
  let n = 0;
  [...(QB.tsel || [])].forEach(k => {
    if (qbIsDraft(k)) { const d = QB.drafts.find(x => x.key === k); if (d && d.warnings.length) { d.warnings = []; n++; } }
    else { const w = qbTableWork(k); const id = String(w.v[0] || ''); if (qbChkGet(QB.sheet.name, id).length) { qbChkSet(QB.sheet.name, id, []); n++; } }
  });
  qbRenderSheetTree(); qbRenderList(); qbRenderTable(document.getElementById('qbMain'), true);
  showToast(n ? `${n}문항의 확인할 점을 지웠습니다.` : '고른 문항에 확인할 점이 없습니다.', 'info');
}
function qbTypeOptions() {
  const set = new Set(Object.values(QB_STD_TYPES).concat(['불일치', '일치', '지칭', '서술형', '영영풀이']));
  if (QB.sheet) QB.sheet.cols.forEach(c => c.v[2] && set.add(c.v[2]));
  return [...set].map(t => `<option value="${qbAttr(t)}"></option>`).join('');
}
function qbSourceOptions() {
  const set = new Set();
  const d = QB.sheet ? qbDefaultSource(QB.sheet.name) : '';
  if (d) set.add(d);
  if (QB.sheet) QB.sheet.cols.forEach(c => c.v[1] && set.add(c.v[1]));
  return [...set].map(t => `<option value="${qbAttr(t)}"></option>`).join('');
}
function qbAutoGrow(ta) {
  ta.style.height = 'auto';
  ta.style.height = Math.min(Math.max(ta.scrollHeight + 2, 34), 520) + 'px';
}
function qbValidate(key) {
  const w = QB.work[key] || qbOrig(key);
  if (!w) return [];
  const out = [];
  const val = r => w.f[r] || String(w.v[r] || '').trim();
  if (!val(0)) out.push('ID가 비어 있습니다.');
  else {
    const dup = qbListItems().filter(it => it.key !== String(key)).some(it => { const x = QB.work[it.key] || (it.col ? it.col : it.draft.base); return x.v[0] === w.v[0]; });
    if (dup) out.push('같은 시트에 같은 ID가 있습니다.');
  }
  if (!val(1)) out.push('출처가 비어 있으면 저장해도 출제 목록에 나오지 않습니다.');
  if (!val(2)) out.push('유형이 비어 있습니다.');
  // 난이도가 빈 것은 목록의 회색 '난이도 –'와 [난이도 없음] 걸러 보기로 알려 줍니다(여기서는 숫자 형식만 확인).
  if (!val(4)) { /* 비어 있음: 경고 상자에 넣지 않음 */ }
  else if (!w.f[4] && !(Number(w.v[4]) >= 1 && Number(w.v[4]) <= 15)) out.push('난이도는 1~15 사이 숫자로 넣어 주세요.');
  if (!val(15)) out.push('정답이 비어 있습니다.');
  // 태그 짝 확인
  const tags = ['u', 'b', 'i', 'red', 'blue', 'green', 'orange', 'c', 'r', 'box', 'sup', 'sub', 'table'];
  const bad = [];
  for (let r = 5; r <= 16; r++) {
    if (w.f[r]) continue;
    const s = String(w.v[r] || '');
    tags.forEach(t => {
      const open = (s.match(new RegExp('<' + t + '>', 'gi')) || []).length, close = (s.match(new RegExp('</' + t + '>', 'gi')) || []).length;
      if (open !== close) bad.push(QB_FIELDS[r].label + ' <' + t + '>');
    });
  }
  if (bad.length) out.push('여닫는 태그 짝이 맞지 않습니다: ' + bad.slice(0, 4).join(', '));
  return out;      // 가져오기 분석 결과는 위 '확인할 점' 상자에 따로 보여 줍니다.
}

/* ---------- 칸 값 읽기 (연결 수식은 지금 화면의 값으로 따라갑니다: 저장 전 문항끼리도 연결이 보이게) ---------- */
function qbKeyCol(key) {
  if (!qbIsDraft(key)) return Number(key);
  const d = QB.drafts.find(x => x.key === key);
  if (!d) return null;
  if (d.target != null) return d.target;
  const app = QB.drafts.filter(x => x.target == null);
  return QB.sheet.cols.length + 1 + app.indexOf(d);
}
function qbKeyAtCol(col) { const it = qbListItems().find(it => qbKeyCol(it.key) === col); return it ? it.key : null; }
function qbVal(key, r, depth) {
  depth = depth || 0;
  const w = QB.work[key] || qbOrig(key);
  if (!w) return '';
  const f = w.f[r];
  if (!f) return w.v[r];
  const m = f.match(/^=\s*\$?([A-Z]{1,3})\$?(\d+)$/);
  if (m && depth < 4) {
    let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64;
    const k2 = qbKeyAtCol(n - 1);
    if (k2 != null && k2 !== String(key)) return qbVal(k2, Number(m[2]) - 1, depth + 1);
  }
  const o = qbOrig(key);
  return o ? o.v[r] : '';
}

/* ---------- 미리보기 ---------- */
// 인쇄 크기(91mm 단)가 미리보기 칸보다 넓으면 통째로 줄여서 보여 줍니다(줄 바뀜 위치는 그대로).
function qbFitPaper(box) {
  const paper = box && box.querySelector('.qb-paper'), pr = paper && paper.querySelector('.qb-print');
  if (!pr) return;
  pr.style.zoom = '';
  const avail = paper.clientWidth - 20, need = pr.offsetWidth;
  if (need > avail && avail > 80) pr.style.zoom = String(Math.max(0.6, avail / need).toFixed(3));
}
function qbRenderPreview() {
  const box = document.getElementById('qbPreview');
  if (!box) return;
  const key = QB.sel;
  const w = key != null ? (QB.work[key] || qbOrig(key)) : null;
  if (!w) { box.innerHTML = '<div class="qb-empty">문항을 고르면 여기에 보입니다.</div>'; return; }
  // 연결 칸은 시트에 저장된 계산 값(원본)으로 보여 줍니다.
  const val = r => (r >= 5 && r <= 16) ? qimgBind(qbVal(key, r), qbVal(key, 0)) : qbVal(key, r); // <image> 태그를 이 문항 ID로
  const q = { question: val(5), box1: val(6), box2: val(7), box3: val(8), box4: val(9), options: [10, 11, 12, 13, 14].map(val), type: val(2) };
  let html = '';
  if (QB.prevMode === 'print') {
    let ph = '';
    try { ph = qbPrintHtml(key); } catch (e) { ph = '<div class="qb-warn">인쇄 미리보기를 만들지 못했습니다: ' + qbEsc(e.message) + '</div>'; }
    const ans0 = String(val(15) || '').trim();
    box.innerHTML = `<div class="qb-prev-meta">${qbEsc(val(1) || '출처 없음')} · ${qbEsc(val(2) || '유형 없음')} · 난이도 ${qbEsc(val(4) || '-')}</div>
      <div class="qb-paper-note">A4 2단 시험지의 한 단(91mm)과 같은 너비·글자 크기입니다. 줄이 넘어가는 위치가 인쇄물과 같습니다.</div>
      <div class="qb-paper"><div class="qb-print">${ph}</div></div>` +
      (QB.showAns ? `<div class="qb-prev-ans"><b>정답</b> ${/^[1-5]$/.test(ans0) ? '①②③④⑤'[Number(ans0) - 1] : qbEsc(ans0 || '(없음)')}</div>` +
        (val(16) ? `<div class="qb-prev-exp"><b>해설</b><div>${sanitizeInlineHTML(val(16))}</div></div>` : '') : '');
    qbFitPaper(box);
    return;
  }
  try { html = generateOnlineViewHtml(q).replace(/<div class="op-font-bar">[\s\S]*?<\/div>/, ''); }
  catch (e) { html = '<div class="qb-warn">미리보기를 만들지 못했습니다: ' + qbEsc(e.message) + '</div>'; }
  const ans = String(val(15) || '').trim();
  let foot = '';
  if (QB.showAns) {
    foot = `<div class="qb-prev-ans"><b>정답</b> ${/^[1-5]$/.test(ans) ? '①②③④⑤'[Number(ans) - 1] : qbEsc(ans || '(없음)')}</div>` +
      (val(16) ? `<div class="qb-prev-exp"><b>해설</b><div>${sanitizeInlineHTML(val(16))}</div></div>` : '');
  }
  box.innerHTML = `<div class="qb-prev-meta">${qbEsc(val(1) || '출처 없음')} · ${qbEsc(val(2) || '유형 없음')} · 난이도 ${qbEsc(val(4) || '-')}</div>
    <div class="online-box qb-prev-box">${html}</div>${foot}`;
  if (QB.showAns && /^[1-5]$/.test(ans)) {
    const opt = box.querySelector('.op-opt[data-opt="' + ans + '"]');
    if (opt) opt.classList.add('qb-correct');
  }
}
// 과제 출제 인쇄(print-report.js renderQuestionsForPrint)와 같은 마크업으로 한 문항(장문이면 묶음 전체)을 그립니다.
function qbPrintHtml(key) {
  const cur = QB.work[key] || qbOrig(key);
  const valOf = (k, r) => (r >= 5 && r <= 16) ? qimgBind(qbVal(k, r), qbVal(k, 0)) : qbVal(k, r); // <image> 태그를 이 문항 ID로
  // 같은 지문을 쓰는 묶음(연계): 연계 칸이 가리키는 첫 문항 ID 기준
  const myId = valOf(key, 0), head = String(valOf(key, 3) || '').trim() || myId;
  let members = qbListItems().map(it => it.key).filter(k => {
    const id = valOf(k, 0), link = String(valOf(k, 3) || '').trim();
    return head && (id === head || link === head);
  });
  if (members.indexOf(String(key)) < 0) members = [String(key)];
  const symbols = ['①', '②', '③', '④', '⑤'];
  const gridOf = opts => {
    let max = 0;
    opts.forEach(opt => { const s = String(opt).replace(/<[^>]*>?/gm, ''); let v = 0; for (let j = 0; j < s.length; j++) v += s.charCodeAt(j) > 127 ? 3 : 1; if (v > max) max = v; });
    return max <= 5 ? ' grid-5' : (max <= 10 ? ' grid-3' : (max <= 20 ? ' grid-2' : ' grid-1'));
  };
  const itemHtml = (k, numLabel) => {
    let stem = sanitizeInlineHTML(valOf(k, 5)).replace(/^\d+[\.．]\s*/, '');
    let qbox = '';
    const m = stem.match(/<div class="exam-q-box">([\s\S]*?)<\/div>/i);
    if (m) { qbox = m[0]; stem = stem.replace(m[0], ''); }
    const opts = [10, 11, 12, 13, 14].map(r => valOf(k, r));
    let h = `<div class="exam-q-id"><span>${qbEsc(valOf(k, 0))}</span><span style="font-weight:bold;">${valOf(k, 4) ? 'Lv. ' + qbEsc(valOf(k, 4)) : ''}</span></div>`;
    h += `<div class="exam-q-title-row"><span class="exam-q-num">${numLabel}</span><span class="exam-q-text">${toOneLine(stem).trim()}</span></div>`;
    if (qbox) h += qbox;
    return { head: h, opts: opts.some(o => String(o || '').trim()) ? `<div class="exam-options${gridOf(opts)}">` + opts.map((o, i) => String(o || '').trim() ? `<div class="exam-opt-row"><span class="exam-opt-num">${symbols[i]}</span><span class="exam-opt-text">${sanitizeInlineHTML(o)}</span></div>` : '').join('') + '</div>' : '' };
  };
  const passageOf = k => [6, 7, 8, 9].map(r => String(valOf(k, r) || '').trim() ? sanitizeInlineHTML(valOf(k, r)) : '')
    .map((h, i) => (i === 0 && members.length === 1) ? k2GivenHtml({ type: valOf(k, 2) }, h) : h)   // 순서·삽입의 제시문 테두리
    .filter(x => x.trim()).join('<div style="height:6px;"></div>');
  const nums = members.map((k, i) => qbNumOf(valOf(k, 0)) || (i + 1));
  if (members.length > 1) {
    const headKey = members.find(k => valOf(k, 0) === head) || members[0];
    const p = passageOf(headKey);
    let out = `<div class="exam-q-block"><div class="exam-q-range-title">[${nums[0]} ~ ${nums[nums.length - 1]}] 다음 글을 읽고, 물음에 답하시오.</div>`;
    if (p) out += `<div class="exam-passage boxed">${p}</div>`;
    members.forEach((k, i) => {
      const it = itemHtml(k, nums[i]);
      out += `<div class="${k === String(key) ? 'qb-print-cur' : 'qb-print-other'}">${it.head}${it.opts}</div>`;
      if (i < members.length - 1) out += '<div style="height:8px;"></div>';
    });
    return out + '</div>';
  }
  const it = itemHtml(key, qbNumOf(cur.v[0]) || 1);
  const p = passageOf(key);
  return `<div class="exam-q-block">${it.head}${p ? `<div class="exam-passage">${p}</div>` : ''}${it.opts}</div>`;
}

/* ---------- PDF 파일에서 가져오기 ---------- */
function qbPdfPick() {
  const inp = document.getElementById('qbPdfFile');
  if (inp) inp.click();
}
// 고른 파일들: 한글(HWP)이 있으면 한글 시험지로, 아니면 첫 PDF를 읽습니다.
function qbImportFiles(files) {
  files = Array.from(files || []);
  if (!files.length) return;
  const hwp = files.filter(f => /\.hwp$/i.test(f.name));
  if (hwp.length) { if (hwp.length < files.length) showToast('한글 파일만 읽었습니다. PDF는 따로 넣어 주세요.', 'info'); qbHwpLoad(hwp); return; }
  if (files.some(f => /\.hwpx$/i.test(f.name))) { showToast('HWPX는 읽지 못합니다. 한글에서 "다른 이름으로 저장 → 한글 문서(*.hwp)"로 바꿔 주세요.', 'error'); return; }
  const pdf = files.find(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
  if (!pdf) { showToast('PDF나 한글(HWP) 파일만 넣을 수 있습니다.', 'error'); return; }
  if (files.length > 1) showToast('PDF는 한 번에 하나씩 읽습니다. 첫 번째 파일만 읽었습니다.', 'info');
  qbPdfLoad(pdf);
}
// 학교 기출 한글 시험지 여러 개 → 문항 목록 (번호는 파일을 이어서 1, 2, 3 …)
function qbHwpLoad(files) {
  const status = document.getElementById('qbPdfStatus');
  const say = m => { if (status) status.innerHTML = m; };
  say(`한글 파일 ${files.length}개를 읽는 중...`);
  const all = [], notes = [];
  let base = 0;
  files.reduce((p, f) => p.then(() => f.arrayBuffer().then(qbHwpRead).then(doc => {
    const items = qbHwpParse(doc, f.name, { numBase: base });
    base += items.length;
    items.forEach(r => { r.noSlot = true; r.label = (r.exam && r.exam.school ? r.exam.school.replace(/고등학교$/, '고').replace(/중학교$/, '중') : f.name.slice(0, 12)) + ' ' + (r.num - (base - items.length)) + '번'; all.push(r); });
    notes.push(`${qbEsc(f.name)} · ${items.length}문항`);
  }).catch(err => { notes.push(`<span style="color:#b91c1c">${qbEsc(f.name)}: ${qbEsc(err.message || err)}</span>`); })), Promise.resolve())
    .then(() => {
      say('✅ ' + notes.join('<br>'));
      QB_EBS = null;
      QB_PASTE_RESULT = all;
      qbPasteShowResult();
    });
}
function qbPdfLoad(file) {
  if (!file) return;
  const status = document.getElementById('qbPdfStatus');
  const say = m => { if (status) status.innerHTML = m; };
  say('PDF를 읽는 중... (처음 한 번은 읽기 도구를 받느라 몇 초 걸립니다)');
  file.arrayBuffer().then(buf => qbLoadPdfJs().then(lib => qbPdfToText(lib, new Uint8Array(buf))))
    .then(res => {
      // 해설지를 문제 탭에 넣은 경우: 정답·해설 탭으로 넘겨 읽습니다.
      if ((res.text.match(/\[\s*출제\s*의도\s*\]/g) || []).length >= 3 || (!qbIsEbsText(res.text) && (res.text.match(/Solution Guide/g) || []).length >= 5)) {
        say('');
        qbImportTab('key');
        showToast('해설지 PDF라서 [✅ 정답·해설] 탭에서 읽습니다.', 'info');
        qbKeyLoad(file);
        return;
      }
      document.getElementById('qbPasteText').value = res.text;
      document.getElementById('qbPasteJoin').checked = false;      // 문단은 이미 정리되어 있습니다
      const st = res.stats;
      say(`✅ ${qbEsc(file.name)} · ${st.pages}쪽 · 기울임 ${st.italic} · 밑줄 ${st.underline} · 빈칸 ${st.blank || 0} · 각주 ${st.footnote}곳을 살렸습니다.`);
      qbPasteParse();
    })
    .catch(err => say('<span style="color:#b91c1c">PDF를 읽지 못했습니다: ' + qbEsc(err.message || err) + '</span>'));
}

let _qbPrevTimer = 0;
function qbSchedulePreview() { clearTimeout(_qbPrevTimer); _qbPrevTimer = setTimeout(qbRenderPreview, 180); }

/* ---------- 태그 넣기 ---------- */
function qbTarget() {
  const el = QB.focus && document.body.contains(QB.focus) ? QB.focus : null;
  return el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && el.dataset.row ? el : null;
}
function qbReplaceSel(el, fn) {
  const s = el.selectionStart, e = el.selectionEnd, v = el.value;
  const res = fn(v.slice(s, e));
  el.focus();
  // 되돌리기(Ctrl+Z)가 되도록 가능하면 브라우저 입력 명령을 씁니다.
  el.setSelectionRange(s, e);
  let ok = false;
  try { ok = document.execCommand && document.execCommand('insertText', false, res.text); } catch (err) { ok = false; }
  if (!ok || el.value.slice(s, s + res.text.length) !== res.text) { el.value = v.slice(0, s) + res.text + v.slice(e); }
  const a = s + (res.selStart != null ? res.selStart : res.text.length), b = s + (res.selEnd != null ? res.selEnd : res.text.length);
  el.setSelectionRange(a, b);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
function qbWrapTag(tag) {
  const el = qbTarget();
  if (!el) { showToast('태그를 넣을 칸(질문·지문·선택지·해설)을 먼저 누르세요.', 'error'); return; }
  const open = '<' + tag + '>', close = '</' + tag + '>';
  qbReplaceSel(el, sel => sel
    ? { text: open + sel + close, selStart: 0, selEnd: open.length + sel.length + close.length }
    : { text: open + close, selStart: open.length, selEnd: open.length });
}
function qbToolAct(act, btn) {
  const el = qbTarget();
  if (!el) { showToast('넣을 칸(질문·지문·선택지·해설)을 먼저 누르세요.', 'error'); return; }
  if (act === 'table') {
    qbReplaceSel(el, sel => {
      const body = sel ? sel.split('\n').map(l => l.replace(/\t/g, ' | ')).join('\n') : '제목1 | 제목2 | 제목3\n내용1 | 내용2 | 내용3';
      const t = '\n<table>\n' + body + '\n</table>\n';
      return { text: t, selStart: 9, selEnd: 9 + body.length };
    });
  } else if (act === 'blank') qbReplaceSel(el, () => ({ text: '______________' }));
  else if (act === 'arrow') qbReplaceSel(el, () => ({ text: '<c>⇩</c>' }));
  else if (act === 'qimg') qbReplaceSel(el, sel => ({ text: /^[A-Za-z0-9_.\-]+$/.test(String(sel || '').trim()) ? '<image:' + String(sel).trim() + '>' : '<image>' }));
  else if (act === 'strip') qbReplaceSel(el, sel => ({ text: sel.replace(/<\/?[a-zA-Z][^>]*>/g, ''), selStart: 0, selEnd: sel.replace(/<\/?[a-zA-Z][^>]*>/g, '').length }));
  else if (act === 'circ' || act === 'img') qbOpenToolPop(act, btn);
}
function qbOpenToolPop(act, btn) {
  const pop = document.getElementById('qbToolPop');
  if (!pop) return;
  if (!pop.hidden && pop.dataset.act === act) { pop.hidden = true; return; }
  pop.dataset.act = act;
  if (act === 'circ') {
    const chars = ['①', '②', '③', '④', '⑤', '( ① )', '( ② )', '( ③ )', '( ④ )', '( ⑤ )', 'ⓐ', 'ⓑ', 'ⓒ', 'ⓓ', 'ⓔ', '(a)', '(b)', '(c)', '(d)', '(e)', '(A)', '(B)', '(C)', '(D)'];
    pop.innerHTML = chars.map(c => `<button type="button" class="qb-tb" data-qb-ins="${qbAttr(c)}">${qbEsc(c)}</button>`).join('');
  } else {
    pop.innerHTML = `<input type="text" id="qbImgInput" placeholder="이미지 주소(https://…jpg) 또는 구글 드라이브 파일 ID">
      <button type="button" class="qb-btn qb-btn-sm qb-btn-primary" data-qb="img-insert">넣기</button>
      <span class="qb-muted">가운데 정렬로 들어갑니다.</span>`;
  }
  pop.hidden = false;
  if (act === 'img') setTimeout(() => { const i = document.getElementById('qbImgInput'); if (i) i.focus(); }, 0);
}
function qbInsertImage() {
  const inp = document.getElementById('qbImgInput');
  const raw = inp ? inp.value.trim() : '';
  if (!raw) return;
  const el = qbTarget();
  if (!el) { showToast('넣을 칸을 먼저 누르세요.', 'error'); return; }
  const src = /^https?:\/\//i.test(raw) ? raw : (/^[A-Za-z0-9_-]{20,}$/.test(raw) ? 'drive:' + raw : raw);
  qbReplaceSel(el, () => ({ text: '<c>' + src + '</c>' }));
  document.getElementById('qbToolPop').hidden = true;
}

/* ---------- 고치기 ---------- */
function qbOnInput(el) {
  const key = QB.sel;
  if (key == null) return;
  const w = qbWork(key);
  const r = Number(el.dataset.row);
  w.v[r] = el.value;
  if (el.tagName === 'TEXTAREA') qbAutoGrow(el);
  const fieldEl = el.closest('.qb-field');
  if (fieldEl && !qbIsDraft(key)) { const o = qbOrig(key); fieldEl.classList.toggle('changed', (w.f[r] || w.v[r]) !== (o.f[r] || o.v[r])); }
  if (r === 15) document.querySelectorAll('#qbMain .qb-ans').forEach(b => b.classList.toggle('on', String(w.v[15]).trim() === b.dataset.n));
  const saveBtn = document.querySelector('#qbMain [data-qb="save-one"]');
  if (saveBtn) saveBtn.disabled = !qbIsDirty(key) || QB.busy;
  const rev = document.querySelector('#qbMain [data-qb="revert"]');
  if (rev) rev.disabled = !qbChangedRows(key).length;
  if (r === 0 || r === 2 || r === 4 || r === 5) qbRefreshListItem(key);
  qbUpdateDirty();
  qbSchedulePreview();
}
let _qbListTimer = 0;
function qbRefreshListItem() { clearTimeout(_qbListTimer); _qbListTimer = setTimeout(qbRenderList, 300); }
function qbSelect(key) {
  QB.sel = key;
  QB.multi = new Set(key != null ? [key] : []);
  QB.anchor = key;
  QB.focus = null;
  qbRenderList(); qbRenderForm();
  const main = document.getElementById('qbMain');
  if (main) main.scrollTop = 0;
}

/* ---------- 여러 문항 고르기 (Shift: 범위 · Ctrl/⌘: 하나씩 더하기·빼기) ---------- */
function qbClickItem(key, e) {
  // 표 보기에서 목록을 누르면 그 문항을 하나씩 보기로 엽니다.
  if (QB.view === 'table' && !e.shiftKey && !e.ctrlKey && !e.metaKey) { QB.view = 'list'; qbApplyLayoutState(); }
  const shown = [...document.querySelectorAll('#qbList [data-qb-item]')].map(x => x.dataset.qbItem);
  const add = e.ctrlKey || e.metaKey;
  if (e.shiftKey && QB.anchor != null && shown.indexOf(QB.anchor) !== -1) {
    const a = shown.indexOf(QB.anchor), b = shown.indexOf(key);
    const range = shown.slice(Math.min(a, b), Math.max(a, b) + 1);
    if (add) range.forEach(k => QB.multi.add(k)); else QB.multi = new Set(range);
    QB.sel = key;
  } else if (add) {
    if (!QB.multi.size && QB.sel != null) QB.multi.add(QB.sel);
    if (QB.multi.has(key)) {
      QB.multi.delete(key);
      if (QB.sel === key) QB.sel = [...QB.multi].pop() || null;
    } else { QB.multi.add(key); QB.sel = key; }
    QB.anchor = key;
  } else { qbSelect(key); return; }
  if (QB.multi.size <= 1) { qbSelect(QB.sel); return; }
  QB.focus = null;
  qbRenderList(); qbRenderForm();
}
function qbMultiKeys() {
  const order = qbListItems().map(it => it.key);
  return order.filter(k => QB.multi.has(k));
}
function qbRenderMultiForm(main) {
  const keys = qbMultiKeys();
  const saved = keys.filter(k => !qbIsDraft(k));
  const nHidden = saved.filter(k => { const c = QB.sheet.cols.find(x => x.col === Number(k)); return c && c.hidden; }).length;
  const label = k => { const w = qbWork(k); return qbShortId(w && w.v[0]) || (qbIsDraft(k) ? '(새 문항)' : qbColLetter(Number(k) + 1) + '열'); };
  const same = r => { const vals = [...new Set(keys.map(k => String((qbWork(k) || { v: [] }).v[r] || '')))]; return vals.length === 1 ? vals[0] : ''; };
  const types = [...new Set((QB.sheet ? QB.sheet.cols : []).map(c => c.v[2]).filter(Boolean))];
  main.innerHTML = `
    <div class="qb-sticky"><div class="qb-form-head">
      <div><div class="qb-form-title"><b>${keys.length}문항 선택</b></div>
        <div class="qb-muted qb-where">Shift+클릭: 범위 · Ctrl(⌘)+클릭: 하나씩 더하기·빼기 · 끌어서 순서 바꾸기</div></div>
      <div class="qb-form-actions"><button type="button" class="qb-btn" data-qb="multi-clear">선택 해제</button></div>
    </div></div>
    <div class="qb-multi-chips">${keys.map(k => `<span class="qb-chip">${qbEsc(label(k))}</span>`).join('')}</div>
    <div class="qb-multi-box">
      <div class="qb-multi-title">한꺼번에 입력 <span class="qb-muted">— 적은 칸만 바꿉니다. 비워 두면 그대로 둡니다. 다른 문항에서 가져오는 🔗 칸은 건너뜁니다.</span></div>
      <div class="qb-multi-grid">
        <label>난이도 <input type="number" id="qbMulti4" min="1" max="15" placeholder="${qbAttr(same(4) || '여러 값')}"></label>
        <label>유형 <input type="text" id="qbMulti2" list="qbMultiTypes" placeholder="${qbAttr(same(2) || '여러 값')}"></label>
        <label class="qb-multi-wide">출처 <input type="text" id="qbMulti1" list="qbSourceList" placeholder="${qbAttr(same(1) || '여러 값')}"></label>
      </div>
      <datalist id="qbMultiTypes">${types.map(t => `<option value="${qbAttr(t)}">`).join('')}</datalist>
      <div class="qb-multi-foot"><button type="button" class="qb-btn qb-btn-primary" data-qb="multi-apply">${keys.length}문항에 넣기</button>
        <span class="qb-muted">넣은 뒤 [모두 저장]을 눌러야 시트에 들어갑니다.</span></div>
    </div>
    ${saved.length ? `<div class="qb-multi-box">
      <div class="qb-multi-title">숨기기 <span class="qb-muted">— 출제 목록에서 빼거나 되살립니다. 학생 기록은 그대로입니다.</span></div>
      <div class="qb-multi-foot">
        <button type="button" class="qb-btn" data-qb="multi-hide" data-qb-busy${saved.length - nHidden ? '' : ' disabled'}>숨기기 (${saved.length - nHidden})</button>
        <button type="button" class="qb-btn" data-qb="multi-show" data-qb-busy${nHidden ? '' : ' disabled'}>되살리기 (${nHidden})</button>
      </div></div>` : ''}
    <div class="qb-multi-box qb-multi-tip">↕ 목록에서 고른 문항을 끌어다 놓으면 시트의 열 순서가 바뀝니다. 여러 개를 고른 채 끌면 함께 옮겨집니다.</div>`;
}
function qbMultiApply() {
  const keys = qbMultiKeys();
  const vals = {};
  [[4, 'qbMulti4'], [2, 'qbMulti2'], [1, 'qbMulti1']].forEach(([r, id]) => { const el = document.getElementById(id); const v = el ? el.value.trim() : ''; if (v) vals[r] = v; });
  if (!Object.keys(vals).length) { showToast('바꿀 칸(난이도·유형·출처)을 하나 이상 적어 주세요.', 'error'); return; }
  if (vals[4] && !(Number(vals[4]) >= 1 && Number(vals[4]) <= 15)) { showToast('난이도는 1~15로 적어 주세요.', 'error'); return; }
  let n = 0, skipped = 0;
  keys.forEach(k => {
    const w = qbWork(k);
    if (!w) return;
    let touched = false;
    Object.keys(vals).forEach(r => { if (w.f[r]) { skipped++; return; } w.v[r] = vals[r]; touched = true; });
    if (touched) n++;
  });
  qbRenderList(); qbRenderForm();
  showToast(`${n}문항에 넣었습니다.${skipped ? ' (🔗 연결 칸 ' + skipped + '개는 건너뜀)' : ''} [모두 저장]을 눌러야 시트에 들어갑니다.`, 'info');
}
function qbMultiHidden(hide) {
  const cols = qbMultiKeys().filter(k => !qbIsDraft(k)).map(Number).filter(c => {
    const x = QB.sheet.cols.find(y => y.col === c); return x && !!x.hidden !== hide;
  });
  if (!cols.length) return;
  const run = () => {
    let i = 0;
    const next = () => {
      if (i >= cols.length) {
        qbBusy(false); qbRenderList(); qbRenderForm(); qbAfterBankChange();
        showToast(`${cols.length}문항을 ${hide ? '숨겼습니다' : '되살렸습니다'}.`, 'info'); return Promise.resolve();
      }
      const c = cols[i++];
      qbBusy(true, `${hide ? '숨기는' : '되살리는'} 중... (${i}/${cols.length})`);
      return qbCall('qbSetHidden', [QB.sheet.name, c, !!hide]).then(res => { QB.sheet = res.sheet; delete QB.work[String(c)]; return next(); });
    };
    next().catch(err => { qbBusy(false); qbRenderList(); qbRenderForm(); showToast(qbEsc(err.message || err), 'error'); });
  };
  if (hide) showCustomConfirm(`${cols.length}문항을 숨길까요?<br>출제 목록에서 빠지고, 학생 풀이 기록·과제는 그대로 남습니다.`, run); else run();
}

/* ---------- 끌어서 순서 바꾸기 (시트 열 순서) ---------- */
// 마우스로 누른 채 6px 넘게 움직이면 끌기 시작 (브라우저 기본 끌어놓기 대신 직접 처리: 모든 브라우저에서 같게 동작)
function qbBindDrag(page) {
  let st = null;
  const clear = () => {
    page.querySelectorAll('.qb-item.drop-before, .qb-item.drop-after, .qb-item.dragging').forEach(x => x.classList.remove('drop-before', 'drop-after', 'dragging'));
    document.body.classList.remove('qb-dragging');
  };
  const itemAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('#qbList [data-qb-item]') : null; };
  page.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || QB.busy) return;
    const it = e.target.closest && e.target.closest('#qbList [data-qb-item]');
    if (!it || qbIsDraft(it.dataset.qbItem)) return;
    st = { key: it.dataset.qbItem, x: e.clientX, y: e.clientY, active: false, target: null };
  });
  window.addEventListener('pointermove', e => {
    if (!st) return;
    if (!st.active) {
      if (Math.abs(e.clientY - st.y) < 6 && Math.abs(e.clientX - st.x) < 6) return;
      st.active = true;
      st.keys = QB.multi.size > 1 && QB.multi.has(st.key) ? qbMultiKeys().filter(k => !qbIsDraft(k)) : [st.key];
      st.keys.forEach(k => { const el = page.querySelector(`#qbList [data-qb-item="${CSS.escape(k)}"]`); if (el) el.classList.add('dragging'); });
      document.body.classList.add('qb-dragging');
    }
    e.preventDefault();
    const list = document.getElementById('qbList');
    if (list) {   // 목록 위·아래 끝에 가면 저절로 스크롤
      const r = list.getBoundingClientRect();
      if (e.clientY < r.top + 28) list.scrollTop -= 14; else if (e.clientY > r.bottom - 28) list.scrollTop += 14;
    }
    const it = itemAt(e.clientX, e.clientY);
    page.querySelectorAll('.qb-item.drop-before, .qb-item.drop-after').forEach(x => { if (x !== it) x.classList.remove('drop-before', 'drop-after'); });
    st.target = null;
    if (it && !qbIsDraft(it.dataset.qbItem) && st.keys.indexOf(it.dataset.qbItem) === -1) {
      const b = it.getBoundingClientRect(), after = e.clientY > b.top + b.height / 2;
      it.classList.toggle('drop-after', after);
      it.classList.toggle('drop-before', !after);
      st.target = { key: it.dataset.qbItem, after: after };
    }
  }, { passive: false });
  window.addEventListener('pointerup', () => {
    if (!st) return;
    const s = st; st = null;
    if (!s.active) return;
    clear();
    QB.suppressClick = true;                 // 끌기를 마친 뒤 따라오는 클릭은 무시
    setTimeout(() => { QB.suppressClick = false; }, 0);
    if (s.target) qbReorder(s.keys, s.target.key, s.target.after);
  });
  window.addEventListener('pointercancel', () => { if (st) { st = null; clear(); } });
}
function qbReorder(keys, targetKey, after) {
  if (!QB.sheet || QB.busy) return;
  if (qbDirtyKeys().length) { showToast('저장하지 않은 변경이 있습니다. [모두 저장]을 누른 뒤 순서를 바꿔 주세요.', 'error'); return; }
  const cols = QB.sheet.cols.map(c => c.col);
  const moving = keys.map(Number).filter(c => cols.indexOf(c) !== -1).sort((a, b) => cols.indexOf(a) - cols.indexOf(b));
  const target = Number(targetKey);
  if (!moving.length || moving.indexOf(target) !== -1) return;
  const rest = cols.filter(c => moving.indexOf(c) === -1);
  let at = rest.indexOf(target) + (after ? 1 : 0);
  const order = rest.slice(0, at).concat(moving, rest.slice(at));
  if (order.every((c, i) => c === cols[i])) return;
  const label = c => { const x = QB.sheet.cols.find(y => y.col === c); return qbShortId(x && x.v[0]) || qbColLetter(c + 1) + '열'; };
  const first = order.findIndex((c, i) => c !== cols[i]);
  let last = order.length - 1; while (last > first && order[last] === cols[last]) last--;
  const shifted = last - first + 1;
  showCustomConfirm(`<b>${moving.length === 1 ? qbEsc(label(moving[0])) : moving.length + '문항'}</b>을(를) <b>${qbEsc(label(target))}</b> ${after ? '뒤로' : '앞으로'} 옮길까요?<br>` +
    `<span style="font-size:13px;color:#64748b;">시트의 열 순서가 바뀌어 자리가 바뀌는 ${shifted}문항의 QID(시트!열번호)가 바뀝니다.<br>그중 학생 과제·풀이 기록이 있는 문항이 있으면 옮기지 않습니다.</span>`, () => {
    qbBusy(true, '순서를 바꾸는 중...');
    qbCall('qbMoveColumns', [QB.sheet.name, order, QB.sheet.cols.map(c => c.v[0])]).then(sh => {
      QB.sheet = sh; QB.work = {};
      const newKey = c => String(order.indexOf(c) + 1);
      QB.multi = new Set(moving.map(newKey));
      QB.sel = newKey(moving[0]); QB.anchor = QB.sel;
      qbRenderList(); qbRenderForm();
      qbAfterBankChange();
      showToast(`${moving.length}문항을 옮겼습니다.`, 'info');
    }).catch(err => showCustomAlert('순서를 바꾸지 못했습니다.<br>' + String(err && err.message || err)))
      .finally(() => qbBusy(false));
  });
}

/* ---------- 새 문항 · 붙여넣기 초안 ---------- */
function qbNewDraft(v, opts) {
  opts = opts || {};
  const key = 'd' + (++QB.seq);
  const base = { v: (v || new Array(18).fill('')).slice(), f: new Array(18).fill('') };
  if (!base.v[0]) base.v[0] = qbSuggestId(opts.num);
  if (!base.v[1]) base.v[1] = qbDefaultSource(QB.sheet.name);
  const d = { key: key, base: base, num: opts.num || qbNumOf(base.v[0]), target: opts.target != null ? opts.target : null, link: opts.link || null, warnings: opts.warnings || [] };
  QB.drafts.push(d);
  QB.work[key] = { v: base.v.slice(), f: base.f.slice() };
  return d;
}
function qbAddQuestion() {
  if (!QB.sheet) { showToast('먼저 시험지(시트)를 고르세요.', 'error'); return; }
  // [새 시험지]로 만든 틀 칸(ID만 있고 출처·질문이 빈 칸)이 있으면 그 칸을 먼저 채웁니다.
  // 완전히 빈 열은 예전에 쓰다 지운 열일 수 있어(옛 풀이 기록이 그 열을 가리킴) 채우지 않고 끝에 새로 붙입니다.
  const slot = QB.sheet.cols.find(c => !c.hidden && c.v[0] && !c.v[1] && !c.f[1] && !c.v[5] && !QB.drafts.some(d => d.target === c.col) && !qbChangedRows(String(c.col)).length);
  if (slot) {
    const w = qbWork(String(slot.col));
    if (!w.v[1]) w.v[1] = qbDefaultSource(QB.sheet.name);
    if (!w.v[0]) w.v[0] = qbSuggestId();
    qbSelect(String(slot.col));
    showToast(`비어 있는 ${qbColLetter(slot.col + 1)}열(${qbShortId(slot.v[0]) || '틀'})을 채웁니다.`, 'info');
    return;
  }
  const d = qbNewDraft();
  qbSelect(d.key);
}

/* ---------- 저장 ---------- */
function qbBuildItem(key) {
  const w = QB.work[key];
  const cell = r => (w.f[r] ? { v: w.f[r], f: true } : { v: w.v[r], f: false });
  if (qbIsDraft(key)) {
    const d = QB.drafts.find(x => x.key === key);
    const cells = {};
    for (let r = 0; r < QB_NROWS; r++) if (w.f[r] || String(w.v[r] || '') !== '') cells[r] = cell(r);
    if (d.target != null) {
      // 비어 있던 틀 칸에 채우기: 원래 칸의 연결 수식은 비어 있는 항목에 한해 그대로 둡니다.
      const o = qbOrig(String(d.target));
      const out = {}, expect = {};
      Object.keys(cells).forEach(r => { if ((o.f[r] || o.v[r]) !== (cells[r].v)) { out[r] = cells[r]; expect[r] = o.f[r] || o.v[r]; } });
      return { col: d.target, cells: out, expect: expect, temp: key };
    }
    return { col: null, cells: cells, temp: key };
  }
  const o = qbOrig(key);
  const cells = {}, expect = {};
  qbChangedRows(key).forEach(r => { cells[r] = cell(r); expect[r] = o.f[r] || o.v[r]; });
  return { col: Number(key), cells: cells, expect: expect };
}
// 붙여넣기로 들어온 장문 묶음(42·44·45)은 첫 문항의 열이 정해진 뒤 연결 수식을 채웁니다.
function qbResolveLinks(keys) {
  const lastCol = QB.sheet.cols.length + 1;   // 0=A열이므로 다음 새 열 번호
  let n = 0;
  const colOf = {};
  keys.forEach(k => {
    if (qbIsDraft(k)) { const d = QB.drafts.find(x => x.key === k); colOf[k] = d.target != null ? d.target : lastCol + (n++); }
    else colOf[k] = Number(k);
  });
  keys.forEach(k => {
    if (!qbIsDraft(k)) return;
    const d = QB.drafts.find(x => x.key === k);
    if (!d.link) return;
    const headKey = (d.link.headKey && keys.includes(d.link.headKey) ? d.link.headKey : null) ||
      keys.find(x => qbIsDraft(x) && QB.drafts.find(y => y.key === x).num === d.link.head) ||
      Object.keys(colOf).find(x => !qbIsDraft(x) && qbNumOf((QB.work[x] || qbOrig(x)).v[0]) === d.link.head);
    let headCol = headKey != null ? colOf[headKey] : null;
    if (headCol == null) { const c = QB.sheet.cols.find(c => qbNumOf(c.v[0]) === d.link.head); if (c) headCol = c.col; }
    if (headCol == null) return;
    const letter = qbColLetter(headCol + 1);
    const w = QB.work[k];
    const slot = d.target != null ? qbOrig(String(d.target)) : null;
    // 연계(4행)는 첫 문항의 ID(1행)를, 지문·해설은 같은 행을 가리킵니다. (기존 시트: =Y1, =Y7, =Y17)
    d.link.rows.forEach(r => { if (!String(w.v[r] || '').trim() && !(slot && slot.f[r])) { w.f[r] = '=' + letter + (r === 3 ? 1 : r + 1); } });
  });
}
// 서버는 한 번에 200문항까지 받으므로, 많으면 50문항씩 나눠 차례로 저장합니다.
const QB_SAVE_CHUNK = 50;
function qbSave(keys, opt) {
  opt = opt || {};
  if (!QB.sheet || QB.busy) return Promise.resolve(false);
  keys = keys.filter(k => qbIsDirty(k));
  if (!keys.length) return Promise.resolve(true);
  if (!opt.part && keys.length > QB_SAVE_CHUNK) {
    qbResolveLinks(keys);           // 장문 연결은 전체 순서로 한 번에 계산 (나눠 저장해도 열 순서는 같음)
    const chunks = [];
    for (let i = 0; i < keys.length; i += QB_SAVE_CHUNK) chunks.push(keys.slice(i, i + QB_SAVE_CHUNK));
    return chunks.reduce((p, ch, i) => p.then(ok => ok === false ? false : qbSave(ch, { part: (i + 1) + '/' + chunks.length })), Promise.resolve(true))
      .then(ok => { if (ok !== false) showToast(`${keys.length}문항을 모두 저장했습니다. 과제출제 목록에도 바로 반영됩니다.`, 'info'); return ok; });
  }
  if (!opt.part) qbResolveLinks(keys);
  const items = keys.map(qbBuildItem).filter(it => it.col == null || Object.keys(it.cells).length);
  if (!items.length) { keys.forEach(k => { if (qbIsDraft(k)) qbDropDraft(k, true); }); qbRenderList(); qbRenderForm(); return Promise.resolve(true); }
  const name = QB.sheet.name;
  const selWasDraft = qbIsDraft(QB.sel) ? QB.sel : null;
  qbBusy(true, `${items.length}문항 저장 중...` + (opt.part ? ` (${opt.part})` : ''));
  return qbCall('qbWriteQuestions', [name, items]).then(res => {
    if (!res || res.ok === false) {
      const c = (res && res.conflicts) || [];
      if (res && res.sheet) QB.sheet = res.sheet;
      showCustomAlert('저장하지 못했습니다. 그사이 시트에서 다른 사람이 고친 칸이 있습니다.<br>' +
        c.slice(0, 5).map(x => `• ${qbColLetter(x.col + 1)}열 ${QB_FIELDS[x.row].label}`).join('<br>') +
        '<br><br>지금 화면의 내 변경은 그대로 남아 있습니다. 시트를 다시 열어 비교한 뒤 저장해 주세요.');
      qbRenderList(); qbRenderForm();
      return false;
    }
    QB.sheet = res.sheet;
    const savedDrafts = {};
    (res.saved || []).forEach(s => { if (s.temp) savedDrafts[s.temp] = s.col; });
    keys.forEach(k => {
      if (qbIsDraft(k) && savedDrafts[k] != null) {
        const d = QB.drafts.find(x => x.key === k), w = QB.work[k];
        const live = d && w ? qbChkLive(d.warnings, w) : [];
        if (live.length) qbChkSet(name, String(w.v[0] || ''), live);
      }
      if (qbIsDraft(k)) { QB.drafts = QB.drafts.filter(d => d.key !== k); delete QB.work[k]; }
      else delete QB.work[k];
    });
    // 저장 안 한 다른 문항의 작업본은 남겨 둡니다.
    if (selWasDraft && savedDrafts[selWasDraft] != null) QB.sel = String(savedDrafts[selWasDraft]);
    else if (selWasDraft) { const d = QB.drafts.find(x => x.key === selWasDraft); if (!d) QB.sel = null; }
    const sh = QB.sheets.find(s => s.name === name);
    if (sh) sh.count = res.sheet.cols.filter(c => c.v[1]).length;
    qbRenderSheetSelect(name);
    qbRenderList(); qbRenderForm();
    if (!opt.part) showToast(`${items.length}문항을 저장했습니다. 과제출제 목록에도 바로 반영됩니다.`, 'info');
    qbAfterBankChange();
    return true;
  }).catch(err => { showCustomAlert('저장 실패: ' + qbEsc(err.message || err) + '<br>화면의 변경은 그대로 남아 있습니다.' + (opt.part ? '<br>(' + opt.part + ' 묶음에서 멈춤 — 앞 묶음은 저장되었습니다. [모두 저장]을 다시 누르면 나머지를 저장합니다.)' : '')); return false; })
    .finally(() => { qbBusy(false); qbUpdateDirty(); const b = document.querySelector('#qbMain [data-qb="save-one"]'); if (b) b.disabled = !(QB.sel != null && qbIsDirty(QB.sel)); });
}
function qbDropDraft(key, silent) {
  QB.drafts = QB.drafts.filter(d => d.key !== key);
  delete QB.work[key];
  if (QB.sel === key) QB.sel = null;
  if (!silent) { qbRenderList(); qbRenderForm(); }
}
function qbSetHidden(hide) {
  const key = QB.sel;
  if (key == null || qbIsDraft(key)) return;
  const col = Number(key);
  const run = () => {
    qbBusy(true, hide ? '숨기는 중...' : '되살리는 중...');
    qbCall('qbSetHidden', [QB.sheet.name, col, !!hide]).then(res => {
      QB.sheet = res.sheet;
      delete QB.work[key];
      qbRenderList(); qbRenderForm();
      qbAfterBankChange();
      showToast(hide ? '숨겼습니다. 출제 목록에서 빠지고, 기존 풀이 기록은 그대로입니다.' : '되살렸습니다.', 'info');
    }).catch(err => showToast(qbEsc(err.message || err), 'error')).finally(() => qbBusy(false));
  };
  if (hide) showCustomConfirm('이 문항을 숨길까요?<br>출제 목록에서 빠지고, 학생 풀이 기록·과제는 그대로 남습니다.<br>언제든 [되살리기]로 돌릴 수 있습니다.', run);
  else run();
}

// 문제은행이 바뀌면 과제출제 화면의 문항 목록·필터 기억을 버려, 다음에 열 때 새로 받게 합니다.
function qbAfterBankChange() {
  try { if (typeof invalidateQuestionMeta === 'function') invalidateQuestionMeta(); } catch (e) {}
  try { if (typeof swrInvalidate === 'function') swrInvalidate('sourceFilters', 'global'); } catch (e) {}
}

/* ---------- 새 시험지 ---------- */
function qbOpenModal(html) {
  const m = document.getElementById('qbModal');
  m.querySelector('.qb-modal-box').innerHTML = html;
  m.hidden = false;
}
function qbCloseModal() { const m = document.getElementById('qbModal'); if (m) m.hidden = true; }
function qbNewSheetDialog() {
  const base = QB.sheet ? QB.sheet.name : '';
  qbOpenModal(`
    <div class="qb-modal-head"><b>새 시험지(시트) 만들기</b><button type="button" class="qb-x" data-qb="close-modal" aria-label="닫기">×</button></div>
    <div class="qb-modal-body">
      <label class="qb-check"><input type="checkbox" id="qbNsStage"> <b>📦 분류 시트</b> <span class="qb-muted">— 출처가 섞인 문제(학교 내신 기출 등)를 먼저 모아 두고, 나중에 알맞은 시험 시트로 옮깁니다. 출제 목록에는 나오지 않습니다.</span></label>
      <label class="qb-label qb-mt" for="qbNsName">시트 이름</label>
      <input type="text" id="qbNsName" placeholder="예: h1_26_09, h1_26_09기출, h2_26_E2YBM(P)_3변형" value="">
      <div class="qb-muted">규칙: 학년(h1~h3, m1~m3)_연도2자리_월 (+기출/변형).</div>
      <label class="qb-label qb-mt" for="qbNsSrc">문제 출처 <span class="qb-muted">(시트 이름으로 자동으로 채워지며, 직접 고칠 수 있습니다)</span></label>
      <div class="qb-ns-src">
        <input type="text" id="qbNsSrc" placeholder="예: 고3 2024 수능">
      </div>
      <label class="qb-check qb-mt"><input type="checkbox" id="qbNsFrame"> 번호 틀 미리 만들기</label>
      <div class="qb-ns-frame">
        <input type="number" id="qbNsFrom" value="18" min="1" max="99"> ~ <input type="number" id="qbNsTo" value="45" min="1" max="99"> 번
        <label class="qb-check"><input type="checkbox" id="qbNsTypes" checked> 모의고사 기본 유형 넣기</label>
        <label class="qb-check"><input type="checkbox" id="qbNsLink" checked> 장문(41-42, 43-45) 지문 연결</label>
      </div>
      <div class="qb-muted">틀 칸에는 ID·유형만 들어가고 출처는 비어 있어, 내용을 채워 저장하기 전까지 학생 출제 목록에 나오지 않습니다.</div>
    </div>
    <div class="qb-modal-foot"><button type="button" class="qb-btn qb-btn-primary" data-qb="create-sheet" data-qb-busy>만들기</button>
      <button type="button" class="qb-btn" data-qb="close-modal">취소</button></div>`);
  const nameEl = document.getElementById('qbNsName'), srcEl = document.getElementById('qbNsSrc');
  const upd = () => { if (srcEl.dataset.touched !== '1') srcEl.value = qbAutoSourceFromName(nameEl.value.trim()); };
  nameEl.addEventListener('input', upd);
  srcEl.addEventListener('input', () => { srcEl.dataset.touched = srcEl.value.trim() ? '1' : ''; if (!srcEl.value.trim()) upd(); });
  if (base) { const m = base.match(/^([hm][1-3])_/); if (m) nameEl.value = m[1] + '_'; }
  const stageEl = document.getElementById('qbNsStage');
  stageEl.addEventListener('change', () => {
    if (stageEl.checked) { nameEl.placeholder = '예: 2026고2_2학기중간 → 분류_2026고2_2학기중간'; if (/^[hm][1-3]_$/.test(nameEl.value)) nameEl.value = ''; srcEl.value = ''; srcEl.dataset.touched = '1'; }
    else nameEl.placeholder = '예: h1_26_09, h1_26_09기출, h2_26_E2YBM(P)_3변형';
  });
  nameEl.focus();
}
function qbCreateSheet() {
  let name = document.getElementById('qbNsName').value.trim();
  const stageBox = document.getElementById('qbNsStage');
  if (stageBox && stageBox.checked && !qbIsStaging(name)) name = '분류_' + name.replace(/^_+/, '');
  if (!/^[0-9A-Za-z가-힣_()\-]{3,60}$/.test(name)) { showToast('시트 이름을 확인하세요 (영문·숫자·한글·_ ( ) -).', 'error'); return; }
  if (QB.sheets.some(s => s.name === name)) { showToast('같은 이름의 시트가 이미 있습니다.', 'error'); return; }
  const frame = document.getElementById('qbNsFrame').checked;
  const from = Number(document.getElementById('qbNsFrom').value), to = Number(document.getElementById('qbNsTo').value);
  if (frame && !(from > 0 && to >= from && to - from < 100)) { showToast('번호 범위를 확인하세요.', 'error'); return; }
  const types = {};
  if (frame && document.getElementById('qbNsTypes').checked) for (let n = from; n <= to; n++) if (QB_STD_TYPES[n]) types[n] = QB_STD_TYPES[n];
  const opts = frame ? { from: from, to: to, types: types, linkLong: document.getElementById('qbNsLink').checked } : {};
  const src = document.getElementById('qbNsSrc').value.trim();
  const go = () => {
    // 창은 바로 닫고, 위쪽 '처리 중' 표시로 진행을 보여 줍니다. (실패하면 알림 → [＋ 새 시험지]로 다시)
    qbCloseModal();
    qbBusy(true, '시트를 만드는 중...');
    showToast(`'${qbEsc(name)}' 시트를 만드는 중입니다...`, 'info');
    qbCall('qbCreateSheet', [name, opts]).then(res => {
      QB.sheets.push({ name: name, count: 0 });
      qbSetSrcOverride(name, src && src !== qbAutoSourceFromName(name) ? src : '');
      QB.work = {}; QB.drafts = []; QB.sel = null;
      QB.sheet = res.sheet;
      qbRenderSheetSelect(name); qbRenderList(); qbRenderForm();
      showToast(`'${qbEsc(name)}' 시트를 만들었습니다. 문항을 골라 채우거나 [📥 가져오기]로 한 번에 넣으세요.`, 'info');
    }).catch(err => showToast('시트를 만들지 못했습니다: ' + qbEsc(err.message || err), 'error')).finally(() => qbBusy(false));
  };
  if (qbDirtyKeys().length) showCustomConfirm('지금 시트에 저장하지 않은 변경이 있습니다.<br>새 시트를 열면 <b>변경이 사라집니다.</b> 계속할까요?', go);
  else go();
}

/* ---------- 붙여넣기 ---------- */
/* ---------- 가져오기 (문제 · 정답·해설 · 난이도) ---------- */
const QB_IMP_TABS = [['q', '📄 문제'], ['key', '✅ 정답·해설'], ['diff', '📊 난이도']];
function qbImportDialog(tab) {
  if (!QB.sheet) { showToast('먼저 가져올 시험지(시트)를 고르거나 새로 만드세요.', 'error'); return; }
  QB_KEY = null; QB_PASTE_RESULT = []; QB_EBS = null;
  qbOpenModal(`
    <div class="qb-modal-head"><b>가져오기 → ${qbEsc(QB.sheet.name)}</b><button type="button" class="qb-x" data-qb="close-modal" aria-label="닫기">×</button></div>
    <div class="qb-imp-tabs" role="tablist">${QB_IMP_TABS.map(([k, t]) => `<button type="button" class="qb-seg-btn" role="tab" data-qb="imp-tab" data-tab="${k}">${t}</button>`).join('')}</div>
    <div class="qb-imp-pane" data-pane="q">${qbPastePaneHtml()}</div>
    <div class="qb-imp-pane" data-pane="key" hidden>${qbKeyPaneHtml()}</div>
    <div class="qb-imp-pane" data-pane="diff" hidden>${qbBulkPaneHtml(4)}</div>`);
  qbImportTab(tab || 'q');
}
function qbImportTab(tab) {
  const box = document.querySelector('#qbModal .qb-modal-box');
  if (!box) return;
  box.dataset.tab = tab;
  box.querySelectorAll('[data-qb="imp-tab"]').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  box.querySelectorAll('.qb-imp-pane').forEach(p => { p.hidden = p.dataset.pane !== tab; });
  const f = tab === 'q' ? document.getElementById('qbPasteText') : tab === 'diff' ? box.querySelector('[data-bulk="4"] textarea') : null;
  if (f) f.focus();
}
function qbPastePaneHtml() {
  return `
    <div class="qb-modal-body qb-paste">
      <div class="qb-paste-in">
        <div class="qb-pdf-row">
          <button type="button" class="qb-btn qb-btn-primary" data-qb="pdf-pick">📄 문제 PDF·한글 고르기</button>
          <input type="file" id="qbPdfFile" accept="application/pdf,.pdf,.hwp" multiple hidden>
          <span class="qb-muted">기울임·밑줄·빈칸·각주·문단까지 살려서 읽습니다 (복사보다 정확). <b>파일을 이 창에 끌어다 놓아도 됩니다.</b><br>학교 기출 한글(HWP) 시험지는 여러 개를 한꺼번에 고를 수 있습니다 (정답은 미주에서 읽음).</span>
        </div>
        <div id="qbPdfStatus" class="qb-muted"></div>
        <label class="qb-label" for="qbPasteText">시험지 내용 (PDF 파일이 없으면 한글·PDF에서 복사해 넣기)</label>
        <textarea id="qbPasteText" rows="16" spellcheck="false" placeholder="18. 다음 글의 목적으로 가장 적절한 것은?\nDear Ms. Spadler,\n…\n① 새로 출시한 제품을 홍보하려고\n② …\n\n[41~42] 다음 글을 읽고, 물음에 답하시오.\n…"></textarea>
        <label class="qb-check"><input type="checkbox" id="qbPasteJoin" checked> PDF처럼 줄이 중간에 끊겨 있으면 문단으로 이어 붙이기</label>
        <label class="qb-check"><input type="checkbox" id="qbPasteSkipListen" checked> 듣기 문항(1~17번) 빼기</label>
        <div class="qb-muted">번호(18. 19. …)와 ①~⑤를 기준으로 나눕니다. 정답은 [✅ 정답·해설] 탭에서 해설지로 넣으세요.</div>
      </div>
      <div class="qb-paste-out" id="qbPasteOut"><div class="qb-empty">[분석하기]를 누르면 나눈 결과가 여기에 보입니다.</div></div>
    </div>
    <div class="qb-modal-foot"><button type="button" class="qb-btn" data-qb="paste-parse">분석하기</button>
      <button type="button" class="qb-btn qb-btn-primary" data-qb="paste-import" disabled>편집기로 가져오기</button>
      <button type="button" class="qb-btn" data-qb="close-modal">닫기</button></div>`;
}
let QB_PASTE_RESULT = [];
function qbPasteParse() {
  const text = document.getElementById('qbPasteText').value;
  const out = document.getElementById('qbPasteOut');
  QB_EBS = null;
  if (qbIsEbsText(text)) { QB_EBS = qbParseEbs(text); QB_EBS.prefix = qbEbsPrefixGuess(text); qbEbsRender(); return; }
  if (qbIsSchoolExam(text)) {
    // 학교 시험지(문항마다 [25년 9월 39번]·[1과] 같은 출처 꼬리표 + 끝에 정답표)
    const prep = qbPrepSchoolExam(text);
    QB_PASTE_RESULT = qbParsePaste(prep.text, '', { noAnswers: false, joinPdf: false, minNum: 0 });
    QB_PASTE_RESULT.forEach(r => { r.tag = prep.tags[r.num] || ''; (prep.notes[r.num] || []).forEach(w => r.warnings.push(w)); });
  } else
  QB_PASTE_RESULT = qbParsePaste(text, '', { noAnswers: true, joinPdf: document.getElementById('qbPasteJoin').checked, minNum: document.getElementById('qbPasteSkipListen').checked ? 18 : 0 });
  qbPasteShowResult();
}
function qbPasteShowResult() {
  const out = document.getElementById('qbPasteOut');
  const btn = document.querySelector('#qbModal [data-qb="paste-import"]');
  if (!out || !btn) return;
  if (!QB_PASTE_RESULT.length) {
    out.innerHTML = '<div class="qb-warn">문항을 찾지 못했습니다. 각 문항이 "18. 다음 글의 …" 처럼 줄 맨 앞의 번호와 한글 질문으로 시작하는지 확인해 주세요.</div>';
    btn.disabled = true; return;
  }
  const slots = qbSlotsByNum();
  const tagged = QB_PASTE_RESULT.some(r => r.tag);
  const stageNote = tagged ? (qbIsStaging(QB.sheet && QB.sheet.name) ? '<div class="qb-muted">문항마다 붙은 출처 꼬리표를 출처 칸에 넣습니다. 저장한 뒤 [📦 시험 시트로 옮기기]로 나눠 옮기세요.</div>'
    : '<div class="qb-warn">출처가 섞인 시험지입니다. [＋ 새 시험지]에서 <b>📦 분류 시트</b>를 만들어 그곳으로 가져오면, 저장 뒤 문항마다 알맞은 시험 시트로 옮길 수 있습니다.</div>') : '';
  out.innerHTML = `<div class="qb-paste-sum">${QB_PASTE_RESULT.length}문항을 찾았습니다. 가져올 문항을 고르세요.</div>` + stageNote +
    QB_PASTE_RESULT.map((r, i) => {
      const nOpt = r.v.slice(10, 15).filter(Boolean).length;
      const nBox = r.v.slice(6, 10).filter(Boolean).length;
      const dest = !r.noSlot && slots[r.num] != null ? `${qbColLetter(slots[r.num] + 1)}열 빈 칸에 채움` : '새 열로 추가';
      return `<label class="qb-pr${r.warnings.length ? ' has-warn' : ''}"><input type="checkbox" data-pi="${i}" checked>
        <span class="qb-pr-main"><b>${qbEsc(r.label || r.num + '번')}</b> <span class="qb-item-type">${qbEsc(r.type || '유형?')}</span>${r.tag ? ` <span class="qb-chip qb-chip-tag">${qbEsc(r.tag)}</span>` : ''}${r.v[15] ? ` <span class="qb-muted">정답 ${'①②③④⑤'[Number(r.v[15]) - 1] || qbEsc(r.v[15])}</span>` : ''} <span class="qb-muted">${dest}</span><br>
        <span class="qb-pr-stem">${qbEsc(r.v[5])}</span><br>
        <span class="qb-muted">지문 ${nBox}칸 · 선택지 ${nOpt}개${r.link ? ' · 🔗 ' + qbEsc((QB_PASTE_RESULT.find(x => x.num === r.link.head) || {}).label || r.link.head + '번') + ' 지문 연결' : ''}${r.v[17] ? ' · ' + qbEsc(r.v[17]) : ''}</span>
        ${r.warnings.length ? '<span class="qb-pr-warn">' + r.warnings.map(qbEsc).join('<br>') + '</span>' : ''}</span></label>`;
    }).join('');
  btn.disabled = false;
  btn.textContent = `편집기로 가져오기 (${QB_PASTE_RESULT.length}문항)`;
}
// 아직 비어 있는 틀 칸(출처 없음)을 ID 끝 번호로 찾습니다. {번호: 열}
function qbSlotsByNum() {
  const out = {};
  if (!QB.sheet) return out;
  QB.sheet.cols.forEach(c => {
    if (c.hidden || !c.v[0] || c.v[1] || c.f[1] || c.v[5] || qbChangedRows(String(c.col)).length) return;
    if (QB.drafts.some(d => d.target === c.col)) return;
    const n = qbNumOf(c.v[0]);
    if (n && out[n] == null) out[n] = c.col;
  });
  return out;
}
function qbPasteImport() {
  const picks = [...document.querySelectorAll('#qbPasteOut input[data-pi]:checked')].map(x => QB_PASTE_RESULT[Number(x.dataset.pi)]);
  if (!picks.length) { showToast('가져올 문항을 고르세요.', 'error'); return; }
  const slots = qbSlotsByNum();
  let first = null;
  const staging = qbIsStaging(QB.sheet && QB.sheet.name);
  const keyOfNum = {}, made = [];
  picks.forEach(r => {
    const target = !r.noSlot && slots[r.num] != null ? slots[r.num] : null;
    const v = r.v.slice();
    if (staging && r.tag) v[1] = r.tag;          // 분류 시트: 출처 칸에 원래 꼬리표(예: 25년 9월 39번)
    let d;
    if (target != null) {
      const o = qbOrig(String(target));
      // 틀 칸의 ID·유형은 살리고 분석 결과가 있는 칸만 채웁니다.
      for (let k = 0; k < QB_NROWS; k++) if (!v[k] && o.v[k] && !o.f[k]) v[k] = o.v[k];
      if (o.v[2] && r.type !== o.v[2] && !/장문/.test(o.v[2])) r.warnings = r.warnings.concat(['틀의 유형은 "' + o.v[2] + '", 분석 결과는 "' + r.type + '"입니다. 확인해 주세요.']);
      d = qbNewDraft(v, { num: r.num, target: target, link: r.link, warnings: r.warnings });
      // 틀 칸에 이미 있는 연결 수식은 그대로 둡니다.
      o.f.forEach((f, k) => { if (f && !v[k]) QB.work[d.key].f[k] = f; });
      QB.work[d.key].v[0] = QB.work[d.key].v[0] || o.v[0];
    } else {
      v[0] = '';
      d = qbNewDraft(v, { num: r.num, link: r.link, warnings: r.warnings });
    }
    if (!first) first = d.key;
    keyOfNum[r.num] = d.key;
    made.push(d);
  });
  // 한글 시험지: 번호가 파일을 이어 붙인 임시 번호라서, 묶음 첫 문항을 번호 대신 작업본으로 직접 가리킵니다.
  made.forEach(d => { if (d.link && keyOfNum[d.link.head]) d.link = Object.assign({}, d.link, { headKey: keyOfNum[d.link.head] }); });
  qbCloseModal();
  qbSelect(first);
  showToast(`${picks.length}문항을 가져왔습니다. 하나씩 확인한 뒤 [모두 저장]을 누르세요.`, 'info');
}

/* ---------- AI 난이도 판정 (Gemini) ----------
 * 기준은 gemini_difficulty.py와 같습니다: 유형별 프롬프트(유형별 (정밀용) 33개) · 20문항씩 · 쉬운 유형 2회 평균 ·
 * 학년별 어려운 유형 보정(OFFSET) · 고3 대의 유형 최저 레벨(FLOOR3).
 * API 키·모델·프롬프트는 이 컴퓨터의 브라우저(localStorage)에만 저장합니다. 사이트 파일(공개 저장소)이나 서버에는 올리지 않습니다.
 * 결과는 표의 난이도 칸에 '수정됨'으로 넣기만 하고, [모두 저장]을 눌러야 시트에 들어갑니다.
 */
const QB_AI = {
  API: 'https://generativelanguage.googleapis.com/v1beta',
  HARD: new Set(['빈칸', '삽입', '순서', '어법', '어휘', '요약', '함축의미', '흐름', '영영풀이', '장문(41-42)']),
  OFFSET: { 1: 1, 2: 1, 3: 2 },          // Gemini 3.5 보정값 (2026-12-08, 25년 원문 시트 기준)
  FLOOR3: { '주장': 6, '요지': 6, '주제': 7, '제목': 7 },
  EASY_RUNS: 2, BATCH: 20,
  GROUP_FILE: {
    '빈칸': '빈칸', '삽입': '삽입', '순서': '순서', '어법': '어법', '어휘': '어휘', '요약': '요약', '함축의미': '함축의미', '흐름': '흐름',
    '대의': '대의(제목·주제·요지·주장)', '기타': '기타(목적·심경·도표·실용문·일치)', '서사': '서사(장문 43-45·지칭)'
  },
  EASY: new Set(['기타', '서사']),
  pending: {},   // 다른 시트에 있는 동안 끝난 판정: { 시트이름: { st, err, done, total } } → 그 시트를 열면 넣음
  OUT_SPEC: '\n# 출력 형식 (반드시 지킬 것)\n판정 과정은 속으로만 하고, JSON 배열 하나만 출력하십시오.\n[{"n": 1, "level": 8}, {"n": 2, "level": 11}, ...]\n- n 은 문항 번호, level 은 1~15 정수입니다.\n- 입력한 모든 문항이 정확히 한 번씩 들어가야 합니다.\n',
  run: null
};
function qbAiGet(k, d) { try { return localStorage.getItem('k2_ai_' + k) || d || ''; } catch (e) { return d || ''; } }
function qbAiSet(k, v) { try { if (v) localStorage.setItem('k2_ai_' + k, v); else localStorage.removeItem('k2_ai_' + k); } catch (e) { showToast('브라우저에 저장하지 못했습니다: ' + e.message, 'error'); } }
function qbAiPrompts() { try { return JSON.parse(qbAiGet('prompts', '{}')) || {}; } catch (e) { return {}; } }
function qbAiGroupOf(type, q) {
  const t = String(type || '').trim();
  if (t === '장문(41-42)') return /제목/.test(q || '') ? '대의' : '어휘';
  if (['제목', '주제', '요지', '주장'].includes(t)) return '대의';
  if (['목적', '심경, 분위기', '도표', '실용문', '설명문', '불일치', '일치', '안내문'].includes(t)) return '기타';
  if (t === '장문(43-45)' || t === '지칭') return '서사';
  if (t === '영영풀이') return '어휘';
  return t;
}
// 문항 → { key, grade(1~3), type, group, text } 또는 { key, skip: 이유 }
function qbAiItem(k) {
  const w = qbTableWork(k);
  if (!w) return { key: k, skip: '문항 없음' };
  if (w.f[4]) return { key: k, skip: '난이도 칸이 연결(🔗) 칸' };
  const type = String(w.v[2] || '').trim();
  if (!type || /서술형/.test(type)) return { key: k, skip: '서술형·유형 없음' };
  const box = [6, 7, 8, 9].map(r => String(w.v[r] || '').trim()).filter(Boolean);
  const q = String(w.v[5] || '').trim(), ans = String(w.v[15] || '').trim();
  if (!(q || box.length) || !ans) return { key: k, skip: '질문·지문 또는 정답 없음' };
  const gm = (QB.sheet && QB.sheet.name.match(/^h([1-3])_/)) || (qbExamParts(w.v[17]).grade.match(/^h([1-3])$/));
  if (!gm) return { key: k, skip: '고1~고3 문항이 아님(학년을 못 찾음)' };
  const group = qbAiGroupOf(type, q);
  if (!QB_AI.GROUP_FILE[group]) return { key: k, skip: `프롬프트 없는 유형(${type})` };
  const circ = { 1: '①', 2: '②', 3: '③', 4: '④', 5: '⑤' };
  const opts = [10, 11, 12, 13, 14].map((r, i) => String(w.v[r] || '').trim() ? `${circ[i + 1]} ${String(w.v[r]).trim()}` : '').filter(Boolean);
  return { key: k, id: String(w.v[0] || '').trim(), grade: Number(gm[1]), type: type, group: group, old: String(w.v[4] || ''),
    body: [q].concat(box, opts).join('\n'), ans: circ[ans] || ans };
}
function qbAiPromptFor(grade, group) {
  const name = `고${grade}_${QB_AI.GROUP_FILE[group]}.txt`;
  const s = qbAiPrompts()[name];
  if (!s) throw new Error(`프롬프트 파일이 없습니다: ${name} — ⚙ AI 설정에서 '유형별 (정밀용)' 폴더를 다시 골라 주세요.`);
  return s.split('\n# 입력 형식')[0] + QB_AI.OUT_SPEC;
}
function qbAiSettingsDialog(then) {
  const pr = qbAiPrompts(), n = Object.keys(pr).length;
  const byG = [1, 2, 3].map(g => Object.keys(pr).filter(x => x.indexOf('고' + g + '_') === 0).length);
  qbOpenModal(`
    <div class="qb-modal-head"><b>⚙ AI 난이도 설정 (이 컴퓨터에만 저장)</b><button type="button" class="qb-x" data-qb="close-modal" aria-label="닫기">×</button></div>
    <div class="qb-modal-body qb-ai-set">
      <div class="qb-muted">API 키·프롬프트는 이 브라우저에만 저장되고 사이트·서버에는 올라가지 않습니다. 다른 컴퓨터에서는 다시 넣어야 합니다.</div>
      <label for="qbAiKey">Gemini API 키</label>
      <input type="password" id="qbAiKey" value="${qbAttr(qbAiGet('key'))}" autocomplete="off" spellcheck="false" placeholder="AI Studio에서 받은 키">
      <label for="qbAiModel">모델 <button type="button" class="qb-btn qb-btn-sm" data-qb="ai-models">목록 불러오기</button></label>
      <input type="text" id="qbAiModel" value="${qbAttr(qbAiGet('model'))}" list="qbAiModels" spellcheck="false" placeholder="예: gemini-3.5-flash (보정값을 정한 모델과 같게)">
      <datalist id="qbAiModels"></datalist>
      <label for="qbAiRpm">분당 요청 수</label>
      <input type="text" id="qbAiRpm" value="${qbAttr(qbAiGet('rpm', '5'))}" style="width:80px" inputmode="numeric"> <span class="qb-muted">무료 키는 5, 유료 키는 더 올려도 됩니다.</span>
      <label for="qbAiDir">프롬프트 폴더 ('난이도 판정 프롬프트' 안의 '유형별 (정밀용)')</label>
      <input type="file" id="qbAiDir" webkitdirectory multiple>
      <div class="qb-muted" id="qbAiDirInfo">${n ? `저장됨: ${n}개 (고1 ${byG[0]} · 고2 ${byG[1]} · 고3 ${byG[2]})` : '아직 없음'}</div>
    </div>
    <div class="qb-modal-foot"><button type="button" class="qb-btn" data-qb="ai-clear">이 컴퓨터에서 모두 지우기</button><button type="button" class="qb-btn qb-btn-primary" data-qb="ai-save">저장</button>
      <button type="button" class="qb-btn" data-qb="close-modal">취소</button></div>`);
  QB_AI.afterSet = then || null;
  QB_AI.pendingPrompts = null;
}
function qbAiReadDir(files) {
  const list = [...(files || [])].filter(f => /^고[1-3]_.+\.txt$/.test(f.name));
  const info = document.getElementById('qbAiDirInfo');
  if (!list.length) { if (info) info.textContent = '⚠ "고1_빈칸.txt" 같은 파일이 없습니다. "유형별 (정밀용)" 폴더를 골라 주세요.'; return; }
  Promise.all(list.map(f => f.text().then(t => [f.name, t]))).then(pairs => {
    QB_AI.pendingPrompts = Object.fromEntries(pairs);
    if (info) info.textContent = `읽음: ${pairs.length}개 — [저장]을 누르면 저장합니다.`;
  });
}
function qbAiSaveSettings() {
  qbAiSet('key', document.getElementById('qbAiKey').value.replace(/\s+/g, ''));
  qbAiSet('model', document.getElementById('qbAiModel').value.trim().replace(/^models\//, ''));
  const rpm = Number(document.getElementById('qbAiRpm').value);
  qbAiSet('rpm', rpm > 0 && rpm <= 1000 ? String(rpm) : '5');
  if (QB_AI.pendingPrompts) qbAiSet('prompts', JSON.stringify(QB_AI.pendingPrompts));
  const then = QB_AI.afterSet;
  qbCloseModal();
  showToast('AI 설정을 이 컴퓨터에 저장했습니다.', 'info');
  if (then) then();
}
function qbAiClear() {
  showCustomConfirm('이 컴퓨터에 저장한 API 키·모델·프롬프트를 모두 지울까요?', () => { ['key', 'model', 'rpm', 'prompts'].forEach(k => qbAiSet(k, '')); qbCloseModal(); showToast('지웠습니다.', 'info'); });
}
function qbAiFetch(path, body, signal) {
  return fetch(QB_AI.API + path, {
    method: body ? 'POST' : 'GET', signal: signal,
    headers: Object.assign({ 'x-goog-api-key': qbAiGet('key') }, body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
}
function qbAiLoadModels() {
  const key = document.getElementById('qbAiKey').value.replace(/\s+/g, '');
  if (!key) { showToast('API 키를 먼저 넣어 주세요.', 'error'); return; }
  qbAiSet('key', key);
  qbAiFetch('/models?pageSize=200').then(r => r.json().then(d => ({ ok: r.ok, d }))).then(({ ok, d }) => {
    if (!ok) throw new Error((d.error && d.error.message) || 'API 오류');
    const ms = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
    document.getElementById('qbAiModels').innerHTML = ms.map(m => `<option value="${qbAttr(m)}">`).join('');
    showToast(`모델 ${ms.length}개 — 모델 칸을 눌러 고르세요.`, 'info');
  }).catch(e => showToast('모델 목록을 못 불러왔습니다: ' + e.message, 'error'));
}
// 한 묶음 보내기 → { 번호: 레벨 }. 한도·지연은 기다렸다 다시 보내고, 하루 한도·키 오류는 멈춥니다.
async function qbAiCall(system, user, st) {
  const body = { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } };
  const gap = 60000 / (Number(qbAiGet('rpm', '5')) || 5);
  const sleep = ms => qbAiSleep(ms, st);
  for (let attempt = 0; attempt < 8; attempt++) {
    if (st.stop) throw new Error('STOP');
    const wait = gap - (Date.now() - (st.last || 0));
    if (wait > 0) await sleep(wait);
    if (st.stop) throw new Error('STOP');
    st.last = Date.now();
    const ctl = new AbortController(); st.ctl = ctl;
    const timer = setTimeout(() => ctl.abort(), 360000);
    let r, d;
    try { r = await qbAiFetch(`/models/${encodeURIComponent(qbAiGet('model'))}:generateContent`, body, ctl.signal); d = await r.json(); }
    catch (e) { clearTimeout(timer); if (st.stop) throw new Error('STOP'); st.log('  응답 지연·연결 끊김 → 30초 뒤 다시 보냄'); await sleep(30000); continue; }
    clearTimeout(timer);
    if (r.ok) {
      const parts = (((d.candidates || [])[0] || {}).content || {}).parts || [];
      const text = parts.filter(p => !p.thought).map(p => p.text || '').join('');
      const m = text.match(/\[[\s\S]*\]/);
      if (!m) { st.log('  빈 응답 → 다시 보냄'); await sleep(10000); continue; }
      const out = {};
      try { JSON.parse(m[0]).forEach(x => { if (!x) return; const n = parseInt(x.n, 10), L = parseInt(x.level, 10); if (n >= 1 && L >= 1 && L <= 15) out[n] = L; }); } catch (e) { st.log('  응답 형식 오류 → 다시 보냄'); continue; }
      return out;
    }
    const msg = JSON.stringify(d || {});
    if (r.status === 429) {
      if (/PerDay|per day/i.test(msg)) throw new Error('오늘 무료 한도를 다 썼습니다. 한국 시간 오후 5시 이후 다시 하면 이어서(빈 칸만) 판정합니다.');
      const rd = msg.match(/"retryDelay":\s*"(\d+)/);
      const s = rd ? Number(rd[1]) + 2 : 30 * (attempt + 1);
      st.log(`  분당 한도 → ${s}초 기다림`); await sleep(s * 1000); continue;
    }
    if (r.status >= 500) { st.log(`  서버 오류 ${r.status} → 잠시 뒤 다시 보냄`); await sleep(20000 * (attempt + 1)); continue; }
    throw new Error(`API 오류 ${r.status}: ${((d && d.error && d.error.message) || '').slice(0, 300)}`);
  }
  throw new Error('여러 번 실패해서 멈췄습니다. 잠시 뒤 다시 하면 빈 칸만 이어서 판정합니다.');
}
function qbAiDiffStart() {
  if (QB_AI.run) { showToast('이미 판정 중입니다.', 'error'); return; }
  if (!qbAiGet('key') || !qbAiGet('model') || !Object.keys(qbAiPrompts()).length) { qbAiSettingsDialog(qbAiDiffStart); return; }
  const sel = [...(QB.tsel || [])];
  const keys = sel.length ? sel : (QB.tableKeys || []).filter(k => { const w = qbTableWork(k); return w && !String(w.v[4] || '').trim() && !w.f[4]; });
  if (!keys.length) { showToast('난이도가 빈 문항이 없습니다. 다시 판정하려면 표에서 문항을 골라 주세요.', 'info'); return; }
  const items = keys.map(qbAiItem), ok = items.filter(x => !x.skip), skip = items.filter(x => x.skip);
  if (!ok.length) { showCustomAlert('판정할 수 있는 문항이 없습니다.<br>' + [...new Set(skip.map(x => x.skip))].map(qbEsc).join('<br>')); return; }
  const groups = {};
  ok.forEach(it => { (groups[it.grade + '|' + it.group] = groups[it.grade + '|' + it.group] || []).push(it); });
  let calls = 0;
  Object.entries(groups).forEach(([gk, l]) => { calls += Math.ceil(l.length / QB_AI.BATCH) * (QB_AI.EASY.has(gk.split('|')[1]) ? QB_AI.EASY_RUNS : 1); });
  const min = Math.ceil(calls * 60 / (Number(qbAiGet('rpm', '5')) || 5) / 60);
  showCustomConfirm(`<b>${ok.length}문항</b>을 ${qbEsc(qbAiGet('model'))}로 판정합니다.<br>` +
    `<span style="font-size:13px;color:#64748b;">요청 약 ${calls}번 · ${min}분 이상 걸림${sel.length ? ' · 고른 문항은 기존 난이도를 덮어씀' : ' · 난이도가 빈 문항만'}` +
    (skip.length ? `<br>제외 ${skip.length}문항: ${[...new Set(skip.map(x => x.skip))].map(qbEsc).join(', ')}` : '') + '</span>', () => qbAiDiffRun(groups));
}
async function qbAiDiffRun(groups) {
  // sheet: 판정을 시작한 시트. 결과는 이 시트에만 넣습니다(도중에 다른 시트를 열어도 섞이지 않게).
  const st = QB_AI.run = { stop: false, levels: {}, items: {}, last: 0, sheet: QB.sheet ? QB.sheet.name : '', logs: [], prog: '', done: 0, total: 0 };
  qbOpenModal(`
    <div class="qb-modal-head"><b>🎯 AI 난이도 판정 중</b><button type="button" class="qb-x" data-qb="close-modal" aria-label="닫기">×</button></div>
    <div class="qb-modal-body"><div id="qbAiProg" class="qb-muted">준비 중…</div><div class="qb-ai-log" id="qbAiLog"></div>
      <div class="qb-muted" style="margin-top:6px">창을 닫아도 판정은 계속됩니다. 왼쪽 아래 🎯 표시로 진행을 보고, 다른 메뉴·시트로 가도 됩니다. 결과는 이 시트에만 넣습니다.</div></div>
    <div class="qb-modal-foot"><button type="button" class="qb-btn" data-qb="ai-stop">중지 (지금까지 것만 넣기)</button></div>`);
  st.log = s => { st.logs.push(s); if (st.logs.length > 200) st.logs.shift(); const el = document.getElementById('qbAiLog'); if (el) { el.textContent += s + '\n'; el.scrollTop = el.scrollHeight; } qbAiChip(); };
  const prog = s => { st.prog = s; const el = document.getElementById('qbAiProg'); if (el) el.textContent = s; qbAiChip(); };
  let err = null, done = 0, total = 0;
  const plan = [];
  Object.keys(groups).sort().forEach(gk => {
    const [g, grp] = gk.split('|'), list = groups[gk], runs = QB_AI.EASY.has(grp) ? QB_AI.EASY_RUNS : 1;
    list.forEach(it => { st.items[it.key] = it; });
    for (let r = 0; r < runs; r++) for (let b = 0; b < list.length; b += QB_AI.BATCH) plan.push({ g: Number(g), grp, r, runs, chunk: list.slice(b, b + QB_AI.BATCH) });
  });
  total = st.total = plan.length;
  qbAiChip();
  try {
    for (const p of plan) {
      if (st.stop) break;
      prog(`${done + 1} / ${total}번째 요청 — 고${p.g} ${p.grp}${p.runs > 1 ? ` (${p.r + 1}회차)` : ''} ${p.chunk.length}문항`);
      st.log(`고${p.g} ${p.grp}${p.runs > 1 ? ` ${p.r + 1}회차` : ''}: ${p.chunk.length}문항 보냄`);
      const system = qbAiPromptFor(p.g, p.grp);
      const user = p.chunk.map((it, i) => `=== 문항 ${i + 1} | 정답: ${it.ans} | 유형: ${it.type}\n${it.body}\n\n`).join('');
      const got = await qbAiCall(system, user, st);
      p.chunk.forEach((it, i) => { if (got[i + 1]) (st.levels[it.key] = st.levels[it.key] || []).push(got[i + 1]); });
      const miss = p.chunk.length - p.chunk.filter((_, i) => got[i + 1]).length;
      if (miss) st.log(`  ${miss}문항 응답 빠짐 (다음에 다시 판정하면 채워짐)`);
      done++; st.done = done; qbAiChip();
    }
  } catch (e) { if (e.message !== 'STOP') err = e; }
  QB_AI.run = null;
  qbAiFinish(st, err, done, total);
}
// 끝났을 때: 그 시트를 보고 있으면 바로 넣고, 다른 시트에 있으면 그 시트를 열 때 넣습니다.
function qbAiFinish(st, err, done, total) {
  if (QB.sheet && QB.sheet.name === st.sheet) { qbAiChip(); qbAiApply(st, err, done, total); return; }
  QB_AI.pending[st.sheet] = { st, err, done, total };
  qbAiChip();
  if (document.getElementById('qbAiLog')) qbCloseModal();
  showToast(`'${st.sheet}' 시트 AI 난이도 판정이 끝났습니다. 그 시트를 열면 난이도를 넣어 드립니다.`, 'success');
}
function qbAiApplyPending(name) {
  const p = QB_AI.pending[name];
  if (!p) return;
  delete QB_AI.pending[name];
  qbAiChip();
  qbAiApply(p.st, p.err, p.done, p.total);
}
/* 기다리기: 사이트 탭이 뒤로 가 있으면 브라우저가 setTimeout을 늦추므로(최대 1분에 한 번) 작은 Worker의 타이머를 씁니다. */
let QB_AI_TIMER = null;
function qbAiSleep(ms, st) {
  return new Promise(res => {
    let fired = false;
    const fin = () => { if (fired) return; fired = true; res(); };
    st.wake = fin;
    try {
      if (!QB_AI_TIMER) {
        const src = 'onmessage=function(e){setTimeout(function(){postMessage(e.data.id)},e.data.ms)}';
        QB_AI_TIMER = { w: new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))), seq: 0, wait: {} };
        QB_AI_TIMER.w.onmessage = e => { const f = QB_AI_TIMER.wait[e.data]; delete QB_AI_TIMER.wait[e.data]; if (f) f(); };
      }
      const id = ++QB_AI_TIMER.seq;
      QB_AI_TIMER.wait[id] = fin;
      QB_AI_TIMER.w.postMessage({ id, ms });
    } catch (e) { setTimeout(fin, ms); }
  });
}
/* 화면 구석 진행 표시(어느 메뉴에서나 보임). 누르면 진행 기록·[중지]가 펼쳐집니다.
 * 다른 시트에서 끝나 기다리는 결과가 있으면 [시트 열기]를 보여 줍니다. */
function qbAiChip() {
  let el = document.getElementById('qbAiChip');
  const st = QB_AI.run;
  const waitName = Object.keys(QB_AI.pending)[0];
  if (!st && !waitName) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'qbAiChip';
    el.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9000;width:min(360px,calc(100vw - 32px));background:#1f2937;color:#fff;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.25);font-size:13px;line-height:1.4;';
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-aichip]'); if (!b) return;
      const a = b.dataset.aichip;
      if (a === 'toggle') { el.classList.toggle('open'); qbAiChip(); }
      else if (a === 'stop') qbAiStop();
      else if (a === 'open') {
        const page = document.getElementById('qbankPage');
        if (page && page.offsetParent === null && typeof showPanel === 'function') { try { showPanel('qbankPage'); } catch (x) {} }
        qbOpenSheet(b.dataset.sheet);
      }
    });
    document.body.appendChild(el);
  }
  const open = el.classList.contains('open');
  const bar = 'display:flex;align-items:center;gap:8px;padding:9px 12px;';
  const btn = 'border:0;border-radius:6px;padding:5px 10px;font-weight:700;font-size:12px;cursor:pointer;width:auto;height:auto;margin:0;flex:none;';
  if (st) {
    el.innerHTML = `<div data-aichip="toggle" style="${bar}cursor:pointer"><span>🎯</span><b style="white-space:nowrap">AI 난이도 ${st.done}/${st.total || '?'}</b>` +
      `<span style="opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0">${qbEsc(st.sheet)}</span><span style="margin-left:auto;opacity:.7">${open ? '▾' : '▸'}</span></div>` +
      (open ? `<div style="padding:0 12px 10px"><div style="opacity:.85;margin-bottom:6px">${qbEsc(st.prog || '준비 중…')}</div>` +
        `<pre style="margin:0;max-height:160px;overflow:auto;background:#111827;border-radius:8px;padding:8px;font-size:11.5px;white-space:pre-wrap;color:#d1d5db">${qbEsc(st.logs.slice(-40).join('\n'))}</pre>` +
        `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px"><span style="opacity:.7;font-size:11.5px">다른 메뉴·시트로 가도 계속됩니다. 사이트 탭만 닫지 마세요.</span>` +
        `<button type="button" data-aichip="stop" style="${btn}background:#dc2626;color:#fff">${st.stop ? '멈추는 중…' : '중지'}</button></div></div>` : '');
    const pre = el.querySelector('pre'); if (pre) pre.scrollTop = pre.scrollHeight;
  } else {
    el.classList.remove('open');
    el.innerHTML = `<div style="${bar}"><span>✅</span><span style="min-width:0"><b>${qbEsc(waitName)}</b> 판정 끝<br><span style="opacity:.75;font-size:12px">그 시트를 열면 난이도를 넣어 드립니다.</span></span>` +
      `<button type="button" data-aichip="open" data-sheet="${qbAttr(waitName)}" style="${btn}background:#7c3aed;color:#fff;margin-left:auto">시트 열기</button></div>`;
  }
}
// 판정 중에 사이트 탭을 닫으려 하면 한 번 묻습니다.
window.addEventListener('beforeunload', e => { if (QB_AI.run) { e.preventDefault(); e.returnValue = ''; } });
// 판정 결과 → 표 난이도 칸 (보정값·고3 최저 레벨 적용). 저장은 [모두 저장]으로.
function qbAiApply(st, err, done, total) {
  const rows = [];
  let lost = 0;
  // 판정 도중 열 순서가 바뀌었을 수 있어 문항 ID로 지금 자리를 다시 찾습니다.
  const findKey = (k0, it) => {
    if (qbIsDraft(k0)) return QB.drafts.some(d => d.key === k0) ? k0 : null;
    const idOf = c => String((QB.work[String(c.col)] || c).v[0] || '').trim();
    if (it.id) { const m = (QB.sheet ? QB.sheet.cols : []).filter(c => idOf(c) === it.id); return m.length === 1 ? String(m[0].col) : null; }
    const c = QB.sheet && QB.sheet.cols.find(x => x.col === Number(k0));
    return c && !idOf(c) ? k0 : null;
  };
  Object.keys(st.levels).forEach(k0 => {
    const it = st.items[k0], v = st.levels[k0];
    if (!it || !v.length) return;
    const k = findKey(k0, it);
    if (k == null) { lost++; return; }
    const raw = Math.floor(v.reduce((a, b) => a + b, 0) / v.length + 0.5);
    let L = raw + (QB_AI.HARD.has(it.type) ? (QB_AI.OFFSET[it.grade] || 0) : 0);
    if (it.grade === 3) L = Math.max(L, QB_AI.FLOOR3[it.type] || 0);
    L = Math.max(1, Math.min(15, L));
    const w = qbWork(k);
    if (!w || w.f[4]) return;
    w.v[4] = String(L);
    rows.push({ k, it, raw, L });
  });
  qbRenderList();
  if (QB.view === 'table') qbRenderTable(document.getElementById('qbMain'), true);
  qbUpdateDirty();
  const label = k => { const w = qbTableWork(k); return qbShortId(w && w.v[0]) || String(k); };
  // 결과 창(showCustomAlert)은 #qbankPage 밖에 뜨므로 표 스크롤·모양을 직접 지정합니다(문항이 많으면 창 밖으로 넘치던 문제).
  const th = 'position:sticky;top:0;background:#f1f5f9;padding:5px 6px;border-bottom:1px solid #e2e8f0;';
  const td = 'padding:3px 6px;border-bottom:1px solid #f1f5f9;';
  const tbl = rows.length ? `<div style="max-height:min(300px,45vh);overflow:auto;margin-top:8px;border:1px solid #e2e8f0;border-radius:10px;"><table style="width:100%;border-collapse:collapse;font-size:13px;text-align:center;"><thead><tr>${['문항', '유형', '기존', 'AI', '넣은 값'].map(t => `<th style="${th}">${t}</th>`).join('')}</tr></thead><tbody>` +
    rows.map(x => { const o = Number(x.it.old); const c = o && x.L > o ? 'color:#b91c1c;' : o && x.L < o ? 'color:#1d4ed8;' : ''; return `<tr><td style="${td}">${qbEsc(label(x.k))}</td><td style="${td}">${qbEsc(x.it.type)}</td><td style="${td}">${qbEsc(x.it.old || '–')}</td><td style="${td}">${x.raw}</td><td style="${td}${c}"><b>${x.L}</b></td></tr>`; }).join('') + '</tbody></table></div>' : '';
  const left = Object.keys(st.items).length - rows.length - lost;
  if (document.getElementById('qbAiLog')) qbCloseModal();
  showCustomAlert(`<b>${rows.length}문항에 난이도를 넣었습니다.</b> ${rows.length ? '[모두 저장]을 눌러야 시트에 들어갑니다.' : ''}<br>` +
    `<span style="font-size:13px;color:#64748b;">요청 ${done}/${total}번 완료${left ? ` · 못 넣은 문항 ${left}개(다시 판정하면 빈 칸만 이어서)` : ''}${lost ? ` · 판정 중에 지워지거나 ID가 바뀌어 못 찾은 문항 ${lost}개` : ''} · 어려운 유형은 보정값(고1 +${QB_AI.OFFSET[1]}, 고2 +${QB_AI.OFFSET[2]}, 고3 +${QB_AI.OFFSET[3]}) 적용</span>` +
    (err ? `<br><span style="color:#b91c1c">${qbEsc(err.message)}</span>` : '') + tbl);
}
function qbAiStop() {
  const st = QB_AI.run;
  if (!st) return;
  st.stop = true;
  if (st.ctl) try { st.ctl.abort(); } catch (e) {}
  if (st.wake) st.wake();
  const el = document.getElementById('qbAiProg'); if (el) el.textContent = '멈추는 중…';
  qbAiChip();
}

/* ---------- 분류 시트 → 시험 시트로 옮기기 ---------- */
let QB_STAGE = null;
function qbStageMoveDialog() {
  if (!QB.sheet || !qbIsStaging(QB.sheet.name)) return;
  if (qbDirtyKeys().length) { showToast('저장하지 않은 변경이 있습니다. [모두 저장]을 누른 뒤 옮겨 주세요.', 'error'); return; }
  const cols = QB.sheet.cols.filter(c => !c.empty && (c.v[0] || c.v[5]));
  if (!cols.length) { showToast('옮길 문항이 없습니다.', 'error'); return; }
  if (!QB.books) {   // 교재 이름표를 먼저 받아 옵니다 (한 번만)
    qbBusy(true, '교재 이름표 불러오는 중...');
    qbLoadBooks().then(() => { qbBusy(false); qbStageMoveDialog(); })
      .catch(err => { qbBusy(false); QB.books = []; showToast('교재 이름표를 불러오지 못해 빈 목록으로 엽니다: ' + (err && err.message || err), 'error'); qbStageMoveDialog(); });
    return;
  }
  const picked = QB.multi.size > 1 ? new Set([...QB.multi].map(Number)) : null;
  const gm = QB.sheet.name.match(/고\s*([1-3])|h([1-3])/);
  const tbs = [...new Set(QB.sheets.map(s => { const x = s.name.match(/^([hm][1-3]_\d{2}_[^_]*[A-Za-z][^_]*)_\d{1,2}(기출|변형)?$/); return x ? x[1] : ''; }).filter(Boolean))];
  QB_STAGE = {
    grade: gm ? 'h' + (gm[1] || gm[2]) : '', tb: '', tbLabel: '',
    tbMap: {},
    // 교재 이름표 작업본: 옮기기를 누를 때 서버에 저장합니다.
    books: JSON.parse(JSON.stringify(QB.books || [])), noFuzzy: new Set(), booksDirty: false,
    rows: cols.map(c => ({ col: c.col, on: picked ? picked.has(c.col) : true, tag: String(c.v[1] || ''), exam: String(c.v[17] || ''), id: c.v[0], type: c.v[2], stem: String(c.v[5] || '').replace(/<[^>]+>/g, '').slice(0, 50), stemFull: String(c.v[5] || '').split('<box>')[0],
      pass: [6, 7, 8, 9].map(k => c.v[k]).join('\n') + '\n' + (String(c.v[5] || '').match(/<box>[\s\S]*?<\/box>/g) || []).join('\n'), touched: false, target: '', base: '', source: '' }))
  };
  qbOpenModal(`
    <div class="qb-modal-head"><b>📦 시험 시트로 옮기기 — ${qbEsc(QB.sheet.name)}</b><button type="button" class="qb-x" data-qb="close-modal" aria-label="닫기">×</button></div>
    <div class="qb-modal-body" id="qbStageOut">
      <div class="qb-stage-opts">
        <label>모의고사 학년 <select id="qbStGrade"><option value="">고르세요</option>${['h1', 'h2', 'h3'].map(g => `<option value="${g}"${QB_STAGE.grade === g ? ' selected' : ''}>고${g[1]}</option>`).join('')}</select></label>
        <label>교과서 시트 앞부분 <input type="text" id="qbStTb" list="qbStTbList" placeholder="예: h2_26_E2YBM(P)" spellcheck="false"></label>
        <datalist id="qbStTbList">${tbs.map(t => `<option value="${qbAttr(t)}">`).join('')}</datalist>
        <label>교과서 출처 이름 <input type="text" id="qbStTbLabel" placeholder="예: 고2 2026 영어2YBM(박)"></label>
      </div>
      <div id="qbStageBooks">${qbStageBooksHtml()}</div>
      <datalist id="qbStCodes">${qbBookCodesInUse().map(t => `<option value="${qbAttr(t)}">`).join('')}</datalist>
      <div class="qb-muted">꼬리표 "25년 9월 39번" → <b>h2_25_09기출</b> 시트, ID <b>h2_25_09_39_GC001</b>, 출처 "고2 2025 09월 기출" · "1과" → <b>교과서앞부분_1기출</b> 시트. 
        ID 끝 번호는 그 시트의 다음 번호로 자동으로 붙고, 없는 시트는 새로 만듭니다. 칸마다 직접 고칠 수 있습니다.</div>
      <datalist id="qbStSheets">${QB.sheets.filter(s => !qbIsStaging(s.name)).map(s => `<option value="${qbAttr(s.name)}">`).join('')}</datalist>
      <div id="qbStageRows"></div>
    </div>
    <div class="qb-modal-foot"><span class="qb-muted" id="qbStageSum"></span><button type="button" class="qb-btn qb-btn-primary" data-qb="stage-run" data-qb-busy>옮기기</button>
      <button type="button" class="qb-btn" data-qb="close-modal">취소</button></div>`);
  qbStageRender();
  qbStageLoadRefs();
}
// 이 분류 시트에 나온 교재 이름: 교과서(18행 시험 정보의 교과서) · 부교재(꼬리표)
function qbStageBookNames() {
  const tb = new Set(), sub = new Set();
  QB_STAGE.rows.forEach(r => {
    const t = String(r.tag || '').replace(/\s+/g, ' ').trim();
    if (/^\d{1,2}(?=[\s,~∼\-]*\d*\s*과)/.test(t)) { const b = qbExamParts(r.exam).book; if (b) tb.add(b); return; }
    if (/^\d{2}년\s*\d{1,2}월/.test(t) || /외부|학교\s*프린트|원서|범위\s*외/.test(t)) return;
    const bk = qbBookTag(t);
    if (bk) sub.add(bk.name);
  });
  return { tb: [...tb], sub: [...sub] };
}
// 교재 이름표: 시험지에 나온 교재마다 시트 이름 부분·출처 이름을 정하거나, 이미 있는 교재와 같은 책으로 묶습니다.
function qbStageBooksHtml() {
  const names = qbStageBookNames();
  if (!names.tb.length && !names.sub.length) return '';
  const all = QB_STAGE.books;
  const row = (kind, n) => {
    const f = qbBookFind(kind, n, all, QB_STAGE.noFuzzy);
    const idx = f ? all.indexOf(f.b) : -1;
    const bk = kind === 'sub' ? qbBookTag(n + ' 1강') : null;
    const others = all.map((b, i) => [b, i]).filter(([b]) => b.kind === kind);
    const status = !f ? '<span class="qb-book-st new">새 교재</span>'
      : f.exact ? (f.b.name === n ? '<span class="qb-book-st ok">✓ 등록됨</span>' : `<span class="qb-book-st ok">✓ 같은 책: ${qbEsc(f.b.name)}</span>`)
      : `<span class="qb-book-st near">≈ 비슷한 이름 "${qbEsc(f.b.name)}"(으)로 봄</span> <button type="button" class="qb-btn qb-btn-sm" data-qb="stage-book-new" data-kind="${kind}" data-book="${qbAttr(n)}">다른 책이에요</button>`;
    const ph = kind === 'tb' ? ['시트 이름 부분 예: CE1NE(Y)', '출처 이름 예: 공통영어1 NE(양)'] : [bk ? bk.key : '', n];
    const ref = kind === 'tb' && f ? `<span class="qb-muted qb-stage-ref" data-ref-code="${qbAttr(f.b.code)}"></span>` : '';
    return `<div class="qb-stage-book"><div class="qb-book-name"><b>${qbEsc(n)}</b> ${status}</div>
      <label class="qb-muted qb-book-same">같은 책 <select data-stb="same" data-kind="${kind}" data-book="${qbAttr(n)}"><option value="">(새로 등록)</option>${others.map(([b, i]) => `<option value="${i}"${i === idx ? ' selected' : ''}>${qbEsc(b.name)}</option>`).join('')}</select></label>
      <input type="text" data-stb="code" data-kind="${kind}" data-book="${qbAttr(n)}" value="${qbAttr(f ? f.b.code : '')}" list="qbStCodes" placeholder="${qbAttr(ph[0])}" spellcheck="false">
      <input type="text" data-stb="label" data-kind="${kind}" data-book="${qbAttr(n)}" value="${qbAttr(f ? f.b.label : '')}" placeholder="${qbAttr(ph[1])}">${ref}</div>`;
  };
  return `<div class="qb-stage-books"><div class="qb-muted"><b>📚 교재 이름표</b> — 한 번 정해 두면 다음 시험지부터 자동으로 채웁니다. 이름이 조금 달라도(오타·줄임) "같은 책"으로 묶으면 한 시트로 모입니다.</div>` +
    (names.tb.length ? `<div class="qb-stage-bk-h">교과서 <span class="qb-muted">시트 = 학년_연도_<b>시트 이름 부분</b>_과기출 (예: h1_24_CE1NE(Y)_7기출)</span></div>` + names.tb.map(n => row('tb', n)).join('') : '') +
    (names.sub.length ? `<div class="qb-stage-bk-h">부교재 <span class="qb-muted">비워 두면 꼬리표 이름 그대로 씁니다</span></div>` + names.sub.map(n => row('sub', n)).join('') : '') + '</div>';
}
// 이름표에서 교과서 시트 앞부분을 정한 문항들의 본문 시트를 읽어 둡니다(본문·대화문·기타 나누기용).
function qbStageLoadRefs() {
  if (!QB_STAGE) return;
  const set = new Set(QB_STAGE.rows.filter(r => /^\d{1,2}(?=[\s,~∼\-]*\d*\s*과)/.test(String(r.tag || '').trim())).map(qbStageTbOf).filter(Boolean));
  set.forEach(tb => qbStageEnsureRef(tb));
}
// 이름 n을 교재 이름표에서 떼어 냅니다(다른 항목의 다른 표기·이번에 새로 만든 항목).
function qbStageBookDetach(kind, n) {
  const k = qbBookNorm(n);
  QB_STAGE.books = QB_STAGE.books.filter(b => !(b.kind === kind && b._new && qbBookNorm(b.name) === k));
  QB_STAGE.books.forEach(b => { if (b.kind === kind && b.aliases) b.aliases = b.aliases.filter(x => qbBookNorm(x) !== k); });
  QB_STAGE.noFuzzy.add(n);
  QB_STAGE.booksDirty = true;
}
function qbStageBooksRefresh() {
  const box = document.getElementById('qbStageBooks');
  if (box) box.innerHTML = qbStageBooksHtml();
  qbStageRender();
  clearTimeout(QB_STAGE.refTimer); QB_STAGE.refTimer = setTimeout(qbStageLoadRefs, 600);
}
function qbStageBookNew(kind, n) {
  if (!QB_STAGE) return;
  qbStageBookDetach(kind, n);
  qbStageBooksRefresh();
}
function qbStageRefNote(tb) {
  if (!tb) return '';
  const ref = QB_STAGE.refs && QB_STAGE.refs[qbStageRefKey(tb)];
  if (!ref) return '';
  if (ref.loading) return '본문 시트 읽는 중…';
  return ref.sheets.length ? `본문 비교: ${ref.sheets.length}개 시트` : '⚠ 본문 시트를 못 찾아 글 모양으로 짐작';
}
function qbStageFill() {
  QB_STAGE.rows.forEach(r => { if (!r.touched) { r.kind = qbStageRowKind(r); Object.assign(r, qbStageGuess(r.tag, Object.assign({}, QB_STAGE, { exam: r.exam, kind: r.kind }))); } });
}
function qbStageRender() {
  qbStageFill();
  document.querySelectorAll('#qbStageOut [data-ref-code]').forEach(el => {
    const tb = QB_STAGE.rows.map(qbStageTbOf).find(t => t && t.endsWith('_' + el.dataset.refCode));
    el.textContent = tb ? qbStageRefNote(tb) : '';
  });
  const exists = n => QB.sheets.some(s => s.name === n);
  document.getElementById('qbStageRows').innerHTML = `<table class="qb-stage-table"><thead><tr><th><input type="checkbox" data-st="all"${QB_STAGE.rows.every(r => r.on) ? ' checked' : ''}></th>
    <th>문항</th><th>꼬리표</th><th>옮길 시트</th><th>새 ID</th><th>새 출처</th></tr></thead><tbody>` +
    QB_STAGE.rows.map((r, i) => `<tr class="${r.on ? '' : 'is-off'}">
      <td><input type="checkbox" data-st="on" data-i="${i}"${r.on ? ' checked' : ''}></td>
      <td><b>${qbEsc(qbShortId(r.id) || qbColLetter(r.col + 1) + '열')}</b> <span class="qb-item-type">${qbEsc(r.type || '')}</span><div class="qb-muted qb-stage-stem">${qbEsc(r.stem)}</div></td>
      <td><input type="text" data-st="tag" data-i="${i}" value="${qbAttr(r.tag)}" class="qb-st-tag"></td>
      <td><input type="text" data-st="target" data-i="${i}" value="${qbAttr(r.target)}" list="qbStSheets" spellcheck="false">${r.target && !exists(r.target) ? '<div class="qb-stage-new">새 시트로 만듦</div>' : ''}</td>
      <td><input type="text" data-st="base" data-i="${i}" value="${qbAttr(r.base)}" spellcheck="false" class="qb-st-base"><span class="qb-muted">001…</span></td>
      <td><input type="text" data-st="source" data-i="${i}" value="${qbAttr(r.source)}"></td></tr>`).join('') + '</tbody></table>';
  qbStageSum();
}
function qbStageSum() {
  const on = QB_STAGE.rows.filter(r => r.on);
  const bad = on.filter(r => !r.target || !r.base || !r.source).length;
  const sheets = new Set(on.filter(r => r.target).map(r => r.target));
  document.getElementById('qbStageSum').textContent = `${on.length}문항 → ${sheets.size}개 시트` + (bad ? ` · 칸이 빈 문항 ${bad}개` : '');
  const b = document.querySelector('#qbModal [data-qb="stage-run"]');
  if (b) b.disabled = !on.length || bad > 0;
}
function qbStageOnInput(el) {
  if (!QB_STAGE) return;
  if (el.id === 'qbStGrade' || el.id === 'qbStTb' || el.id === 'qbStTbLabel') {
    QB_STAGE.grade = document.getElementById('qbStGrade').value;
    QB_STAGE.tb = document.getElementById('qbStTb').value.trim();
    QB_STAGE.tbLabel = document.getElementById('qbStTbLabel').value.trim();
    if (el.id === 'qbStTb') { clearTimeout(QB_STAGE.refTimer); QB_STAGE.refTimer = setTimeout(() => qbStageEnsureRef(QB_STAGE.tb), 600); }
    qbStageRender(); return;
  }
  if (el.dataset && el.dataset.stb) {
    const n = el.dataset.book, kind = el.dataset.kind, stb = el.dataset.stb;
    if (stb === 'same') {      // 같은 책 고르기 → 그 항목의 다른 표기로 넣음 / (새로 등록) → 떼어 냄
      if (el.tagName !== 'SELECT') return;
      qbStageBookDetach(kind, n);
      const t = QB_STAGE.books[Number(el.value)];
      if (el.value !== '' && t) { if (qbBookNorm(t.name) !== qbBookNorm(n)) t.aliases = (t.aliases || []).concat([n]); QB_STAGE.noFuzzy.delete(n); }
      qbStageBooksRefresh(); return;
    }
    // 시트 이름 부분·출처 이름: 이름표에 있으면 그 항목을 고치고, 없으면 새 항목을 만듭니다.
    const v = el.value.trim();
    let f = qbBookFind(kind, n, QB_STAGE.books, QB_STAGE.noFuzzy);
    if (!f && stb === 'code' && v) {
      const bk = kind === 'sub' ? qbBookTag(n + ' 1강') : null;
      const nb = { kind: kind, name: n, code: '', label: kind === 'sub' ? (bk ? bk.name : n) : '', aliases: [], _new: true };
      QB_STAGE.books.push(nb); f = { b: nb, exact: true };
      QB_STAGE.noFuzzy.delete(n);
    }
    if (!f) return;
    if (stb === 'code') {
      if (!v && f.b._new) { QB_STAGE.books = QB_STAGE.books.filter(b => b !== f.b); }
      else f.b.code = v.replace(/[\s/\\?*\[\]:!']/g, '');
    } else f.b.label = v;
    QB_STAGE.booksDirty = true;
    // 같은 항목을 쓰는 다른 줄(같은 책의 다른 표기)의 칸도 맞춥니다.
    document.querySelectorAll(`#qbStageBooks [data-stb="${stb}"][data-kind="${kind}"]`).forEach(x => {
      if (x === el) return;
      const g = qbBookFind(kind, x.dataset.book, QB_STAGE.books, QB_STAGE.noFuzzy);
      if (g && g.b === f.b) x.value = stb === 'code' ? f.b.code : f.b.label;
    });
    if (stb === 'code') { clearTimeout(QB_STAGE.refTimer); QB_STAGE.refTimer = setTimeout(qbStageLoadRefs, 600); }
    qbStageFill();
    const tbody = document.querySelectorAll('#qbStageRows tbody tr');
    QB_STAGE.rows.forEach((r, i) => { const tr = tbody[i]; if (tr) ['target', 'base', 'source'].forEach(k => { const x = tr.querySelector(`[data-st="${k}"]`); if (x) x.value = r[k]; }); });
    qbStageSum(); return;
  }
  const st = el.dataset && el.dataset.st, i = Number(el.dataset && el.dataset.i);
  if (st === 'all') { QB_STAGE.rows.forEach(r => { r.on = el.checked; }); qbStageRender(); return; }
  const r = QB_STAGE.rows[i];
  if (!r) return;
  if (st === 'on') { r.on = el.checked; el.closest('tr').classList.toggle('is-off', !r.on); qbStageSum(); return; }
  if (st === 'tag') { r.tag = el.value; r.touched = false; r.kind = qbStageRowKind(r); Object.assign(r, qbStageGuess(r.tag, Object.assign({}, QB_STAGE, { exam: r.exam, kind: r.kind })));
    const tr = el.closest('tr'); ['target', 'base', 'source'].forEach(k => { tr.querySelector(`[data-st="${k}"]`).value = r[k]; }); qbStageSum(); return; }
  if (st === 'target' || st === 'base' || st === 'source') { r[st] = el.value.trim(); r.touched = true; qbStageSum(); }
}
// 옮기기 때 저장할 교재 이름표. 바뀐 게 없으면 null.
//  · 비슷한 이름으로 찾은 표기는 다른 표기로 넣어 다음부터 바로 찾게 합니다.
//  · 이름표에 없는 부교재는 꼬리표 이름 그대로 등록합니다(다음에 오타·줄임 표기를 이 책으로 묶기 쉽게).
function qbStageBooksFinal() {
  const books = JSON.parse(JSON.stringify(QB_STAGE.books));
  const names = qbStageBookNames();
  [['tb', names.tb], ['sub', names.sub]].forEach(([kind, list]) => list.forEach(n => {
    const f = qbBookFind(kind, n, books, QB_STAGE.noFuzzy);
    if (f && !f.exact) f.b.aliases = (f.b.aliases || []).concat([n]);
    if (!f && kind === 'sub') { const bk = qbBookTag(n + ' 1강'); if (bk) books.push({ kind: 'sub', name: n, code: bk.key, label: bk.name, aliases: [] }); }
  }));
  const out = books.filter(b => b.code).map(b => ({ kind: b.kind, name: b.name, code: b.code, label: b.label || '', aliases: b.aliases || [] }));
  const same = JSON.stringify(out) === JSON.stringify((QB.books || []).map(b => ({ kind: b.kind, name: b.name, code: b.code, label: b.label || '', aliases: b.aliases || [] })));
  return same ? null : out;
}
function qbStageMoveRun() {
  const on = QB_STAGE.rows.filter(r => r.on);
  if (!on.length || on.some(r => !r.target || !r.base || !r.source)) return;
  const name = QB.sheet.name;
  const fresh = [...new Set(on.map(r => r.target))].filter(n => !QB.sheets.some(s => s.name === n));
  const books = qbStageBooksFinal();
  const go = () => {
    // 창은 바로 닫고 위쪽 '처리 중' 표시로 진행을 보여 줍니다. 실패하면 고른 내용은 그대로 남아 있어 다시 열어 옮길 수 있습니다.
    qbCloseModal();
    qbBusy(true, `${on.length}문항을 옮기는 중...`);
    showToast(`${on.length}문항을 옮기는 중입니다...`, 'info');
    // 교재 이름표가 바뀌었으면 먼저 저장합니다(실패해도 옮기기는 계속).
    const saveBooks = books && !QB.booksOff ? qbCall('qbSaveBooks', [books]).then(r => { QB.books = (r && r.books) || books; })
      .catch(err => showToast('교재 이름표는 저장하지 못했습니다: ' + (err && err.message || err), 'error')) : Promise.resolve();
    saveBooks.then(() => qbCall('qbMoveQuestions', [name, on.map(r => ({ col: r.col, target: r.target, base: r.base, source: r.source })), { create: true }]).then(res => {
      qbBusy(false);
      // 확인할 점을 새 시트·새 ID로 옮깁니다.
      const idOf = {}; on.forEach(r => { idOf[r.col] = String(r.id || ''); });
      res.moved.forEach(m => { const old = idOf[m.from], list = old ? qbChkGet(name, old) : []; if (list.length) { qbChkSet(m.target, String(m.id).replace(/^'/, ''), list); qbChkSet(name, old, []); } });
      QB.sheet = res.sheet; QB.work = {}; QB.drafts = []; QB.sel = null; QB.multi = new Set();
      qbRenderList(); qbRenderForm();
      qbAfterBankChange();
      qbLoadSheets(name);
      const by = {};
      res.moved.forEach(m => { by[m.target] = (by[m.target] || 0) + 1; });
      showCustomAlert(`<b>${res.moved.length}문항을 옮겼습니다.</b><br>` + Object.keys(by).map(t => `· ${qbEsc(t)} ${by[t]}문항${(res.created || []).indexOf(t) !== -1 ? ' (새 시트)' : ''}`).join('<br>'));
    })).catch(err => { qbBusy(false); showCustomAlert('옮기지 못했습니다.<br>' + qbEsc(err && err.message || err)); });
  };
  if (fresh.length) showCustomConfirm(`없는 시트 ${fresh.length}개를 새로 만들어 옮깁니다.<br><span style="font-size:13px;color:#64748b;">${fresh.map(qbEsc).join(', ')}</span>`, go); else go();
}

/* ---------- EBS 교재 PDF (수능특강 등) ---------- */
let QB_EBS = null;
// ID 앞부분: 시트 이름이 h3_27_ST 같은 꼴이면 그대로, 아니면 PDF 제목(2027학년도 EBS 수능특강)에서 짐작
function qbEbsPrefixGuess(text) {
  const base = QB.sheet ? QB.sheet.name.replace(/[가-힣]+$/, '') : '';
  if (/^[hm][1-3]_\d{2}_[A-Za-z]+/.test(base)) return base;
  const m = String(text).match(/(\d{2})(\d{2})학년도\s*EBS\s*(수능특강|수능완성)/);
  if (m) return 'h3_' + m[2] + '_' + (m[3] === '수능완성' ? 'SW' : 'ST');
  // 학년도 표기가 없으면 문항 코드 앞 두 자리(발행 연도)로: 25005-0001 → 2026학년도 → h3_26_ST
  const c = String(text).match(/\b(\d{2})\d{3}-\d{4}\b/);
  const kind = /수능완성/.test(text) && !/수능특강/.test(text) ? 'SW' : /수능특강/.test(text) ? 'ST' : '';
  if (c && kind && !base) return 'h3_' + String(Number(c[1]) + 1).padStart(2, '0') + '_' + kind;
  return base || 'EBS';
}
function qbEbsSheetCol(id) {
  return QB.sheet ? QB.sheet.cols.find(c => (QB.work[c.col] ? QB.work[c.col].v[0] : c.v[0]) === id) : null;
}
function qbEbsRender() {
  const out = document.getElementById('qbPasteOut');
  const btn = document.querySelector('#qbModal [data-qb="paste-import"]');
  if (!out || !QB_EBS) return;
  const items = QB_EBS.items;
  if (!items.length) { out.innerHTML = '<div class="qb-warn">EBS 문항 코드(26005-0001 등)는 있지만 문항을 나누지 못했습니다.</div>'; btn.disabled = true; return; }
  const pre = QB_EBS.prefix || '';
  const unitKey = it => it.mode === 'T' ? 'T' + it.test : String(it.unit);
  const groups = [];
  items.forEach((it, i) => {
    const k = unitKey(it);
    let g = groups.find(x => x.k === k);
    if (!g) { g = { k: k, name: it.mode === 'T' ? 'Test ' + it.test : it.unit + '강', rows: [] }; groups.push(g); }
    g.rows.push(i);
  });
  const key = QB_EBS.key;
  const rp = QB_EBS.report || {};
  const rpList = (a, n) => a.slice(0, n || 12).map(qbEsc).join(', ') + (a.length > (n || 12) ? ` 외 ${a.length - (n || 12)}개` : '');
  const rpLines = [];
  if (rp.notMade && rp.notMade.length) rpLines.push(`본문에 코드는 있는데 문항으로 나누지 못함 ${rp.notMade.length}개: ${rpList(rp.notMade)}`);
  if (rp.gaps && rp.gaps.length) rpLines.push(`코드 번호가 건너뜀(PDF에서 안 읽힘) ${rp.gaps.length}개: ${rpList(rp.gaps)}`);
  if (rp.dup && rp.dup.length) rpLines.push(`같은 번호가 두 번 나옴: ${rpList(rp.dup)} — 강·번호가 어긋났을 수 있습니다`);
  if (rp.guessed && rp.guessed.length) rpLines.push(`번호를 추정했거나 나누지 못한 문항 ${rp.guessed.length}개: ${rpList(rp.guessed)} — 노란 경고를 확인하세요`);
  if (key && rp.noAns && rp.noAns.length) rpLines.push(`정답을 찾지 못한 문항 ${rp.noAns.length}개: ${rpList(rp.noAns)}`);
  const rpHtml = rpLines.length ? `<div class="qb-warn qb-ebs-report"><b>⚠ 점검 결과</b><br>${rpLines.join('<br>')}</div>` : `<div class="qb-muted qb-ebs-report">✓ 점검: 코드 빠짐·번호 어긋남 없음${key ? ' · 정답 모두 찾음' : ''}</div>`;
  out.innerHTML = `<div class="qb-paste-sum">EBS 교재 ${items.length}문항 (${groups.filter(g => g.k[0] !== 'T').length}강${groups.some(g => g.k[0] === 'T') ? ' + Test ' + groups.filter(g => g.k[0] === 'T').length + '회' : ''})${key ? ' · 같은 PDF에서 ' + (QB_EBS.keyQuick ? '정답' : '정답·해설') + ' ' + Object.keys(key).length + '문항' : ''}</div>${rpHtml}
    <div class="qb-ebs-opts">
      <label class="qb-label" for="qbEbsPrefix">문항 ID 앞부분</label>
      <input type="text" id="qbEbsPrefix" value="${qbAttr(pre)}" spellcheck="false" style="width:140px">
      <span class="qb-muted">예: ${qbEsc(pre)}_1-G, ${qbEsc(pre)}_1-1, ${qbEsc(pre)}_T1-1</span>
      ${key ? `<label class="qb-check"><input type="checkbox" id="qbEbsKey" checked> ${QB_EBS.keyQuick ? '정답도 넣기 <span class="qb-muted">(책 끝 빠른 정답표 · 해설 없음)</span>' : '정답·해설(해석+풀이)도 넣기'}</label>` : ''}
    </div>` +
    groups.map(g => {
      const first = items[g.rows[0]];
      return `<div class="qb-ebs-unit"><label class="qb-check"><input type="checkbox" data-pu="${qbAttr(g.k)}" checked> <b>${qbEsc(g.name)}</b> <span class="qb-muted">${g.rows.length}문항 · ${qbEsc(first.mode === 'T' ? '실전 모의고사' : first.type || '')}</span></label></div>` +
        g.rows.map(i => {
          const r = items[i], id = pre + '_' + r.label, col = qbEbsSheetCol(id);
          const filled = col && (col.v[1] || col.f[1] || col.v[5]);
          const dest = filled ? '이미 있음 (건너뜀)' : col ? qbColLetter(col.col + 1) + '열 빈 칸에 채움' : '새 열로 추가';
          const nOpt = r.v.slice(10, 15).filter(Boolean).length, nBox = r.v.slice(6, 10).filter(Boolean).length;
          return `<label class="qb-pr${r.warnings.length ? ' has-warn' : ''}"><input type="checkbox" data-pi="${i}" data-u="${qbAttr(g.k)}"${filled ? ' disabled' : ' checked'}>
            <span class="qb-pr-main"><b>${qbEsc(r.label)}</b> <span class="qb-item-type">${qbEsc(r.type || '유형?')}</span> <span class="qb-muted">${qbEsc(dest)} · ${qbEsc(r.code)}</span><br>
            <span class="qb-pr-stem">${qbEsc(r.v[5])}</span><br>
            <span class="qb-muted">지문 ${nBox}칸 · 선택지 ${nOpt}개${r.link ? ' · 🔗 묶음 지문 연결' : ''}${key && key[r.label] && key[r.label].ans ? ' · 정답 ' + '①②③④⑤'[key[r.label].ans - 1] : ''}</span>
            ${r.warnings.length ? '<span class="qb-pr-warn">' + r.warnings.map(qbEsc).join('<br>') + '</span>' : ''}</span></label>`;
        }).join('');
    }).join('');
  qbEbsCount();
}
function qbEbsCount() {
  const btn = document.querySelector('#qbModal [data-qb="paste-import"]');
  if (!btn) return;
  const n = document.querySelectorAll('#qbPasteOut input[data-pi]:checked').length;
  btn.disabled = !n;
  btn.textContent = `편집기로 가져오기 (${n}문항)`;
}
function qbEbsImport() {
  const pre = (QB_EBS.prefix || '').trim();
  if (!pre) { showToast('문항 ID 앞부분을 적어 주세요. (예: h3_27_ST)', 'error'); return; }
  const picks = [...document.querySelectorAll('#qbPasteOut input[data-pi]:checked')].map(x => QB_EBS.items[Number(x.dataset.pi)]);
  if (!picks.length) { showToast('가져올 문항을 고르세요.', 'error'); return; }
  const withKey = QB_EBS.key && (document.getElementById('qbEbsKey') || {}).checked;
  const picked = new Set(picks.map(r => r.seq));
  let first = null, dropped = 0;
  picks.forEach(r => {
    const v = r.v.slice();
    const id = pre + '_' + r.label;
    v[0] = id;
    let link = r.link;
    if (link && !picked.has(link.head)) { link = null; dropped++; }      // 묶음 첫 문항을 안 가져오면 연결하지 않습니다
    if (withKey && QB_EBS.key[r.label]) {
      const k = QB_EBS.key[r.label];
      if (k.ans) v[15] = String(k.ans);
      if (!link) v[16] = qbEbsKeyCell(QB_EBS.key, r.label, { trans: true, expl: true });
    }
    const col = qbEbsSheetCol(id);
    let d;
    if (col) {
      const o = qbOrig(String(col.col));
      for (let k = 0; k < QB_NROWS; k++) if (!v[k] && o.v[k] && !o.f[k]) v[k] = o.v[k];
      d = qbNewDraft(v, { num: r.seq, target: col.col, link: link, warnings: r.warnings });
      o.f.forEach((f, k) => { if (f && !v[k]) QB.work[d.key].f[k] = f; });
    } else d = qbNewDraft(v, { num: r.seq, link: link, warnings: r.warnings });
    if (!first) first = d.key;
  });
  qbCloseModal();
  qbSelect(first);
  showToast(`${picks.length}문항을 가져왔습니다.${dropped ? ' (묶음 첫 문항을 빼서 연결하지 못한 문항 ' + dropped + '개)' : ''} 하나씩 확인한 뒤 [모두 저장]을 누르세요.`, 'info');
}
// EBS 해설지 → 시트 문항 한 줄 계획 (문항 ID 끝 "1-G", "1-1", "T1-5"로 맞춤)
function qbEbsKeyRow(it, w, parts, over) {
  const label = String(w.v[0] || '').split('_').pop();
  const k = QB_KEY.ebs[label];
  if (!k) return null;
  const row = { key: it.key, num: label, id: w.v[0] || '', notes: [] };
  const oldAns = String(w.v[15] || '').trim();
  if (k.ans) {
    if (!oldAns) row.ans = k.ans;
    else if (oldAns !== String(k.ans)) { if (over) row.ans = k.ans; row.notes.push(`정답 다름: 시트 ${oldAns} / 해설지 ${k.ans}`); }
  }
  if (w.f[16]) row.link = String(w.f[16]).replace(/^=/, '');
  else {
    const text = qbEbsKeyCell(QB_KEY.ebs, label, parts);
    const has = !!String(w.v[16] || '').trim();
    if (!text) row.miss = true;
    else if (!has || over) { row.expl = text; row.replace = has; }
    else row.kept = true;
  }
  row.todo = row.ans != null || row.expl != null;
  return row;
}

/* ---------- 해설지 PDF → 정답·해설 ---------- */
let QB_KEY = null;
function qbKeyPaneHtml() {
  const variant = /변형$/.test(QB.sheet.name);
  return `
    <div class="qb-modal-body qb-key">
      <div class="qb-pdf-row">
        <button type="button" class="qb-btn qb-btn-primary" data-qb="key-pick">📄 해설지 PDF 고르기</button>
        <input type="file" id="qbKeyFile" accept="application/pdf,.pdf" hidden>
        <span id="qbKeyStatus" class="qb-muted">정답표와 "18. [출제의도] …" 해설을 문항 번호에 맞춰 넣습니다. <b>PDF를 이 창에 끌어다 놓아도 됩니다.</b></span>
      </div>
      ${variant ? '<div class="qb-warn">변형 문항 시트입니다. 원문 해설지와 내용이 다를 수 있어 처음에는 모두 선택 해제해 둡니다.</div>' : ''}
      <div class="qb-key-opts">
        <span class="qb-label">해설칸에 넣을 것</span>
        <label class="qb-check"><input type="checkbox" id="qbKeyTrans" checked> 해석</label>
        <label class="qb-check"><input type="checkbox" id="qbKeyExpl" checked> 풀이</label>
        <label class="qb-check" data-nonebs><input type="checkbox" id="qbKeyVocab"> 어휘</label>
        <label class="qb-check" data-ebs hidden><input type="checkbox" id="qbKeyTopic"> 소재</label>
        <label class="qb-check" data-ebs hidden><input type="checkbox" id="qbKeyStruct"> 구문(Structure in Focus)</label>
        <label class="qb-check qb-key-over"><input type="checkbox" id="qbKeyOver"> 이미 적힌 정답·해설도 바꾸기</label>
      </div>
      <div id="qbKeyOut" class="qb-key-out"><div class="qb-empty">해설지 PDF를 고르면 문항별로 무엇이 들어갈지 여기에 보입니다.</div></div>
      <details class="qb-key-manual"><summary>해설지가 없을 때: 정답 번호만 붙여넣기</summary>${qbBulkPaneHtml(15, true)}</details>
    </div>
    <div class="qb-modal-foot"><button type="button" class="qb-btn qb-btn-primary" data-qb="key-apply" disabled>편집기에 채우기</button>
      <button type="button" class="qb-btn" data-qb="close-modal">닫기</button></div>`;
}
function qbKeyLoad(file) {
  if (!file) return;
  const status = document.getElementById('qbKeyStatus');
  const say = m => { if (status) status.innerHTML = m; };
  say('해설지를 읽는 중... (처음 한 번은 읽기 도구를 받느라 몇 초 걸립니다)');
  file.arrayBuffer().then(buf => qbLoadPdfJs().then(lib => qbPdfToText(lib, new Uint8Array(buf.slice(0))).then(res => {
      // EBS 「정답과 해설」(Gateway·Exercises·Solution Guide)
      if (/ateway/.test(res.text) && (res.text.match(/Solution Guide/g) || []).length >= 5) {
        const ebs = qbIsEbsText(res.text) ? qbParseEbs(res.text).key : qbParseEbsKey(res.text);
        if (ebs && Object.keys(ebs).length) return { ebs: ebs, pages: res.stats.pages };
      }
      return qbPdfKeyParse(lib, new Uint8Array(buf));
    })))
    .then(key => {
      const box = document.querySelector('#qbModal .qb-key-opts');
      if (box) {
        box.querySelectorAll('[data-ebs]').forEach(x => { x.hidden = !key.ebs; });
        box.querySelectorAll('[data-nonebs]').forEach(x => { x.hidden = !!key.ebs; });
      }
      if (key.ebs) {
        QB_KEY = key;
        const n = Object.keys(key.ebs).length, na = Object.values(key.ebs).filter(k => k.ans).length;
        say(`✅ ${qbEsc(file.name)} · ${key.pages}쪽 · EBS 교재 해설 ${n}문항 (정답 ${na}개) — 문항 ID 끝(예: 1-G, 1-1, T1-5)으로 맞춥니다.`);
        qbKeyRender();
        return;
      }
      const nums = Object.keys(key.items).map(Number).filter(n => n >= 18);
      if (!nums.length && !Object.keys(key.answers).length) throw new Error('"18. [출제의도]" 같은 문항 표시나 정답표를 찾지 못했습니다.');
      QB_KEY = key;
      say(`✅ ${qbEsc(file.name)} · ${key.pages}쪽 · 정답 ${Object.keys(key.answers).length}개 · 해설 ${nums.length}문항${key.groups.length ? ' · 장문 묶음 ' + key.groups.filter(g => g.from >= 18).map(g => g.from + '~' + g.to).join(', ') : ''}`);
      qbKeyRender();
    })
    .catch(err => say('<span style="color:#b91c1c">해설지를 읽지 못했습니다: ' + qbEsc(err.message || err) + '</span>'));
}
// 시트 문항마다 무엇을 넣을지 계산합니다.
function qbKeyPlan() {
  if (!QB_KEY) return [];
  const parts = { trans: document.getElementById('qbKeyTrans').checked, expl: document.getElementById('qbKeyExpl').checked, vocab: document.getElementById('qbKeyVocab').checked };
  const over = document.getElementById('qbKeyOver').checked;
  if (QB_KEY.ebs) parts.topic = !!(document.getElementById('qbKeyTopic') || {}).checked, parts.struct = !!(document.getElementById('qbKeyStruct') || {}).checked;
  return qbListItems().map(it => {
    const w = qbWork(it.key);
    if (QB_KEY.ebs) return qbEbsKeyRow(it, w, parts, over);
    const num = (it.draft && it.draft.num) || qbNumOf(w.v[0]);
    if (!num) return null;
    const row = { key: it.key, num: num, id: w.v[0] || '', notes: [] };
    const ans = QB_KEY.answers[num];
    const oldAns = String(w.v[15] || '').trim();
    if (ans) {
      if (!oldAns) row.ans = ans;
      else if (oldAns !== String(ans)) { if (over) row.ans = ans; row.notes.push(`정답 다름: 시트 ${oldAns} / 해설지 ${ans}`); }
    }
    if (w.f[16]) row.link = String(w.f[16]).replace(/^=/, '');
    else {
      const g = QB_KEY.groups.find(x => num >= x.from && num <= x.to);
      const text = qbKeyCell(QB_KEY, num, parts, g ? num === g.from : false);
      const has = !!String(w.v[16] || '').trim();
      if (!text) row.miss = true;
      else if (!has || over) { row.expl = text; row.replace = has; }
      else row.kept = true;
    }
    row.todo = row.ans != null || row.expl != null;
    return row;
  }).filter(Boolean);
}
function qbKeyRender() {
  const out = document.getElementById('qbKeyOut');
  const btn = document.querySelector('#qbModal [data-qb="key-apply"]');
  if (!out || !QB_KEY) return;
  const plan = qbKeyPlan();
  const variant = /변형$/.test(QB.sheet.name);
  const prevOff = new Set([...out.querySelectorAll('input[data-ki]:not(:checked):not(:disabled)')].map(x => x.dataset.ki));
  const first = !out.querySelector('input[data-ki]');
  const diff = plan.filter(r => r.notes.some(x => x.indexOf('정답 다름') === 0)).length;
  const head = diff >= 3 ? `<div class="qb-warn" style="margin:8px">정답이 ${diff}문항이나 시트와 다릅니다. <b>다른 시험의 해설지</b>가 아닌지 확인해 주세요.</div>` : '';
  out.innerHTML = plan.length ? head + '<table class="qb-key-table"><thead><tr><th></th><th>문항</th><th>정답</th><th>해설</th></tr></thead><tbody>' + plan.map(r => {
    const on = r.todo && !(first ? variant : prevOff.has(r.key));
    const hasAns = QB_KEY.ebs ? !!(QB_KEY.ebs[r.num] && QB_KEY.ebs[r.num].ans) : !!QB_KEY.answers[r.num];
    const ansCell = r.ans != null ? `<b>${'①②③④⑤'[r.ans - 1]}</b>` : '<span class="qb-muted">' + (hasAns ? '그대로' : '해설지에 없음') + '</span>';
    let explCell;
    if (r.link) explCell = `<span class="qb-muted">🔗 ${qbEsc(r.link)} 해설을 함께 씀</span>`;
    else if (r.miss) explCell = '<span class="qb-muted">해설지에 없음</span>';
    else if (r.kept) explCell = '<span class="qb-muted">이미 있음 (그대로)</span>';
    else explCell = `${r.replace ? '<span class="qb-chip qb-chip-dirty">바꿈</span> ' : ''}<span class="qb-key-snip" title="${qbAttr(r.expl.replace(/<[^>]+>/g, ''))}">${qbEsc(r.expl.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').slice(0, 70))}…</span>`;
    return `<tr class="${r.todo ? '' : 'is-skip'}${r.notes.length ? ' has-warn' : ''}"><td><input type="checkbox" data-ki="${qbAttr(r.key)}"${on ? ' checked' : ''}${r.todo ? '' : ' disabled'}></td>
      <td><b>${QB_KEY.ebs ? qbEsc(r.num) : r.num + '번'}</b><br><span class="qb-muted">${qbEsc(qbShortId(r.id))}</span></td><td>${ansCell}</td>
      <td>${explCell}${r.notes.length ? '<div class="qb-pr-warn">' + r.notes.map(qbEsc).join('<br>') + '</div>' : ''}</td></tr>`;
  }).join('') + '</tbody></table>' : '<div class="qb-warn">' + (QB_KEY.ebs ? '이 시트에 해설지와 맞는 문항 ID(…_1-G, …_1-1, …_T1-5)가 없습니다.' : '이 시트의 문항 ID에서 번호를 읽지 못했습니다.') + '</div>';
  const n = out.querySelectorAll('input[data-ki]:checked').length;
  btn.disabled = !n;
  btn.textContent = `편집기에 채우기 (${n}문항)`;
}
function qbKeyApply() {
  const pick = new Set([...document.querySelectorAll('#qbKeyOut input[data-ki]:checked')].map(x => x.dataset.ki));
  const plan = qbKeyPlan().filter(r => pick.has(r.key) && r.todo);
  if (!plan.length) { showToast('채울 문항을 고르세요.', 'error'); return; }
  plan.forEach(r => {
    const w = qbWork(r.key);
    if (r.ans != null) w.v[15] = String(r.ans);
    if (r.expl != null) w.v[16] = r.expl;
  });
  qbCloseModal();
  qbRenderList();
  if (QB.sel != null) qbRenderForm(); else qbSelect(plan[0].key);
  showToast(`${plan.length}문항에 정답·해설을 채웠습니다. 확인한 뒤 [모두 저장]을 누르세요.`, 'info');
}

/* ---------- 난이도·정답 일괄 입력 ---------- */
// 외부(ChatGPT 등)에서 받은 "8	7	10	6	9" 같은 숫자 줄을 목록 순서대로 채웁니다.
// field 4 = 난이도, 15 = 정답. inner: 다른 탭 안에 넣을 때(바닥 버튼 없이 자체 버튼)
function qbBulkPaneHtml(field, inner) {
  const items = qbListItems();
  let startKey = QB.sel;
  if (startKey == null) { const k = items.find(it => ((it.draft && it.draft.num) || qbNumOf(qbWork(it.key).v[0])) === 18); startKey = k ? k.key : (items[0] && items[0].key); }
  const opts = items.map(it => {
    const w = qbWork(it.key);
    const n = (it.draft && it.draft.num) || qbNumOf(w.v[0]);
    return `<option value="${qbAttr(it.key)}"${startKey === it.key ? ' selected' : ''}>${qbEsc(qbShortId(w.v[0]) || (n ? n + '번' : '(새 문항)'))}${w.v[2] ? ' · ' + qbEsc(w.v[2]) : ''}</option>`;
  }).join('');
  const what = field === 4 ? '난이도 (1~15)' : '정답 번호 (1~5, ①~⑤)';
  const body = `
      <div class="qb-bulk" data-bulk="${field}">
        ${field === 4 ? '<div class="qb-muted">ChatGPT 등에서 받은 난이도 숫자(예: <code>8	7	10	6	9</code>)를 그대로 붙여넣으면 목록 순서대로 채웁니다.</div>' : ''}
        <div class="qb-bulk-opts">
          <label class="qb-label">첫 숫자를 넣을 문항</label>
          <select data-b="start">${opts}</select>
          <label class="qb-check"><input type="checkbox" data-b="skip" checked> 숨긴 문항 건너뛰기</label>
        </div>
        <textarea data-b="text" rows="4" spellcheck="false" aria-label="${what}" placeholder="${field === 4 ? '8	7	10	6	9' : '① ③ 2 5 4'}\n(탭·띄어쓰기·쉼표·줄바꿈 모두 됩니다. \`\`\`text 같은 코드 블록 표시도 알아서 뺍니다.)"></textarea>
        <div data-b="out" class="qb-key-out"><div class="qb-empty">숫자를 붙여넣으면 어느 문항에 들어갈지 여기에 보입니다.</div></div>
        ${inner ? '<div class="qb-bulk-inner-foot"><button type="button" class="qb-btn qb-btn-primary" data-qb="bulk-apply" data-field="15" disabled>정답 채우기</button></div>' : ''}
      </div>`;
  if (inner) return body;
  return `<div class="qb-modal-body">${body}</div>
    <div class="qb-modal-foot"><button type="button" class="qb-btn qb-btn-primary" data-qb="bulk-apply" data-field="${field}" disabled>편집기에 채우기</button>
      <button type="button" class="qb-btn" data-qb="close-modal">닫기</button></div>`;
}
const qbBulkRoot = field => document.querySelector('#qbModal [data-bulk="' + field + '"]');
const qbBulkBtn = field => document.querySelector('#qbModal [data-qb="bulk-apply"][data-field="' + field + '"]');
function qbBulkValues(text, field) {
  const circ = { '①': 1, '②': 2, '③': 3, '④': 4, '⑤': 5 };
  const body = String(text || '').replace(/```[a-z]*\s*/gi, '').replace(/[①②③④⑤]/g, m => ' ' + circ[m] + ' ');
  return (body.match(/\d+(?:\.\d+)?/g) || []).map(Number).map(n => (field === 4 && n % 1) ? Math.round(n) : n);
}
function qbBulkPlan(field) {
  const root = qbBulkRoot(field);
  const vals = qbBulkValues(root.querySelector('[data-b="text"]').value, field);
  const skipHidden = root.querySelector('[data-b="skip"]').checked;
  const start = root.querySelector('[data-b="start"]').value;
  const items = qbListItems();
  let i = items.findIndex(it => it.key === start);
  if (i < 0) i = 0;
  const plan = [];
  let vi = 0;
  for (; i < items.length && vi < vals.length; i++) {
    const it = items[i];
    if (skipHidden && it.col && it.col.hidden) continue;
    const w = qbWork(it.key);
    const n = vals[vi++];
    const row = { key: it.key, label: qbShortId(w.v[0]) || '(새 문항)', type: w.v[2] || '', old: w.f[field] ? '(수식)' : String(w.v[field] == null ? '' : w.v[field]), val: n, field: field };
    const max = field === 4 ? 15 : 5;
    if (w.f[field]) row.err = '수식으로 연결된 칸이라 건너뜁니다';
    else if (!(n >= 1 && n <= max && n % 1 === 0)) row.err = `1~${max} 사이 숫자가 아닙니다`;
    plan.push(row);
  }
  return { plan, extra: vals.length - vi, count: vals.length, field };
}
function qbBulkRender(field) {
  const root = qbBulkRoot(field);
  if (!root) return;
  const out = root.querySelector('[data-b="out"]'), btn = qbBulkBtn(field);
  const label = field === 15 ? '정답 채우기' : '편집기에 채우기';
  const { plan, extra, count } = qbBulkPlan(field);
  if (!count) { out.innerHTML = '<div class="qb-empty">숫자를 붙여넣으면 어느 문항에 들어갈지 여기에 보입니다.</div>'; btn.disabled = true; btn.textContent = label; return; }
  const ok = plan.filter(r => !r.err).length;
  const fmt = v => field === 15 && /^[1-5]$/.test(String(v)) ? '①②③④⑤'[Number(v) - 1] : qbEsc(v);
  out.innerHTML = `<div class="qb-paste-sum" style="margin:8px">숫자 ${count}개 → ${ok}문항에 넣습니다.${extra > 0 ? ` <b style="color:#b91c1c">남는 숫자 ${extra}개</b>(뒤에 문항이 없음)` : ''}</div>` +
    '<table class="qb-key-table"><thead><tr><th></th><th>문항</th><th>지금</th><th>새 값</th></tr></thead><tbody>' + plan.map((r, k) =>
      `<tr class="${r.err ? 'is-skip has-warn' : ''}"><td>${k + 1}</td><td><b>${qbEsc(r.label)}</b> <span class="qb-muted">${qbEsc(r.type)}</span></td>
       <td class="qb-muted">${r.old === '' ? '-' : fmt(r.old)}</td>
       <td><b>${fmt(r.val)}</b>${r.err ? '<div class="qb-pr-warn">' + qbEsc(r.err) + '</div>' : (r.old !== '' && r.old !== String(r.val) ? ' <span class="qb-chip qb-chip-dirty">바꿈</span>' : '')}</td></tr>`).join('') + '</tbody></table>';
  btn.disabled = !ok;
  btn.textContent = `${label} (${ok}문항)`;
}
function qbBulkApply(field) {
  const { plan } = qbBulkPlan(field);
  const ok = plan.filter(r => !r.err);
  if (!ok.length) return;
  ok.forEach(r => { qbWork(r.key).v[field] = String(r.val); });
  qbCloseModal();
  qbRenderList();
  if (QB.sel != null) qbRenderForm();
  showToast(`${ok.length}문항의 ${field === 4 ? '난이도' : '정답'}를 채웠습니다. 확인한 뒤 [모두 저장]을 누르세요.`, 'info');
}

/* ---------- PDF 끌어다 놓기 ----------
 * 가져오기 창 아무 곳에나 PDF를 끌어다 놓으면 지금 보고 있는 탭에 맞게 읽습니다.
 *  - [문제] 탭: 문제 PDF로 읽음 (해설지면 자동으로 [정답·해설] 탭으로 넘김)
 *  - [정답·해설] 탭: 해설지 PDF로 읽음
 *  - [난이도] 탭: 문제 탭으로 옮겨서 문제 PDF로 읽음
 */
function qbDragHasFile(e) {
  const t = e.dataTransfer && e.dataTransfer.types;
  return !!t && Array.from(t).indexOf('Files') !== -1;
}
function qbBindPdfDrop(page) {
  let depth = 0;
  const box = () => document.querySelector('#qbModal:not([hidden]) .qb-modal-box[data-tab]');
  const setOver = on => { const b = box(); if (b) b.classList.toggle('qb-drag-over', on); };
  page.addEventListener('dragenter', e => {
    if (!qbDragHasFile(e) || !box() || !e.target.closest('#qbModal')) return;
    e.preventDefault(); depth++; setOver(true);
  });
  page.addEventListener('dragover', e => {
    if (!qbDragHasFile(e) || !e.target.closest('#qbModal')) return;
    e.preventDefault(); // 브라우저가 PDF를 새 탭으로 열지 않게
    if (e.dataTransfer) e.dataTransfer.dropEffect = box() ? 'copy' : 'none';
  });
  page.addEventListener('dragleave', e => {
    if (!qbDragHasFile(e) || !e.target.closest('#qbModal')) return;
    depth = Math.max(0, depth - 1); if (!depth) setOver(false);
  });
  page.addEventListener('drop', e => {
    if (!qbDragHasFile(e) || !e.target.closest('#qbModal')) return;
    e.preventDefault(); depth = 0; setOver(false);
    const b = box();
    if (!b) return;
    const files = Array.from(e.dataTransfer.files || []);
    const tab = b.dataset.tab;
    if (tab === 'key') {
      const pdf = files.find(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
      if (!pdf) { showToast('해설지는 PDF 파일만 넣을 수 있습니다.', 'error'); return; }
      qbKeyLoad(pdf);
    } else { if (tab !== 'q') qbImportTab('q'); qbImportFiles(files); }
  });
}

/* ---------- 이벤트 ---------- */
function qbBind() {
  if (QB.bound) return;
  const page = document.getElementById('qbankPage');
  if (!page) return;
  QB.bound = true;
  qbBindPdfDrop(page);
  page.addEventListener('change', e => {
    if (e.target.id === 'qbSheetSelect') qbOpenSheet(e.target.value);
    if (e.target.id === 'qbGroupBy') { QB.groupBy = e.target.value; try { localStorage.setItem('k2qbGroupBy', QB.groupBy); } catch (er) {} qbRenderList(); }
    if (e.target.dataset && e.target.dataset.tbk != null) qbTableCell(e.target);
    if (e.target.id === 'qbShowAns') { QB.showAns = e.target.checked; qbRenderPreview(); }
    if (e.target.id === 'qbPdfFile') { qbImportFiles(e.target.files); e.target.value = ''; }
    if (e.target.id === 'qbAiDir') qbAiReadDir(e.target.files);
    const bk = e.target.closest && e.target.closest('[data-bulk]');
    if (bk && (e.target.dataset.b === 'start' || e.target.dataset.b === 'skip')) qbBulkRender(Number(bk.dataset.bulk));
    if (e.target.dataset && e.target.dataset.pu != null) {       // EBS: 강 전체 선택/해제
      document.querySelectorAll('#qbPasteOut input[data-pi][data-u="' + e.target.dataset.pu + '"]').forEach(x => { if (!x.disabled) x.checked = e.target.checked; });
    }
    if (e.target.id === 'qbEbsPrefix') { QB_EBS && (QB_EBS.prefix = e.target.value.trim()); qbEbsRender(); }
    if (e.target.dataset && (e.target.dataset.pi != null || e.target.dataset.pu != null) && QB_EBS) qbEbsCount();
    if (e.target.id === 'qbKeyFile') { qbKeyLoad(e.target.files && e.target.files[0]); e.target.value = ''; }
    if (/^qbKey(Trans|Expl|Vocab|Over|Topic|Struct)$/.test(e.target.id) || (e.target.dataset && e.target.dataset.ki != null)) {
      if (e.target.dataset && e.target.dataset.ki != null) { const n = document.querySelectorAll('#qbKeyOut input[data-ki]:checked').length; const b = document.querySelector('#qbModal [data-qb="key-apply"]'); b.disabled = !n; b.textContent = `편집기에 채우기 (${n}문항)`; }
      else qbKeyRender();
    }
  });
  page.addEventListener('input', e => {
    if (e.target.id === 'qbFilter') { qbRenderList(); if (QB.view === 'table') qbRenderForm(); return; }
    if (e.target.id === 'qbSheetFind') { qbRenderSheetTree(); return; }
    if (e.target.dataset && e.target.dataset.tbk != null && e.target.tagName === 'INPUT') { qbTableCell(e.target); return; }
    if (e.target.closest && e.target.closest('#qbStageOut')) { qbStageOnInput(e.target); return; }
    const bk = e.target.closest && e.target.closest('[data-bulk]');
    if (bk && e.target.dataset.b === 'text') { qbBulkRender(Number(bk.dataset.bulk)); return; }
    if (e.target.closest('#qbMain') && e.target.dataset && e.target.dataset.row != null) qbOnInput(e.target);
  });
  page.addEventListener('focusin', e => {
    if (e.target.closest('#qbMain') && e.target.dataset && e.target.dataset.row != null) QB.focus = e.target;
  });
  // 태그 버튼을 눌러도 입력칸의 선택 영역이 풀리지 않게 합니다. (목록 Shift 클릭 때 글자가 긁히지 않게도)
  page.addEventListener('mousedown', e => {
    if (e.target.closest('.qb-tb')) e.preventDefault();
    if ((e.shiftKey || e.ctrlKey || e.metaKey) && e.target.closest('[data-qb-item]')) e.preventDefault();
  });
  qbBindDrag(page);
  window.addEventListener('resize', () => { clearTimeout(QB.fitT); QB.fitT = setTimeout(() => { qbFitLayout(); qbFitPaper(document.getElementById('qbPreview')); }, 120); });
  document.addEventListener('keydown', qbOnShortcut);
  page.addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      if (e.shiftKey) { const ks = qbDirtyKeys(); if (ks.length) qbSave(ks); return; }      // Ctrl+Shift+S: 모두 저장
      if (QB.sel != null && qbIsDirty(QB.sel)) qbSave([QB.sel]);
      return;
    }
    if (mod && e.key === 'Enter' && QB.view !== 'table' && QB.sel != null && document.getElementById('qbModal').hidden) {   // Ctrl+Enter: 확인 완료하고 다음
      e.preventDefault();
      const it = qbListItems().find(x => x.key === QB.sel);
      if (it && qbChecksOf(it).length) qbChkDoneNext(); else qbNav(1);
      return;
    }
    if (mod && !e.shiftKey && !e.altKey && e.target.matches && e.target.matches('#qbMain textarea.qb-ta')) {
      const k = e.key.toLowerCase();
      if (k === 'u' || k === 'b' || k === 'i') { e.preventDefault(); QB.focus = e.target; qbWrapTag(k); }
    }
    if (e.key === 'Enter' && e.target.id === 'qbImgInput') { e.preventDefault(); qbInsertImage(); }
    if (e.key === 'Escape' && !document.getElementById('qbModal').hidden) qbCloseModal();
  });
  page.addEventListener('click', e => {
    if (e.target.dataset && e.target.dataset.tsel != null) { qbTableSel(e.target, e); return; }
    const item = e.target.closest('[data-qb-item]');
    if (item) { if (!QB.suppressClick) qbClickItem(item.dataset.qbItem, e); return; }
    const tag = e.target.closest('.qb-tb');
    if (tag) {
      if (tag.dataset.qbIns) { const el = qbTarget(); if (el) qbReplaceSel(el, () => ({ text: tag.dataset.qbIns })); return; }
      if (tag.dataset.qbTag) qbWrapTag(tag.dataset.qbTag); else if (tag.dataset.qbAct) qbToolAct(tag.dataset.qbAct, tag);
      return;
    }
    if (e.target.id === 'qbModal') { qbCloseModal(); return; }
    const b = e.target.closest('[data-qb]');
    if (!b || b.disabled) return;
    const act = b.dataset.qb;
    const key = QB.sel;
    if (act === 'reload-sheets') qbLoadSheets();
    else if (act === 'new-sheet') qbNewSheetDialog();
    else if (act === 'src-edit') qbSrcDialog();
    else if (act === 'src-apply') qbSrcApply();
    else if (act === 'create-sheet') qbCreateSheet();
    else if (act === 'add') qbAddQuestion();
    else if (act === 'import') qbImportDialog();
    else if (act === 'imp-tab') qbImportTab(b.dataset.tab);
    else if (act === 'paste-parse') qbPasteParse();
    else if (act === 'pdf-pick') qbPdfPick();
    else if (act === 'bulk-apply') qbBulkApply(Number(b.dataset.field));
    else if (act === 'key-pick') { const inp = document.getElementById('qbKeyFile'); if (inp) inp.click(); }
    else if (act === 'key-apply') qbKeyApply();
    else if (act === 'prev-print' || act === 'prev-online') {
      QB.prevMode = act === 'prev-print' ? 'print' : 'online';
      document.querySelectorAll('#qbankPage .qb-seg-btn').forEach(x => x.classList.toggle('active', x.dataset.qb === act));
      qbRenderPreview();
    }
    else if (act === 'paste-import') { if (QB_EBS) qbEbsImport(); else qbPasteImport(); }
    else if (act === 'close-modal') qbCloseModal();
    else if (act === 'save-all') qbSave(qbDirtyKeys());
    else if (act === 'save-one' && key != null) qbSave([key]);
    else if (act === 'revert' && key != null) { delete QB.work[key]; qbRenderList(); qbRenderForm(); }
    else if (act === 'chk-done') qbChkDone(QB.sel);
    else if (act === 'chk-next') qbChkDoneNext();
    else if (act === 'keys') qbKeysHelp();
    else if (act === 'del') qbDeleteSelected();
    else if (act === 'nav') qbNav(Number(b.dataset.d));
    else if (act === 'step') qbStep(b.dataset.step);
    else if (act === 'sheet-toggle') qbSheetPanel((document.getElementById('qbSheetPanel') || {}).hidden);
    else if (act === 'sheet-open') { const sel = document.getElementById('qbSheetSelect'); if (sel) sel.value = b.dataset.name; qbOpenSheet(b.dataset.name); }
    else if (act === 'nodiff') { QB.noDiffOnly = !QB.noDiffOnly; qbRenderSheetTree(); }
    else if (act === 'nodiff-retry') { QB.noDiffErr = false; QB.noDiff = null; qbRenderSheetTree(); qbLoadNoDiff(); }
    else if (act === 'grp-toggle') { QB.groupClosed = QB.groupClosed || {}; QB.groupClosed[b.dataset.g] = !QB.groupClosed[b.dataset.g]; qbRenderList(); }
    else if (act === 'prev-toggle') { QB.prevClosed = !QB.prevClosed; try { localStorage.setItem('k2qbPrevClosed', QB.prevClosed ? '1' : '0'); } catch (e) {} qbApplyLayoutState(); if (!QB.prevClosed) qbRenderPreview(); }
    else if (act === 'view') { QB.view = b.dataset.v === 'table' ? 'table' : 'list'; qbApplyLayoutState(); qbRenderList(); qbRenderForm(); }
    else if (act === 'tb-apply') qbTableApply();
    else if (act === 'tb-done') qbTableDone();
    else if (act === 'tb-open') { QB.view = 'list'; qbApplyLayoutState(); qbSelect(b.dataset.k); }
    else if (act === 'list-filter') { QB.listFilter = b.dataset.f; qbRenderList(); if (QB.view === 'table') qbRenderForm(); }
    else if (act === 'drop-draft' && key != null) showCustomConfirm('이 새 문항을 버릴까요? (시트에는 아직 저장되지 않았습니다)', () => qbDropDraft(key));
    else if (act === 'stage-move') qbStageMoveDialog();
    else if (act === 'stage-run') qbStageMoveRun();
    else if (act === 'stage-book-new') qbStageBookNew(b.dataset.kind, b.dataset.book);
    else if (act === 'ai-diff') qbAiDiffStart();
    else if (act === 'ai-set') qbAiSettingsDialog();
    else if (act === 'ai-save') qbAiSaveSettings();
    else if (act === 'ai-clear') qbAiClear();
    else if (act === 'ai-models') qbAiLoadModels();
    else if (act === 'ai-stop') qbAiStop();
    else if (act === 'multi-clear') qbSelect(QB.sel);
    else if (act === 'multi-apply') qbMultiApply();
    else if (act === 'multi-hide') qbMultiHidden(true);
    else if (act === 'multi-show') qbMultiHidden(false);
    else if (act === 'hide') qbSetHidden(true);
    else if (act === 'unhide') qbSetHidden(false);
    else if (act === 'img-insert') qbInsertImage();
    else if (act === 'ans' && key != null) {
      const inp = document.getElementById('qbF15');
      if (inp) { inp.value = b.dataset.n; qbOnInput(inp); }
    } else if (act === 'unlink' && key != null) {
      const r = Number(b.dataset.row), w = qbWork(key), o = qbOrig(key);
      w.f[r] = ''; w.v[r] = o ? o.v[r] : '';
      qbRenderForm(); qbRenderList();
    } else if (act === 'add-box' && key != null) {
      const w = qbWork(key);
      const vis = x => w.v[x] || w.f[x] || (w.extraBoxes || 0) >= x - 6;
      const r = [7, 8, 9].find(x => !vis(x));
      if (r != null) {
        w.extraBoxes = r - 6;
        qbRenderForm();
        const ta = document.getElementById('qbF' + r);
        if (ta) ta.focus();
      }
    }
  });
  window.addEventListener('beforeunload', e => {
    if (qbDirtyKeys().length) { e.preventDefault(); e.returnValue = '저장하지 않은 문제은행 변경이 있습니다.'; }
  });
}
