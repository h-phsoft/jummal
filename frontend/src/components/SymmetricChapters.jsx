// =====================================================
// محور السور: يختار المستخدم السورة المحور، ثم يعرض التقابل جدولياً أو رسومياً
// =====================================================
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart2, Table2 } from 'lucide-react';
import { useApiData } from '../hooks/useApiData.js';
import LoadingState from './stats/LoadingState.jsx';
import SymmetryCircle from './SymmetryCircle.jsx';
import { SurahPicker } from './pickers/QuranPickers.jsx';
import AxisSides from './stats/AxisSides.jsx';

const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const METRICS = ['ayahs', 'words', 'letters'];
const METRIC_LABEL = { ayahs: 'st_verses', words: 'st_words', letters: 'st_letters' };

// بطاقة سورة في طرف المحور: اسمها وترتيبها، وآياتها وكلماتها وحروفها
function AxisSurah({ label, surah, idFirst }) {
  const { t } = useTranslation();
  return (
    <div className="axis-pair-surah">
      <div className="axis-pair-label">{label}</div>
      <div className="axis-pair-name">{idFirst ? `${surah.id} - ${surah.name}` : `${surah.name} - ${surah.id}`}</div>
      {METRICS.map(m => (
        <div key={m} className="axis-pair-meta">{t(METRIC_LABEL[m])}: {fmt(surah[m])}</div>
      ))}
    </div>
  );
}

// طرفا المحور: السورة المحور والسورة المقابلة لها ومجموع آياتهما وكلماتهما وحروفهما
// تتكرر أعلى الجدول وأسفله لأن المحور طويل
function AxisPair({ axis, opposite }) {
  const { t } = useTranslation();
  return (
    <div className="axis-pair">
      <AxisSurah label={t('axis_surah')} surah={axis} />
      <div className="axis-pair-total">
        <div className="axis-pair-label">{t('axis_pair_total')}</div>
        {METRICS.map(m => (
          <div key={m} className="axis-pair-sum-line">
            <span>{t(METRIC_LABEL[m])}</span>
            <strong>{fmt(axis[m] + opposite[m])}</strong>
          </div>
        ))}
      </div>
      <AxisSurah label={t('opposite_surah')} surah={opposite} idFirst />
    </div>
  );
}

// ملخص الطرفين والمحور: عدد السور والآيات والكلمات والحروف لكل منها
function SidesSummary({ sides, firstSide, lastSide }) {
  const { t } = useTranslation();
  const box = (key, title, data) => ({
    key: key,
    title: title,
    sub: t('surahs_count', { count: data.surahs }),
    lines: METRICS.map(m => ({ label: t(METRIC_LABEL[m]), value: data[m] }))
  });
  return <AxisSides boxes={[box('left', firstSide, sides.left), box('axis', t('axis_label'), sides.axis), box('right', lastSide, sides.right)]} />;
}

// العرض الجدولي: كل سورة مقابل نظيرتها، ولكل طرف آياته وكلماته وحروفه، وفي الوسط مجموع الاثنين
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
  const rows = result.leftArray.slice(0, -1).map((left, index) => ({ left, right: result.rightArray[index + 1] }));
  const { left: leftSum, right: rightSum } = result.sides;

  return (
    <div className="axis-chapters">
      <SidesSummary sides={result.sides} firstSide={firstSide} lastSide={lastSide} />
      <AxisPair axis={axis} opposite={opposite} />

      <div className="table-wrap">
        <table className="data-table axis-table">
          <thead>
            <tr>
              <th colSpan={4} className="axis-th-side">{firstSide}</th>
              <th colSpan={3} className="axis-th-total">{t('Total')}</th>
              <th colSpan={4} className="axis-th-side">{lastSide}</th>
            </tr>
            <tr>
              <th>{t('Surah')}</th>
              {METRICS.map(m => <th key={`l${m}`}>{t(METRIC_LABEL[m])}</th>)}
              {METRICS.map(m => <th key={`s${m}`} className="axis-col-total">{t(METRIC_LABEL[m])}</th>)}
              {[...METRICS].reverse().map(m => <th key={`r${m}`}>{t(METRIC_LABEL[m])}</th>)}
              <th>{t('Surah')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ left, right }) => (
              <tr key={left.id}>
                <td className="axis-name">{left.name} - {left.id}</td>
                {METRICS.map(m => <td key={`l${m}`}>{fmt(left[m])}</td>)}
                {METRICS.map(m => <td key={`s${m}`} className="axis-col-total">{fmt(left[m] + right[m])}</td>)}
                {[...METRICS].reverse().map(m => <td key={`r${m}`}>{fmt(right[m])}</td>)}
                <td className="axis-name">{right.id} - {right.name}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{t('side_total')}</td>
              {METRICS.map(m => <td key={`l${m}`}>{fmt(leftSum[m])}</td>)}
              {METRICS.map(m => <td key={`s${m}`} className="axis-col-total">{fmt(leftSum[m] + rightSum[m])}</td>)}
              {[...METRICS].reverse().map(m => <td key={`r${m}`}>{fmt(rightSum[m])}</td>)}
              <td>{t('side_total')}</td>
            </tr>
          </tfoot>
        </table>
      </div>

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
          <SurahPicker
            swar={swar.data}
            value={surahId}
            onChange={setSurahId}
            placeholder={t('Please Select Start Axis')}
            style={{ flex: 1, minWidth: 220 }}
          />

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
