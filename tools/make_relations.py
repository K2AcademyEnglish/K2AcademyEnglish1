# 단어 엑셀에 유의어·반의어·파생어·혼동어휘 칸을 채웁니다.
# 사용법: python make_relations.py 단어엑셀.xlsx 결과.xlsx
#  - '단어 통합' 시트: 뜻5 옆(G~J)에 유의어 / 반의어 / 파생어 / 혼동어휘
#  - '숙어 통합' 시트: 마지막 뜻 칸 옆에 유의어 / 반의어
#  - 이미 손으로 적어 둔 칸(값이 있는 칸)은 덮어쓰지 않습니다. 다시 계산하려면 그 칸을 비우고 돌리세요.
#  - 모든 관계는 이 엑셀에 있는 단어끼리만 찾습니다(학원 단어장 기준).
import sys, re, collections, openpyxl
from openpyxl.styles import Font, PatternFill, Alignment

REL_HEADS = ['유의어', '반의어', '파생어', '혼동어휘']
SUF = sorted(set(['ically','ational','ization','isation','iveness','fulness','lessness','ability','ibility','ation','ition','ement','ments','ment','ness','ity','ance','ence','ancy','ency','ive','ous','ious','eous','ial','al','ful','less','able','ible','ly','er','or','ist','ism','ize','ise','ify','ate','ed','ing','ic','ical','ary','ery','ory','ure','ant','ent','age','ship','hood','sion','tion','s','y']), key=len, reverse=True)
KSUF = sorted(['하는','하게','하다','되다','시키다','적으로','적인','스러운','스럽게','로운','롭게','한','히','적','의','성','함','됨','화','자','가','인','는','을','를','이'], key=len, reverse=True)

def clean(s): return re.sub(r'\s+', ' ', str(s)).strip()
def root(w):
    r = w
    for _ in range(3):
        s = next((x for x in SUF if r.endswith(x) and len(r) - len(x) >= 4), None)
        if not s: break
        r = r[:-len(s)]
    if len(r) > 4: r = re.sub(r'[eiy]$', '', r)
    if len(r) > 4 and r[-1] == r[-2] and r[-1] not in 'aeiou': r = r[:-1]
    return r
def norm_meaning(m):
    m = re.sub(r'\([^)]*\)|\[[^\]]*\]', '', m); m = re.sub(r'[~∼]\S*\s*', '', m); m = re.sub(r'\s+', '', m)
    return m.strip('.,')
def kstems(ms):
    out = set()
    for m in ms:
        m = re.sub(r'\([^)]*\)|\[[^\]]*\]', '', m); m = re.sub(r'[~∼]\S*', '', m)
        for part in re.split(r'[,;/·]', m):
            ws = part.strip().split()
            t = re.sub(r'[^가-힣]', '', ws[-1] if ws else '')
            for _ in range(2):
                s = next((x for x in KSUF if t.endswith(x) and len(t) - len(x) >= 2), None)
                if not s: break
                t = t[:-len(s)]
            if len(t) >= 2: out.add(t[:2])
    return out
def neg_meaning(ms):
    return any(re.search(r'^(불|비|무|부|몰|미|반)|않|없|못|싫|잃', re.sub(r'\([^)]*\)|[~∼]\S*', '', m).strip()) for m in ms)
def lev(a, b, cap):
    # 편집 거리(바로 옆 두 글자 자리 바꿈도 1번으로 셈: quiet / quite)
    if abs(len(a) - len(b)) > cap: return cap + 1
    la, lb = len(a), len(b)
    d = [[0] * (lb + 1) for _ in range(la + 1)]
    for i in range(la + 1): d[i][0] = i
    for j in range(lb + 1): d[0][j] = j
    for i in range(1, la + 1):
        best = cap + 1
        for j in range(1, lb + 1):
            c = 0 if a[i - 1] == b[j - 1] else 1
            v = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]: v = min(v, d[i - 2][j - 2] + 1)
            d[i][j] = v; best = min(best, v)
        if best > cap: return cap + 1
    return d[la][lb]
