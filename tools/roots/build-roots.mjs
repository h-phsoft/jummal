// =====================================================
// ربط كلمات القرآن بجذورها من «معجم كلمات القرآن الكريم حسب الجذور»
// (موقع المشكاة الإسلامية al-mishkat.com، مستخرج من PHQ_TROOT في نسخة Oracle 2022)
//
// المعجم مكتوب بالإملاء الحديث، ونصنا بالرسم العثماني، فيجري الربط على مرحلتين:
//   1. محاذاة كل آية: كلمات ayat28Text مقابل كلمات ayatRead (إملائي مشكول) للآية نفسها،
//      مع السماح بأن تقابل كلمة كلمتين (يايها = يا أيها) أو كلمتان كلمة (و هو = وهو).
//      ثم يُبحث عن الصيغة الإملائية في المعجم: بتشكيلها أولاً، ثم دون تشكيل.
//   2. احتياط لما بقي: مقارنة النص العثماني بالمعجم بعد تجاهل الألف.
//
// التشغيل: node tools/roots/build-roots.mjs
// الناتج:  data/qroots-data.js  و  tools/roots/report/*.txt للمراجعة
// =====================================================
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseDataFile, DATA_FILES} from '../../packages/core/src/data-file.js';
import {alignVerse} from '../shared/verse-align.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const readData = (file) => parseDataFile(fs.readFileSync(path.join(root, 'data', file), 'utf8'));

const ayat = readData(DATA_FILES.ayat);
const words = readData(DATA_FILES.words);
const dictionary = JSON.parse(fs.readFileSync(path.join(here, 'mishkat-roots.json'), 'utf8'));

// ---------- توحيد النصوص ----------
const HARAKAT = /[\u064B-\u0652]/;
const ALL_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function letters(s) {
  return s
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ء/g, '');
}

// دون تشكيل
export function plainKey(s) {
  return letters(String(s).replace(ALL_MARKS, ''));
}

// بالتشكيل: الحركات بعد كل حرف مرتبة، فلا يهم ترتيب الشدة والحركة في النص
export function voweledKey(s) {
  const text = letters(String(s).replace(/[\u0670\u0640\u06D6-\u06ED\u0610-\u061A]/g, ''));
  let out = '';
  let marks = [];
  for (const ch of text) {
    if (HARAKAT.test(ch)) {
      // السكون لا يفرق بين الصيغ، ويختلف وجوده بين المصادر
      if (ch !== 'ْ') {
        marks.push(ch);
      }
    } else {
      out += marks.sort().join('') + ch;
      marks = [];
    }
  }
  return out + marks.sort().join('');
}

// هيكل الكلمة دون الألف (يجمع الرسم والإملاء: الكتب/الكتاب، السموت/السماوات)
function skeleton(s) {
  return plainKey(s).replace(/ا/g, '');
}

