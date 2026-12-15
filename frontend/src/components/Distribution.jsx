// =====================================================
// التوزيع على المصحف (المقترح 32): حرف أو كلمة أو جذر، موزعاً على السور أو الأجزاء
// العدّ بنص الحروف 28 (countPerUnit و makeCounter في @jummal/core)
// مع اللواصق وبالجذر: صيغ كل وحدة في جدول فرعي يُفتح ويُطوى، وفي تلميح العمود في الرسم
// =====================================================
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, ChevronDown, Loader2 } from 'lucide-react';
import { apiGet } from '../services/api.js';
import { InfoGrid } from './stats/StudyDetails.jsx';
import RangeChart from './range/RangeChart.jsx';
import { SERIES_COLORS } from './range/rangePoints.js';
import { exportCsv } from '../tools/exportCsv.js';

const TYPES = ['letter', 'word', 'root'];
// أقصى عدد صيغ في تلميح العمود (والباقي يُذكر عدده)
const TIP_FORMS = 8;

// الصيغ في سطر: «الكتب (230)، بالكتب (12)…»
const formsLine = (forms, max) => {
  const shown = forms.slice(0, max).map(f => `${f.form} (${f.count})`).join('، ');
  return forms.length > max ? `${shown}…` : shown;
};
const LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('');

