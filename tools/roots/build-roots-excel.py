# =====================================================
# ملف Excel لمراجعة جذور الكلمات: يقرأ ملفات البيانات وتقارير build-roots.mjs
# التشغيل: python tools/roots/build-roots-excel.py
# الناتج:  tools/roots/report/quran-words-roots.xlsx
# =====================================================
import json
import os
import re
from collections import Counter, defaultdict

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
REPORT = os.path.join(HERE, 'report')
OUT = os.path.join(REPORT, 'quran-words-roots.xlsx')


def read_data(name):
    with open(os.path.join(ROOT, 'data', name), encoding='utf-8') as f:
        text = f.read()
    return json.loads(text[text.index('['):text.rindex(']') + 1])


words = read_data('qwords-data.js')
roots = {r['id']: r for r in read_data('qroots-data.js')}
ayat = read_data('ayat-data.js')

# ---------- مرات الورود ومواضع كل كلمة (بنص الحروف الـ 28) ----------
occ = Counter()
for v in ayat:
    for tok in v['ayat28Text'].split():
        occ[tok] += 1

# ---------- الكلمات متعددة الجذور (من التقرير: الكلمة ثم الجذور بأوزانها) ----------
ambiguous = {}
with open(os.path.join(REPORT, 'ambiguous.txt'), encoding='utf-8') as f:
    for line in f:
        line = line.rstrip('\n')
        if not line:
            continue
        ntext, rest = line.split('\t')
        parts = []
        for item in rest.split(' '):
            m = re.match(r'^(.*)\((.*)\)$', item)
            parts.append((m.group(1), float(m.group(2))))
        ambiguous[ntext] = parts

# ---------- الكلمات المربوطة باستعادة الواو ----------
waw = {}
with open(os.path.join(REPORT, 'waw-fixed.txt'), encoding='utf-8') as f:
    for line in f:
        line = line.rstrip('\n')
        if line:
            ntext, r = line.split('\t')
            waw[ntext] = r.split(' ')


def waw_kind(ntext):
    if re.match(r'^[أا][ً-ْ]*و', ntext):
        return 'استفهام', 'همزة الاستفهام قبل واو العطف (أ + و + الكلمة). البيانات سليمة.'
    if ntext.startswith('و'):
        return 'المعجم', 'الكلمة سليمة في بياناتنا، والمعجم هو الذي حذف واوها الأصلية (احِدٌ بدل وَاحِدٌ).'
    return 'البيانات', 'الواو الأصلية فُصلت في بياناتنا كأنها واو عطف. التصحيح يدمجها مع الكلمة.'


waw_rows = []
for v in ayat:
    nt = v['ayatNText'].split()
    t28 = v['ayat28Text'].split()
    for k, tok in enumerate(nt):
        if tok in waw:
            kind, note = waw_kind(tok)
            prev = nt[k - 1] if k > 0 else ''
            joined = (prev + tok) if kind == 'البيانات' and t28[k - 1] == 'و' else ''
            waw_rows.append({
                'place': f"{v['swarId']}:{v['ayatNum']}",
                'surah': v['swarName'],
                'pos': k + 1,
                'word': tok,
                'shown': (prev + ' ' + tok) if kind == 'البيانات' else tok,
                'joined': joined,
                'roots': '، '.join(waw[tok]),
                'kind': kind,
                'note': note,
                'text': v['ayatNText'],
                'sort': (0 if kind == 'البيانات' else 1 if kind == 'المعجم' else 2, v['ayatId'], k)
            })
waw_rows.sort(key=lambda r: r['sort'])

# ---------- تنسيق ----------
FONT = 'Arial'
HEAD_FILL = PatternFill('solid', fgColor='1F4E78')
HEAD_FONT = Font(name=FONT, bold=True, color='FFFFFF', size=11)
BODY_FONT = Font(name=FONT, size=11)
INPUT_FILL = PatternFill('solid', fgColor='FFFF00')
NOTE_FILL = PatternFill('solid', fgColor='FFF2CC')
THIN = Side(style='thin', color='BFBFBF')
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
RIGHT = Alignment(horizontal='right', vertical='top', wrap_text=True)
CENTER = Alignment(horizontal='center', vertical='top')


