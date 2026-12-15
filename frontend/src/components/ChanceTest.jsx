// =====================================================
// اختبار الصدفة (المقترح 29): أعداد وجدها الباحث وقاسم (19 مثلاً): كم منها من مضاعفاته،
// واحتمال ذلك صدفة (ذو الحدين باحتمال 1/القاسم)، مع تصحيح كثرة الأنماط التي جُرّبت
// الحساب في @jummal/core (chanceMultiples)
// =====================================================
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { chanceMultiples } from '@jummal/core';
import { normalizeDigits } from '@jummal/core';

// النسبة المئوية دون صيغة علمية: 0.056% لا 5.6e-2%، وما دون جزء من مليون يُكتب «أقل من»
const fmtP = (p) => {
  const pct = p * 100;
  if (pct >= 1) {
    return `${pct.toFixed(2)}%`;
  }
  if (pct >= 0.0001) {
    return `${pct.toLocaleString('en-US', { maximumSignificantDigits: 2, maximumFractionDigits: 6 })}%`;
  }
  return '< 0.0001%';
};
const fmtOneIn = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : '∞');

export default function ChanceTest() {
  const { t } = useTranslation();
  const [values, setValues] = useState('114, 6236');
  const [divisor, setDivisor] = useState('19');
  const [tries, setTries] = useState('1');

  const nums = normalizeDigits(values).split(/[\s,،؛;]+/).filter(Boolean).map(Number);
  const result = useMemo(() => chanceMultiples(nums, normalizeDigits(divisor), normalizeDigits(tries)), [values, divisor, tries]); // eslint-disable-line react-hooks/exhaustive-deps

  let verdict = null;
  if (result) {
    const p = result.adjusted;
    verdict = p < 0.001 ? 'strong' : (p < 0.05 ? 'notable' : 'chance');
  }

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_chance_test')}</h2>
        <p className="tool-subtitle" style={{ marginBottom: '1rem' }}>{t('chance_desc')}</p>
        <label className="chance-field">
          <span>{t('chance_values')}</span>
          <textarea className="tool-textarea" style={{ textAlign: 'start', minHeight: 70 }} value={values} onChange={e => setValues(e.target.value)} />
        </label>
        <p className="tool-hint" style={{ marginTop: '0.35rem' }}>{t('chance_example_note')}</p>
        <div className="tool-row" style={{ gap: '1rem', marginTop: '0.75rem' }}>
          <label className="chance-field chance-small">
            <span>{t('chance_divisor')}</span>
            <input type="text" inputMode="numeric" className="tool-input number" value={divisor} onChange={e => setDivisor(e.target.value)} />
          </label>
          <label className="chance-field chance-small">
            <span>{t('chance_tries')}</span>
            <input type="text" inputMode="numeric" className="tool-input number" value={tries} onChange={e => setTries(e.target.value)} />
          </label>
        </div>
        <p className="tool-hint" style={{ marginTop: '0.5rem' }}>{t('chance_tries_hint')}</p>
      </div>

      {!result && <div className="tool-card"><p className="tool-hint" style={{ textAlign: 'center' }}>{t('chance_need_input')}</p></div>}

      {result && (
        <>
          <div className={`tool-card chance-verdict chance-${verdict}`}>
            <div className="chance-big">{t('chance_found', { k: result.k, m: result.m, d: result.divisor })}</div>
            <div className="chance-grid">
              <div><span>{t('chance_expected')}</span><strong>{result.expected.toFixed(2)}</strong></div>
              <div><span>{t('chance_p')}</span><strong>{fmtP(result.pAtLeast)}</strong><em>{t('chance_one_in', { n: fmtOneIn(result.oneIn) })}</em></div>
              <div><span>{t('chance_adjusted', { n: result.tries })}</span><strong>{fmtP(result.adjusted)}</strong><em>{t('chance_one_in', { n: fmtOneIn(result.adjustedOneIn) })}</em></div>
            </div>
            <p className="chance-text">{t(`chance_verdict_${verdict}`)}</p>
            {result.k > 0 && <p className="tool-hint">{t('chance_multiples_list', { list: result.multiples.join('، ') })}</p>}
          </div>

          <div className="tool-card">
            <h3 className="tool-section-title">{t('chance_how_title')}</h3>
            {t('chance_how', { returnObjects: true }).map((line, i) => <p key={i} className="chance-how">{line}</p>)}
          </div>
        </>
      )}
    </div>
  );
}