export default function Distribution() {
  const { t } = useTranslation();
  const [type, setType] = useState('word');
  const [query, setQuery] = useState('');
  const [match, setMatch] = useState('whole');
  const [unit, setUnit] = useState('surah');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(() => new Set());
  // إخفاء الأسطر التي قيمتها 0 في الجدول (الرسم يبقى كاملاً)
  const [hideZero, setHideZero] = useState(false);
  // فرز الجدول: ترتيب المصحف (تصاعدي افتراضياً) أو التكرار أو النسبة أو عدد الصيغ
  const [sort, setSort] = useState({ by: 'key', dir: 'asc' });
  // صيغ يستبعدها المستخدم من العدّ (تطابق الرسم أو الجذر لكنها غير مقصودة)
  const [excluded, setExcluded] = useState([]);

  const run = async (override = {}) => {
    const q = (override.query ?? query).trim();
    if (!q) {
      return;
    }
    const tp = override.type ?? type;
    const u = override.unit ?? unit;
    // كلمة أو جذر جديد يبدأ بلا استبعاد، وتغيير الوحدة أو تفعيل صيغة يحفظه
    const sameSearch = result && result.query === q && result.type === tp && (result.match || '') === (override.match ?? match);
    const ex = override.excluded ?? (sameSearch ? excluded : []);
    setBusy(true);
    const params = `type=${tp}&q=${encodeURIComponent(q)}&match=${override.match ?? match}&unit=${u}&exclude=${encodeURIComponent(JSON.stringify(ex))}`;
    const data = await apiGet(`/api/distribution?${params}`);
    setResult({ ...data, type: tp, query: q, match: override.match ?? match });
    setExcluded(ex);
    if (!sameSearch || override.unit) {
      setOpen(new Set());
    }
    setBusy(false);
  };

  // النقر على عمود في الرسم: يفتح جدول صيغ الوحدة في الجدول أسفل، وينزل إليه، ويميّز الصف لحظة
  const [flash, setFlash] = useState(null);
  const openFromChart = (d) => {
    if (!d || !d.forms || d.forms.length === 0) {
      return;
    }
    const key = Number(d.name);
    setOpen(prev => new Set(prev).add(key));
    setFlash(key);
    // الصف داخل حاويتي تمرير (الجدول ومساحة العمل)، فيُحسب النزول لكل منهما
    setTimeout(() => {
      const row = document.getElementById(`dist-row-${key}`);
      const wrap = row && row.closest('.table-wrap');
      const main = row && row.closest('.workspace-main');
      if (!row || !wrap) {
        return;
      }
      wrap.scrollTo({ top: Math.max(0, row.offsetTop - 48), behavior: 'smooth' });
      if (main) {
        const w = wrap.getBoundingClientRect();
        const m = main.getBoundingClientRect();
        main.scrollTo({ top: main.scrollTop + (w.top - m.top) - 16, behavior: 'smooth' });
      }
    }, 60);
    setTimeout(() => setFlash(f => (f === key ? null : f)), 1800);
  };

  // تفعيل صيغة أو استبعادها من العدّ، ثم إعادة الحساب
  const toggleForm = (form) => {
    const next = excluded.includes(form) ? excluded.filter(f => f !== form) : [...excluded, form];
    run({ query: result.query, type: result.type, excluded: next });
  };

  const toggle = (key) => {
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const top = result ? [...result.units].sort((a, b) => b.count - a.count).slice(0, 5).filter(u => u.count > 0) : [];
  const unitLabel = (u) => (result.unit === 'juz' ? `${t('juz')} ${u.key}` : `${u.key} - ${u.label}`);
  const hasForms = !!(result && result.forms);
  // النقرة الأولى على عمود: تنازلي (ترتيب المصحف: تصاعدي)، والثانية تعكس الاتجاه
  const sortBy = (by) => setSort(prev => (prev.by === by ? { by, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { by, dir: by === 'key' || by === 'name' ? 'asc' : 'desc' }));
  const sortValue = (u) => {
    if (sort.by === 'forms') {
      return u.forms ? u.forms.length : 0;
    }
    if (sort.by === 'key') {
      return u.key;
    }
    return u.count;
  };
  // الاسم يُفرز هجائياً بالعربية، والباقي أرقام
  const compare = (a, b) => (sort.by === 'name' ? a.label.localeCompare(b.label, 'ar') : sortValue(a) - sortValue(b));
  const rowsShown = result ? result.units
    .filter(u => !hideZero || u.count > 0)
    .slice()
    .sort((a, b) => (compare(a, b) * (sort.dir === 'asc' ? 1 : -1)) || (a.key - b.key)) : [];
  // السور: عمود الترتيب منفصل عن عمود الاسم، والأجزاء رقم فقط
  const isSurah = result && result.unit === 'surah';
  const colCount = 3 + (isSurah ? 1 : 0) + (hasForms ? 2 : 0);
  const SortHead = ({ by, label }) => (
    <th aria-sort={sort.by === by ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={`sort-head ${sort.by === by ? 'is-active' : ''}`} onClick={() => sortBy(by)}
        title={t('sort_by', { col: label })}>
        {label}
        {sort.by === by && (sort.dir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
      </button>
    </th>
  );
  const tipForms = (d) => (d.forms && d.forms.length ? (
    <div className="chart-tip-forms">
      <div className="chart-tip-sub">{t('dist_forms_n', { n: d.forms.length })}</div>
      {d.forms.slice(0, TIP_FORMS).map(f => <div key={f.form}>{f.form} <strong>{f.count}</strong></div>)}
      {d.forms.length > TIP_FORMS && <div className="chart-tip-sub">{t('dist_more_forms', { n: d.forms.length - TIP_FORMS })}</div>}
      {d.forms.length > 1 && <div className="chart-tip-sub chart-tip-click">{t('dist_click_bar')}</div>}
    </div>
  ) : null);

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_distribution')}</h2>
        <p className="tool-subtitle" style={{ marginBottom: '1rem' }}>{t('distribution_desc')}</p>
        <div className="tool-row" style={{ gap: '1rem' }}>
          <div className="view-switch" role="radiogroup" aria-label={t('dist_type')}>
            <span className="view-switch-label">{t('dist_type')}</span>
            {TYPES.map(x => (
              <button key={x} type="button" role="radio" aria-checked={type === x}
                className={`view-switch-btn ${type === x ? 'is-active' : ''}`}
                onClick={() => { setType(x); setQuery(''); setResult(null); }}>
                {t(`dist_type_${x}`)}
              </button>
            ))}
          </div>
          <div className="view-switch" role="radiogroup" aria-label={t('dist_unit')}>
            <span className="view-switch-label">{t('dist_unit')}</span>
            {['surah', 'juz'].map(x => (
              <button key={x} type="button" role="radio" aria-checked={unit === x}
                className={`view-switch-btn ${unit === x ? 'is-active' : ''}`}
                onClick={() => { setUnit(x); if (result) { run({ unit: x }); } }}>
                {t(`dist_unit_${x}`)}
              </button>
            ))}
          </div>
        </div>

        {type === 'letter' ? (
          <div className="letters-grid" style={{ marginTop: '1rem' }}>
            {LETTERS.map(l => (
              <button key={l} type="button" className={`shape-btn ${query === l ? 'active' : ''}`}
                onClick={() => { setQuery(l); run({ query: l }); }}>{l}</button>
            ))}
          </div>
        ) : (
          <div className="tool-row" style={{ marginTop: '1rem' }}>
            <input
              type="text"
              className="tool-input"
              style={{ flex: '1 1 220px' }}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { run(); } }}
              placeholder={type === 'root' ? t('sw_root_placeholder') : t('col_word')}
              aria-label={t('col_word')}
            />
            {type === 'word' && (
              <select className="tool-select" value={match} onChange={e => setMatch(e.target.value)} aria-label={t('sw_mode')}>
                <option value="whole">{t('sw_match_whole')}</option>
                <option value="contains">{t('sw_match_contains')}</option>
              </select>
            )}
            <button type="button" className="btn btn-primary" disabled={busy || !query.trim()} onClick={() => run()}>
              {busy ? <Loader2 className="animate-spin" size={18} /> : t('calculate')}
            </button>
          </div>
        )}
        <p className="tool-hint" style={{ marginTop: '0.75rem' }}>{t('count_rule_hint')}</p>
      </div>

      {result && (
        <>
          <div className="tool-card">
            <h3 className="tool-section-title" style={{ textAlign: 'center' }}>
              {t('dist_title', { what: result.query, unit: t(`dist_unit_${result.unit}`) })}
            </h3>
            {result.roots && result.roots.length > 0 && <p className="tool-hint" style={{ textAlign: 'center' }}>{t('sw_root_of', { roots: result.roots.join('، ') })}</p>}
            {result.roots && result.roots.length === 0 && <p className="tool-hint" style={{ textAlign: 'center' }}>{t('sw_root_not_found', { word: result.query })}</p>}
            <InfoGrid items={[
              { label: t('dist_total'), value: result.total, isNumber: true },
              { label: t(result.unit === 'juz' ? 'dist_in_juz' : 'dist_in_surahs'), value: result.nonZero, isNumber: true },
              { label: t('dist_units_total'), value: result.units.length, isNumber: true }
            ]} />
            {top.length > 0 && (
              <p className="tool-hint" style={{ marginTop: '0.75rem', textAlign: 'center' }}>
                {t('dist_top')}: {top.map(u => `${unitLabel(u)} (${u.count})`).join('، ')}
              </p>
            )}
            {result.allForms && result.allForms.length > 0 && (
              <div className="dist-forms-all">
                <div className="dist-forms-head">
                  <strong>{t('dist_forms_all', { n: result.allForms.length })}</strong>
                  <span className="tool-hint">{t('dist_forms_toggle_hint')}</span>
                  {excluded.length > 0 && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
                      onClick={() => run({ query: result.query, type: result.type, excluded: [] })}>{t('dist_include_all')}</button>
                  )}
                </div>
                <div className="dist-chips">
                  {result.allForms.map(f => (
                    <button key={f.form} type="button" disabled={busy}
                      className={`dist-chip ${f.excluded ? 'is-off' : ''}`}
                      aria-pressed={!f.excluded}
                      title={t(f.excluded ? 'dist_form_include' : 'dist_form_exclude', { form: f.form })}
                      onClick={() => toggleForm(f.form)}>
                      {f.form} <span>{f.count}</span>
                    </button>
                  ))}
                </div>
                {excluded.length > 0 && (
                  <p className="tool-hint" style={{ margin: '0.4rem 0 0' }}>
                    {t('dist_excluded_note', { n: excluded.length, count: result.excludedCount })}
                  </p>
                )}
              </div>
            )}
            <RangeChart
              data={result.units.map(u => ({ name: String(u.key), count: u.count, title: unitLabel(u), forms: u.forms }))}
              series={[{ key: 'count', label: t('range_count'), color: SERIES_COLORS[1] }]}
              tickSize={result.unit === 'juz' ? 12 : 9}
              tooltipExtra={hasForms ? tipForms : null}
              onBarClick={hasForms ? openFromChart : null}
            />
          </div>

          <div className="tool-card">
            <div className="tool-row" style={{ justifyContent: 'space-between' }}>
              <h3 className="tool-section-title">{t(`dist_unit_${result.unit}`)}</h3>
              <div className="tool-row" style={{ gap: '0.5rem' }}>
              {hasForms && (
                <>
                  <button type="button" className="btn btn-secondary btn-sm"
                    onClick={() => setOpen(new Set(result.units.filter(u => u.count > 0).map(u => u.key)))}>{t('dist_expand_all')}</button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={open.size === 0}
                    onClick={() => setOpen(new Set())}>{t('dist_collapse_all')}</button>
                </>
              )}
              <button type="button" className="btn btn-secondary btn-sm"
                onClick={() => exportCsv(`distribution-${result.query}.csv`,
                  hasForms ? [t(`dist_unit_${result.unit}`), t('range_count'), t('dist_forms')] : [t(`dist_unit_${result.unit}`), t('range_count')],
                  result.units.map(u => (hasForms ? [unitLabel(u), u.count, formsLine(u.forms, 1000)] : [unitLabel(u), u.count])))}>
                {t('export_table')}
              </button>
              </div>
            </div>
            <label className="dist-hide-zero">
              <input type="checkbox" checked={hideZero} onChange={e => setHideZero(e.target.checked)} />
              {t('dist_hide_zero')}
              {result.units.length - result.nonZero > 0 && <span className="tool-hint">({t('dist_zero_rows', { n: result.units.length - result.nonZero })})</span>}
            </label>
            <div className="table-wrap" style={{ maxHeight: '60vh' }}>
              <table className="data-table dist-table">
                <thead>
                  <tr>
                    {hasForms && <th className="dist-toggle-col" aria-label={t('dist_forms')}></th>}
                    <SortHead by="key" label={isSurah ? t('dist_order') : t('juz')} />
                    {isSurah && <SortHead by="name" label={t('Surah')} />}
                    <SortHead by="count" label={t('range_count')} />
                    <SortHead by="share" label={t('dist_share')} />
                    {hasForms && <SortHead by="forms" label={t('dist_forms')} />}
                  </tr>
                </thead>
                <tbody>
                  {rowsShown.map(u => {
                    const canOpen = hasForms && u.count > 0;
                    const isOpen = open.has(u.key);
                    return (
                      <React.Fragment key={u.key}>
                        <tr id={`dist-row-${u.key}`} style={{ opacity: u.count ? 1 : 0.55 }}
                          className={`${canOpen ? 'dist-row' : ''} ${flash === u.key ? 'dist-flash' : ''}`} onClick={canOpen ? () => toggle(u.key) : undefined}>
                          {hasForms && (
                            <td className="dist-toggle-col">
                              {canOpen && (
                                <button type="button" className={`dist-toggle ${isOpen ? 'is-open' : ''}`} aria-expanded={isOpen}
                                  aria-label={t(isOpen ? 'dist_hide_forms' : 'dist_show_forms')} title={t(isOpen ? 'dist_hide_forms' : 'dist_show_forms')}
                                  onClick={(e) => { e.stopPropagation(); toggle(u.key); }}>
                                  <ChevronDown size={16} />
                                </button>
                              )}
                            </td>
                          )}
                          <td className="dist-key">{u.key}</td>
                          {isSurah && <td className="dist-name">{u.label}</td>}
                          <td>{u.count.toLocaleString('en-US')}</td>
                          <td>{result.total ? ((u.count / result.total) * 100).toFixed(2) : 0}%</td>
                          {hasForms && <td>{u.forms.length || ''}</td>}
                        </tr>
                        {canOpen && isOpen && (
                          <tr className="dist-sub-row">
                            <td colSpan={colCount}>
                              <table className="data-table dist-sub">
                                <thead><tr><th>{t('dist_form')}</th><th>{t('range_count')}</th><th>{t('dist_share_unit')}</th></tr></thead>
                                <tbody>
                                  {u.forms.map(f => (
                                    <tr key={f.form}>
                                      <td className="dist-form">{f.form}</td>
                                      <td>{f.count}</td>
                                      <td>{((f.count / u.count) * 100).toFixed(1)}%</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
