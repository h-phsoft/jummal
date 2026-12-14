// =====================================================
// تفاصيل دراسة سورة أو آية: بطاقات المعلومات + الحروف المستخدمة وغير المستخدمة
// =====================================================
import {useTranslation} from 'react-i18next';
import NumberValue from '../../tools/components/NumberValue.jsx';
import {useApiData} from '../../hooks/useApiData.js';
import {letterClassName, letterInfoMap, letterTitle} from './letterClass.js';

// items: [{label, value, isNumber}]
export function InfoGrid({items}) {
  return (
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem'}}>
      {items.map(item => (
        <div key={item.label} className="stat-box" style={{background: 'var(--bg-secondary)', borderRadius: 12, padding: '0.75rem'}}>
          <div className="stat-value" style={{fontSize: '1.4rem'}}>
            {item.isNumber ? <NumberValue value={item.value} /> : (item.value || '—')}
          </div>
          <div className="stat-label" style={{textTransform: 'none'}}>{item.label}</div>
        </div>
      ))}
    </div>
  );
}

// الحروف المستخدمة مرتبة تنازلياً بعدد التكرار (lettersByFrequency من letterProfile في @jummal/core):
// لكل حرف ترتيبه، والحروف المتساوية في العدد تأخذ الترتيب نفسه، ونسبته من كل الحروف
export function LettersByFrequency({profile}) {
  const {t} = useTranslation();
  const lettersTable = useApiData('/api/letters');
  const infoMap = letterInfoMap(lettersTable.data);
  const list = profile.lettersByFrequency || [];
  if (list.length === 0) {
    return null;
  }
  return (
    <div className="tool-card">
      <h4 className="tool-section-title">{t('letters_by_frequency')} ({list.length})</h4>
      <p className="tool-hint" style={{marginBottom: '0.75rem'}}>{t('letters_by_frequency_hint')}</p>
      <div className="letters-grid letters-grid-ranked">
        {list.map(x => (
          <div key={x.char} className="letter-chip" title={`${t('rank_n', {n: x.rank})} · ${letterTitle(t, x.char, infoMap.get(x.char), x.count)} · ${x.percent}%`}>
            <div className="rank">{x.rank}</div>
            <div className={`letter ${letterClassName(infoMap.get(x.char))}`}>{x.char}</div>
            <div className="count">{x.count.toLocaleString('en-US')}</div>
            <div className="percent">{x.percent}%</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LettersUsage({profile}) {
  const {t} = useTranslation();
  const lettersTable = useApiData('/api/letters');
  const infoMap = letterInfoMap(lettersTable.data);
  return (
    <div style={{marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem'}}>
      <div>
        <h4 className="tool-section-title">{t('used_letters')} ({profile.usedLetters.length})</h4>
        <div className="letters-grid">
          {profile.usedLetters.map(x => (
            <div key={x.char} className="letter-chip" title={letterTitle(t, x.char, infoMap.get(x.char), x.count)}>
              <div className={`letter ${letterClassName(infoMap.get(x.char))}`}>{x.char}</div>
              <div className="count">{x.count.toLocaleString('en-US')}</div>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h4 className="tool-section-title">{t('unused_letters')} ({profile.unusedLetters.length})</h4>
        {profile.unusedLetters.length === 0 ? (
          <p className="tool-hint">{t('all_letters_used')}</p>
        ) : (
          <div className="letters-grid">
            {profile.unusedLetters.map(c => (
              <div key={c} className="letter-chip" style={{opacity: 0.7}} title={letterTitle(t, c, infoMap.get(c))}>
                <div className={`letter ${letterClassName(infoMap.get(c))}`}>{c}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
