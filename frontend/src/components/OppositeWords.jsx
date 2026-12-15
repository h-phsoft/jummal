// =====================================================
// الكلمات المتقابلة (المقترح 12): أزواج جاهزة يضيف إليها المستخدم (تُحفظ في متصفحه وحده)،
// تُعدّ بالكلمة نفسها أو مع اللواصق أو بالجذر، بنص الحروف 28 (countPairs في @jummal/core)
// مع اللواصق وبالجذر: صيغ كل كلمة تُفتح تحت الزوج ويُستبعد غير المقصود منها،
// وزر «التفاصيل» يفتح الزوج في «اقتران كلمتين» بالطريقة والاستبعاد نفسيهما
// =====================================================
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ChevronDown, ExternalLink, Loader2, Plus, X } from 'lucide-react';
import { apiGet } from '../services/api.js';
import { useStoredList } from '../hooks/useStoredList.js';
import { exportCsv } from '../tools/exportCsv.js';

// أزواج متداولة في الدراسات العددية: تُعرض كما تعدّها البيانات، دون تبنّي أي رقم متداول
const PRESETS = [
  ['الدنيا', 'الآخرة'], ['الحياة', 'الموت'], ['الليل', 'النهار'], ['الشمس', 'القمر'],
  ['الجنة', 'النار'], ['الملائكة', 'الشياطين'], ['الرجل', 'المرأة'], ['البر', 'البحر'],
  ['الصيف', 'الشتاء'], ['الإيمان', 'الكفر'], ['النفع', 'الضر'], ['السماء', 'الأرض']
];
const MATCHES = ['whole', 'contains', 'root'];

