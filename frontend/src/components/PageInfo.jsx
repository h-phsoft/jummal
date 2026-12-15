import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { Info, X } from 'lucide-react';

// كل مسار في مساحة العمل: مفتاح عنوانه ومفتاح شرحه في ملفات اللغة
const PAGES = {
  'surahs': { title: 'menu_stats_chapters', info: 'info_dashboard' },
  'study-chapter': { title: 'menu_study_chapter', info: 'info_study_chapter' },
  'study-verse': { title: 'menu_study_verse', info: 'info_study_verse' },
  'study-char': { title: 'menu_study_char', info: 'info_study_char' },
  'study-range': { title: 'menu_study_range', info: 'info_study_range' },
  'compare-ranges': { title: 'menu_compare_ranges', info: 'info_compare_ranges' },
  'math-lab': { title: 'menu_math_lab', info: 'info_math_lab' },
  'symmetric-chapters': { title: 'menu_symmetric_chapters', info: 'info_symmetric_chapters' },
  'symmetric-verses': { title: 'menu_symmetric_verses', info: 'info_symmetric_verses' },
  'symmetric-words': { title: 'menu_symmetric_words', info: 'info_symmetric_words' },
  'study-root': { title: 'menu_study_root', info: 'info_study_root' },
  'opposite-words': { title: 'menu_opposite_words', info: 'info_opposite_words' },
  'distribution': { title: 'menu_distribution', info: 'info_distribution' },
  'letter-heatmap': { title: 'menu_letter_heatmap', info: 'info_letter_heatmap' },
  'chance-test': { title: 'menu_chance_test', info: 'info_chance_test' },
  'methodology': { title: 'menu_methodology', info: 'info_methodology' },
  'unified': { title: 'tool_unified', info: 'info_unified' },
  'jummal': { title: 'tool_jummal', info: 'info_jummal' },
  'tables': { title: 'tool_tables', info: 'info_tables' },
  'wefq': { title: 'tool_wefq', info: 'info_wefq' },
  'number-search': { title: 'tool_number_search', info: 'info_number_search' },
  'number-study': { title: 'tool_number_study', info: 'info_number_study' },
  'quran-chars': { title: 'menu_quran_letters', info: 'info_quran_letters' },
  'chapter-verses': { title: 'menu_stats_chapter_verses', info: 'info_chapter_verses' }
};

function pageKey(pathname) {
  return pathname.replace(/^\/workspace\/?/, '').replace(/\/+$/, '').split('/')[0];
}

// زر معلومات أعلى كل واجهة، يفتح نافذة فيها شرح الواجهة
export default function PageInfo() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const closeRef = useRef(null);
  const page = PAGES[pageKey(pathname)];

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (open && closeRef.current) {
      closeRef.current.focus();
    }
  }, [open]);

  if (!page) {
    return null;
  }

  return (
    <>
      <div className="page-info-bar">
        <button
          type="button"
          className="page-info-btn"
          onClick={() => setOpen(true)}
          aria-label={t('page_info')}
          title={t('page_info')}
        >
          <Info size={20} />
        </button>
      </div>

      {open && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) { setOpen(false); } }}>
          <div
            className="modal page-info-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="page-info-title"
            onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); } }}
          >
            <div className="page-info-head">
              <h3 id="page-info-title" className="tool-section-title">
                <Info size={20} aria-hidden="true" /> {t(page.title)}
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
            <div className="page-info-body">
              {t(page.info).split('\n').map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
