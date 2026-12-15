// اختبارات النواة: نتائج معروفة + مطابقة الكود القديم + سلامة البيانات
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import * as core from '../src/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const readData = (file) => core.parseDataFile(fs.readFileSync(path.join(root, 'data', file), 'utf8'));
const ayat = readData(core.DATA_FILES.ayat);
const words = readData(core.DATA_FILES.words);
const swar = readData(core.DATA_FILES.swar);

// تشغيل ملف قديم (سكربت عام) داخل سياق معزول لمقارنة النتائج
function loadLegacy(relPath, names) {
  const src = fs.readFileSync(path.join(here, 'fixtures', relPath), 'utf8');
  const ctx = {$: () => ({on() {}}), document: {getElementById: () => null}, CSS: {supports: () => false}};
  vm.createContext(ctx);
  vm.runInContext(src + `;globalThis.__out = {${names}};`, ctx);
  // نتائج السياق المعزول تُحوَّل إلى قيم عادية قبل المقارنة
  const plain = (fn) => (...args) => JSON.parse(JSON.stringify(fn(...args)));
  return Object.fromEntries(Object.entries(ctx.__out).map(([k, fn]) => [k, plain(fn)]));
}

function lines(sq) {
  const n = sq.length;
  const rows = sq.map(r => r.reduce((a, b) => a + b, 0));
  const cols = sq[0].map((_, j) => sq.reduce((a, r) => a + r[j], 0));
  const d1 = sq.reduce((a, r, i) => a + r[i], 0);
  const d2 = sq.reduce((a, r, i) => a + r[n - 1 - i], 0);
  return [...rows, ...cols, d1, d2];
}

test('letters: known values and 28-letter normalisation', () => {
  assert.deepEqual(core.calculateTriple('بسم الله الرحمن الرحيم'), {jummal: 786, abjadi: 192, iqghy: 66, triple: 1044});
  assert.equal(core.cleanArabicText('يؤمنون'), 'يومنون');
  assert.equal(core.cleanArabicText('قل هو الله أحد'), 'قل هو الله احد');
  assert.equal(core.cleanArabicText('السماء'), 'السما');
  assert.equal(core.calculateTriple(core.cleanArabicText('قل هو الله أحد')).jummal, 220);
});

test('tables: 5 tables of 28 values, first three are the base tables', () => {
  assert.deepEqual(core.tablesData.map(t => t.name), ['الجمل', 'الأبجد', 'الأيقغ', 'طبائع 4', 'طبائع 7']);
  core.tablesData.forEach(t => assert.equal(t.values.length, 28, t.name));
  assert.deepEqual(core.tablesData[0].values, core.JUMMAL_VALUES);
  assert.equal(core.calculateWords('محمد علي', core.tablesData[0].values).total, 202);
});

test('wefq: 4x4..9x9 complete for every number, triangle complete when divisible by 3', () => {
  for (const shape of Object.keys(core.WEFEQ_MAGIC_CONSTANTS)) {
    const min = core.WEFEQ_MAGIC_CONSTANTS[shape];
    for (let N = min; N <= min + 1500; N++) {
      const r = core.generateWefeq(N, shape);
      const n = r.square.length;
      assert.equal(new Set(r.square.flat()).size, n * n, `${shape} ${N} duplicates`);
      const bad = lines(r.square).filter(x => x !== N).length;
      if (shape === 'triangle') {
        assert.equal(bad, r.fraction === 0 ? 0 : 1, `triangle ${N}`);
      } else {
        assert.equal(bad, 0, `${shape} ${N}`);
      }
    }
  }
  assert.deepEqual(core.generateWefeq(15, 'triangle').square, [[8, 1, 6], [3, 5, 7], [4, 9, 2]]);
});

test('text stats', () => {
  const s = core.computeTextStats(core.cleanArabicText('بسم الله الرحمن الرحيم'));
  assert.equal(s.total, 19);
  assert.equal(s.unique, 10);
  assert.equal(s.counts['ل'], 4);
});

test('number study matches the legacy implementation', () => {
  const old = loadLegacy('number-study.js', 'getDivisors, getPrimeFactors, isPrime, getPrimeRank, getPrimeRankSameOnes, getFibonacciRank, getDigitalRootSteps, isPerfectNumber, generateDecompositionTree');
  for (let n = 1; n <= 3000; n++) {
    const s = core.studyNumber(n);
    assert.deepEqual(s.divisors, old.getDivisors(n), `divisors ${n}`);
    assert.deepEqual(s.primeFactors, old.getPrimeFactors(n), `factors ${n}`);
    assert.equal(s.prime, old.isPrime(n));
    assert.equal(s.fibonacciRank, old.getFibonacciRank(n), `fib ${n}`);
    assert.deepEqual(s.digitalRoot, old.getDigitalRootSteps(n));
    assert.equal(s.perfect, old.isPerfectNumber(n));
    if (s.prime) {
      assert.equal(s.primeRanks.rank, old.getPrimeRank(n));
      assert.equal(s.primeRanks.sameOnes, old.getPrimeRankSameOnes(n));
    }
  }
  for (const n of [1, 2, 7, 92, 100, 255]) {
    const html = old.generateDecompositionTree(n)[1];
    const d = core.decompositionCounts(n);
    assert.ok(html.includes(`<span class="fw-bold text-dark">${d.totalNodes}</span>`), `nodes ${n}`);
    assert.ok(html.includes(`= <span class="text-primary">${d.total}</span>`), `total ${n}`);
  }
});

test('word search', () => {
  const r = core.findWordsByValue(words, 92, {jummal: true, abjad: false, ayqagh: false});
  assert.equal(r.counts.total, 27);
  assert.equal(r.items[0].text, 'اعيدوا');
});

