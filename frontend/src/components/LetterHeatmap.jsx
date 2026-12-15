// =====================================================
// الخريطة الحرارية (المقترح 3): السور × الحروف الـ 28. شدة اللون بنسبة الحرف من حروف السورة،
// مقارنةً بأعلى نسبة لذلك الحرف في أي سورة (letterSurahMatrix في @jummal/core، من chapterStats)
// النقر على حرف يرتّب السور بحسبه، ومرور الفأرة على خانة يعطي تفاصيلها
// =====================================================
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApiData } from '../hooks/useApiData.js';
import LoadingState from './stats/LoadingState.jsx';

export default function LetterHeatmap() {
  const { t } = useTranslation();
  const { data, loading, error } = useApiData('/api/stats/letter-matrix');
  const [show, setShow] = useState('share');
  const [sortBy, setSortBy] = useState(-1);

  const rows = useMemo(() => {
    if (!data) {
      return [];
    }
    if (sortBy < 0) {
      return data.rows;
    }
    return [...data.rows].sort((a, b) => b.shares[sortBy] - a.shares[sortBy]);
  }, [data, sortBy]);

  if (loading || error || !data) {
    return <LoadingState error={error} />;
  }

  const cellStyle = (r, i) => {
    const level = data.maxShare[i] ? r.shares[i] / data.maxShare[i] : 0;
    return { background: `rgba(14, 165, 233, ${(level * 0.85).toFixed(3)})`, color: level > 0.55 ? '#fff' : undefined };
  };

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_letter_heatmap')}</h2>
        <p className="tool-subtitle" style={{ marginBottom: '1rem' }}>{t('heatmap_desc')}</p>
        <div className="tool-row" style={{ gap: '1rem' }}>
          <div className="view-switch" role="radiogroup" aria-label={t('heatmap_show')}>
            <span className="view-switch-label">{t('heatmap_show')}</span>
            {['share', 'count'].map(x => (
              <button key={x} type="button" role="radio" aria-checked={show === x}
                className={`view-switch-btn ${show === x ? 'is-active' : ''}`} onClick={() => setShow(x)}>
                {t(`heatmap_show_${x}`)}
              </button>
            ))}
          </div>
          {sortBy >= 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSortBy(-1)}>
              {t('heatmap_sorted_by', { letter: data.letters[sortBy] })} ✕
            </button>
          )}
          <div className="heatmap-legend" aria-hidden="true">
            <span>{t('heatmap_low')}</span><i /><span>{t('heatmap_high')}</span>
          </div>
        </div>
      </div>

      <div className="tool-card" style={{ padding: '0.75rem' }}>
        <div className="table-wrap heatmap-wrap">
          <table className="data-table heatmap">
            <thead>
              <tr>
                <th className="heatmap-surah">{t('Surah')}</th>
                {data.letters.map((l, i) => (
                  <th key={l}>
                    <button type="button" className={`heatmap-sort ${sortBy === i ? 'is-active' : ''}`}
                      title={t('heatmap_sort_hint', { letter: l })} onClick={() => setSortBy(sortBy === i ? -1 : i)}>{l}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td className="heatmap-surah">{r.id} - {r.name}</td>
                  {data.letters.map((l, i) => (
                    <td key={l} style={cellStyle(r, i)}
                      title={t('heatmap_cell', { surah: r.name, letter: l, count: r.counts[i].toLocaleString('en-US'), share: (r.shares[i] * 100).toFixed(2) })}>
                      {show === 'share' ? (r.shares[i] * 100).toFixed(1) : r.counts[i]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
