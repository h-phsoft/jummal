// =====================================================
// اختيار سورة أو آية مع بحث: السورة برقمها أو اسمها،
// والآية برقمها أو بجزء من نصها (فلا يلزم حفظ أرقام الآيات)
// التصفية نفسها في @jummal/core (filterSurahs و filterAyat)
// =====================================================
import React from 'react';
import { useTranslation } from 'react-i18next';
import { filterAyat, filterSurahs } from '@jummal/core';
import SearchSelect from './SearchSelect.jsx';

// value: رقم السورة (أو 0/فارغ دون اختيار)، و onChange يستقبل رقم السورة
export function SurahPicker({ swar, value, onChange, placeholder, showAyatCount = false, style, ariaLabel }) {
  const { t } = useTranslation();
  const label = (s) => `${s.swarId} - ${s.swarName}${showAyatCount ? ` (${s.swarAyat})` : ''}`;
  return (
    <SearchSelect
      items={swar}
      filter={filterSurahs}
      getKey={s => s.swarId}
      getLabel={label}
      renderOption={s => (
        <span className="picker-option">
          <span className="picker-num">{s.swarId}</span>
          <span className="picker-text">{s.swarName}</span>
          <span className="picker-meta">{t('ayahs_count', { count: s.swarAyat })}</span>
        </span>
      )}
      value={Number(value) || 0}
      onChange={s => onChange(s.swarId)}
      placeholder={placeholder || t('Please Select Chapter')}
      searchPlaceholder={t('picker_search_surah')}
      noResults={t('no_results')}
      ariaLabel={ariaLabel || t('col_surah')}
      style={style}
    />
  );
}

// ayahs: آيات السورة المختارة (تُعرض بالتشكيل). value: رقم الآية في السورة، و onChange يستقبل كائن الآية
export function AyahPicker({ ayahs, value, onChange, placeholder, labelPrefix, disabled, style, ariaLabel }) {
  const { t } = useTranslation();
  const prefix = labelPrefix || t('range_ayah');
  return (
    <SearchSelect
      items={ayahs}
      filter={filterAyat}
      getKey={a => a.ayatNum}
      getLabel={a => `${prefix} ${a.ayatNum}: ${a.ayatNText || a.ayatOText || ''}`}
      renderOption={a => (
        <span className="picker-option">
          <span className="picker-num">{a.ayatNum}</span>
          <span className="picker-text picker-ayah">{a.ayatNText || a.ayatOText}</span>
        </span>
      )}
      value={Number(value) || 0}
      onChange={onChange}
      placeholder={placeholder || t('Please Select Verse')}
      searchPlaceholder={t('picker_search_ayah')}
      noResults={t('no_results')}
      ariaLabel={ariaLabel || t('col_ayah')}
      disabled={disabled || ayahs.length === 0}
      style={style}
      className="ayah-picker"
    />
  );
}
