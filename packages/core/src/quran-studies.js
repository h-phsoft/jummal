// =====================================================
// دراسات المرحلة الأولى: دراسة جذر، التوزيع على المصحف، مصفوفة الحروف والسور،
// الكلمات المتقابلة، واختبار الصدفة
// قاعدة العدّ (قرار صاحب المشروع): العدّ بالنص العثماني المعاد للحروف 28 (ayat28Text) حصراً،
// والهمزة على السطر لا تُعدّ (محذوفة من text28)، وواو العطف كلمة مستقلة كما في البيانات
// =====================================================
import {resolveRoots, rootOfWord} from './quran-roots.js';
import {queryForText} from './quran-word-match.js';
import {BASE_LETTERS} from './letters.js';

const tokensOf = (ayah) => String(ayah.ayat28Text || '').trim().split(/\s+/).filter(Boolean);

// ---------- عدّادات آية: كم مرة في الآية (بنص الحروف 28) ----------

// حرف من الحروف الـ 28
export function letterCounter(letter) {
  const ch = queryForText(letter, 't28');
  return (ayah) => {
    let n = 0;
    for (const c of String(ayah.ayat28Text || '')) {
      if (c === ch) {
        n++;
      }
    }
    return n;
  };
}

// كلمة: whole الكلمة نفسها، contains كل كلمة تحتويها (مع اللواصق)
// exclude (اختياري): صيغ بنص الحروف 28 يستبعدها المستخدم من العدّ (تطابق الرسم أو الجذر لكنها غير مقصودة)
// forms: الصيغ المعدودة، و allForms: كل الصيغ المطابقة ومنها المستبعدة (لعرضها وإعادة تفعيلها)
function withForms(test, exclude) {
  const ex = exclude instanceof Set ? exclude : new Set(exclude || []);
  const counted = (w) => test(w) && !ex.has(w);
  const counter = (ayah) => tokensOf(ayah).filter(counted).length;
  counter.forms = (ayah) => tokensOf(ayah).filter(counted);
  counter.allForms = (ayah) => tokensOf(ayah).filter(test);
  counter.excluded = ex;
  return counter;
}

export function wordCounter(query, match = 'whole', exclude = null) {
  const q = queryForText(query, 't28').replace(/\s+/g, '');
  if (!q) {
    return () => 0;
  }
  // مع اللواصق: الكلمات الفعلية التي طابقت (الكتاب، بالكتاب، كتابه…) لعرضها مع التوزيع
  if (match === 'contains') {
    return withForms((w) => w.includes(q), exclude);
  }
  return (ayah) => tokensOf(ayah).filter(w => w === q).length;
}

// جذر: كل كلمة جذرها من جذور ما كُتب (جذر أو كلمة منه)
export function rootCounter(rootIndex, query, exclude = null) {
  const roots = new Set(resolveRoots(rootIndex, query).roots);
  // صيغ الجذر التي وردت (السموت، السما…)
  return withForms((w) => roots.has(rootOfWord(rootIndex, w)), exclude);
}

// عدّاد حسب النوع: letter | word (مع match) | root
export function makeCounter(type, query, options = {}) {
  if (type === 'letter') {
    return letterCounter(query);
  }
  if (type === 'root') {
    return rootCounter(options.rootIndex, query, options.exclude);
  }
  return wordCounter(query, options.match, options.exclude);
}

// ---------- التوزيع على المصحف (32) ----------
// unit: surah (114 سورة) أو juz (30 جزءاً). يرجع {unit, units: [{key, label, count}], total, nonZero}
// وإن كان للعدّاد forms (الكلمة مع اللواصق، والجذر): لكل وحدة forms [{form, count}] مرتبة بالتكرار،
// و forms للمصحف كله
const sortForms = (map) => [...map.entries()]
  .map(([form, count]) => ({form: form, count: count}))
  .sort((x, y) => (y.count - x.count) || x.form.localeCompare(y.form, 'ar'));

