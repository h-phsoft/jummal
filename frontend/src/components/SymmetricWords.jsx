// =====================================================
// تطابق كلمتين: الآيات التي فيها إحدى الكلمتين أو كلتاهما
// لكل كلمة نصها (العثماني بالتشكيل أو دونه، الإملائي بالتشكيل أو دونه، العثماني بالحروف الـ 28)
// وطريقة مطابقتها (مع اللواصق، الكلمة نفسها، بالجذر)، فقد تكون الأولى جذراً والثانية كلمة كاملة
// وتُظلَّل الكلمات المطابقة في نص الآية: الأولى بلون والثانية بلون، وما يطابقهما معاً بلون ثالث
// =====================================================
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { apiGet } from '../services/api.js';

const MARK_CLASS = ['', 'word-hl word-hl-1', 'word-hl word-hl-2', 'word-hl word-hl-3'];
const TEXTS = ['o', 'n', 'ro', 'rn', 't28'];
const MATCHES = ['contains', 'whole', 'root'];
const EMPTY_WORD = { query: '', text: 'o', match: 'contains' };
// المجاميع تظهر أعلى الجدول أيضاً إن زادت النتائج على هذا العدد من الأسطر
const TOTALS_ON_TOP_AFTER = 10;

function TotalsRow({ counts, className }) {
  const { t } = useTranslation();
  return (
    <tr className={className}>
      <td>{t('Total')}</td>
      <td>{counts[0]}</td>
      <td>{counts[1]}</td>
      <td>{counts[2]}</td>
      <td></td>
      <td></td>
    </tr>
  );
}

function HighlightedAyah({ words }) {
  return (
    <span className="word-hl-text">
      {words.map((w, i) => (
        <React.Fragment key={i}>
          {i > 0 && ' '}
          {w.m ? <mark className={MARK_CLASS[w.m]}>{w.text}</mark> : w.text}
        </React.Fragment>
      ))}
    </span>
  );
}

// إعدادات كلمة واحدة: النص الذي يُبحث فيه وطريقة المطابقة
// onChange هو setState نفسه، وكل تغيير يبني على آخر حالة (فلا يلغي تغييرٌ سريعٌ ما قبله)
function WordOptions({ index, value, onChange, onEnter }) {
  const { t } = useTranslation();
  const byRoot = value.match === 'root';
  const label = t(index === 1 ? 'Word 1' : 'Word 2');
  return (
    <fieldset className={`sw-word sw-word-${index}`}>
      <legend><mark className={`word-hl word-hl-${index}`}>{label}</mark></legend>
      <input
        type="text"
        className="tool-input"
        value={value.query}
        onChange={e => { const query = e.target.value; onChange(v => ({ ...v, query })); }}
        onKeyDown={e => { if (e.key === 'Enter') { onEnter(); } }}
        placeholder={byRoot ? t('sw_root_placeholder') : label}
        aria-label={label}
      />
      <div className="view-switch sw-match" role="radiogroup" aria-label={t('sw_mode')}>
        {MATCHES.map(m => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={value.match === m}
            className={`view-switch-btn ${value.match === m ? 'is-active' : ''}`}
            onClick={() => onChange(v => ({ ...v, match: m }))}
          >
            {t(`sw_match_${m}`)}
          </button>
        ))}
      </div>
      <label className="sw-text">
        <span>{t('sw_text')}</span>
        <select
          className="tool-select"
          value={byRoot ? 't28' : value.text}
          disabled={byRoot}
          onChange={e => { const text = e.target.value; onChange(v => ({ ...v, text })); }}
        >
          {TEXTS.map(x => <option key={x} value={x}>{t(`sw_text_${x}`)}</option>)}
        </select>
      </label>
      <p className="tool-hint">{t(`sw_match_${value.match}_hint`)}{byRoot ? ` ${t('sw_text_root_note')}` : ''}</p>
    </fieldset>
  );
}

