# 단어 엑셀(단어 통합 / 숙어 통합 시트) → dict-ko.json(뜻) + dict-rel.json(유의어·반의어·파생어·혼동어휘)
# 사용법: python make_dict.py 단어엑셀.xlsx ../dict-ko.json
#  - 첫 열 = 영어, '뜻1·뜻2…' 칸 = 뜻. 같은 단어가 여러 번 나오면 뜻을 합칩니다(앞 시트 우선).
#  - '유의어·반의어·파생어·혼동어휘' 칸이 있으면 쉼표로 나눠 dict-rel.json에 넣습니다(같은 폴더에 만듦).
#    이 칸은 make_relations.py로 자동으로 채운 뒤, 필요하면 손으로 고쳐서 쓰면 됩니다.
#  - "correspond to[with]" → "correspond to", "correspond with" 둘 다 찾을 수 있게 넣습니다.
#  - 끝에 붙은 "??" 같은 깨진 글자는 지웁니다.
import sys, os, re, json, itertools
import openpyxl

REL_KEYS = [('유의어', 's'), ('반의어', 'a'), ('파생어', 'd'), ('혼동어휘', 'c')]

def clean(s):
    return re.sub(r'\s+', ' ', str(s)).strip()

def variants(key):
    k = re.sub(r'\?+', '', key).strip()
    k = re.sub(r'\s+', ' ', k)
    out = [k]
    if '[' in k:
        parts = re.split(r'(\S*\[[^\]]*\])', k)
        opts = []
        for p in parts:
            m = re.fullmatch(r'(\S*)\[([^\]]*)\]', p)
            if m:
                alts = [m.group(1)] + [a.strip() for a in re.split(r'[,/]', m.group(2)) if a.strip()]
                opts.append(alts)
            else:
                opts.append([p])
        combos = [''.join(c) for c in itertools.product(*opts)][:8]
        out = [re.sub(r'\s+', ' ', c).strip() for c in combos]
    # "(to/with)" 같은 생략 가능한 부분은 빼고도 찾을 수 있게
    more = []
    for o in out:
        if '(' in o:
            more.append(re.sub(r'\s*\([^)]*\)', '', o).strip())
    return [v for v in dict.fromkeys(out + more) if v]

def main(src, dst):
    wb = openpyxl.load_workbook(src, read_only=True)
    D, REL = {}, {}
    for ws in wb.worksheets:
        rows = ws.iter_rows(values_only=True)
        heads = [clean(h) if h is not None else '' for h in next(rows, [])]
        mean_cols = [i for i, h in enumerate(heads) if i > 0 and h.startswith('뜻')]
        if not mean_cols:   # 예전 파일(머리말 없음): 둘째 열부터 전부 뜻
            mean_cols = list(range(1, len(heads)))
        rel_cols = [(heads.index(h), k) for h, k in REL_KEYS if h in heads]
        for row in rows:
            if not row or row[0] is None:
                continue
            word = clean(row[0])
            means = [clean(row[i]) for i in mean_cols if i < len(row) and row[i] is not None and clean(row[i])]
            if not word or not means:
                continue
            keys = variants(word.lower())
            for k in keys:
                cur = D.setdefault(k, [])
                for m in means:
                    if m not in cur:
                        cur.append(m)
            rel = {}
            for i, key in rel_cols:
                v = row[i] if i < len(row) else None
                if v is None: continue
                lst = [clean(x).lower() for x in re.split(r'[,;]', str(v)) if clean(x)]
                if lst: rel[key] = lst
            if rel:
                for k in keys[:1]:
                    cur = REL.setdefault(k, {})
                    for key, lst in rel.items():
                        cur[key] = list(dict.fromkeys(cur.get(key, []) + lst))
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(D, f, ensure_ascii=False, separators=(',', ':'))
    print(len(D), 'words →', dst)
    if REL:
        rel_dst = os.path.join(os.path.dirname(os.path.abspath(dst)), 'dict-rel.json')
        with open(rel_dst, 'w', encoding='utf-8') as f:
            json.dump(REL, f, ensure_ascii=False, separators=(',', ':'))
        print(len(REL), 'words(관련어) →', rel_dst)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'dict-ko.json')