export function countPerUnit(ayat, unit, countVerse) {
  const map = new Map();
  const hasForms = typeof countVerse.forms === 'function';
  const hasAll = typeof countVerse.allForms === 'function';
  const allForms = new Map();
  const everyForm = new Map();
  ayat.forEach(a => {
    const key = unit === 'juz' ? a.jusId : a.swarId;
    if (!map.has(key)) {
      map.set(key, {key: key, label: unit === 'juz' ? String(key) : a.swarName, count: 0, formMap: new Map()});
    }
    const u = map.get(key);
    u.count += countVerse(a);
    if (hasForms) {
      countVerse.forms(a).forEach(f => {
        u.formMap.set(f, (u.formMap.get(f) || 0) + 1);
        allForms.set(f, (allForms.get(f) || 0) + 1);
      });
    }
    if (hasAll) {
      countVerse.allForms(a).forEach(f => {
        everyForm.set(f, (everyForm.get(f) || 0) + 1);
      });
    }
  });
  const units = [...map.values()].sort((x, y) => x.key - y.key).map(u => {
    const out = {key: u.key, label: u.label, count: u.count};
    if (hasForms) {
      out.forms = sortForms(u.formMap);
    }
    return out;
  });
  const result = {
    unit: unit,
    units: units,
    total: units.reduce((s, u) => s + u.count, 0),
    nonZero: units.filter(u => u.count > 0).length
  };
  if (hasForms) {
    result.forms = sortForms(allForms);
  }
  // كل الصيغ المطابقة، والمستبعدة منها معلَّمة excluded (تبقى ظاهرة ليعيد المستخدم تفعيلها)
  if (hasAll) {
    const ex = countVerse.excluded || new Set();
    result.allForms = sortForms(everyForm).map(f => ({...f, excluded: ex.has(f.form)}));
    result.excludedCount = result.allForms.filter(f => f.excluded).reduce((s, f) => s + f.count, 0);
  }
  return result;
}

// ---------- دراسة جذر (9) ----------
// query: الجذر بأي صورة أو كلمة منه. words: qWordsData (لعرض الكلمة المشكولة لكل صيغة)
export function rootStudy(ayat, words, rootIndex, query) {
  const resolved = resolveRoots(rootIndex, query);
  if (!resolved.roots.length) {
    return {query: query, root: '', roots: [], via: null, total: 0};
  }
  const root = resolved.roots[0];
  const ntextOf = new Map(words.map(w => [w.text28, w.ntext]));
  const forms = new Map();
  const surahs = new Map();
  let total = 0;
  let verses = 0;
  let first = null;
  let last = null;
  ayat.forEach(a => {
    let inVerse = 0;
    tokensOf(a).forEach(w => {
      if (rootOfWord(rootIndex, w) === root) {
        inVerse++;
        forms.set(w, (forms.get(w) || 0) + 1);
      }
    });
    if (inVerse > 0) {
      total += inVerse;
      verses++;
      if (!surahs.has(a.swarId)) {
        surahs.set(a.swarId, {id: a.swarId, name: a.swarName, count: 0, verses: 0});
      }
      const s = surahs.get(a.swarId);
      s.count += inVerse;
      s.verses++;
      const at = {surah: a.swarId, surahName: a.swarName, ayah: a.ayatNum, text: a.ayatNText};
      if (!first) {
        first = at;
      }
      last = at;
    }
  });
  return {
    query: query,
    root: root,
    roots: resolved.roots,
    via: resolved.via,
    total: total,
    verses: verses,
    surahCount: surahs.size,
    forms: [...forms.entries()]
      .map(([text28, count]) => ({text28: text28, ntext: ntextOf.get(text28) || text28, count: count}))
      .sort((x, y) => (y.count - x.count) || x.text28.localeCompare(y.text28, 'ar')),
    surahs: [...surahs.values()].sort((x, y) => x.id - y.id),
    first: first,
    last: last
  };
}

