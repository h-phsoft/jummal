// =====================================================
// حروف القرآن: ثلاث صفحات مدموجة في تبويبات، بهذا الترتيب:
// حساب الحروف (LetterStats)، الرسوم البيانية (QuranCharsChart)، حساب الحروف في السور (CharsPerChapter)
// التبويب في الرابط (?tab=)، والروابط القديمة للصفحتين المدموجتين تُحوَّل إلى تبويبهما
// =====================================================
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { BarChart2, Hash, Table2 } from 'lucide-react';
import LetterStats from './LetterStats.jsx';
import QuranCharsChart from './QuranCharsChart.jsx';
import CharsPerChapter from './CharsPerChapter.jsx';

export const LETTER_TABS = [
  { key: 'count', label: 'letters_tab_count', icon: Hash, Component: LetterStats },
  { key: 'charts', label: 'letters_tab_charts', icon: BarChart2, Component: QuranCharsChart },
  { key: 'surahs', label: 'letters_tab_surahs', icon: Table2, Component: CharsPerChapter }
];

export default function QuranLetters() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const active = LETTER_TABS.find(x => x.key === params.get('tab')) || LETTER_TABS[0];
  const Active = active.Component;

  return (
    <div className="tool-page">
      <div className="tool-card letters-tabs-card">
        <h2 className="tool-title">{t('menu_quran_letters')}</h2>
        <div className="page-tabs" role="tablist" aria-label={t('menu_quran_letters')}>
          {LETTER_TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`letters-tab-${key}`}
              aria-selected={active.key === key}
              aria-controls="letters-tab-panel"
              className={`page-tab ${active.key === key ? 'is-active' : ''}`}
              onClick={() => setParams(key === LETTER_TABS[0].key ? {} : { tab: key }, { replace: true })}
            >
              <Icon size={16} /> {t(label)}
            </button>
          ))}
        </div>
      </div>
      <div id="letters-tab-panel" role="tabpanel" aria-labelledby={`letters-tab-${active.key}`}>
        <Active embedded />
      </div>
    </div>
  );
}