def inflected(a, b):
    """b가 a의 단순 변형(복수·과거·-ing·-ly)인지"""
    if not a: return False
    forms = {a + 's', a + 'es', a + 'd', a + 'ed', a + 'ing', a + 'ly', a + 'er', a + 'est'}
    if a.endswith('e'): forms |= {a[:-1] + 'ing', a[:-1] + 'er'}
    if a.endswith('y'): forms |= {a[:-1] + 'ied', a[:-1] + 'ies', a[:-1] + 'ily', a[:-1] + 'ier'}
    if len(a) > 2 and a[-1] not in 'aeiouwxy': forms |= {a + a[-1] + 'ed', a + a[-1] + 'ing'}
    return b in forms

class Rel:
    def __init__(self, D):
        self.D = D
        self.inv = collections.defaultdict(set)
        self.bucket = collections.defaultdict(list)
        self.R = {}; self.K = {}
        for w, ms in D.items():
            for m in ms:
                n = norm_meaning(m)
                if len(n) >= 2: self.inv[n].add(w)
            if re.fullmatch(r'[a-z]{4,}', w):
                r = root(w); self.R[w] = r; self.bucket[r[:4]].append(w)
        self.byfirst = collections.defaultdict(list)
        for w in D:
            if re.fullmatch(r'[a-z]{4,}', w): self.byfirst[w[0]].append(w)
    def ks(self, w):
        if w not in self.K: self.K[w] = kstems(self.D.get(w, []))
        return self.K[w]
    def syn(self, w, limit=12):
        sc = collections.Counter()
        for m in self.D.get(w, []):
            s = self.inv.get(norm_meaning(m))
            if not s or len(s) > 12: continue
            for o in s:
                if o != w and re.fullmatch(r"[a-z][a-z '’\-/]*", o): sc[o] += 1
        return [x for x, _ in sorted(sc.items(), key=lambda x: (-x[1], len(x[0]), x[0]))][:limit]
    def der(self, w):
        if not re.fullmatch(r'[a-z]{4,}', w): return []
        r = self.R.get(w) or root(w); mine = self.ks(w); out = []
        for o in self.bucket.get(r[:4], []):
            if o == w: continue
            ro = self.R[o]; n = max(4, min(len(r), len(ro)) - 1)
            if not (ro.startswith(r[:n]) or r.startswith(ro[:n])): continue
            simple = o.startswith(w) and re.fullmatch(r'(d|ed|ing|ly|ness|ment|er|or|s|es)', o[len(w):] or '-')
            simple_r = w.startswith(o) and re.fullmatch(r'(d|ed|ing|ly|ness|ment|er|or|s|es)', w[len(o):] or '-')
            if simple or simple_r or (self.ks(o) & mine): out.append(o)
        return sorted(out, key=lambda x: (len(x), x))
    def ant(self, w):
        D, out = self.D, []
        def add(o):
            if o and o != w and o in D and o not in out: out.append(o)
        for p in ['un', 'non']:
            add(p + w if p + w in D else None)
            if w.startswith(p) and len(w) > len(p) + 3: add(w[len(p):])
        for p in ['in', 'im', 'il', 'ir', 'dis']:
            if p + w in D and neg_meaning(D[p + w]): add(p + w)
            if w.startswith(p) and w[len(p):] in D and neg_meaning(D[w]): add(w[len(p):])
        if w.endswith('ful'): add(w[:-3] + 'less')
        if w.endswith('less'): add(w[:-4] + 'ful')
        mysyn = set(self.syn(w, 30))
        for a in list(out):
            for s in self.syn(a, 4):
                if s != w and s not in mysyn: add(s)
        return out[:10]
    def confusable(self, w, fam):
        # 철자가 비슷해 헷갈리는 단어
        #  - 어근이 다른 짝: 철자가 1~2글자만 다름(affect / effect, quiet / quite, principal / principle, adapt / adopt)
        #  - 앞 6글자 이상이 같고 3글자 이내로 다름(conscious / conscience)
        #  - 어근이 같은 짝: 한쪽이 다른 쪽에 접미사만 붙은 것(sense → sensible)이 아니고, 뜻이 서로 다를 때(sensible / sensitive)
        #  - 단순 변형(adapt → adapted)과 유의어·반의어·파생어는 뺌
        if not re.fullmatch(r'[a-z]{4,}', w): return []
        cap = 1 if len(w) <= 6 else 2
        mine = self.ks(w); rw = self.R.get(w) or root(w); out = []
        firsts = {w[0]} | ({'a', 'e'} if w[0] in 'ae' else set()) | ({'i', 'e'} if w[0] in 'ie' else set())
        def pre(a, b):
            n = 0
            while n < min(len(a), len(b)) and a[n] == b[n]: n += 1
            return n
        for f in firsts:
            for o in self.byfirst.get(f, []):
                if o == w or o in fam or abs(len(o) - len(w)) > 3: continue
                if o.startswith(w) or w.startswith(o) or inflected(w, o) or inflected(o, w): continue
                same_root = (self.R.get(o) or root(o)) == rw
                d = lev(w, o, 3)
                if same_root:
                    if d > 3 or abs(len(o) - len(w)) > 2 or (self.ks(o) & mine): continue
                elif not (d <= cap or (pre(w, o) >= 6 and d <= 3)):
                    continue
                out.append((d, -pre(w, o), o))
        return [o for d, p_, o in sorted(out)][:4]
    def all(self, w):
        der = self.der(w)
        ant = [x for x in self.ant(w) if x not in der or re.match(r'(un|non|in|im|il|ir|dis)', x)]
        syn = [x for x in self.syn(w, 14) if x not in der and x not in ant][:10]
        der = [x for x in der if x not in ant][:12]
        cf = self.confusable(w, set(der) | set(ant) | set(syn))
        return syn, ant, der, cf

