// =====================================================
// تحليلات القرآن (من مشروع PhsQuran): حروف السورة/الآية، تطابق السور،
// تطابق كلمتين. كلها دوال نقية تأخذ البيانات معاملاً.
// =====================================================
import {letterProfile} from './quran-stats.js';
import {matchTwoWords} from './quran-word-match.js';

// تكرار الحروف في مجموعة نصوص (ayat28Text حسب قاعدة الدراسة)
function countCharacters(texts) {
  const charCounts = {};
  let totalChars = 0;
  let totalWords = 0;
  texts.forEach(text => {
    totalWords += text.trim().split(/\s+/).filter(Boolean).length;
    for (const char of text.replace(/\s+/g, '')) {
      charCounts[char] = (charCounts[char] || 0) + 1;
      totalChars++;
    }
  });
  const charList = Object.keys(charCounts)
    .map(char => ({char: char, count: charCounts[char]}))
    .sort((a, b) => b.count - a.count);
  return {
    totalWords: totalWords,
    totalChars: totalChars,
    uniqueCharsUsed: charList.length,
    charCounts: charList
  };
}

// بيانات السورة من ملف السور (ترتيب التنزيل، مكية/مدنية) إن مُرِّر
function surahInfo(swar, surahId) {
  const s = (swar || []).find(x => x.swarId === surahId);
  return s ? {revelationOrder: s.swarOrd, surahType: s.sTypeRem} : {revelationOrder: null, surahType: null};
}

// دراسة سورة: الحرف الأول والأخير، ترتيب التنزيل، الآيات والكلمات والحروف،
// الحروف المستخدمة بتكرارها وغير المستخدمة (مثل دراسة السورة في PhsQuran القديم)
export function analyzeSurahCharacters(ayat, surahId, swar) {
  const ayahs = ayat.filter(a => a.swarId === surahId);
  if (ayahs.length === 0) {
    return null;
  }
  const texts = ayahs.map(a => a.ayat28Text);
  return Object.assign({
    surahId: surahId,
    surahName: ayahs[0].swarName,
    totalAyahs: ayahs.length
  }, surahInfo(swar, surahId), letterProfile(texts), countCharacters(texts));
}

// دراسة آية (ayatId المطلق): ترتيبها في السورة وفي القرآن، الحرف الأول والأخير،
// الكلمات والحروف، الحروف المستخدمة وغير المستخدمة، مع ملخص سورتها
export function analyzeAyahCharacters(ayat, ayahId, swar) {
  const ayah = ayat.find(a => a.ayatId === ayahId);
  if (!ayah) {
    return null;
  }
  const surah = analyzeSurahCharacters(ayat, ayah.swarId, swar);
  return Object.assign({
    ayahId: ayahId,
    quranOrder: ayat.indexOf(ayah) + 1,
    surahId: ayah.swarId,
    surahName: ayah.swarName,
    ayahNum: ayah.ayatNum,
    text: ayah.ayatOText,
    textN: ayah.ayatNText,
    text28: ayah.ayat28Text,
    surah: {
      surahId: surah.surahId,
      surahName: surah.surahName,
      revelationOrder: surah.revelationOrder,
      surahType: surah.surahType,
      totalAyahs: surah.totalAyahs,
      words: surah.words,
      letters: surah.letters,
      firstLetter: surah.firstLetter,
      lastLetter: surah.lastLetter
    }
  }, letterProfile([ayah.ayat28Text]), countCharacters([ayah.ayat28Text]));
}