test('quran analysis (from PhsQuran) works on the data', () => {
  const fatiha = core.analyzeSurahCharacters(ayat, 1);
  assert.equal(fatiha.totalAyahs, 7);
  const sym = core.symmetricChapters(swar, 1);
  assert.equal(sym.rightArray.length, 57);
  assert.equal(sym.leftArray[0].id, 114);
  const w = core.symmetricWords(ayat, 'الله', 'الرحمن', false);
  assert.ok(w.Counts[0] > 2000);

  // الكلمة نفسها (دون لواصق) أقل من كل كلمة تحتويها (مع اللواصق: بالله، والله، لله...)
  const exact = core.symmetricWords(ayat, 'الله', 'الرحمن', false, true);
  assert.ok(exact.Counts[0] > 0 && exact.Counts[0] < w.Counts[0]);
  assert.ok(exact.Data.every(r => r.Words.some(x => x.text.length > 0)));
  // البسملة: الكلمة الثانية «الله» والثالثة «الرحمن» مظللتان في موضعهما بالنص المشكول
  const basmala = w.Data[0];
  assert.equal(basmala.SNum, 1);
  assert.deepEqual(basmala.Words.map(x => x.m), [0, 1, 2, 0]);
  assert.equal(core.normalizeArabicSearch(basmala.Words[1].text), 'الله');
  assert.notEqual(basmala.Words[1].text, 'الله');
  // «الرحمن» مع اللواصق تطابق «الرحمن» فقط، ودونها لا تطابق «للرحمن»
  assert.equal(core.wordMatches('للرحمن', 'الرحمن', true), false);
  assert.equal(core.wordMatches('بالله', 'الله', false), true);
});

test('data integrity: counts, stored word values, 28-letter text', () => {
  assert.equal(ayat.length, 6236);
  assert.equal(swar.length, 114);
  assert.equal(words.length, 13152);
  words.forEach(w => {
    const t = core.calculateTriple(w.text28);
    assert.deepEqual([t.jummal, t.abjadi, t.iqghy], [w.jummal, w.abjad, w.ayqagh], w.text28);
  });
  const ref = (a) => `${a.swarId}:${a.ayatNum}`;
  // الصيغ العثمانية الثلاث متطابقة: الحروف الـ 28 = تنقية النص بدون تشكيل
  assert.deepEqual(ayat.filter(a => core.cleanArabicText(a.ayatOText) !== a.ayat28Text).map(ref), []);
  // والنص بدون تشكيل = النص المشكول بعد حذف التشكيل
  const marks = /[ً-ٰٟۖ-ۭـ]/g;
  assert.deepEqual(ayat.filter(a => a.ayatNText.replace(marks, '') !== a.ayatOText).map(ref), []);
  // لا حروف خفية ولا رموز غريبة، ولا مسافات زائدة في أي صيغة
  const fields = ['ayatNText', 'ayatOText', 'ayat28Text', 'ayatRead', 'ayatSearch'];
  ayat.forEach(a => fields.forEach(f => {
    assert.ok(!/[​-‏‪-‮ ¨﻿]/.test(a[f]), `${ref(a)} ${f} hidden char`);
    assert.ok(!/^\s|\s$|\s{2,}/.test(a[f]), `${ref(a)} ${f} spaces`);
  }));
  // كل كلمة مشكولة في القائمة موجودة في النص المشكول
  const nWords = new Set(ayat.flatMap(a => a.ayatNText.split(' ')));
  assert.deepEqual(words.filter(w => !nWords.has(w.ntext)).map(w => w.ntext), []);
  const a319 = ayat.find(a => a.swarId === 3 && a.ayatNum === 19);
  assert.equal(core.calculateTriple(a319.ayat28Text).jummal, 6417);
});

// تشغيل ملفات PhsQuran المحسوبة مسبقاً (Q01/Q02) للمقارنة
function loadPhsQuranFixtures() {
  const ctx = {};
  vm.createContext(ctx);
  for (const file of ['Q01Characters.js', 'Q02Chapters.js']) {
    const src = fs.readFileSync(path.join(here, 'fixtures', file), 'utf8').replace(/var /g, 'globalThis.');
    vm.runInContext(src, ctx);
  }
  return JSON.parse(JSON.stringify({chapters: ctx.jaChapters, letters: ctx.jCharacters}));
}

test('chapter and letter stats match PhsQuran precomputed files (except the 3:19 fix)', () => {
  const old = loadPhsQuranFixtures();
  const ch = core.chapterStats(swar, ayat);
  assert.equal(ch.rows.length, 114);
  assert.equal(ch.totals.Vs, 6236);
  assert.equal(ch.totals.Cs, 322604);
  ch.rows.forEach((r, i) => {
    const o = old.chapters[i];
    assert.deepEqual([r.Vs, r.FC, r.LC, r.TO], [o.Vs, o.FC, o.LC, o.TO], `surah ${r.CpNo}`);
    // آل عمران فيها حرف غين زائد بعد تصحيح 3:19
    const ghain = r.CpNo === 3 ? 1 : 0;
    assert.equal(r.Cs, o.Cs + ghain, `surah ${r.CpNo} letters`);
    r.letters.forEach((c, j) => assert.equal(c, o['Ch' + (j + 1)] + (j === 27 ? ghain : 0), `surah ${r.CpNo} letter ${j + 1}`));
  });

  const ls = core.letterStats(swar, ayat);
  ls.rows.forEach((r, i) => {
    const o = old.letters[i];
    const ghain = r.Char === 'غ' ? 1 : 0;
    assert.deepEqual([r.Count, r.FCs, r.LCs, r.FLCs, r.FVs, r.LVs, r.FLVs], [o.Count + ghain, o.FCs, o.LCs, o.FLCs, o.FVs, o.LVs, o.FLVs], r.Char);
    // في الملف القديم كان الحقلان معكوسين: UVs = آيات ليس فيها الحرف
    // (الآية 3:19 صار فيها غين بعد التصحيح فنقصت آيات "بلا غين" واحدة)
    assert.equal(r.versesWithout, o.UVs - ghain, r.Char);
    assert.equal(r.versesWith + r.versesWithout, 6236);
  });
});