export default function OppositeWords() {
  const { t } = useTranslation();
  const custom = useStoredList('opposite_pairs_v1', 60);
  const [match, setMatch] = useState('whole');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  // صيغ مستبعدة لكل زوج (بالمفتاح «أ|ب»): {a: [...], b: [...]}، وتُصفَّر عند تغيير طريقة العدّ
  const [excl, setExcl] = useState({});
  const [openPair, setOpenPair] = useState(null);

  const pairs = [...custom.items, ...PRESETS];
  const keyOf = (x, y) => `${x}|${y}`;
  const exOf = (x, y) => excl[keyOf(x, y)] || { a: [], b: [] };

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    const withEx = pairs.map(([x, y]) => [x, y, exOf(x, y).a, exOf(x, y).b]);
    apiGet(`/api/pairs?match=${match}&pairs=${encodeURIComponent(JSON.stringify(withEx))}`).then(r => {
      if (!cancelled) {
        setResults(r);
        setBusy(false);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match, custom.items, excl]);

  const changeMatch = (m) => {
    setMatch(m);
    setExcl({});
    setOpenPair(null);
  };

  const toggleForm = (r, side, form) => {
    const k = keyOf(r.a, r.b);
    const cur = exOf(r.a, r.b);
    const list = cur[side].includes(form) ? cur[side].filter(f => f !== form) : [...cur[side], form];
    setExcl({ ...excl, [k]: { ...cur, [side]: list } });
  };

  // رابط الزوج في «اقتران كلمتين»: الكلمتان والطريقة والصيغ المستبعدة
  const detailsLink = (r) => {
    const ex = exOf(r.a, r.b);
    const q = new URLSearchParams({ w1: r.a, w2: r.b, m: match, x1: JSON.stringify(ex.a), x2: JSON.stringify(ex.b) });
    return `/workspace/symmetric-words?${q.toString()}`;
  };

  const addPair = () => {
    const x = a.trim();
    const y = b.trim();
    if (!x || !y) {
      return;
    }
    custom.add([x, y], (p, q) => p[0] === q[0] && p[1] === q[1]);
    setA('');
    setB('');
  };

  const equalCount = results ? results.filter(r => r.equal).length : 0;

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_opposite_words')}</h2>
        <p className="tool-subtitle" style={{ marginBottom: '1rem' }}>{t('opposite_desc')}</p>
        <div className="view-switch" role="radiogroup" aria-label={t('sw_mode')}>
          <span className="view-switch-label">{t('sw_mode')}</span>
          {MATCHES.map(m => (
            <button key={m} type="button" role="radio" aria-checked={match === m}
              className={`view-switch-btn ${match === m ? 'is-active' : ''}`} onClick={() => changeMatch(m)}>
              {t(`sw_match_${m}`)}
            </button>
          ))}
        </div>
        <p className="tool-hint" style={{ marginTop: '0.75rem' }}>{t(`sw_match_${match}_hint`)} {t('count_rule_hint')}</p>
        <div className="tool-row" style={{ marginTop: '1rem' }}>
          <input type="text" className="tool-input" style={{ flex: '1 1 140px' }} value={a} onChange={e => setA(e.target.value)}
            placeholder={t('Word 1')} aria-label={t('Word 1')} onKeyDown={e => { if (e.key === 'Enter') { addPair(); } }} />
          <input type="text" className="tool-input" style={{ flex: '1 1 140px' }} value={b} onChange={e => setB(e.target.value)}
            placeholder={t('Word 2')} aria-label={t('Word 2')} onKeyDown={e => { if (e.key === 'Enter') { addPair(); } }} />
          <button type="button" className="btn btn-primary" disabled={!a.trim() || !b.trim()} onClick={addPair}>
            <Plus size={16} style={{ marginInlineEnd: 4, verticalAlign: 'middle' }} />{t('add')}
          </button>
        </div>
      </div>

      <div className="tool-card">
        <div className="tool-row" style={{ justifyContent: 'space-between' }}>
          <h3 className="tool-section-title">
            {t('opposite_results', { n: pairs.length })}{results ? ` · ${t('opposite_equal_n', { n: equalCount })}` : ''}
          </h3>
          {results && (
            <button type="button" className="btn btn-secondary btn-sm"
              onClick={() => exportCsv(`opposite-${match}.csv`, [t('Word 1'), t('range_count'), t('Word 2'), t('range_count'), t('opposite_diff')], results.map(r => [r.a, r.countA, r.b, r.countB, r.diff]))}>
              {t('export_table')}
            </button>
          )}
        </div>
        {!results ? (
          <div style={{ textAlign: 'center', padding: '1rem' }}><Loader2 className="animate-spin" size={24} /></div>
        ) : (
          <div className="table-wrap" style={{ opacity: busy ? 0.6 : 1 }}>
            <table className="data-table opposite-table">
              <thead>
                <tr><th>{t('Word 1')}</th><th>{t('range_count')}</th><th>{t('Word 2')}</th><th>{t('range_count')}</th><th>{t('opposite_diff')}</th><th></th></tr>
              </thead>
              <tbody>
                {results.map((r, i) => {
                  const isCustom = i < custom.items.length;
                  const k = keyOf(r.a, r.b);
                  const hasForms = !!(r.formsA || r.formsB);
                  const isOpen = openPair === k;
                  const ex = exOf(r.a, r.b);
                  const exN = ex.a.length + ex.b.length;
                  return (
                    <React.Fragment key={`${k}|${i}`}>
                    <tr className={r.equal ? 'opposite-equal' : ''}>
                      <td>
                        <strong>{r.a}</strong>
                        {r.rootsA && <div className="tool-hint">{r.rootsA.length ? t('sw_root_of', { roots: r.rootsA.join('، ') }) : t('opposite_no_root')}</div>}
                      </td>
                      <td>{r.countA.toLocaleString('en-US')}</td>
                      <td>
                        <strong>{r.b}</strong>
                        {r.rootsB && <div className="tool-hint">{r.rootsB.length ? t('sw_root_of', { roots: r.rootsB.join('، ') }) : t('opposite_no_root')}</div>}
                      </td>
                      <td>{r.countB.toLocaleString('en-US')}</td>
                      <td>{r.equal ? <span className="badge success">{t('opposite_equal')}</span> : (r.diff > 0 ? `+${r.diff}` : r.diff)}</td>
                      <td>
                        <div className="opposite-actions">
                          {hasForms && (
                            <button type="button" className={`btn btn-secondary btn-sm opposite-forms-btn ${isOpen ? 'is-open' : ''}`}
                              aria-expanded={isOpen} onClick={() => setOpenPair(isOpen ? null : k)} title={t('opposite_forms_hint')}>
                              {t('dist_forms')}{exN > 0 ? ` (−${exN})` : ''} <ChevronDown size={14} />
                            </button>
                          )}
                          <Link className="btn btn-secondary btn-sm" to={detailsLink(r)} title={t('opposite_details_hint')}>
                            {t('opposite_details')} <ExternalLink size={13} />
                          </Link>
                          {isCustom && (
                            <button type="button" className="btn btn-danger btn-sm" title={t('delete')} aria-label={t('delete')} onClick={() => custom.remove(i)}>
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {hasForms && isOpen && (
                      <tr className="opposite-forms-row">
                        <td colSpan={6}>
                          {[['a', r.a, r.formsA], ['b', r.b, r.formsB]].map(([side, word, forms]) => forms && (
                            <div key={side} className={`sw-forms-word sw-forms-${side === 'a' ? 1 : 2}`}>
                              <div className="dist-forms-head">
                                <strong>{word}</strong>
                                <span className="tool-hint">{t('sw_forms_n', { n: forms.length })}</span>
                              </div>
                              {forms.length === 0 ? <span className="tool-hint">{t('no_results')}</span> : (
                                <div className="dist-chips">
                                  {forms.map(f => (
                                    <button key={f.form} type="button" disabled={busy}
                                      className={`dist-chip ${f.excluded ? 'is-off' : ''}`} aria-pressed={!f.excluded}
                                      title={t(f.excluded ? 'dist_form_include' : 'dist_form_exclude', { form: f.form })}
                                      onClick={() => toggleForm(r, side, f.form)}>
                                      {f.form} <span>{f.count}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                          <p className="tool-hint" style={{ margin: '0.4rem 0 0' }}>{t('sw_forms_hint')}</p>
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="tool-hint" style={{ marginTop: '0.75rem' }}>{t('opposite_note')}</p>
      </div>
    </div>
  );
}