def load_dict(wb):
    D = {}
    for ws in wb.worksheets:
        heads = [clean(c.value) if c.value is not None else '' for c in ws[1]]
        mcols = [i for i, h in enumerate(heads) if i > 0 and h.startswith('뜻')] or list(range(1, len(heads)))
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or row[0] is None: continue
            w = clean(row[0]).lower()
            ms = [clean(row[i]) for i in mcols if i < len(row) and row[i] is not None and clean(row[i])]
            if not w or not ms: continue
            cur = D.setdefault(w, [])
            for m in ms:
                if m not in cur: cur.append(m)
    return D

def main(src, dst):
    wb = openpyxl.load_workbook(src)
    D = load_dict(wb)
    rel = Rel(D)
    head_font = Font(bold=True)
    fills = {'유의어': 'DBEAFE', '반의어': 'FEE2E2', '파생어': 'DCFCE7', '혼동어휘': 'FEF3C7'}
    stats = collections.Counter()
    for ws in wb.worksheets:
        heads = [clean(c.value) if c.value is not None else '' for c in ws[1]]
        last_mean = max(i for i, h in enumerate(heads) if h.startswith('뜻') or i == 0)
        want = REL_HEADS if ws.title.startswith('단어') else REL_HEADS[:2]
        col = {}
        for name in want:
            if name in heads: col[name] = heads.index(name) + 1
            else:
                c = max(last_mean + 1, len([h for h in heads if h]) ) + 1
                while ws.cell(1, c).value not in (None, ''): c += 1
                ws.cell(1, c, name); heads += [''] * (c - len(heads)); heads[c - 1] = name; col[name] = c
            hc = ws.cell(1, col[name]); hc.font = head_font; hc.fill = PatternFill('solid', fgColor=fills[name])
            ws.column_dimensions[hc.column_letter].width = 34 if name != '혼동어휘' else 24
        for r in range(2, ws.max_row + 1):
            v = ws.cell(r, 1).value
            if v is None: continue
            w = clean(v).lower()
            syn, ant, der, cf = rel.all(w)
            vals = {'유의어': syn, '반의어': ant, '파생어': der, '혼동어휘': cf}
            for name in want:
                cell = ws.cell(r, col[name])
                if cell.value not in (None, ''): stats[name + '(손으로 적은 것 유지)'] += 1; continue
                if vals[name]:
                    cell.value = ', '.join(vals[name]); stats[name] += 1
    wb.save(dst)
    print('단어', len(D), '개 /', dict(stats), '→', dst)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else sys.argv[1])