export default function SymmetricWords() {
  const { t } = useTranslation();
  const [word1, setWord1] = useState(EMPTY_WORD);
  const [word2, setWord2] = useState(EMPTY_WORD);
  const [result, setResult] = useState(null);
  const [searched, setSearched] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const canSearch = word1.query.trim() && word2.query.trim() && !analyzing;

  // البحث: specs الكلمتان بإعداداتهما، و exclude صيغ مستبعدة لكل كلمة (بحث جديد يبدأ بكل الصيغ)
  const runSearch = async (specs) => {
    const params = specs.map((w, i) => {
      const k = i + 1;
      return `word${k}=${encodeURIComponent(w.query)}&t${k}=${w.text}&m${k}=${w.match}&x${k}=${encodeURIComponent(JSON.stringify(w.exclude || []))}`;
    }).join('&');
    setAnalyzing(true);
    try {
      setResult(await apiGet(`/api/analysis/symmetric-words?${params}`));
      setSearched(specs);
    } catch (err) {
      console.error(err);
    }
    setAnalyzing(false);
  };

  // فتح زوج من «الكلمات المتقابلة»: ?w1=&w2=&m=&x1=&x2= (الطريقة نفسها للكلمتين، والنص العثماني دون تشكيل)
  const [params] = useSearchParams();
  useEffect(() => {
    const w1 = (params.get('w1') || '').trim();
    const w2 = (params.get('w2') || '').trim();
    if (!w1 || !w2) {
      return;
    }
    const m = ['whole', 'contains', 'root'].includes(params.get('m')) ? params.get('m') : 'contains';
    const list = (v) => {
      try {
        const x = JSON.parse(v || '[]');
        return Array.isArray(x) ? x : [];
      } catch (e) {
        return [];
      }
    };
    const specs = [
      { query: w1, text: 'o', match: m, exclude: list(params.get('x1')) },
      { query: w2, text: 'o', match: m, exclude: list(params.get('x2')) }
    ];
    setWord1({ query: w1, text: 'o', match: m });
    setWord2({ query: w2, text: 'o', match: m });
    runSearch(specs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const handleAnalyze = () => {
    if (!canSearch) {
      return;
    }
    runSearch([word1, word2].map(w => ({ ...w, query: w.query.trim(), exclude: [] })));
  };

  // تفعيل صيغة أو استبعادها من العدّ والتظليل، ثم إعادة البحث بالإعدادات نفسها
  const toggleForm = (index, form) => {
    runSearch(searched.map((w, i) => {
      if (i !== index) {
        return w;
      }
      const ex = w.exclude || [];
      return { ...w, exclude: ex.includes(form) ? ex.filter(f => f !== form) : [...ex, form] };
    }));
  };
  const includeAll = (index) => runSearch(searched.map((w, i) => (i === index ? { ...w, exclude: [] } : w)));

  // في وضع الجذر: الجذر الذي فُهم من الكلمة، أو تنبيه إن لم يُعرف
  const rootLine = (word, roots) => (roots.length
    ? t('sw_root_of', { roots: roots.join('، ') })
    : t('sw_root_not_found', { word: word }));
  const usedRoots = result && result.Roots && result.Roots.some(Boolean);

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_symmetric_words')}</h2>
        <div className="sw-words">
          <WordOptions index={1} value={word1} onChange={setWord1} onEnter={handleAnalyze} />
          <WordOptions index={2} value={word2} onChange={setWord2} onEnter={handleAnalyze} />
        </div>
        <div className="tool-row" style={{ justifyContent: 'center', marginTop: '1rem' }}>
          <button type="button" onClick={handleAnalyze} disabled={!canSearch} className="btn btn-primary" style={{ minWidth: 160 }}>
            {analyzing ? <Loader2 className="animate-spin" size={20} /> : t('Search')}
          </button>
        </div>
      </div>

      {result && searched && (
        <div className="tool-card">
          <div className="word-hl-legend">
            <span><mark className="word-hl word-hl-1">{searched[0].query}</mark> {t(`sw_match_${searched[0].match}`)}{searched[0].match !== 'root' ? ` · ${t(`sw_text_${searched[0].text}`)}` : ''}</span>
            <span><mark className="word-hl word-hl-2">{searched[1].query}</mark> {t(`sw_match_${searched[1].match}`)}{searched[1].match !== 'root' ? ` · ${t(`sw_text_${searched[1].text}`)}` : ''}</span>
            <span><mark className="word-hl word-hl-3">{t('sw_both_in_word')}</mark></span>
          </div>

          {result.Forms && result.Forms.some(f => f.length > 0) && (
            <div className="sw-forms">
              {result.Forms.map((forms, i) => forms.length > 0 && (
                <div key={i} className={`sw-forms-word sw-forms-${i + 1}`}>
                  <div className="dist-forms-head">
                    <mark className={`word-hl word-hl-${i + 1}`}>{searched[i].query}</mark>
                    <strong>{t('sw_forms_n', { n: forms.length })}</strong>
                    {(searched[i].exclude || []).length > 0 && (
                      <button type="button" className="btn btn-secondary btn-sm" disabled={analyzing} onClick={() => includeAll(i)}>{t('dist_include_all')}</button>
                    )}
                  </div>
                  <div className="dist-chips">
                    {forms.map(f => (
                      <button key={f.form} type="button" disabled={analyzing}
                        className={`dist-chip ${f.excluded ? 'is-off' : ''}`}
                        aria-pressed={!f.excluded}
                        title={t(f.excluded ? 'dist_form_include' : 'dist_form_exclude', { form: f.form })}
                        onClick={() => toggleForm(i, f.form)}>
                        {f.form} <span>{f.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <p className="tool-hint" style={{ margin: 0 }}>{t('sw_forms_hint')}</p>
            </div>
          )}

          {usedRoots && (
            <div className="sw-roots">
              {result.Roots.map((roots, i) => roots && (
                <p key={i} className={roots.length ? '' : 'sw-roots-missing'}>
                  <mark className={`word-hl word-hl-${i + 1}`}>{searched[i].query}</mark> {rootLine(searched[i].query, roots)}
                </p>
              ))}
              <p className="tool-hint">{t('sw_roots_source')}</p>
            </div>
          )}

          {result.Data.length === 0 ? (
            <p className="tool-hint" style={{ textAlign: 'center' }}>{t('no_results')}</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table sw-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th className="sw-col-1">{searched[0].query}</th>
                    <th className="sw-col-2">{searched[1].query}</th>
                    <th className="sw-col-3">{t('sw_both_in_ayah')}</th>
                    <th>{t('Surah')}</th>
                    <th>{t('Ayah')}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.Data.length > TOTALS_ON_TOP_AFTER && <TotalsRow counts={result.Counts} className="sw-total-top" />}
                  {result.Data.map(row => (
                    <tr key={row.order}>
                      <td>{row.order}</td>
                      <td className={row.Count1 ? 'sw-col-1' : ''}>{row.Count1}</td>
                      <td className={row.Count2 ? 'sw-col-2' : ''}>{row.Count2}</td>
                      <td className={row.Count3 ? 'sw-col-3' : ''}>{row.Count3}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{row.SNum} - {row.SName}</td>
                      <td className="text-cell sw-ayah">
                        <span className="sw-ayah-num">{row.ANum}</span>
                        <HighlightedAyah words={row.Words} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <TotalsRow counts={result.Counts} />
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