test('study letter, mirror index and symmetric verses', () => {
  const alef = core.studyLetter(swar, ayat, 'ا');
  assert.equal(alef.Count, 52655);
  assert.equal(alef.chapters.length, 114);
  assert.ok(alef.percent > 0.16 && alef.percent < 0.17);
  assert.equal(core.studyLetter(swar, ayat, 'x'), null);

  assert.equal(core.mirrorIndex(0, 1, 114), 113);
  assert.equal(core.mirrorIndex(5, 5, 114), 5);
  assert.equal(core.mirrorIndex(0, 57, 114), 57);

  // الفاتحة (7 آيات، فردي): المحور 1 وحده، ثم 2↔7، 3↔6، 4↔5
  const fatiha = core.symmetricVerses(ayat, 1, 1);
  assert.equal(fatiha.axis.num, 1);
  assert.deepEqual(fatiha.pairs.map(p => [p.right.num, p.left.num]), [[2, 7], [3, 6], [4, 5]]);
  assert.equal(fatiha.opposite, null);
  // الإخلاص (4 آيات، زوجي): المحور 1، ثم 2↔4، والمقابلة 3 وحدها
  const ikhlas = core.symmetricVerses(ayat, 112, 1);
  assert.deepEqual(ikhlas.pairs.map(p => [p.right.num, p.left.num]), [[2, 4]]);
  assert.equal(ikhlas.opposite.num, 3);
  // البقرة بمحور 10: 11↔9 أولاً، وكل الآيات مغطاة مرة واحدة
  const baqarah = core.symmetricVerses(ayat, 2, 10);
  assert.deepEqual([baqarah.pairs[0].right.num, baqarah.pairs[0].left.num], [11, 9]);
  const covered = [baqarah.axis.num, baqarah.opposite.num, ...baqarah.pairs.flatMap(p => [p.right.num, p.left.num])];
  assert.equal(new Set(covered).size, 286);
  assert.equal(core.symmetricVerses(ayat, 1, 99), null);
});

test('triangle minimum is 15 everywhere and its fraction is unchanged', () => {
  assert.equal(core.WEFEQ_MAGIC_CONSTANTS.triangle, 15);
  assert.equal(core.studyWefeqNumber(14, 'triangle').possible, false);
  assert.equal(core.studyWefeqNumber(15, 'triangle').possible, true);
  for (let n = 15; n <= 500; n++) {
    assert.equal(core.triangleFraction(n), (n - 12) % 3);
  }
  assert.equal(core.wefeqFractionExplanation('triangle'), 'الباقي من قسمة (الرقم - 15) على 3');
});

test('surah and verse studies match the legacy PhsQuran study pages', () => {
  const old = loadPhsQuranFixtures();
  for (let id = 1; id <= 114; id++) {
    const s = core.analyzeSurahCharacters(ayat, id, swar);
    const o = old.chapters[id - 1];
    const ghain = id === 3 ? 1 : 0;
    assert.deepEqual([s.firstLetter, s.lastLetter, s.revelationOrder, s.totalAyahs, s.letters], [o.FC, o.LC, o.TO, o.Vs, o.Cs + ghain], `surah ${id}`);
    // الحروف المستخدمة وغير المستخدمة كما في الملف القديم (UCs / ECs)
    const oldUsed = o.UCs.filter(([c]) => c !== '').map(([c, n]) => [c, n + (c === 'غ' ? ghain : 0)]);
    assert.deepEqual(s.usedLetters.map(x => [x.char, x.count]), oldUsed, `surah ${id} used`);
    assert.deepEqual(s.unusedLetters, o.ECs.filter(([c]) => c !== '').map(([c]) => c), `surah ${id} unused`);
    assert.equal(s.usedLetters.length + s.unusedLetters.length, 28);
  }
  const v = core.analyzeAyahCharacters(ayat, ayat.find(a => a.swarId === 2 && a.ayatNum === 255).ayatId, swar);
  assert.equal(v.ayahNum, 255);
  assert.equal(v.quranOrder, 7 + 255);
  assert.equal(v.surah.surahName, 'البقرة');
  assert.equal(v.firstLetter, 'ا');
  assert.equal(v.words + 0, v.totalWords);
  assert.equal(v.usedLetters.reduce((a, b) => a + b.count, 0), v.letters);
});

test('letters data file: 28 letters, solar/lunar and nurani match the Quran data', () => {
  const lettersData = readData(core.DATA_FILES.letters);
  assert.deepEqual(lettersData.map(l => l.chChar), core.BASE_LETTERS);
  assert.deepEqual(lettersData.map(l => l.chNo), core.BASE_LETTERS.map((c, i) => i + 1));
  lettersData.forEach(l => assert.ok(l.chName && typeof l.chSolar === 'boolean' && typeof l.chNurani === 'boolean', l.chChar));

  // الشمسية 14 والقمرية 14
  const solar = lettersData.filter(l => l.chSolar).map(l => l.chChar).sort();
  assert.deepEqual(solar, ['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن'].sort());

  // النورانية = حروف الحروف المقطعة في أوائل السور الـ 29 (من بيانات الآيات نفسها)
  const muqattaat = [2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68];
  const openings = muqattaat.map(id => ayat.find(a => a.swarId === id && a.ayatNum === 1).ayat28Text.split(' ')[0]);
  openings.push(ayat.find(a => a.swarId === 42 && a.ayatNum === 2).ayat28Text);
  const fromQuran = [...new Set(openings.join('').split(''))].sort();
  assert.equal(fromQuran.length, 14);
  assert.deepEqual(lettersData.filter(l => l.chNurani).map(l => l.chChar).sort(), fromQuran);

  // إحصاءات الحروف بالتصنيف
  const ls = core.letterStats(swar, ayat, lettersData);
  assert.equal(ls.rows[0].name, 'ألف');
  assert.equal(ls.groups.solar.letters + ls.groups.lunar.letters, 28);
  assert.equal(ls.groups.solar.count + ls.groups.lunar.count, ls.totals.Count);
  assert.equal(ls.groups.nurani.count + ls.groups.nonNurani.count, ls.totals.Count);
  assert.equal(core.studyLetter(swar, ayat, 'ق', lettersData).nurani, true);

  // طبيعة كل حرف مطابقة لجدول طبائع 4 (1 ناري، 2 ترابي، 3 هوائي، 4 مائي)
  const t4 = core.tablesData.find(t => t.name === 'طبائع 4').values;
  lettersData.forEach((l, i) => assert.equal(l.chNature, core.LETTER_NATURES[t4[i] - 1], l.chChar));
  assert.deepEqual(lettersData.filter(l => l.chNature === 'ناري').map(l => l.chChar), ['ا', 'ه', 'ط', 'م', 'ف', 'ش', 'ذ']);
  assert.equal(ls.groups.natures.reduce((s, n) => s + n.count, 0), ls.totals.Count);
  ls.groups.natures.forEach(n => assert.equal(n.letters, 7, n.nature));
});

