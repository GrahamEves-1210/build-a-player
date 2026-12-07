"""Small helpers for the football eras pipeline (Python 3 stdlib only)."""
import csv, json, os, re, unicodedata, hashlib, math

SUFFIX = {'jr', 'sr', 'ii', 'iii', 'iv', 'v'}

def norm(name):
    s = unicodedata.normalize('NFKD', name or '').encode('ascii', 'ignore').decode().lower()
    s = re.sub(r"\(.*?\)", ' ', s)
    s = re.sub(r"[.'`]", '', s)
    s = re.sub(r"[^a-z0-9 ]", ' ', s)
    parts = [p for p in s.split() if p not in SUFFIX]
    out = []
    for p in parts:      # 'j j watt' and 'jj watt' are one name
        if len(p) == 1 and out and len(out[-1]) <= 2 and out[-1].isalpha() and all(len(c) == 1 for c in out[-1]) and len(out) == 1: out[-1] += p
        else: out.append(p)
    return ' '.join(out)

def last_of(nname):
    return nname.split(' ')[-1] if nname else ''

def rows(path, enc='utf-8'):
    if not os.path.exists(path):
        return []
    with open(path, encoding=enc, errors='replace', newline='') as f:
        return list(csv.DictReader(f))

def wikitext(raw, name):
    p = os.path.join(raw, f'wiki_{name}.json')
    if not os.path.exists(p):
        return ''
    try:
        return json.load(open(p))['parse']['wikitext']['*']
    except Exception:
        return ''

def num(x, d=0.0):
    try:
        if x is None: return d
        x = str(x).replace(',', '').strip()
        if x in ('', '--', 'NA', 'None'): return d
        x = x.rstrip('T')
        return float(x)
    except ValueError:
        return d

def h01(*key):
    """Deterministic uniform [0,1) from any key (the 'seed' for every piece of variation: stable across runs)."""
    h = hashlib.md5('|'.join(str(k) for k in key).encode()).hexdigest()
    return int(h[:12], 16) / float(1 << 48)

def hnorm(*key):
    """Deterministic standard normal from a key (Box-Muller on two hashed uniforms)."""
    u1 = max(h01(*key, 'a'), 1e-9); u2 = h01(*key, 'b')
    return math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)

def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v

def ols(X, y, ridge=1e-6, w=None):
    """Least squares by normal equations. X: list of rows (include the 1 yourself). Returns coefficients."""
    n = len(X[0]); A = [[0.0] * n for _ in range(n)]; b = [0.0] * n
    for i, (r, t) in enumerate(zip(X, y)):
        wi = 1.0 if w is None else w[i]
        for a in range(n):
            ra = r[a] * wi
            if ra == 0: continue
            b[a] += ra * t
            Aa = A[a]
            for c in range(n): Aa[c] += ra * r[c]
    for a in range(1, n): A[a][a] += ridge * max(1.0, A[a][a])
    # Gaussian elimination
    M = [A[i] + [b[i]] for i in range(n)]
    for i in range(n):
        p = max(range(i, n), key=lambda k: abs(M[k][i]))
        M[i], M[p] = M[p], M[i]
        if abs(M[i][i]) < 1e-12: continue
        for k in range(n):
            if k != i:
                f = M[k][i] / M[i][i]
                if f:
                    for c in range(i, n + 1): M[k][c] -= f * M[i][c]
    return [M[i][n] / M[i][i] if abs(M[i][i]) > 1e-12 else 0.0 for i in range(n)]

def fit_stats(X, y, beta):
    pred = [sum(a * b for a, b in zip(r, beta)) for r in X]
    n = len(y); my = sum(y) / n
    ss = sum((t - my) ** 2 for t in y) or 1e-9
    rs = sum((t - p) ** 2 for t, p in zip(y, pred))
    mae = sum(abs(t - p) for t, p in zip(y, pred)) / n
    return {'n': n, 'r2': round(1 - rs / ss, 3), 'mae': round(mae, 2), 'rmse': round(math.sqrt(rs / n), 2)}

def quantile(sorted_v, q):
    if not sorted_v: return 0
    x = q * (len(sorted_v) - 1); i = int(x); f = x - i
    return sorted_v[i] if i + 1 >= len(sorted_v) else sorted_v[i] * (1 - f) + sorted_v[i + 1] * f

def years_of(s):
    """'1966–83', '2008-16, 2025', '2022–' -> list of (from, to) with 4-digit years (open end = 2030)."""
    out = []
    for part in re.split(r'[,;/]', s or ''):
        m = re.findall(r'\d{2,4}', part)
        if not m: continue
        a = int(m[0])
        if len(m[0]) == 2 and out:            # '1961–66, 72–78'
            a = (out[-1][0] // 100) * 100 + a
            if a < out[-1][0]: a += 100
        if len(m) > 1:
            b = m[1]
            b = int(b) if len(b) == 4 else (a // 100) * 100 + int(b)
            if b < a: b += 100
        else:
            b = 2030 if re.search(r'[–-]\s*$', part.strip()) else a
        out.append((a, b))
    return out
