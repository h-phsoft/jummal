# قارئ مبسّط لصفوف جدول من ملف Oracle exp (DMP): طول حقلين بايت ثم القيمة، fe ff = فارغ، 00 00 = نهاية الصف
import sys, json, struct

def ora_number(b):
    if b == b'\x80':
        return 0
    e = b[0]
    if e & 0x80:  # موجب
        exp = (e & 0x7f) - 65
        digits = [x - 1 for x in b[1:]]
    else:  # سالب
        exp = ((~e) & 0x7f) - 65
        digits = [101 - x for x in b[1:] if x != 102]
    v = 0
    for i, dg in enumerate(digits):
        v += dg * (100 ** (exp - i))
    return int(v) if v == int(v) else v if e & 0x80 else -v

def read_table(data, table, numeric):
    i = data.find(b'INSERT INTO "' + table.encode() + b'"')
    if i < 0:
        return None
    line_end = data.find(b'\n', i)
    cols = data[i:line_end].split(b'(')[1].split(b')')[0].decode().replace('"', '').split(', ')
    # الرأس بعد نهاية السطر: عدد الأعمدة، ثم لكل عمود نوعه وطوله (والنصوص معها ترميزها 4 بايت)، ثم 00 00 00 00
    p = line_end + 1
    (ncols,) = struct.unpack('<H', data[p:p + 2])
    p += 2
    for _ in range(ncols):
        (ctype,) = struct.unpack('<H', data[p:p + 2])
        p += 4
        if ctype in (1, 96, 112):
            p += 4
    assert data[p:p + 4] == b'\x00\x00\x00\x00', data[p:p + 8].hex()
    p += 4
    rows = []
    while True:
        if data[p:p + 2] == b'\xff\xff':
            break
        row = []
        while True:
            (n,) = struct.unpack('<H', data[p:p + 2])
            p += 2
            if n == 0:
                break
            if n == 0xfffe:
                row.append(None)
                continue
            raw = data[p:p + n]
            p += n
            row.append(raw)
        if not row:
            break
        out = {}
        for c, v in zip(cols, row):
            if v is None:
                out[c] = None
            elif c in numeric:
                out[c] = ora_number(v)
            else:
                out[c] = v.decode('utf-8', 'replace')
        rows.append(out)
    return rows

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    data = open(src, 'rb').read()
    tables = {
        'PHQ_QURAN_WORDS': {'QWORD_ID', 'ROOT_ID'},
        'PHQ_WORDS_ROOTS': {'ROOT_ID'},
        'PHQ_TROOT': {'WID'},
        'PHQ_QURAN_AYAT_WORDS': {'AWORD_ID', 'AYAT_ID', 'AWORD_ORD', 'QWORD_ID'},
        'QW': set(),
    }
    result = {}
    for t, num in tables.items():
        rows = read_table(data, t, num)
        result[t] = rows
        print(t, 'rows', None if rows is None else len(rows))
    json.dump(result, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
