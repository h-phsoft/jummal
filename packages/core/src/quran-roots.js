// =====================================================
// جذور الكلمات: فهرس من qWordsData و qRootsData، ومعرفة الجذر مما يكتبه المستخدم
// المصدر: معجم كلمات القرآن الكريم حسب الجذور، موقع المشكاة الإسلامية (al-mishkat.com)
// =====================================================

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

// الجذر أو الكلمة بصورة واحدة للمقارنة: دون تشكيل ولا مسافات، والهمزة بأي صورة ألف
// (أمن، ءمن، ا م ن ← امن)
export function rootKey(text) {
  return String(text || '')
    .replace(MARKS, '')
    .replace(/\s+/g, '')
    .replace(/[ءأإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و');
}

// الكلمة بقواعد الحروف الـ 28 كما في text28 (الهمزة المفردة تُحذف)
function text28Key(text) {
  return String(text || '')
    .replace(MARKS, '')
    .replace(/\s+/g, '')
    .replace(/ء/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و');
}

// words: qWordsData، roots: qRootsData (لكل id جذره الأرجح root)
export function buildRootIndex(words, roots) {
  const rootById = new Map(roots.map(r => [r.id, r.root]));
  // الربط بنص الحروف الـ 28: كل كلمات الآيات (ayat28Text) موجودة به في جدول الكلمات
  const rootOfText28 = new Map();
  const rootsByText28 = new Map();
  const rootsBySkeleton = new Map();
  const byKey = new Map();
  const formsCount = new Map();
  for (const w of words) {
    const root = rootById.get(w.id);
    if (!root) {
      continue;
    }
    rootOfText28.set(w.text28, root);
    if (!rootsByText28.has(w.text28)) {
      rootsByText28.set(w.text28, new Set());
    }
    rootsByText28.get(w.text28).add(root);
    // دون الألف: الإملاء الحديث (السماوات) يطابق الرسم (السموت)
    const skeleton = w.text28.replace(/ا/g, '');
    if (!rootsBySkeleton.has(skeleton)) {
      rootsBySkeleton.set(skeleton, new Set());
    }
    rootsBySkeleton.get(skeleton).add(root);
    const key = rootKey(root);
    if (!byKey.has(key)) {
      byKey.set(key, new Set());
    }
    byKey.get(key).add(root);
    formsCount.set(root, (formsCount.get(root) || 0) + 1);
  }
  return {rootOfText28, rootsByText28, rootsBySkeleton, byKey, formsCount};
}

// ما كتبه المستخدم ← جذوره: جذر مكتوب مباشرة، أو كلمة (بأل التعريف أو دونها) يؤخذ جذرها
// via: 'root' أو 'word'، و roots فارغة إن لم يُعرف
export function resolveRoots(index, query) {
  const key = rootKey(query);
  if (!key) {
    return {roots: [], via: null};
  }
  const asRoot = index.byKey.get(key);
  if (asRoot) {
    return {roots: [...asRoot], via: 'root'};
  }
  const q28 = text28Key(query);
  const candidates = [q28, 'ال' + q28, q28.replace(/^ال/, '')];
  for (const candidate of candidates) {
    const found = index.rootsByText28.get(candidate);
    if (found) {
      return {roots: [...found], via: 'word'};
    }
  }
  for (const candidate of candidates) {
    const found = index.rootsBySkeleton.get(candidate.replace(/ا/g, ''));
    if (found) {
      return {roots: [...found], via: 'word'};
    }
  }
  return {roots: [], via: null};
}

// جذر كلمة من نص الآية بالحروف الـ 28 (ayat28Text)، أو '' إن لم يكن لها جذر
export function rootOfWord(index, text28) {
  return index.rootOfText28.get(text28) || '';
}