test('quran range: extraction, stats, word counts and equations', () => {
  // الفاتحة كاملة = دراسة سورة الفاتحة
  const fatiha = core.rangeStats(core.quranRange(ayat, {surah: 1, ayah: 1}, {surah: 1, ayah: 7}));
  const surah1 = core.analyzeSurahCharacters(ayat, 1, swar);
  assert.equal(fatiha.verses, 7);
  assert.equal(fatiha.fullVerses, 7);
  assert.equal(fatiha.words, surah1.words);
  assert.equal(fatiha.letters, surah1.letters);
  assert.deepEqual(fatiha.usedLetters, surah1.usedLetters);

  // البسملة = 786 بالجمل
  const basmala = core.rangeStats(core.quranRange(ayat, {surah: 1, ayah: 1, word: 1}, {surah: 1, ayah: 1, word: 4}));
  assert.equal(basmala.tables.find(t => t.key === 'jummal').total, 786);
  assert.equal(basmala.words, 4);
  assert.equal(basmala.letters, 19);

  // جزء من كلمة: «الله» من الحرف 2 إلى 3 = «لل»
  const part = core.quranRange(ayat, {surah: 1, ayah: 1, word: 2, char: 2}, {surah: 1, ayah: 1, word: 2, char: 3});
  assert.equal(part.segments[0].text, 'لل');
  assert.equal(part.segments[0].partial, true);

  // من وسط آية إلى وسط آية أخرى
  const mid = core.quranRange(ayat, {surah: 1, ayah: 6, word: 2}, {surah: 1, ayah: 7, word: 2});
  assert.deepEqual(mid.segments.map(s => s.text), ['الصرط المستقيم', 'صرط الذين']);

  // الكلمة 0 في النهاية = آخر كلمة في الآية
  const lastWord = core.quranRange(ayat, {surah: 1, ayah: 7, word: 0}, {surah: 1, ayah: 7, word: 0});
  assert.equal(lastWord.end.word, 10);
  assert.equal(lastWord.segments[0].partial, false);

  // البداية بعد النهاية خطأ، والآية غير الموجودة خطأ
  assert.equal(core.quranRange(ayat, {surah: 2, ayah: 1}, {surah: 1, ayah: 7}).error, 'reversed');
  assert.equal(core.quranRange(ayat, {surah: 1, ayah: 1, word: 3}, {surah: 1, ayah: 1, word: 2}).error, 'reversed');
  assert.equal(core.quranRange(ayat, {surah: 1, ayah: 99}, {surah: 2, ayah: 1}).error, 'invalid_point');

  // القرآن كاملاً = مجاميع إحصاءات السور
  const all = core.rangeStats(core.quranRange(ayat, {surah: 1, ayah: 1}, {surah: 114, ayah: 6}));
  const totals = core.chapterStats(swar, ayat).totals;
  assert.equal(all.surahs, 114);
  assert.equal(all.verses, totals.Vs);
  assert.equal(all.words, totals.Ws);
  assert.equal(all.letters, totals.Cs);
  assert.equal(all.bySurah.reduce((s, r) => s + r.letters, 0), totals.Cs);

  // عدّ كلمة: المطابقة التامة جزء من الاحتواء
  const exact = core.countWordInRange(all, 'الأرض', 'exact');
  const contains = core.countWordInRange(all, 'الأرض', 'contains');
  assert.ok(exact > 0 && contains >= exact);
  assert.equal(core.countWordInRange(fatiha, 'الله'), 1);

  // المعادلات
  const vars = {...core.rangeVariables('A', fatiha, [2]), ...core.rangeVariables('B', basmala, [1])};
  assert.equal(core.evaluateExpression('A.letters / B.letters', vars).value, fatiha.letters / 19);
  assert.equal(core.evaluateExpression('(A.letters + A.words) / (B.letters + B.words)', vars).value, (fatiha.letters + fatiha.words) / 23);
  assert.equal(core.evaluateExpression('A.w1 / B.w1 + 2 ^ 3 - -1', vars).value, 11);
  assert.equal(core.evaluateExpression('B.jummal % 7', vars).value, 786 % 7);
  assert.equal(core.evaluateExpression('max(B.ل, 1) * sqrt(16)', vars).value, basmala.letterCounts['ل'] * 4);
  assert.ok(core.evaluateExpression('A.nothing', vars).error);
  assert.ok(core.evaluateExpression('1 / 0', vars).error);
  assert.ok(core.evaluateExpression('2 +', vars).error);
  assert.ok(core.evaluateExpression('alert(1)', vars).error);
});

