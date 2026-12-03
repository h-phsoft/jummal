// =====================================================
// تصفية قوائم اختيار السور والآيات: بالرقم، أو بالاسم، أو بجزء من نص الآية
// البحث يتجاهل التشكيل والتطويل وصور الهمزة (أ إ آ ٱ ← ا، ة ← ه، ى ئ ← ي، ؤ ← و)
// ويقبل الأرقام العربية الهندية (١٢٣) والفارسية
// =====================================================

const TASHKIL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

// تحويل الأرقام ١٢٣ و ۱۲۳ إلى 123
export function normalizeDigits(text) {
  return String(text || '')
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0));
}

// نص عربي موحّد للمقارنة: دون تشكيل، والحروف المتشابهة بصورة واحدة، ومسافة واحدة
export function normalizeArabicSearch(text) {
  return normalizeDigits(text)
    .replace(TASHKIL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ء/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// هل الاستعلام رقم فقط؟ يرجع الرقم نصاً أو null
function numericQuery(query) {
  const q = normalizeDigits(query).trim();
  return /^\d+$/.test(q) ? String(parseInt(q, 10)) : null;
}

// ترتيب النتائج: المطابقة التامة للرقم أولاً، ثم ما يبدأ به الرقم، مع حفظ الترتيب الأصلي
function byNumber(list, number, getNum) {
  const exact = [];
  const prefix = [];
  list.forEach(item => {
    const n = String(getNum(item));
    if (n === number) {
      exact.push(item);
    } else if (n.startsWith(number)) {
      prefix.push(item);
    }
  });
  return exact.concat(prefix);
}

// السور: رقم السورة (12 ← يوسف ثم 120...) أو جزء من اسمها (عمران ← آل عمران)
export function filterSurahs(swar, query) {
  const number = numericQuery(query);
  if (number !== null) {
    return byNumber(swar, number, s => s.swarId);
  }
  const q = normalizeArabicSearch(query);
  if (!q) {
    return swar;
  }
  return swar.filter(s => normalizeArabicSearch(s.swarName).includes(q));
}

// آيات سورة: رقم الآية، أو جزء من نصها (بنص البحث دون تشكيل ونص الحروف الـ 28)
export function filterAyat(ayat, query) {
  const number = numericQuery(query);
  if (number !== null) {
    return byNumber(ayat, number, a => a.ayatNum);
  }
  const q = normalizeArabicSearch(query);
  if (!q) {
    return ayat;
  }
  return ayat.filter(a => normalizeArabicSearch(a.ayatSearch || a.ayatOText || '').includes(q)
    || normalizeArabicSearch(a.ayat28Text || '').includes(q));
}