// دون الألف وكل صور الهمزة (يسءلون / يسألون / يسئلون)
function bareSkeleton(s) {
  return String(s).replace(ALL_MARKS, '').replace(/[اأإآٱءئؤ]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
}

// كل صور الهمزة حرف واحد، والألف تبقى (يَسْئَمُ = يَسْأَمُ، ولا تختلط بـ يَاسَمَاءُ)
function hamzaKey(s) {
  return String(s).replace(ALL_MARKS, '').replace(/[أإآئؤء]/g, 'ء').replace(/ٱ/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
}

// الحروف المقطعة أوائل السور: لا جذر لها
const MUQATTAAT = new Set(['الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن']);

// ---------- فهارس المعجم ----------
const byVoweled = new Map();
const byPlain = new Map();
const bySkeleton = new Map();
const byBare = new Map();
const byHamza = new Map();
const add = (map, key, r) => {
  if (!key) {
    return;
  }
  if (!map.has(key)) {
    map.set(key, new Set());
  }
  map.get(key).add(r);
};

let dictForms = 0;
for (const row of dictionary) {
  // سطر عنوان الجذر نفسه (الكلمة = الجذر دون تشكيل) ليس صيغة من القرآن
  if (row.word === row.root) {
    continue;
  }
  dictForms++;
  add(byVoweled, voweledKey(row.word), row.root);
  add(byPlain, plainKey(row.word), row.root);
  add(bySkeleton, skeleton(row.word), row.root);
  add(byBare, bareSkeleton(row.word), row.root);
  add(byHamza, hamzaKey(row.word), row.root);
}

// ---------- محاذاة آية (tools/shared/verse-align.mjs) ----------
// لكل كلمة عثمانية صيغها الإملائية المرشحة للبحث في المعجم
function alignForms(ours, read) {
  return alignVerse(ours, read).map(a => {
    if (!a) {
      return null;
    }
    if (a.move === '12') {
      // «يا» النداء لا جذر لها، فالكلمة هي الجزء الثاني،
      // وإن كانت كلمة واحدة فصلها النص الإملائي خطأً (وَ احِدٌ) فالمجموع أولاً
      return {forms: [read[a.js[0]] + read[a.js[1]], read[a.js[1]]], cost: 0};
    }
    if (a.move === '21') {
      // الواو المنفصلة عندنا ملتصقة في الإملائي: الكلمة الثانية دون الواو
      return a.first ? {forms: ['وَ'], cost: 0} : {forms: [read[a.js[0]].replace(/^وَ?/, '')], cost: 0};
    }
    return {forms: [read[a.js[0]]], cost: a.cost};
  });
}

// ---------- البحث عن الجذر ----------
function lookup(form) {
  if (!form) {
    return null;
  }
  let hit = byVoweled.get(voweledKey(form));
  if (hit) {
    return {roots: hit, method: 'voweled'};
  }
  hit = byPlain.get(plainKey(form));
  if (hit) {
    return {roots: hit, method: 'plain'};
  }
  hit = byHamza.get(hamzaKey(form));
  if (hit) {
    return {roots: hit, method: 'hamza'};
  }
  return null;
}

// ---------- كل المواضع ----------
// الكلمات المختلفة تُعرف بنص الحروف الـ 28 (text28): كل مواضع المصحف موجودة في جدول الكلمات به،
// أما النص المشكول فللكلمة الواحدة فيه أكثر من صورة (الْأَرْضِ، الْارْضِ، الارضِ)
const seenText28 = new Set();
const perWord = new Map(); // text28 -> Map(root -> count)
const methods = {voweled: 0, plain: 0, hamza: 0, skeleton: 0, bare: 0, waw: 0, none: 0, noRead: 0, particle: 0, muqattaat: 0};
const wawList = new Map();

// بحث بالهيكل ثم دون الهمزات: لصيغ لا تُطابق بالمحاذاة
function lookupLoose(text) {
  const s = bySkeleton.get(skeleton(text));
  if (s) {
    return s;
  }
  return byBare.get(bareSkeleton(text)) || null;
}
const unresolved = new Map();
let occurrences = 0;

for (const verse of ayat) {
  const ours = verse.ayat28Text.trim().split(/\s+/);
  const voweledOurs = verse.ayatNText.trim().split(/\s+/);
  const read = (verse.ayatRead || '').trim().split(/\s+/).filter(Boolean);
  const aligned = read.length ? alignForms(ours, read) : new Array(ours.length).fill(null);
  ours.forEach((token, k) => {
    occurrences++;
    seenText28.add(token);
    const ntext = voweledOurs[k];
    let found = null;
    const a = aligned[k];
    // واو العطف المنفصلة حرف لا جذر له
    if (token === 'و') {
      methods.particle++;
      return;
    }
    if (MUQATTAAT.has(token) && (verse.ayatNum === 1 || (verse.swarId === 42 && verse.ayatNum === 2))) {
      methods.muqattaat++;
      return;
    }
    if (a && a.cost <= 0.34) {
      for (const form of a.forms) {
        found = lookup(form);
        if (found) {
          break;
        }
      }
    }
    if (!found) {
      const s = bySkeleton.get(skeleton(token));
      if (s) {
        found = {roots: s, method: 'skeleton'};
      }
    }
    if (!found) {
      const b = byBare.get(bareSkeleton(ntext));
      if (b) {
        found = {roots: b, method: 'bare'};
      }
    }
    // الواو الأصلية: المعجم حذفها أحياناً (احِدٌ = وَاحِدٌ)، ونصنا فصلها أحياناً (و جَدْنَا = وَجَدْنَا)
    if (!found) {
      const tries = [];
      if (token.startsWith('و') && token.length > 2) {
        tries.push(ntext.replace(/^وَ?/, ''));
      }
      if (k > 0 && ours[k - 1] === 'و') {
        tries.push('و' + ntext);
      }
      // همزة الاستفهام قبل واو العطف: أَوَلَيْسَ = أ + و + ليس
      if (/^[أا]و/.test(token)) {
        tries.push(ntext.replace(/^[أا][ً-ْ]*وَ?/, ''));
      }
      for (const t of tries) {
        let w = lookupLoose(t);
        if (w) {
          // الكلمة بواوها الأصلية: جذرها يبدأ بالواو (وحد لا حدد)
          const withWaw = [...w].filter(x => x.startsWith('و'));
          if ((t.startsWith('و') || token.startsWith('و')) && withWaw.length) {
            w = new Set(withWaw);
          }
          found = {roots: w, method: 'waw'};
          wawList.set(ntext, [...w].join(' '));
          break;
        }
      }
    }
    if (!found) {
      methods[read.length ? 'none' : 'noRead']++;
      const key = ntext;
      unresolved.set(key, (unresolved.get(key) || 0) + 1);
      return;
    }
    methods[found.method]++;
    if (!perWord.has(token)) {
      perWord.set(token, new Map());
    }
    const counts = perWord.get(token);
    for (const r of found.roots) {
      counts.set(r, (counts.get(r) || 0) + 1 / found.roots.size);
    }
  });
}

// ---------- النتيجة لكل كلمة مختلفة ----------
// كم من حروف الجذر موجود في الكلمة (الهمزة تقابل الألف أو الياء أو الواو)
function rootFit(rootText, word) {
  let fit = 0;
  for (const ch of rootText) {
    const options = ch === 'ء' ? ['ا', 'ي', 'و'] : [ch];
    if (options.some(o => word.includes(o))) {
      fit++;
    }
  }
  return fit / rootText.length;
}

const rows = [];
let withRoot = 0;
let ambiguous = 0;
const ambiguousList = [];
for (const w of words) {
  const counts = perWord.get(w.text28);
  if (!counts) {
    rows.push({id: w.id, root: '', roots: []});
    continue;
  }
  // الترتيب: الأكثر وروداً، وعند التعادل الجذر الذي حروفه كلها في الكلمة (الليل: ليل لا ءن)، ثم الأطول
  const all = [...counts.entries()].sort((x, y) => (y[1] - x[1]) || (rootFit(y[0], w.text28) - rootFit(x[0], w.text28)) || (y[0].length - x[0].length));
  // جذر ثانوي نادر (أقل من 10% من الأول) خطأ محاذاة أو ضجيج في المعجم، فيُحذف (الزكوة: زكو 27، خوف 1)
  const sorted = all.filter(([, c]) => c >= all[0][1] * 0.1);
  withRoot++;
  if (sorted.length > 1) {
    ambiguous++;
    ambiguousList.push(`${w.ntext}\t${sorted.map(([r, c]) => `${r}(${Math.round(c * 10) / 10})`).join(' ')}`);
  }
  rows.push({id: w.id, root: sorted[0][0], roots: sorted.map(([r]) => r)});
}

// ---------- كتابة الملفات ----------
const out = path.join(root, 'data', 'qroots-data.js');
const header = [
  '// جذور كلمات القرآن الكريم: لكل كلمة (id من qWordsData) جذرها الأرجح root، وكل جذورها المحتملة roots',
  '// المصدر: معجم كلمات القرآن الكريم حسب الجذور، موقع المشكاة الإسلامية al-mishkat.com',
  '// يولّده tools/roots/build-roots.mjs، فلا يُعدَّل يدوياً',
  ''
].join('\r\n');
const body = rows.map(r => `  ${JSON.stringify(r)}`).join(',\r\n');
fs.writeFileSync(out, `${header}const qRootsData = [\r\n${body}\r\n];\r\n`);

const reportDir = path.join(here, 'report');
fs.mkdirSync(reportDir, {recursive: true});
const unresolvedList = [...unresolved.entries()].sort((a, b) => b[1] - a[1]).map(([w, c]) => `${w}\t${c}`);
fs.writeFileSync(path.join(reportDir, 'unresolved.txt'), unresolvedList.join('\n') + '\n');
fs.writeFileSync(path.join(reportDir, 'ambiguous.txt'), ambiguousList.join('\n') + '\n');
fs.writeFileSync(path.join(reportDir, 'waw-fixed.txt'), [...wawList.entries()].map(([w, r]) => `${w}\t${r}`).join('\n') + '\n');

const missingWords = words.filter(w => !seenText28.has(w.text28)).length;
const summary = {
  dictionaryForms: dictForms,
  dictionaryRoots: new Set(dictionary.map(r => r.root)).size,
  occurrences: occurrences,
  methods: methods,
  occurrencesWithRoot: methods.voweled + methods.plain + methods.hamza + methods.skeleton + methods.bare + methods.waw,
  distinctWords: words.length,
  distinctWithRoot: withRoot,
  distinctAmbiguous: ambiguous,
  distinctWithoutRoot: words.length - withRoot,
  missingWords: missingWords
};
fs.writeFileSync(path.join(reportDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