test('math lab: expressions cannot change the library', async () => {
  const {createMathLab} = await import('../src/math-lab.js');
  const lab = createMathLab();
  const r = lab.evaluate(['import({sqrt: 1}, {override: true})', 'createUnit("foo")', 'sqrt(16)']);
  assert.equal(r[0].type, 'error');
  assert.equal(r[1].type, 'error');
  assert.notEqual(r[2].type, 'error');
});

test('math lab: algebra, powers, calculus, statistics and Quran data', async () => {
  const {createMathLab, quranMathData} = await import('../src/math-lab.js');
  const lab = createMathLab(quranMathData(ayat, swar));
  const r = lab.evaluate([
    '# تعليق',
    '2^10 + 3 * 4',
    'nthRoot(27, 3) + sqrt(16) + 5 mod 3',
    'bignumber(7)^30',
    'derivative("x^3 + 2x", "x")',
    'integrate("x^2", 0, 3)',
    'f(x) = sin(x)',
    'integrate(f, 0, pi)',
    'nderivative("x^3", 2)',
    'findRoot("x^2 - 2", 0, 2)',
    'sigma("k^2", "k", 1, 10)',
    'mean([1, 2, 3, 4])',
    'std([2, 4, 4, 4, 5, 5, 7, 9], "uncorrected")',
    'totalVerses',
    'sum(surahVerses)',
    'sum(verseLetters) == totalLetters',
    'sum(letterCounts) == totalLetters',
    'surahVerses[2]',
    'value("بسم الله الرحمن الرحيم")',
    'segment("1:1", "1:1").jummal',
    'sum(bysurah(1, "jummal")) == surahJummal[1]',
    'letter("ق", 50) > 0',
    'word("الله") > 2000',
    'linreg(surahVerses, surahLetters).r > 0.8',
    'digitsum(786) + digitalroot(786) + reversenum(786)',
    'det([1, 2; 3, 4])',
    '1 +'
  ]);
  const v = (i) => r[i] && (r[i].value !== undefined ? r[i].value : r[i].text);
  assert.equal(r[0], null);
  assert.equal(v(1), 1036);
  assert.equal(v(2), 9);
  assert.equal(v(3), '22539340290692258087863249');
  assert.equal(v(4), '3 * x ^ 2 + 2');
  assert.ok(Math.abs(v(5) - 9) < 1e-9);
  assert.equal(r[6].type, 'function');
  assert.ok(Math.abs(v(7) - 2) < 1e-9);
  assert.ok(Math.abs(v(8) - 12) < 1e-6);
  assert.ok(Math.abs(v(9) - Math.SQRT2) < 1e-12);
  assert.equal(v(10), 385);
  assert.equal(v(11), 2.5);
  assert.equal(v(12), 2);
  assert.equal(v(13), 6236);
  assert.equal(v(14), 6236);
  assert.equal(v(15), 'true');
  assert.equal(v(16), 'true');
  assert.equal(v(17), 286);
  assert.equal(v(18), 786);
  assert.equal(v(19), 786);
  assert.equal(v(20), 'true');
  assert.equal(v(21), 'true');
  assert.equal(v(22), 'true');
  assert.equal(v(23), 'true');
  assert.equal(v(24), 21 + 3 + 687);
  assert.equal(v(25), -2);
  assert.equal(r[26].type, 'error');
});

test('word roots data: every word, known roots, source tool output', () => {
  const roots = readData(core.DATA_FILES.roots);
  const byId = new Map(roots.map(r => [r.id, r]));
  assert.equal(roots.length, words.length);
  assert.ok(words.every(w => byId.has(w.id)));
  const rootOf = (text28) => words.filter(w => w.text28 === text28).map(w => byId.get(w.id).root);
  // الرسم العثماني مربوط بجذر الكلمة الإملائية في المعجم
  assert.deepEqual([...new Set(rootOf('السموت'))], ['سمو']);
  assert.deepEqual([...new Set(rootOf('سموت'))], ['سمو']);
  assert.deepEqual([...new Set(rootOf('الصلوه'))], ['صلو']);
  assert.deepEqual([...new Set(rootOf('الكتب'))], ['كتب']);
  assert.deepEqual([...new Set(rootOf('الله'))], ['ءله']);
  assert.deepEqual([...new Set(rootOf('وحد'))], ['وحد']);
  // الحروف المقطعة وواو العطف بلا جذر، وكل ما عداها له جذر
  const noRoot = roots.filter(r => !r.root).length;
  assert.ok(noRoot <= 13, `words without root: ${noRoot}`);
  assert.deepEqual(rootOf('كهيعص'), ['']);
  // الجذر الأرجح أول الجذور المحتملة
  assert.ok(roots.every(r => !r.root || r.roots[0] === r.root));
});

test('word matching by root: سماء and السماوات together', () => {
  const index = core.buildRootIndex(words, readData(core.DATA_FILES.roots));
  // الجذر مكتوباً مباشرة بأي صورة، أو كلمة منه
  assert.deepEqual(core.resolveRoots(index, 'سمو').roots, ['سمو']);
  assert.deepEqual(core.resolveRoots(index, 'س م و').roots, ['سمو']);
  assert.deepEqual(core.resolveRoots(index, 'أمن').roots, ['ءمن']);
  assert.equal(core.resolveRoots(index, 'سماء').via, 'word');
  assert.deepEqual(core.resolveRoots(index, 'سماء').roots, ['سمو']);
  assert.deepEqual(core.resolveRoots(index, 'السماوات').roots, ['سمو']);
  assert.deepEqual(core.resolveRoots(index, 'كلمةليست').roots, []);

  const byRoot = core.symmetricWords(ayat, 'سماء', 'ارض', false, 'root', index);
  assert.deepEqual(byRoot.Roots[0], ['سمو']);
  const marked = byRoot.Data.flatMap(r => r.Words.filter(w => w.m & 1).map(w => core.normalizeArabicSearch(w.text)));
  // السماء والسماوات (السموت) معاً، ودون الأسماء (جذرها سمو أيضاً في المعجم؟ لا: سمي)
  assert.ok(marked.includes('السما'));
  assert.ok(marked.includes('السموت'));
  assert.ok(!marked.includes('الاسما'));
  // بالجذر أكثر من «سماء» مع اللواصق التي لا تجد السماوات
  const byText = core.symmetricWords(ayat, 'سماء', 'ارض', false, 'contains');
  // السماء 120 + السماوات 190 تقريباً، ومع اللواصق لا تُوجد السماوات
  assert.ok(byRoot.Counts[0] > 300 && byRoot.Counts[0] > byText.Counts[0] * 2, JSON.stringify([byRoot.Counts, byText.Counts]));
  // الأرض بكل صورها في النص المشكول (الْأَرْضِ، الْارْضِ، الارضِ) مطابقة بالجذر
  assert.ok(byRoot.Counts[1] > 400, JSON.stringify(byRoot.Counts));
  // القديم: true = الكلمة نفسها
  assert.deepEqual(core.symmetricWords(ayat, 'الله', 'الرحمن', false, true).Counts,
    core.symmetricWords(ayat, 'الله', 'الرحمن', false, 'whole').Counts);
});

