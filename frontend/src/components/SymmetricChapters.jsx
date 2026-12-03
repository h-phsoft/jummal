// =====================================================
// محور السور: يختار المستخدم السورة المحور، ثم يعرض التقابل جدولياً أو رسومياً
// =====================================================
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart2, Table2 } from 'lucide-react';
import { useApiData } from '../hooks/useApiData.js';
import LoadingState from './stats/LoadingState.jsx';
import SymmetryCircle from './SymmetryCircle.jsx';

// بطاقة سورة في طرف المحور: اسمها وترتيبها بجانبه كباقي السور، وعدد آياتها
function AxisSurah({ label, surah, idFirst }) {
  const { t } = useTranslation();
  return (
    <div className="axis-pair-surah">
      <div className="axis-pair-label">{label}</div>
      <div className="axis-pair-name">{idFirst ? `${surah.id} - ${surah.name}` : `${surah.name} - ${surah.id}`}</div>
      <div className="axis-pair-meta">{t('ayahs_count', { count: surah.ayahs })}</div>
    </div>
  );
}

// طرفا المحور: السورة المحور والسورة المقابلة لها ومجموع آياتهما
// تتكرر أعلى الجدول وأسفله لأن المحور طويل
function AxisPair({ axis, opposite }) {
  const { t } = useTranslation();
  return (
    <div className="axis-pair">
      <AxisSurah label={t('axis_surah')} surah={axis} />
      <div className="axis-pair-total">
        <div className="axis-pair-label">{t('axis_pair_total')}</div>
        <div className="axis-pair-sum">{axis.ayahs + opposite.ayahs}</div>
      </div>
      <AxisSurah label={t('opposite_surah')} surah={opposite} idFirst />
    </div>
  );
}

// العرض الجدولي: كل سورة مقابل نظيرتها ومجموع آياتهما
function SymmetricChaptersTable({ surahId }) {
  const { t, i18n } = useTranslation();
  // أول عمود يظهر على اليمين في العربية وعلى اليسار في الإنجليزية
  const rtl = i18n.dir() === 'rtl';
  const firstSide = rtl ? t('right_axis') : t('left_axis');
  const lastSide = rtl ? t('left_axis') : t('right_axis');
  const { data: result, loading, error } = useApiData(`/api/analysis/symmetric-chapters/${surahId}`);

  if (loading || error || !result || result.baseSurah !== surahId) {
    return <LoadingState error={error} />;
  }

  const axis = result.rightArray[0];
  const opposite = result.leftArray[result.leftArray.length - 1];

  return (
    <div style={{ background: 'var(--bg-secondary)', padding: '2rem', borderRadius: '12px', border: '1px solid var(--border-medium)' }}>
      <AxisPair axis={axis} opposite={opposite} />

      <div style={{ display: 'grid', gridTemplateColumns: '5fr 2fr 5fr', gap: '1rem', marginBottom: '1rem', textAlign: 'center', fontWeight: 'bold' }}>
        <div style={{ background: 'var(--accent-tertiary)', color: 'white', padding: '0.75rem', borderRadius: '8px' }}>{t('Chapter and Verses')} ({firstSide})</div>
        <div style={{ background: 'var(--gold-accent)', color: 'white', padding: '0.75rem', borderRadius: '8px' }}>{t('Total')}</div>
        <div style={{ background: 'var(--accent-tertiary)', color: 'white', padding: '0.75rem', borderRadius: '8px' }}>{t('Chapter and Verses')} ({lastSide})</div>
      </div>

      {result.leftArray.slice(0, -1).map((left, index) => {
        const right = result.rightArray[index + 1];
        return (
          <div key={index} style={{ display: 'grid', gridTemplateColumns: '4fr 1fr 2fr 1fr 4fr', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
            <div style={{ padding: '0.5rem', background: 'var(--glass-bg)', borderRadius: '6px', textAlign: 'right', border: '1px solid var(--border-light)' }}>{left.name} - {left.id}</div>
            <div style={{ padding: '0.5rem', background: 'var(--glass-bg)', borderRadius: '6px', textAlign: 'center', fontWeight: 'bold', color: 'var(--accent-primary)' }}>{left.ayahs}</div>
            <div style={{ padding: '0.5rem', background: 'var(--bg-primary)', borderRadius: '6px', textAlign: 'center', fontWeight: 'bold', border: '1px solid var(--gold-accent)', color: 'var(--gold-accent)' }}>
              {left.ayahs + right.ayahs}
            </div>
            <div style={{ padding: '0.5rem', background: 'var(--glass-bg)', borderRadius: '6px', textAlign: 'center', fontWeight: 'bold', color: 'var(--accent-primary)' }}>{right.ayahs}</div>
            <div style={{ padding: '0.5rem', background: 'var(--glass-bg)', borderRadius: '6px', textAlign: 'left', border: '1px solid var(--border-light)' }}>{right.id} - {right.name}</div>
          </div>
        );
      })}

      <AxisPair axis={axis} opposite={opposite} />
    </div>
  );
}

export default function SymmetricChapters() {
  const { t } = useTranslation();
  const swar = useApiData('/api/swar');
  const [surahId, setSurahId] = useState(0);
  const [view, setView] = useState('');

  if (swar.loading || swar.error) {
    return <LoadingState error={swar.error} />;
  }

  const views = [
    { key: 'table', label: t('view_table'), icon: <Table2 size={16} /> },
    { key: 'chart', label: t('view_chart'), icon: <BarChart2 size={16} /> }
  ];
  const startIndex = swar.data.findIndex(s => s.swarId === surahId);

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_symmetric_chapters')}</h2>
        <div className="tool-row" style={{ gap: '1rem' }}>
          <select
            className="tool-select"
            value={surahId || ''}
            onChange={(e) => setSurahId(parseInt(e.target.value, 10) || 0)}
          >
            <option value="">{t('Please Select Start Axis')}</option>
            {swar.data.map(s => (
              <option key={s.swarId} value={s.swarId}>{s.swarId} - {s.swarName}</option>
            ))}
          </select>

          {surahId > 0 && (
            <div className="view-switch" role="radiogroup" aria-label={t('view_type')}>
              <span className="view-switch-label">{t('view_type')}</span>
              {views.map(v => (
                <button
                  key={v.key}
                  type="button"
                  role="radio"
                  aria-checked={view === v.key}
                  className={`view-switch-btn ${view === v.key ? 'is-active' : ''}`}
                  onClick={() => setView(v.key)}
                >
                  {v.icon} {v.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {surahId > 0 && !view && <p className="tool-hint" style={{ marginTop: '0.75rem' }}>{t('view_choose_hint')}</p>}
      </div>

      {surahId > 0 && view === 'table' && (
        <div className="tool-card">
          <SymmetricChaptersTable surahId={surahId} />
        </div>
      )}

      {surahId > 0 && view === 'chart' && startIndex !== -1 && (
        <SymmetryCircle swar={swar.data} start={startIndex} />
      )}
    </div>
  );
}