def sheet(wb, title, headers, widths, first=False):
    ws = wb.active if first else wb.create_sheet()
    ws.title = title
    ws.sheet_view.rightToLeft = True
    ws.append(headers)
    for c, w in enumerate(widths, start=1):
        cell = ws.cell(row=1, column=c)
        cell.fill = HEAD_FILL
        cell.font = HEAD_FONT
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        cell.border = BORDER
        ws.column_dimensions[get_column_letter(c)].width = w
    ws.row_dimensions[1].height = 32
    ws.freeze_panes = 'A2'
    return ws


def style_rows(ws, numeric_cols=(), input_cols=()):
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.font = BODY_FONT
            cell.border = BORDER
            cell.alignment = CENTER if cell.column in numeric_cols else RIGHT
            if cell.column in input_cols:
                cell.fill = INPUT_FILL
    ws.auto_filter.ref = ws.dimensions


wb = Workbook()

# 1. الكلمات وجذورها
WORDS = 'الكلمات وجذورها'
ws = sheet(wb, WORDS, ['رقم الكلمة', 'الكلمة بالتشكيل', 'الرسم العثماني دون تشكيل', 'الحروف 28', 'الجذر',
                       'الجذور المحتملة', 'مرات الورود', 'ملاحظة'],
           [11, 22, 22, 18, 12, 22, 12, 30], first=True)
rows = []
for w in words:
    r = roots.get(w['id'], {'root': '', 'roots': []})
    note = ''
    if not r['root']:
        note = 'بلا جذر (حرف مقطع أو واو العطف)'
    elif w['ntext'] in ambiguous:
        note = 'أكثر من جذر محتمل: راجع ورقة «متعددة الجذور»'
    elif w['ntext'] in waw:
        note = 'ارتبط باستعادة الواو: راجع ورقة «الواو الأصلية»'
    rows.append([w['id'], w['ntext'], w['otext'], w['text28'], r['root'], '، '.join(r['roots']), occ[w['text28']], note])
rows.sort(key=lambda x: (x[4] == '', x[4], x[3]))
for row in rows:
    ws.append(row)
style_rows(ws, numeric_cols=(1, 7))
words_last = ws.max_row

# 2. متعددة الجذور
ws = sheet(wb, 'متعددة الجذور', ['الكلمة بالتشكيل', 'الحروف 28', 'مرات الورود', 'الجذر المختار',
                                  'الجذور المحتملة (ووزن كل جذر في المواضع)', 'الجذر الصحيح (للمراجعة)'],
           [22, 16, 12, 14, 48, 22])
by_ntext = {w['ntext']: w for w in words}
amb_rows = []
for ntext, parts in ambiguous.items():
    w = by_ntext.get(ntext)
    if not w:
        continue
    chosen = roots[w['id']]['root']
    weights = '، '.join(f"{r} ({round(c, 1):g})" for r, c in parts)
    amb_rows.append([ntext, w['text28'], occ[w['text28']], chosen, weights, None])
amb_rows.sort(key=lambda x: -x[2])
for row in amb_rows:
    ws.append(row)
style_rows(ws, numeric_cols=(3,), input_cols=(6,))
ws['F1'].comment = Comment('اكتب هنا الجذر الصحيح إن كان غير «الجذر المختار»، واتركه فارغاً إن كان المختار صحيحاً.', 'Jummal')

# 3. الواو الأصلية
ws = sheet(wb, 'الواو الأصلية', ['الفئة', 'الموضع (سورة:آية)', 'السورة', 'رقم الكلمة', 'كما في البيانات',
                                  'الكلمة بعد التصحيح', 'الجذر', 'الشرح', 'نص الآية', 'القرار: تصحيح؟ (نعم/لا)'],
           [11, 14, 12, 10, 20, 18, 14, 40, 70, 18])
for r in waw_rows:
    ws.append([r['kind'], r['place'], r['surah'], r['pos'], r['shown'], r['joined'] or '—', r['roots'], r['note'], r['text'], None])
style_rows(ws, numeric_cols=(2, 4), input_cols=(10,))
for row in ws.iter_rows(min_row=2):
    if row[0].value != 'البيانات':
        row[9].fill = PatternFill(fill_type=None)
        row[9].value = 'لا يلزم'
ws['J1'].comment = Comment('للفئة «البيانات» فقط: اكتب «نعم» لدمج الواو مع الكلمة في بيانات الآيات، أو «لا» لإبقائها كما هي.', 'Jummal')
waw_data = sum(1 for r in waw_rows if r['kind'] == 'البيانات')

