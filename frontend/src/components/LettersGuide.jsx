// =====================================================
// دليل رموز وألوان الحروف: زر في الشريط العلوي يفتح نافذة تشرح تمييز الحروف
// (لون الحرف: شمسي/قمري، النقطة: نوراني، الخط تحت الحرف: الطبيعة، والرقم تحته: مرات الورود)
// وتحت كل رمز الحروف التي تحمله، مرسومة بالرموز نفسها، ولكل حرف تلميح عند مرور الفأرة
// =====================================================
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Palette, X } from 'lucide-react';
import { useApiData } from '../hooks/useApiData.js';
import { NATURE_KEYS, letterClassName, letterInfoMap, letterTitle } from './stats/letterClass.js';

function LetterRow({ letters, infoMap }) {
  const { t } = useTranslation();
  return (
    <div className="guide-letters">
      {letters.map(c => (
        <span key={c} className={`guide-letter ${letterClassName(infoMap.get(c))}`} title={letterTitle(t, c, infoMap.get(c))}>{c}</span>
      ))}
    </div>
  );
}

function GuideContent() {
  const { t } = useTranslation();
  const table = useApiData('/api/letters');
  const letters = table.data || [];
  const infoMap = letterInfoMap(letters);
  const chars = (pred) => letters.filter(pred).map(l => l.chChar);
  const sample = letters.find(l => l.chChar === 'ص') || letters[0];

  return (
    <div className="page-info-body letters-guide">
      <p>{t('guide_intro')}</p>

      {sample && (
        <div className="guide-sample">
          <div className="letter-chip">
            <div className={`letter ${letterClassName(infoMap.get(sample.chChar))}`}>{sample.chChar}</div>
            <div className="count">120</div>
          </div>
          <p>{t('guide_sample', { char: sample.chChar, title: letterTitle(t, sample.chChar, infoMap.get(sample.chChar)) })}</p>
        </div>
      )}

      <section>
        <h4>{t('guide_color_title')}</h4>
        <p>{t('guide_color_desc')}</p>
        <p className="guide-group"><span className="letter-solar guide-key">☀ {t('letter_solar')}</span></p>
        <LetterRow letters={chars(l => l.chSolar)} infoMap={infoMap} />
        <p className="guide-group"><span className="letter-lunar guide-key">☾ {t('letter_lunar')}</span></p>
        <LetterRow letters={chars(l => !l.chSolar)} infoMap={infoMap} />
      </section>

      <section>
        <h4>{t('guide_dot_title')}</h4>
        <p>{t('guide_dot_desc')}</p>
        <LetterRow letters={chars(l => l.chNurani)} infoMap={infoMap} />
      </section>

      <section>
        <h4>{t('guide_nature_title')}</h4>
        <p>{t('guide_nature_desc')}</p>
        {Object.entries(NATURE_KEYS).map(([name, n]) => (
          <React.Fragment key={n.key}>
            <p className="guide-group"><span className={`guide-key letter-nature-${n.key}`}>{n.icon} {t(`nature_${n.key}`)}</span></p>
            <LetterRow letters={chars(l => l.chNature === name)} infoMap={infoMap} />
          </React.Fragment>
        ))}
      </section>

      <section>
        <h4>{t('guide_count_title')}</h4>
        <p>{t('guide_count_desc')}</p>
      </section>

      <p className="tool-hint">{t('guide_hover')}</p>
    </div>
  );
}

export default function LettersGuide() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const closeRef = useRef(null);

  useEffect(() => {
    if (open && closeRef.current) {
      closeRef.current.focus();
    }
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-secondary"
        title={t('letters_guide')}
        aria-label={t('letters_guide')}
        style={{ padding: '0.5rem 1rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
      >
        <Palette size={16} />
        <span className="hide-narrow">{t('letters_guide')}</span>
      </button>

      {/* النافذة تُرسم في جسم الصفحة: الشريط العلوي فيه backdrop-filter يحبس العناصر الثابتة داخله */}
      {open && createPortal(
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) { setOpen(false); } }}>
          <div
            className="modal page-info-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="letters-guide-title"
            onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); } }}
          >
            <div className="page-info-head">
              <h3 id="letters-guide-title" className="tool-section-title">
                <Palette size={20} aria-hidden="true" /> {t('letters_guide')}
              </h3>
              <button
                ref={closeRef}
                type="button"
                className="page-info-close"
                onClick={() => setOpen(false)}
                aria-label={t('close')}
                title={t('close')}
              >
                <X size={20} />
              </button>
            </div>
            <GuideContent />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
