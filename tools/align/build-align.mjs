// =====================================================
// خريطة مقابلة الكلمات بين النص الإملائي والنص العثماني لكل آية
// لكل كلمة في ayatRead (r) وفي ayatSearch (s): رقم الكلمة المقابلة لها في ayat28Text
// (وهو رقمها نفسه في ayatNText و ayatOText، فللنصوص العثمانية الثلاثة عدد الكلمات نفسه)
// تستعملها «تطابق الكلمات» لتظليل كلمة وُجدت في النص الإملائي داخل الآية المعروضة بالرسم العثماني
//
// التشغيل: node tools/align/build-align.mjs
// الناتج:  data/qalign-data.js  و  tools/align/report.json
// =====================================================
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseDataFile, DATA_FILES} from '../../packages/core/src/data-file.js';
import {alignVerse} from '../shared/verse-align.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const ayat = parseDataFile(fs.readFileSync(path.join(root, 'data', DATA_FILES.ayat), 'utf8'));
const split = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);

const stats = {verses: ayat.length, read: {tokens: 0, unmapped: 0, rough: 0}, search: {tokens: 0, unmapped: 0, rough: 0}};
const rough = [];

// لكل كلمة في النص الآخر: رقم الكلمة العثمانية المقابلة، أو -1
function mapTokens(ours, other, kind, verse) {
  const map = new Array(other.length).fill(-1);
  alignVerse(ours, other).forEach((a, i) => {
    if (!a) {
      return;
    }
    // كلمتان عثمانيتان = كلمة إملائية (و هو = وهو): تقابل الكلمة الثانية (الأصل لا الواو)
    if (a.move === '21' && a.first) {
      return;
    }
    for (const j of a.js) {
      map[j] = i;
    }
    if (a.cost > 0.34) {
      stats[kind].rough++;
      if (rough.length < 200) {
        rough.push(`${kind} ${verse.swarId}:${verse.ayatNum} ${ours[i]} ~ ${a.js.map(j => other[j]).join(' ')}`);
      }
    }
  });
  stats[kind].tokens += other.length;
  stats[kind].unmapped += map.filter(x => x < 0).length;
  return map;
}

const rows = ayat.map(verse => {
  const ours = split(verse.ayat28Text);
  return {
    id: verse.ayatId,
    r: mapTokens(ours, split(verse.ayatRead), 'read', verse),
    s: mapTokens(ours, split(verse.ayatSearch), 'search', verse)
  };
});

// لا قوس مربع في التعليقات: parseDataFile يبدأ من أول قوس في الملف
const header = [
  '// مقابلة كلمات النص الإملائي بكلمات النص العثماني لكل آية (ayatId):',
  '// الحقل r لكلمات ayatRead والحقل s لكلمات ayatSearch: لكل كلمة رقم الكلمة المقابلة في ayat28Text (أو -1)',
  '// يولّده tools/align/build-align.mjs، فلا يُعدَّل يدوياً',
  ''
].join('\r\n');
const body = rows.map(r => `  ${JSON.stringify(r)}`).join(',\r\n');
fs.writeFileSync(path.join(root, 'data', 'qalign-data.js'), `${header}const qAlignData = [\r\n${body}\r\n];\r\n`);
fs.writeFileSync(path.join(here, 'report.json'), JSON.stringify({stats: stats, roughSamples: rough}, null, 2) + '\n');
console.log(JSON.stringify(stats, null, 2));