# 4. الجذور: عدد الكلمات المختلفة ومرات الورود بمعادلات من ورقة الكلمات
ws = sheet(wb, 'الجذور', ['الجذر', 'عدد الكلمات المختلفة', 'مرات الورود'], [14, 20, 16])
root_list = sorted({r[4] for r in rows if r[4]})
rng_root = f"'{WORDS}'!$E$2:$E${words_last}"
rng_occ = f"'{WORDS}'!$G$2:$G${words_last}"
for i, r in enumerate(root_list, start=2):
    ws.cell(row=i, column=1, value=r)
    ws.cell(row=i, column=2, value=f'=COUNTIF({rng_root},A{i})')
    ws.cell(row=i, column=3, value=f'=SUMIF({rng_root},A{i},{rng_occ})')
total_row = len(root_list) + 2
ws.cell(row=total_row, column=1, value='المجموع')
ws.cell(row=total_row, column=2, value=f'=SUM(B2:B{total_row - 1})')
ws.cell(row=total_row, column=3, value=f'=SUM(C2:C{total_row - 1})')
style_rows(ws, numeric_cols=(2, 3))
for c in range(1, 4):
    ws.cell(row=total_row, column=c).font = Font(name=FONT, bold=True)
    ws.cell(row=total_row, column=c).fill = NOTE_FILL
for c in (2, 3):
    for i in range(2, total_row + 1):
        ws.cell(row=i, column=c).number_format = '#,##0'
ws.auto_filter.ref = f'A1:C{total_row - 1}'

# 5. ملاحظات
ws = wb.create_sheet('ملاحظات')
ws.sheet_view.rightToLeft = True
ws.column_dimensions['A'].width = 120
notes = [
    ('جذور كلمات القرآن الكريم', True),
    ('المصدر: «معجم كلمات القرآن الكريم حسب الجذور»، موقع المشكاة الإسلامية (al-mishkat.com).', False),
    ('ربطه بكلمات المشروع: tools/roots/build-roots.mjs، ونتيجته data/qroots-data.js. هذا الملف للمراجعة فقط، ولا يقرؤه البرنامج.', False),
    (f'الكلمات المختلفة: {len(words):,}، لها جذر: {sum(1 for r in rows if r[4]):,}، والباقي حروف مقطعة وواو العطف.', False),
    ('', False),
    ('الأوراق', True),
    ('الكلمات وجذورها: كل الكلمات المختلفة، مرتبة بالجذر. «مرات الورود» عدد مواضع الكلمة في المصحف بنص الحروف 28.', False),
    (f'متعددة الجذور: {len(amb_rows)} كلمة تحتمل أكثر من جذر، مرتبة بكثرة الورود. «الجذر المختار» هو المستعمل في البرنامج.', False),
    (f'الواو الأصلية: مواضع الكلمات التي ارتبطت باستعادة الواو. فئة «البيانات» ({waw_data} موضعاً) واوها الأصلية مفصولة في بياناتنا وتحتاج قرارك؛ الفئتان الأخريان للعلم فقط.', False),
    ('الجذور: عدد كلمات كل جذر ومرات وروده، محسوبة بمعادلات من ورقة الكلمات.', False),
    ('', False),
    ('ما تملؤه (الخانات الصفراء)', True),
    ('ورقة «متعددة الجذور»، عمود «الجذر الصحيح»: اكتب الجذر الصحيح إن خالف «الجذر المختار»، واترك الخانة فارغة إن كان المختار صحيحاً. مثال: للكلمة «الَّيْلِ» اختير «ليل» فتُترك فارغة.', False),
    ('ورقة «الواو الأصلية»، عمود «القرار»: «نعم» لدمج الواو مع الكلمة في بيانات الآيات (مثل «وَ جَدْنَا» ← «وَجَدْنَا»)، أو «لا» لإبقائها.', False),
    ('بعد التعبئة أرسل الملف، فتُضاف التصحيحات إلى أداة الربط فتُطبَّق عند كل توليد.', False),
]
for i, (text, bold) in enumerate(notes, start=1):
    c = ws.cell(row=i, column=1, value=text)
    c.font = Font(name=FONT, bold=bold, size=13 if bold else 11)
    c.alignment = Alignment(horizontal='right', vertical='top', wrap_text=True)

# Excel يحسب المعادلات عند الفتح
wb.calculation.fullCalcOnLoad = True

os.makedirs(REPORT, exist_ok=True)
wb.save(OUT)
print(OUT)
print({'words': len(rows), 'ambiguous': len(amb_rows), 'waw_rows': len(waw_rows), 'waw_data': waw_data, 'roots': len(root_list)})