test('word matching: each word with its own text and match mode', () => {
  const rootIndex = core.buildRootIndex(words, readData(core.DATA_FILES.roots));
  const alignRows = readData(core.DATA_FILES.align);
  const alignIndex = core.buildAlignIndex(alignRows);
  const opts = {rootIndex: rootIndex, alignIndex: alignIndex};
  const split = (s) => s.trim().split(/\s+/);

  // خريطة المقابلة: لكل كلمة إملائية كلمة عثمانية في حدود الآية
  assert.equal(alignRows.length, ayat.length);
  for (const v of ayat) {
    const a = alignIndex.get(v.ayatId);
    const n = split(v.ayat28Text).length;
    assert.equal(a.r.length, split(v.ayatRead).length);
    assert.equal(a.s.length, split(v.ayatSearch).length);
    assert.ok(a.r.every(i => i >= 0 && i < n) && a.s.every(i => i >= 0 && i < n), `${v.swarId}:${v.ayatNum}`);
  }

  // الأولى بالجذر، والثانية الكلمة نفسها في الإملائي دون تشكيل
  const r = core.matchTwoWords(ayat, [
    {query: 'سمو', match: 'root'},
    {query: 'السماوات', text: 'ro', match: 'whole'}
  ], opts);
  assert.deepEqual(r.Roots, [['سمو'], null]);
  assert.ok(r.Counts[0] > 300);
  // «السماوات» بالإملاء موجودة، وبالعثماني (السموت) لا
  assert.ok(r.Counts[1] > 150, JSON.stringify(r.Counts));
  assert.equal(core.matchTwoWords(ayat, [{query: 'السماوات', text: 'o', match: 'whole'}, {query: ''}], opts).Counts[0], 0);
  // تظليل الكلمة الإملائية في موضعها من الآية العثمانية: كل كلمة مظللة للثانية هي السموت
  const marked2 = r.Data.flatMap(d => d.Words.filter(w => w.m & 2).map(w => core.normalizeArabicSearch(w.text)));
  assert.ok(marked2.length > 0 && marked2.every(w => w === 'السموت'), [...new Set(marked2)].join(' '));

  // «يا أيها» في الإملائي = كلمة «يَايُّهَا» في العثماني
  const ya = core.matchTwoWords(ayat, [{query: 'أيها', text: 'ro', match: 'whole'}, {query: ''}], opts);
  const yaMarks = ya.Data.flatMap(d => d.Words.filter(w => w.m & 1).map(w => core.normalizeArabicSearch(w.text)));
  assert.ok(yaMarks.includes('يايها'), [...new Set(yaMarks)].slice(0, 5).join(' '));

  // الحروف الـ 28: ما يكتبه المستخدم يُحوَّل بقواعدها (السماء ← السما)
  assert.equal(core.queryForText('السَّمَاءِ', 't28'), 'السما');
  const t28 = core.matchTwoWords(ayat, [{query: 'السماء', text: 't28', match: 'whole'}, {query: ''}], opts);
  assert.ok(t28.Counts[0] > 100, JSON.stringify(t28.Counts));

  // بالتشكيل: يُطابق ما كُتب بتشكيله
  const n = core.matchTwoWords(ayat, [{query: 'الرَّحْمَنِ', text: 'n', match: 'whole'}, {query: ''}], opts);
  assert.ok(n.Counts[0] > 0);
  // صيغ كل كلمة بنص الحروف 28، ومجموعها = العدد، واستبعاد صيغة يُنقصه بعددها ويزيل تظليلها
  const kt = core.matchTwoWords(ayat, [{query: 'كتب', text: 'o', match: 'contains'}, {query: 'سمو', match: 'root'}], opts);
  assert.equal(kt.Forms[0].reduce((s, f) => s + f.count, 0), kt.Counts[0]);
  assert.equal(kt.Forms[1].reduce((s, f) => s + f.count, 0), kt.Counts[1]);
  assert.ok(kt.Forms[1].some(f => f.form === 'السموت'));
  const katabna = kt.Forms[0].find(f => f.form === 'كتبنا').count;
  const kx = core.matchTwoWords(ayat, [{query: 'كتب', text: 'o', match: 'contains', exclude: ['كتبنا']}, {query: 'سمو', match: 'root'}], opts);
  assert.equal(kx.Counts[0], kt.Counts[0] - katabna);
  assert.ok(kx.Forms[0].find(f => f.form === 'كتبنا').excluded);
  assert.equal(kx.Forms[0].length, kt.Forms[0].length);
  assert.ok(!kx.Data.some(d => d.Words.some(w => (w.m & 1) && core.normalizeArabicSearch(w.text) === 'كتبنا')));
  // symmetricWords القديمة تساوي الجديدة بالنص العثماني
  assert.deepEqual(core.symmetricWords(ayat, 'الله', 'الرحمن', false, 'contains').Counts,
    core.matchTwoWords(ayat, [{query: 'الله', text: 'o'}, {query: 'الرحمن', text: 'o'}], opts).Counts);
});

