// =====================================================
// تطابق كلمتين، ولكل كلمة نصها وطريقة مطابقتها:
//   النص: n عثماني بالتشكيل (ayatNText)، o عثماني دون تشكيل (ayatOText)،
//         rn إملائي بالتشكيل (ayatRead)، ro إملائي دون تشكيل (ayatSearch)،
//         t28 عثماني بالحروف الـ 28 (ayat28Text)
//   المطابقة: contains كل كلمة تحتويها (مع اللواصق)، whole الكلمة نفسها، root كل كلمة من جذرها
// الآية تُعرض بالعثماني المشكول، وتُظلَّل فيه كل كلمة مطابقة: نصوص العثماني الثلاثة متقابلة كلمة بكلمة،
// والإملائي يُقابَل بخريطة qAlignData (r لـ ayatRead، و s لـ ayatSearch)
// =====================================================
import {resolveRoots, rootOfWord} from './quran-roots.js';

export const MATCH_TEXTS = ['n', 'o', 'rn', 'ro', 't28'];
export const MATCH_MODES = ['contains', 'whole', 'root'];

const FIELD = {n: 'ayatNText', o: 'ayatOText', rn: 'ayatRead', ro: 'ayatSearch', t28: 'ayat28Text'};
const ALIGN = {rn: 'r', ro: 's'};
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

const split = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);

// علامات التشكيل بعد كل حرف بترتيب واحد: «رَّ» بالشدة قبل الفتحة أو بعدها سواء
const MARK = /[\u064B-\u0652\u0670]/;
export function canonicalMarks(text) {
  let out = '';
  let marks = [];
  for (const ch of String(text || '')) {
    if (MARK.test(ch)) {
      marks.push(ch);
    } else {
      out += marks.sort().join('') + ch;
      marks = [];
    }
  }
  return out + marks.sort().join('');
}

const VOWELED = new Set(['n', 'rn']);

// ما كتبه المستخدم بصورة النص المختار: المشكول كما كُتب، والمجرد دون تشكيل (والإملائي المجرد دون همزة على الألف)،
// والحروف الـ 28 بقواعدها (الهمزة المفردة تُحذف، أإآ ← ا، ة ← ه، ى ئ ← ي، ؤ ← و)
export function queryForText(query, text) {
  const q = String(query || '').trim();
  if (VOWELED.has(text)) {
    return canonicalMarks(q);
  }
  const plain = q.replace(MARKS, '');
  if (text === 't28') {
    return plain
      .replace(/ء/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىئ]/g, 'ي')
      .replace(/ؤ/g, 'و');
  }
  // الإملائي دون تشكيل (ayatSearch) يكتب الألف دون همزة دائماً (ايها، انزل)
  if (text === 'ro') {
    return plain.replace(/[أإآٱ]/g, 'ا');
  }
  return plain;
}

// خريطة المقابلة بالمفتاح ayatId (من qAlignData)
export function buildAlignIndex(alignRows) {
  return new Map(alignRows.map(row => [row.id, row]));
}

// specs: [{query, text, match, exclude}, ...]، و exclude صيغ بنص الحروف 28 يستبعدها المستخدم من العدّ والتظليل
// options: {rootIndex} لوضع الجذر، {alignIndex} للنص الإملائي
// يرجع {Data, Counts, Roots, Forms}: Roots[i] جذور الكلمة i في وضع الجذر أو null،
// و Forms[i] كل صيغ الكلمة i بنص الحروف 28 [{form, count, excluded}] مرتبة بالتكرار (المستبعدة معلَّمة وغير معدودة)
export function matchTwoWords(ayat, specs, options = {}) {
  const prepared = specs.map(spec => {
    const match = MATCH_MODES.includes(spec.match) ? spec.match : 'contains';
    if (match === 'root') {
      if (!options.rootIndex) {
        throw new Error('matchTwoWords: root mode needs rootIndex');
      }
      const roots = resolveRoots(options.rootIndex, spec.query).roots;
      const set = new Set(roots);
      return {text: 't28', roots: roots, test: (w) => set.has(rootOfWord(options.rootIndex, w)), exclude: new Set(spec.exclude || [])};
    }
    const text = MATCH_TEXTS.includes(spec.text) ? spec.text : 'o';
    if (ALIGN[text] && !options.alignIndex) {
      throw new Error('matchTwoWords: imla\'i text needs alignIndex');
    }
    const q = queryForText(spec.query, text);
    const same = VOWELED.has(text) ? canonicalMarks : (w) => w;
    const test = !q ? () => false : (match === 'whole' ? (w) => same(w) === q : (w) => same(w).includes(q));
    return {text: text, roots: null, test: test, exclude: new Set(spec.exclude || [])};
  });
  const formMaps = prepared.map(() => new Map());

  const results = [];
  const totals = [0, 0, 0];
  let order = 1;

  ayat.forEach(ayah => {
    const display = split(ayah.ayatNText);
    const t28 = split(ayah.ayat28Text);
    const marks = new Array(display.length).fill(0);
    // قاعدة العدّ: العدد هو مواضع الكلمات المطابقة في نص الحروف 28 (المتميزة)، أياً كان النص الذي بُحث فيه.
    // نصوص العثماني متقابلة كلمة بكلمة، والإملائي يُقابَل بخريطة qAlignData
    const counts = prepared.map((p, k) => {
      const tokens = split(ayah[FIELD[p.text]]);
      const map = ALIGN[p.text] ? (options.alignIndex.get(ayah.ayatId) || {})[ALIGN[p.text]] : null;
      const positions = new Set();
      tokens.forEach((w, j) => {
        if (!p.test(w)) {
          return;
        }
        const at = map ? map[j] : j;
        if (at !== undefined && at >= 0 && at < marks.length) {
          positions.add(at);
        }
      });
      // الصيغة هي كلمة نص الحروف 28 في الموضع، والمستبعدة لا تُعدّ ولا تُظلَّل
      let counted = 0;
      positions.forEach(at => {
        const form = t28[at] || '';
        formMaps[k].set(form, (formMaps[k].get(form) || 0) + 1);
        if (!p.exclude.has(form)) {
          counted++;
          marks[at] |= (k + 1);
        }
      });
      return counted;
    });
    if (counts[0] > 0 || counts[1] > 0) {
      const both = counts[0] > 0 && counts[1] > 0 ? 1 : 0;
      results.push({
        order: order++,
        Count1: counts[0] > 0 ? counts[0] : '',
        Count2: counts[1] > 0 ? counts[1] : '',
        Count3: both > 0 ? both : '',
        SNum: ayah.swarId,
        SName: ayah.swarName,
        ANum: ayah.ayatNum,
        AText: ayah.ayatOText,
        Words: display.map((w, i) => ({text: w, m: marks[i]}))
      });
      totals[0] += counts[0];
      totals[1] += counts[1];
      totals[2] += both;
    }
  });

  const forms = formMaps.map((m, k) => [...m.entries()]
    .map(([form, count]) => ({form: form, count: count, excluded: prepared[k].exclude.has(form)}))
    .sort((x, y) => (y.count - x.count) || x.form.localeCompare(y.form, 'ar')));
  return {Data: results, Counts: totals, Roots: prepared.map(p => p.roots), Forms: forms};
}

