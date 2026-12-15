// =====================================================
// المصادر والمنهج (المقترح 44): مصدر كل نص، وقاعدة العدّ، وقواعد الحروف 28، ومصدر الجذور،
// والبيانات الناقصة، ولماذا تختلف الأرقام، وكيف يُذكر المصدر. المجاميع محسوبة حية من البيانات
// =====================================================
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useApiData } from '../hooks/useApiData.js';
import { InfoGrid } from './stats/StudyDetails.jsx';

export default function Methodology() {
  const { t } = useTranslation();
  const { data } = useApiData('/api/stats/chapters');
  const sections = t('method_sections', { returnObjects: true });
  const texts = t('method_texts', { returnObjects: true });

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_methodology')}</h2>
        <p className="tool-subtitle" style={{ marginBottom: '1rem' }}>{t('method_intro')}</p>
        {data && (
          <InfoGrid items={[
            { label: t('dash_surahs'), value: data.rows.length, isNumber: true },
            { label: t('dash_verses'), value: data.totals.Vs, isNumber: true },
            { label: t('dash_words'), value: data.totals.Ws, isNumber: true },
            { label: t('dash_letters'), value: data.totals.Cs, isNumber: true }
          ]} />
        )}
        <p className="tool-hint" style={{ marginTop: '0.5rem' }}>{t('method_totals_note')}</p>
      </div>

      <div className="tool-card">
        <h3 className="tool-section-title">{t('method_texts_title')}</h3>
        <div className="table-wrap">
          <table className="data-table method-table">
            <thead><tr><th>{t('method_col_text')}</th><th>{t('method_col_field')}</th><th>{t('method_col_use')}</th></tr></thead>
            <tbody>
              {texts.map(row => (
                <tr key={row.field}><td>{row.name}</td><td dir="ltr"><code>{row.field}</code></td><td className="text-cell">{row.use}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {sections.map(sec => (
        <div key={sec.title} className={`tool-card method-section ${sec.key === 'rule' ? 'method-rule' : ''}`}>
          <h3 className="tool-section-title">{sec.title}</h3>
          <ul className="method-list">
            {sec.items.map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}