test('letters by frequency: descending, ties share a rank, percent of all letters', () => {
  const ranked = core.lettersByFrequency([
    {char: 'ا', count: 5}, {char: 'ب', count: 9}, {char: 'ج', count: 5}, {char: 'د', count: 1}
  ]);
  assert.deepEqual(ranked.map(x => [x.rank, x.char, x.count]), [[1, 'ب', 9], [2, 'ا', 5], [2, 'ج', 5], [4, 'د', 1]]);
  assert.equal(ranked[0].percent, 45);
  // الفاتحة: الحرف الأكثر تكراراً أولاً، ومجموع العدد = عدد الحروف
  const fatiha = core.letterProfile(ayat.filter(a => a.swarId === 1).map(a => a.ayat28Text));
  const list = fatiha.lettersByFrequency;
  assert.equal(list.length, fatiha.usedLetters.length);
  assert.equal(list.reduce((a, x) => a + x.count, 0), fatiha.letters);
  assert.ok(list.every((x, i) => i === 0 || list[i - 1].count >= x.count));
  assert.equal(list[0].count, Math.max(...fatiha.usedLetters.map(x => x.count)));
  // المقطع يحمل القائمة نفسها (دراسة مقطع: الفاتحة كاملة)
  const range = core.rangeStats(core.quranRange(ayat, {surah: 1, ayah: 1, word: 1, char: 0}, {surah: 1, ayah: 7, word: 0, char: 0}));
  assert.deepEqual(range.lettersByFrequency, list);
});

test('axis pages: verses, words and letters for each side and the axis', () => {
  const stats = core.chapterStats(swar, ayat);
  const sym = core.symmetricChapters(swar, 2, stats.rows);
  const {right, left, axis} = sym.sides;
  // الطرفان والمحور يغطون السور الـ 114 مرة واحدة، فمجموعها مجموع القرآن
  assert.equal(right.surahs + left.surahs + axis.surahs, 114);
  assert.equal(right.ayahs + left.ayahs + axis.ayahs, stats.totals.Vs);
  assert.equal(right.words + left.words + axis.words, stats.totals.Ws);
  assert.equal(right.letters + left.letters + axis.letters, stats.totals.Cs);
  // البقرة محوراً: المحور البقرة ومقابلتها
  const bq = stats.rows.find(r => r.CpNo === 2);
  assert.equal(sym.rightArray[0].words, bq.Ws);
  assert.equal(sym.rightArray[0].letters, bq.Cs);
  // دون إحصاءات السور: كلمات وحروف صفر، والآيات كما هي
  assert.equal(core.symmetricChapters(swar, 2).rightArray[0].words, 0);

  // محور آيات سورة: الطرفان والمحور يغطون آيات السورة مرة واحدة
  const baqarah = core.symmetricVerses(ayat, 2, 10);
  const s = baqarah.sides;
  assert.equal(s.right.verses + s.left.verses + s.axis.verses, 286);
  assert.equal(s.axis.verses, 2);
  const bqRow = stats.rows.find(r => r.CpNo === 2);
  assert.equal(s.right.words + s.left.words + s.axis.words, bqRow.Ws);
  assert.equal(s.right.letters + s.left.letters + s.axis.letters, bqRow.Cs);
  assert.equal(core.symmetricVerses(ayat, 1, 1).sides.axis.verses, 1);
});