// ---------- مصفوفة الحروف والسور (3) ----------
// من صفوف chapterStats: لكل سورة عدد كل حرف ونسبته من حروفها، وأكبر نسبة لكل حرف (للتلوين)
export function letterSurahMatrix(chapterRows) {
  const rows = chapterRows.map(r => ({
    id: r.CpNo,
    name: r.CpName,
    letters: r.Cs,
    counts: r.letters,
    shares: r.letters.map(c => (r.Cs ? c / r.Cs : 0))
  }));
  const maxShare = BASE_LETTERS.map((_, i) => Math.max(...rows.map(r => r.shares[i])));
  const maxCount = BASE_LETTERS.map((_, i) => Math.max(...rows.map(r => r.counts[i])));
  return {letters: BASE_LETTERS, rows: rows, maxShare: maxShare, maxCount: maxCount};
}

// ---------- الكلمات المتقابلة (12) ----------
// pairs: [[كلمة أ، كلمة ب، مستبعدات أ، مستبعدات ب], ...] (المستبعدات اختيارية: صيغ بنص الحروف 28)
// match: whole | contains | root. مع اللواصق وبالجذر يُرجع formsA و formsB: كل الصيغ [{form, count, excluded}]
export function countPairs(ayat, pairs, match, rootIndex) {
  const tally = (query, exclude) => {
    const counter = match === 'root'
      ? rootCounter(rootIndex, query, exclude)
      : wordCounter(query, match, exclude);
    let count = 0;
    const forms = new Map();
    ayat.forEach(a => {
      count += counter(a);
      if (typeof counter.allForms === 'function') {
        counter.allForms(a).forEach(f => forms.set(f, (forms.get(f) || 0) + 1));
      }
    });
    const ex = counter.excluded || new Set();
    const list = typeof counter.allForms === 'function'
      ? sortForms(forms).map(f => ({...f, excluded: ex.has(f.form)}))
      : null;
    return {count: count, forms: list};
  };
  return pairs.map(([a, b, exA, exB]) => {
    const A = tally(a, exA);
    const B = tally(b, exB);
    const rootsA = match === 'root' ? resolveRoots(rootIndex, a).roots : null;
    const rootsB = match === 'root' ? resolveRoots(rootIndex, b).roots : null;
    return {
      a: a,
      b: b,
      countA: A.count,
      countB: B.count,
      equal: A.count === B.count && A.count > 0,
      diff: A.count - B.count,
      rootsA: rootsA,
      rootsB: rootsB,
      formsA: A.forms,
      formsB: B.forms
    };
  });
}

// ---------- اختبار الصدفة (29) ----------
// احتمال أن يكون k من m عدداً على الأقل من مضاعفات d صدفة: ذو الحدين باحتمال 1/d
// tries: عدد الأنماط التي جُرّبت قبل الوصول إلى هذا النمط (تصحيح كثرة المحاولات)
function logChoose(n, k) {
  let s = 0;
  for (let i = 1; i <= k; i++) {
    s += Math.log(n - k + i) - Math.log(i);
  }
  return s;
}

export function binomialTail(m, k, p) {
  if (k <= 0) {
    return 1;
  }
  if (k > m) {
    return 0;
  }
  let sum = 0;
  for (let i = k; i <= m; i++) {
    sum += Math.exp(logChoose(m, i) + i * Math.log(p) + (m - i) * Math.log(1 - p));
  }
  return Math.min(1, sum);
}

export function chanceMultiples(values, divisor, tries = 1) {
  const nums = values.map(Number).filter(v => Number.isFinite(v) && Number.isInteger(v));
  const d = Math.floor(Number(divisor));
  if (!nums.length || !(d >= 2)) {
    return null;
  }
  const m = nums.length;
  const multiples = nums.filter(v => v % d === 0);
  const k = multiples.length;
  const p = 1 / d;
  const pAtLeast = binomialTail(m, k, p);
  const t = Math.max(1, Math.floor(Number(tries) || 1));
  const adjusted = 1 - Math.pow(1 - pAtLeast, t);
  return {
    values: nums,
    divisor: d,
    m: m,
    k: k,
    multiples: multiples,
    p: p,
    expected: m * p,
    pAtLeast: pAtLeast,
    tries: t,
    adjusted: Math.min(1, adjusted),
    oneIn: pAtLeast > 0 ? 1 / pAtLeast : Infinity,
    adjustedOneIn: adjusted > 0 ? 1 / adjusted : Infinity
  };
}
