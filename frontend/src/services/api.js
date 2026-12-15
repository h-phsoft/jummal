// =====================================================
// واجهة البيانات المحلية: مسارات بشكل /api تُحسب كلها في المتصفح
// من @jummal/core وملفات البيانات، فلا حاجة لخادم ولا لقاعدة بيانات
// =====================================================
import * as core from '@jummal/core';
import {loadSwar, loadAyat, loadWords, loadLetters, loadRoots, loadAlign} from './data.js';

const toInt = (value) => parseInt(value, 10);

// «2:255:3:0» ← {surah: 2, ayah: 255, word: 3, char: 0}
function parsePoint(value) {
  const [surah, ayah, word, char] = String(value || '').split(':').map(toInt);
  return {surah: surah, ayah: ayah, word: word, char: char};
}

// إحصاءات السور والحروف تُحسب مرة واحدة لكل جلسة
const memo = new Map();
function once(key, compute) {
  if (!memo.has(key)) {
    memo.set(key, compute());
  }
  return memo.get(key);
}
const loadChapterStats = () => once('chapters', async () => core.chapterStats(await loadSwar(), await loadAyat()));
const loadLetterStats = () => once('letters', async () => core.letterStats(await loadSwar(), await loadAyat(), await loadLetters()));
// فهرس الجذور: يُبنى عند أول بحث بالجذر فقط
const loadRootIndex = () => once('roots', async () => core.buildRootIndex(await loadWords(), await loadRoots()));
// خريطة مقابلة النص الإملائي بالعثماني: تُحمَّل عند أول بحث في الإملائي فقط
const loadAlignIndex = () => once('align', async () => core.buildAlignIndex(await loadAlign()));

// كل مسار: نمط + دالة تُرجع النتيجة
const routes = [
  [/^\/api\/swar$/, async () => loadSwar()],
  [/^\/api\/swar\/(\d+)$/, async (m) => (await loadSwar()).find(s => s.swarId === toInt(m[1])) || null],
  [/^\/api\/swar\/(\d+)\/ayat$/, async (m) => (await loadAyat()).filter(a => a.swarId === toInt(m[1]))],
  [/^\/api\/ayat$/, async (m, q) => {
    const ayat = await loadAyat();
    const surah = toInt(q.get('surah'));
    return surah ? ayat.filter(a => a.swarId === surah) : ayat;
  }],
  [/^\/api\/ayat\/search$/, async (m, q) => core.searchAyat(await loadAyat(), q.get('q') || '', toInt(q.get('limit')) || 200)],
  [/^\/api\/ayat\/(\d+)$/, async (m) => (await loadAyat()).find(a => a.ayatId === toInt(m[1])) || null],
  [/^\/api\/analysis\/characters\/surah\/(\d+)$/, async (m) => core.analyzeSurahCharacters(await loadAyat(), toInt(m[1]), await loadSwar())],
  [/^\/api\/analysis\/characters\/ayah\/(\d+)$/, async (m) => core.analyzeAyahCharacters(await loadAyat(), toInt(m[1]), await loadSwar())],
  [/^\/api\/analysis\/symmetric-chapters\/(\d+)$/, async (m) => core.symmetricChapters(await loadSwar(), toInt(m[1]), (await loadChapterStats()).rows)],
  // لكل كلمة: النص t1/t2 (n, o, rn, ro, t28) وطريقة المطابقة m1/m2 (contains, whole, root)
  [/^\/api\/analysis\/symmetric-words$/, async (m, q) => {
    const legacyText = q.get('tashkil') === 'true' ? 'n' : 'o';
    const legacyMatch = q.get('match') || (q.get('whole') === 'true' ? 'whole' : 'contains');
    const parseList = (v) => {
      try {
        const list = JSON.parse(v || '[]');
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    };
    const specs = [1, 2].map(k => ({
      query: q.get(`word${k}`) || '',
      text: q.get(`t${k}`) || legacyText,
      match: q.get(`m${k}`) || legacyMatch,
      exclude: parseList(q.get(`x${k}`))
    }));
    const needRoots = specs.some(s => s.match === 'root');
    const needAlign = specs.some(s => s.match !== 'root' && (s.text === 'rn' || s.text === 'ro'));
    return core.matchTwoWords(await loadAyat(), specs, {
      rootIndex: needRoots ? await loadRootIndex() : null,
      alignIndex: needAlign ? await loadAlignIndex() : null
    });
  }],
  [/^\/api\/stats\/chapters$/, async () => loadChapterStats()],
  // دراسات المرحلة الأولى (العدّ بنص الحروف 28 حصراً)
  [/^\/api\/study\/root$/, async (m, q) => core.rootStudy(await loadAyat(), await loadWords(), await loadRootIndex(), q.get('q') || '')],
  [/^\/api\/distribution$/, async (m, q) => {
    const type = q.get('type') || 'word';
    let exclude = [];
    try {
      exclude = JSON.parse(q.get('exclude') || '[]');
    } catch (e) {
      exclude = [];
    }
    const counter = core.makeCounter(type, q.get('q') || '', {
      match: q.get('match') || 'whole',
      rootIndex: type === 'root' ? await loadRootIndex() : null,
      exclude: exclude
    });
    const result = core.countPerUnit(await loadAyat(), q.get('unit') === 'juz' ? 'juz' : 'surah', counter);
    if (type === 'root') {
      result.roots = core.resolveRoots(await loadRootIndex(), q.get('q') || '').roots;
    }
    return result;
  }],
  [/^\/api\/stats\/letter-matrix$/, async () => core.letterSurahMatrix((await loadChapterStats()).rows)],
  [/^\/api\/pairs$/, async (m, q) => {
    const match = q.get('match') || 'whole';
    let pairs = [];
    try {
      pairs = JSON.parse(q.get('pairs') || '[]');
    } catch (e) {
      pairs = [];
    }
    return core.countPairs(await loadAyat(), pairs, match, match === 'root' ? await loadRootIndex() : null);
  }],
  [/^\/api\/letters$/, async () => loadLetters()],
  [/^\/api\/stats\/letters$/, async () => loadLetterStats()],
  [/^\/api\/analysis\/letter$/, async (m, q) => core.studyLetter(await loadSwar(), await loadAyat(), q.get('char') || '', await loadLetters())],
  [/^\/api\/analysis\/symmetric-verses\/(\d+)\/(\d+)$/, async (m) => core.symmetricVerses(await loadAyat(), toInt(m[1]), toInt(m[2]))],
  // مقطع: start و end بالشكل سورة:آية:كلمة:حرف (الكلمة والحرف اختياريان)
  [/^\/api\/analysis\/range$/, async (m, q) => {
    const range = core.quranRange(await loadAyat(), parsePoint(q.get('start')), parsePoint(q.get('end')));
    return range.error ? {error: range.error} : core.rangeStats(range);
  }],
  [/^\/api\/words\/search$/, async (m, q) => {
    const types = (q.get('types') || 'jummal').split(',');
    return core.findWordsByValue(await loadWords(), toInt(q.get('value')), {
      jummal: types.includes('jummal'),
      abjad: types.includes('abjad'),
      ayqagh: types.includes('ayqagh')
    });
  }]
];

// apiGet('/api/swar') ← مثل fetch(...).then(r => r.json()) لكن محلياً
export async function apiGet(url) {
  const parsed = new URL(url, 'http://local');
  for (const [pattern, handler] of routes) {
    const match = parsed.pathname.match(pattern);
    if (match) {
      return handler(match, parsed.searchParams);
    }
  }
  throw new Error(`Unknown local API path: ${parsed.pathname}`);
}