test('phase 1 studies: root study, distribution, letter matrix, pairs, chance', () => {
  const rootIndex = core.buildRootIndex(words, readData(core.DATA_FILES.roots));
  const stats = core.chapterStats(swar, ayat);

  // دراسة جذر: سمو بكلمة منه، ومجموع الصيغ = مجموع السور = العدد الكلي
  const sama = core.rootStudy(ayat, words, rootIndex, 'سماء');
  assert.equal(sama.root, 'سمو');
  assert.equal(sama.via, 'word');
  assert.equal(sama.forms.reduce((s, f) => s + f.count, 0), sama.total);
  assert.equal(sama.surahs.reduce((s, x) => s + x.count, 0), sama.total);
  assert.ok(sama.forms.some(f => f.text28 === 'السموت') && sama.forms.some(f => f.text28 === 'السما'));
  assert.equal(sama.first.surah, 2);
  assert.ok(sama.forms.every((f, i) => i === 0 || sama.forms[i - 1].count >= f.count));
  assert.equal(core.rootStudy(ayat, words, rootIndex, 'كلمةليست').total, 0);

  // التوزيع: الحرف على السور مجموعه = تكرار الحرف في القرآن، والأجزاء 30
  const lam = core.countPerUnit(ayat, 'surah', core.letterCounter('ل'));
  assert.equal(lam.units.length, 114);
  assert.equal(lam.total, stats.totals.letters[core.BASE_LETTERS.indexOf('ل')]);
  const byJuz = core.countPerUnit(ayat, 'juz', core.letterCounter('ل'));
  assert.equal(byJuz.units.length, 30);
  assert.equal(byJuz.total, lam.total);
  // الجذر بالتوزيع = دراسة الجذر
  assert.equal(core.countPerUnit(ayat, 'surah', core.rootCounter(rootIndex, 'سمو')).total, sama.total);
  // الكلمة بقواعد الحروف 28: الآخرة تصير الاخره
  assert.ok(core.countPerUnit(ayat, 'surah', core.wordCounter('الآخرة', 'whole')).total > 50);

  // مع اللواصق: صيغ كل وحدة، ومجموع صيغها = عددها، والكلمة نفسها بلا صيغ
  const kitab = core.countPerUnit(ayat, 'surah', core.wordCounter('كتب', 'contains'));
  assert.ok(kitab.forms.length > 1 && kitab.forms.some(f => f.form === 'الكتب'));
  assert.ok(kitab.units.every(u => u.forms.reduce((s, f) => s + f.count, 0) === u.count));
  assert.equal(kitab.forms.reduce((s, f) => s + f.count, 0), kitab.total);
  assert.equal(core.countPerUnit(ayat, 'surah', core.wordCounter('الكتب', 'whole')).forms, undefined);
  // استبعاد صيغة: يخرج عددها من المجموع، وتبقى في allForms معلَّمة مستبعدة
  const noKatabna = core.countPerUnit(ayat, 'surah', core.wordCounter('كتب', 'contains', ['كتبنا']));
  const katabna = kitab.forms.find(f => f.form === 'كتبنا').count;
  assert.equal(noKatabna.total, kitab.total - katabna);
  assert.equal(noKatabna.excludedCount, katabna);
  assert.ok(!noKatabna.forms.some(f => f.form === 'كتبنا'));
  assert.ok(noKatabna.allForms.find(f => f.form === 'كتبنا').excluded);
  assert.equal(noKatabna.allForms.length, kitab.forms.length);
  assert.ok(core.countPerUnit(ayat, 'juz', core.rootCounter(rootIndex, 'سمو')).forms.some(f => f.form === 'السموت'));
  // مصفوفة الحروف: النسب في كل سورة مجموعها 1
  const mx = core.letterSurahMatrix(stats.rows);
  assert.equal(mx.rows.length, 114);
  assert.ok(mx.rows.every(r => Math.abs(r.shares.reduce((a, b) => a + b, 0) - 1) < 1e-9));
  assert.ok(mx.maxShare.every(v => v > 0 && v <= 1));

  // الكلمات المتقابلة: عدّ الكلمة نفسها = مجموع التوزيع
  const [pair] = core.countPairs(ayat, [['الليل', 'النهار']], 'whole', rootIndex);
  assert.equal(pair.countA, core.countPerUnit(ayat, 'surah', core.wordCounter('الليل', 'whole')).total);
  assert.equal(pair.diff, pair.countA - pair.countB);
  const [byRoot] = core.countPairs(ayat, [['سماء', 'أرض']], 'root', rootIndex);
  assert.deepEqual(byRoot.rootsA, ['سمو']);
  assert.equal(byRoot.countA, sama.total);

  // الأزواج مع اللواصق: الصيغ مجموعها = العدد، والاستبعاد يُنقصه
  const [kp] = core.countPairs(ayat, [['كتب', 'سمو']], 'contains', rootIndex);
  assert.equal(kp.formsA.reduce((s, f) => s + f.count, 0), kp.countA);
  const kat = kp.formsA.find(f => f.form === 'كتبنا').count;
  const [kpx] = core.countPairs(ayat, [['كتب', 'سمو', ['كتبنا'], []]], 'contains', rootIndex);
  assert.equal(kpx.countA, kp.countA - kat);
  assert.ok(kpx.formsA.find(f => f.form === 'كتبنا').excluded);
  assert.equal(core.countPairs(ayat, [['الليل', 'النهار']], 'whole', rootIndex)[0].formsA, null);
  const [rp] = core.countPairs(ayat, [['سماء', 'أرض', ['السموت'], []]], 'root', rootIndex);
  assert.equal(rp.countA, sama.total - sama.forms.find(f => f.text28 === 'السموت').count);
  // اختبار الصدفة: 3 من 3 مضاعفات 19 = (1/19)^3، والتصحيح بعشر محاولات أكبر
  const c = core.chanceMultiples([19, 38, 57], 19);
  assert.equal(c.k, 3);
  assert.ok(Math.abs(c.pAtLeast - Math.pow(1 / 19, 3)) < 1e-12);
  const c10 = core.chanceMultiples([19, 38, 57], 19, 10);
  assert.ok(c10.adjusted > c.pAtLeast);
  // لا نمط: صفر من أربعة يعني احتمال 1
  assert.equal(core.chanceMultiples([1, 2, 3, 4], 7).pAtLeast, 1);
  assert.equal(core.chanceMultiples([], 7), null);
  // ذو الحدين: P(X>=1) من 2 باحتمال 0.5 = 0.75
  assert.ok(Math.abs(core.binomialTail(2, 1, 0.5) - 0.75) < 1e-12);
});

test('surah and verse pickers: filter by number, name or verse text', () => {
  const ids = (list) => list.map(s => s.swarId);
  // بالرقم: المطابقة التامة أولاً، ثم ما يبدأ بالرقم، والأرقام العربية الهندية مقبولة
  assert.deepEqual(ids(core.filterSurahs(swar, '11')), [11, 110, 111, 112, 113, 114]);
  assert.deepEqual(ids(core.filterSurahs(swar, '١١٤')), [114]);
  // بالاسم دون همزة أو تشكيل
  assert.deepEqual(ids(core.filterSurahs(swar, 'عمران')), [3]);
  assert.deepEqual(ids(core.filterSurahs(swar, 'ال عمران')), [3]);
  assert.ok(ids(core.filterSurahs(swar, 'الفاتحه')).includes(1));
  assert.equal(core.filterSurahs(swar, '').length, 114);

  const baqara = ayat.filter(a => a.swarId === 2);
  assert.equal(core.filterAyat(baqara, '255')[0].ayatNum, 255);
  // آية الكرسي بجزء من نصها، مع التشكيل أو دونه
  assert.ok(core.filterAyat(baqara, 'لا تأخذه سنة').some(a => a.ayatNum === 255));
  assert.ok(core.filterAyat(baqara, 'لَا تَأْخُذُهُ سِنَةٌ').some(a => a.ayatNum === 255));
  assert.equal(core.filterAyat(baqara, 'كلمة غير موجودة في السورة').length, 0);
  assert.equal(core.normalizeArabicSearch('إِنَّ ٱلْحَمْدَ'), 'ان الحمد');
});
