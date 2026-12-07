// =====================================================
// دوال تمييز الحروف حسب جدول الحروف في البيانات (data/letters-data.js)
// =====================================================

// الطبائع الأربع: الاسم في البيانات ← المفتاح المستخدم في الأصناف والترجمة والرمز
export const NATURE_KEYS = {
  'ناري': {key: 'fire', icon: '🔥', color: '#dc2626'},
  'ترابي': {key: 'earth', icon: '⛰', color: '#92400e'},
  'هوائي': {key: 'air', icon: '🌬', color: '#0d9488'},
  'مائي': {key: 'water', icon: '💧', color: '#2563eb'}
};

// أصناف CSS لحرف حسب تصنيفه (info: {solar, nurani, nature} أو null)
export function letterClassName(info) {
  if (!info) {
    return '';
  }
  const nature = NATURE_KEYS[info.nature];
  return [
    info.solar ? 'letter-solar' : 'letter-lunar',
    info.nurani ? 'letter-nurani' : '',
    nature ? `letter-nature-${nature.key}` : ''
  ].filter(Boolean).join(' ');
}

// خريطة الحرف ← تصنيفه من جدول الحروف المحمّل
export function letterInfoMap(letters) {
  return new Map((letters || []).map(l => [l.chChar, {name: l.chName, solar: l.chSolar, nurani: l.chNurani, nature: l.chNature}]));
}

// تلميح الحرف عند مرور الفأرة: «ب (باء): قمري · غير نوراني · ترابي · 1,234 مرة»
// t: دالة الترجمة، info: تصنيف الحرف أو null، count: عدد مرات الورود (اختياري)
export function letterTitle(t, char, info, count) {
  const parts = [];
  if (info) {
    parts.push(info.solar ? t('letter_solar') : t('letter_lunar'));
    parts.push(info.nurani ? t('letter_nurani') : t('letter_non_nurani'));
    const nature = NATURE_KEYS[info.nature];
    if (nature) {
      parts.push(t(`nature_${nature.key}`));
    }
  }
  if (count !== undefined && count !== null) {
    parts.push(t('letter_count_times', {count: Number(count).toLocaleString('en-US')}));
  }
  const name = info && info.name ? ` (${info.name})` : '';
  return parts.length ? `${char}${name}: ${parts.join(' · ')}` : char;
}
