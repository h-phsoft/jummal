// =====================================================
// دراسة آية: ملخص سورتها، ثم ترتيبها في السورة وفي القرآن، الحرف الأول والأخير،
// الكلمات والحروف، الحروف المستخدمة وغير المستخدمة
// =====================================================
import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useApiData} from '../hooks/useApiData.js';
import {apiGet} from '../services/api.js';
import LoadingState from './stats/LoadingState.jsx';
import {InfoGrid, LettersByFrequency, LettersUsage} from './stats/StudyDetails.jsx';
import {AyahPicker, SurahPicker} from './pickers/QuranPickers.jsx';

export default function StudyVerse() {
  const {t} = useTranslation();
  const swar = useApiData('/api/swar');
  const [surahId, setSurahId] = useState('');
  const [ayahs, setAyahs] = useState([]);
  const [ayahNum, setAyahNum] = useState(0);
  const [result, setResult] = useState(null);

  if (swar.loading || swar.error) {
    return <LoadingState error={swar.error} />;
  }

  const chooseSurah = async (value) => {
    setSurahId(value);
    setAyahNum(0);
    setResult(null);
    setAyahs(value ? await apiGet(`/api/ayat?surah=${value}`) : []);
  };

  const chooseAyah = async (ayah) => {
    setAyahNum(ayah.ayatNum);
    setResult(await apiGet(`/api/analysis/characters/ayah/${ayah.ayatId}`));
  };

  return (
    <div className="tool-page">
      <div className="tool-card">
        <h2 className="tool-title">{t('menu_study_verse')}</h2>
        <p className="tool-subtitle" style={{marginBottom: '1rem'}}>{t('study_verse_desc')}</p>
        <div className="tool-row">
          <SurahPicker swar={swar.data} value={surahId} onChange={chooseSurah} style={{flex: 1, minWidth: 200}} />
          <AyahPicker ayahs={ayahs} value={ayahNum} onChange={chooseAyah} style={{flex: 2, minWidth: 240}} />
        </div>
      </div>

      {result && (
        <>
          <div className="tool-card">
            <h3 className="tool-section-title">{t('surah_title', {name: result.surah.surahName})}</h3>
            <InfoGrid items={[
              {label: t('col_surah_no'), value: result.surah.surahId, isNumber: true},
              {label: t('revelation_order'), value: result.surah.revelationOrder, isNumber: true},
              {label: t('surah_type'), value: result.surah.surahType},
              {label: t('first_letter'), value: result.surah.firstLetter},
              {label: t('last_letter'), value: result.surah.lastLetter},
              {label: t('st_verses'), value: result.surah.totalAyahs, isNumber: true},
              {label: t('st_letters'), value: result.surah.letters, isNumber: true}
            ]} />
          </div>

          <div className="tool-card">
            <p style={{fontSize: '1.5rem', lineHeight: 2.2, textAlign: 'center', marginBottom: '0.5rem'}}>{result.textN}</p>
            <p className="tool-hint" style={{textAlign: 'center', marginBottom: '1rem'}}>{result.text28}</p>
            <InfoGrid items={[
              {label: t('ayah_in_surah'), value: result.ayahNum, isNumber: true},
              {label: t('ayah_in_quran'), value: result.quranOrder, isNumber: true},
              {label: t('first_letter'), value: result.firstLetter},
              {label: t('last_letter'), value: result.lastLetter},
              {label: t('st_words'), value: result.words, isNumber: true},
              {label: t('st_letters'), value: result.letters, isNumber: true}
            ]} />
            <LettersUsage profile={result} />
          </div>
          <LettersByFrequency profile={result} />
        </>
      )}
    </div>
  );
}