// تطابق السور: محوران يمين ويسار حول سورة (57 سورة لكل محور)
// chapterRows (اختياري، من chapterStats): لتضاف كلمات كل سورة وحروفها
// sides: مجاميع الطرف الأيمن (بعد سورة المحور) والطرف الأيسر (قبل السورة المقابلة) والمحور (السورة المحور + المقابلة)،
// لكل منها {surahs, ayahs, words, letters}، والثلاثة معاً تغطي السور الـ 114 مرة واحدة
export function symmetricChapters(swar, surahId, chapterRows = null) {
  if (surahId < 1 || surahId > 114) {
    return null;
  }
  const byId = new Map(swar.map(s => [s.swarId, s]));
  const stats = new Map((chapterRows || []).map(r => [r.CpNo, r]));
  const item = (s) => {
    const st = stats.get(s.swarId);
    return {id: s.swarId, name: s.swarName, ayahs: s.swarAyat, words: st ? st.Ws : 0, letters: st ? st.Cs : 0};
  };
  let up = surahId;
  let down = surahId - 1 < 1 ? 114 : surahId - 1;
  let upWrapped = false;
  let downWrapped = false;
  const rightArray = [];
  const leftArray = [];

  for (let i = 1; i <= 57; i++) {
    const upSurah = byId.get(up);
    const downSurah = byId.get(down);
    rightArray.push(item(upSurah));
    leftArray.push(item(downSurah));
    up++;
    down--;
    if (!upWrapped && up > 114) {
      up = 1;
      upWrapped = true;
    }
    if (!downWrapped && down < 1) {
      down = 114;
      downWrapped = true;
    }
  }

  const sum = (list) => ({
    surahs: list.length,
    ayahs: list.reduce((a, x) => a + x.ayahs, 0),
    words: list.reduce((a, x) => a + x.words, 0),
    letters: list.reduce((a, x) => a + x.letters, 0)
  });
  const sides = {
    right: sum(rightArray.slice(1)),
    left: sum(leftArray.slice(0, -1)),
    axis: sum([rightArray[0], leftArray[leftArray.length - 1]])
  };
  return {baseSurah: surahId, rightArray: rightArray, leftArray: leftArray, sides: sides};
}

// تطابق كلمتين: الآيات التي فيها إحدى الكلمتين أو كلتاهما
// بدون تشكيل: ayatOText، بالتشكيل: ayatNText
// match: 'contains' كل كلمة تحتويها (مع اللواصق، الافتراضي)، 'whole' الكلمة نفسها تماماً،
//        'root' كل كلمة من جذرها (يحتاج rootIndex من buildRootIndex). وتُقبل true/false للقديم
// في وضع الجذر: يُعرف جذر ما كتبه المستخدم (جذر أو كلمة)، وتطابق كل كلمة جذرها منها،
// ويُرجع Roots: [جذور الأولى، جذور الثانية]
// Words: كلمات الآية بالتشكيل، ولكل كلمة m: 0 لا تطابق، 1 الأولى، 2 الثانية، 3 كلتاهما
// (للنصين عدد الكلمات نفسه في كل آية، فتُظلَّل الكلمة في موضعها من النص المشكول)
export function wordMatches(word, query, wholeWord) {
  if (!query) {
    return false;
  }
  return wholeWord ? word === query : word.includes(query);
}

export function symmetricWords(ayat, word1, word2, withTashkil, match = 'contains', rootIndex = null) {
  const mode = match === true ? 'whole' : (match === false || !match ? 'contains' : match);
  const text = withTashkil ? 'n' : 'o';
  const result = matchTwoWords(ayat, [
    {query: word1, text: text, match: mode},
    {query: word2, text: text, match: mode}
  ], {rootIndex: rootIndex});
  if (mode !== 'root') {
    delete result.Roots;
  }
  return result;
}

// البحث في الآيات (للقائمة F9): بدون تشكيل ayatSearch/ayatOText
export function searchAyat(ayat, query, limit = 200) {
  const q = (query || '').trim();
  if (!q) {
    return ayat.slice(0, limit);
  }
  const out = [];
  for (const a of ayat) {
    if ((a.ayatSearch || '').includes(q) || (a.ayatOText || '').includes(q) || (a.ayat28Text || '').includes(q)) {
      out.push(a);
      if (out.length >= limit) {
        break;
      }
    }
  }
  return out;
}
