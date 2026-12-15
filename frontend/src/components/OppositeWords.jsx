// =====================================================
// الكلمات المتقابلة (المقترح 12): أزواج جاهزة يضيف إليها المستخدم (تُحفظ في متصفحه وحده)،
// تُعدّ بالكلمة نفسها أو مع اللواصق أو بالجذر، بنص الحروف 28 (countPairs في @jummal/core)
// =====================================================
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Plus, X } from 'lucide-react';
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

  const pairs = [...custom.items, ...PRESETS];

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    apiGet(`/api/pairs?match=${match}&pairs=${encodeURIComponent(JSON.stringify(pairs))}`).then(r => {
      if (!cancelled) {
        setResults(r);
        setBusy(false);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match, custom.items]);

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
              className={`view-switch-btn ${match === m ? 'is-active' : ''}`} onClick={() => setMatch(m)}>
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
        {busy || !results ? (
          <div style={{ textAlign: 'center', padding: '1rem' }}><Loader2 className="animate-spin" size={24} /></div>
        ) : (
          <div className="table-wrap">
            <table className="data-table opposite-table">
              <thead>
                <tr><th>{t('Word 1')}</th><th>{t('range_count')}</th><th>{t('Word 2')}</th><th>{t('range_count')}</th><th>{t('opposite_diff')}</th><th></th></tr>
              </thead>
              <tbody>
                {results.map((r, i) => {
                  const isCustom = i < custom.items.length;
                  return (
                    <tr key={`${r.a}|${r.b}|${i}`} className={r.equal ? 'opposite-equal' : ''}>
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
                        {isCustom && (
                          <button type="button" className="btn btn-danger btn-sm" title={t('delete')} aria-label={t('delete')} onClick={() => custom.remove(i)}>
                            <X size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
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
