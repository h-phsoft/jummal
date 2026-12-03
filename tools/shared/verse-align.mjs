// =====================================================
// مقابلة كلمات آية بين نصين: العثماني (ayat28Text) والإملائي (ayatRead أو ayatSearch)
// تستعملها أدوات توليد البيانات فقط (الجذور، وخريطة المقابلة)، لا الواجهة
//
// النصان لا يتقابلان كلمة بكلمة: الإملائي يفصل «يا» النداء (يايها = يا أيها، يبني = يا بني)
// ويلصق الواو أحياناً (و هو = وهو، و اياك = واياك)، ويختلف الرسم (السموت = السماوات).
// فتُقابل الكلمات ببرمجة ديناميكية على هيكل الكلمة دون الألف والهمزات.
// =====================================================

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

// هيكل الكلمة: دون تشكيل ولا ألف، والهمزة بصورها تُحذف، وة/ى بصورة واحدة
export function alignSkeleton(s) {
  return String(s)
    .replace(MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ء/g, '')
    .replace(/ا/g, '');
}

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({length: m + 1}, (_, i) => [i]);
  for (let j = 1; j <= n; j++) {
    dp[0][j] = j;
  }
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[m][n];
}

// تكلفة مقابلة كلمتين: المسافة بين هيكليهما نسبةً إلى طولهما (0 = متطابقتان)
export function alignCost(a, b) {
  const x = alignSkeleton(a);
  const y = alignSkeleton(b);
  if (x === y) {
    return 0;
  }
  return editDistance(x, y) / Math.max(x.length, y.length, 1);
}

// لكل كلمة عثمانية: {move, js, cost} أو null إن لم يكن لها مقابل
//   move '11': كلمة بكلمة، js = [j]
//   move '12': كلمة عثمانية = كلمتان إملائيتان، js = [j, j + 1]
//   move '21': كلمتان عثمانيتان = كلمة إملائية، لكلتيهما js = [j] (first: true للأولى)
export function alignVerse(ours, other) {
  const m = ours.length;
  const n = other.length;
  const INF = 1e9;
  const dp = Array.from({length: m + 1}, () => new Array(n + 1).fill(INF));
  const back = Array.from({length: m + 1}, () => new Array(n + 1).fill(null));
  dp[0][0] = 0;
  for (let i = 0; i <= m; i++) {
    for (let j = 0; j <= n; j++) {
      const c = dp[i][j];
      if (c === INF) {
        continue;
      }
      const step = (ni, nj, extra, move) => {
        if (ni <= m && nj <= n && c + extra < dp[ni][nj]) {
          dp[ni][nj] = c + extra;
          back[ni][nj] = move;
        }
      };
      if (i < m && j < n) {
        step(i + 1, j + 1, alignCost(ours[i], other[j]), '11');
      }
      if (i < m && j + 1 < n) {
        step(i + 1, j + 2, alignCost(ours[i], other[j] + other[j + 1]) + 0.05, '12');
      }
      if (i + 1 < m && j < n) {
        step(i + 2, j + 1, alignCost(ours[i] + ours[i + 1], other[j]) + 0.05, '21');
      }
      if (i < m) {
        step(i + 1, j, 1, '10');
      }
      if (j < n) {
        step(i, j + 1, 1, '01');
      }
    }
  }
  const result = new Array(m).fill(null);
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    const move = back[i][j];
    if (move === '11') {
      result[i - 1] = {move: '11', js: [j - 1], cost: alignCost(ours[i - 1], other[j - 1])};
      i--;
      j--;
    } else if (move === '12') {
      result[i - 1] = {move: '12', js: [j - 2, j - 1], cost: 0};
      i--;
      j -= 2;
    } else if (move === '21') {
      result[i - 1] = {move: '21', js: [j - 1], cost: 0, first: false};
      result[i - 2] = {move: '21', js: [j - 1], cost: 0, first: true};
      i -= 2;
      j--;
    } else if (move === '10') {
      i--;
    } else {
      j--;
    }
  }
  return result;
}
