// =====================================================
// دراسة جذر (المقترح 9): الجذر بأي صورة أو كلمة منه، فتظهر صيغه وعدد كل صيغة،
// وتوزيعه على السور، وأول ورود وآخره. العدّ بنص الحروف 28 (rootStudy في @jummal/core)
// =====================================================
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { apiGet } from '../services/api.js';
import { InfoGrid } from './stats/StudyDetails.jsx';
import RangeChart from './range/RangeChart.jsx';
import { SERIES_COLORS } from './range/rangePoints.js';
import { exportCsv } from '../tools/exportCsv.js';

const EXAMPLES = ['سمو', 'رحم', 'علم', 'كتب', 'أمن', 'سماء'];

function Occurrence({ label, at }) {
  const { t } = useTranslation();
  if (!at) {
    return null;
  }
  return (
    <div className="root-occ">
      <div className="root-occ-label">{label}: {t('surah_title', { name: at.surahName })} · {t('range_ayah')} {at.ayah}</div>
      <p className="root-occ-text">{at.text}</p>
    </div>
  );
}

export default function StudyRoot() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (q) => {
    const text = (q ?? query).trim();
    if (!text) {
      return;
    }
    setQuery(text);
    setBusy(true);
    setResult(await apiGet(`/api/study/root?q=${encodeURIComponent(text)}`));
    setBusy(false);
  };

  const download = () => {
    exportCsv(`root-${result.root}.csv`, [t('col_word'), t('range_count')], result.forms.map(f => [f.ntext, f.count]));
  };

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_study_root')}</h2>
        <p className="tool-subtitle" style={{ marginBottom: '1rem' }}>{t('study_root_desc')}</p>
        <div className="tool-row">
          <input
            type="text"
            className="tool-input"
            style={{ flex: '1 1 220px' }}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { run(); } }}
            placeholder={t('sw_root_placeholder')}
            aria-label={t('sw_root_placeholder')}
          />
          <button type="button" className="btn btn-primary" disabled={busy || !query.trim()} onClick={() => run()}>
            {busy ? <Loader2 className="animate-spin" size={18} /> : t('study')}
          </button>
        </div>
        <div className="tool-row" style={{ marginTop: '0.75rem', gap: '0.4rem' }}>
          <span className="tool-hint">{t('examples')}:</span>
          {EXAMPLES.map(x => (
            <button key={x} type="button" className="btn btn-secondary btn-sm" onClick={() => run(x)}>{x}</button>
          ))}
        </div>
      </div>

      {result && !result.root && (
        <div className="tool-card"><p className="tool-hint" style={{ textAlign: 'center' }}>{t('sw_root_not_found', { word: result.query })}</p></div>
      )}

      {result && result.root && (
        <>
          <div className="tool-card">
            <h3 className="tool-section-title" style={{ textAlign: 'center', fontSize: '1.8rem' }}>{t('root_title', { root: result.root })}</h3>
            {result.via === 'word' && <p className="tool-hint" style={{ textAlign: 'center' }}>{t('root_from_word', { word: result.query })}</p>}
            {result.roots.length > 1 && <p className="tool-hint" style={{ textAlign: 'center' }}>{t('root_other_roots', { roots: result.roots.slice(1).join('، ') })}</p>}
            <InfoGrid items={[
              { label: t('root_total'), value: result.total, isNumber: true },
              { label: t('root_verses'), value: result.verses, isNumber: true },
              { label: t('root_surahs'), value: result.surahCount, isNumber: true },
              { label: t('root_forms'), value: result.forms.length, isNumber: true }
            ]} />
            <div className="root-occs">
              <Occurrence label={t('root_first')} at={result.first} />
              <Occurrence label={t('root_last')} at={result.last} />
            </div>
          </div>

          <div className="tool-card">
            <div className="tool-row" style={{ justifyContent: 'space-between' }}>
              <h3 className="tool-section-title">{t('root_forms_title')} ({result.forms.length})</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={download}>{t('export_table')}</button>
            </div>
            <div className="table-wrap" style={{ maxHeight: '50vh' }}>
              <table className="data-table">
                <thead>
                  <tr><th>#</th><th>{t('col_word')}</th><th>{t('range_count')}</th><th>{t('root_form_share')}</th></tr>
                </thead>
                <tbody>
                  {result.forms.map((f, i) => (
                    <tr key={f.text28}>
                      <td>{i + 1}</td>
                      <td style={{ fontSize: '1.15rem' }}>{f.ntext}</td>
                      <td>{f.count.toLocaleString('en-US')}</td>
                      <td>{((f.count / result.total) * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tool-card">
            <h3 className="tool-section-title">{t('root_by_surah')}</h3>
            <RangeChart
              data={result.surahs.map(s => ({ name: String(s.id), count: s.count, title: s.name }))}
              series={[{ key: 'count', label: t('range_count'), color: SERIES_COLORS[0] }]}
              tickSize={11}
            />
            <div className="table-wrap" style={{ maxHeight: '40vh', marginTop: '1rem' }}>
              <table className="data-table">
                <thead><tr><th>{t('Surah')}</th><th>{t('range_count')}</th><th>{t('root_verses')}</th></tr></thead>
                <tbody>
                  {result.surahs.map(s => (
                    <tr key={s.id}><td>{s.id} - {s.name}</td><td>{s.count}</td><td>{s.verses}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
