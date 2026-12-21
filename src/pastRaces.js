// 過去大会の振り返りデータ
// 天候: Open-Meteo 過去気象アーカイブ（気象再解析データ）による ひたちなか市 石川運動ひろば付近 11時の推計値
//       https://open-meteo.com/en/docs/historical-weather-api  ※気象台の公式観測値ではない
// 10km男子完走者数: RUNNET 大会記録（高校の部〜70歳以上の合計）。出典は各 source
// team: わがチームの10km完走者の成績。2019・2020年は第73回出走表の出走履歴、2023〜2025年は慰労会ボードの写真、2026年は昨年アプリの結果入力から集計
export const PAST_RACES = [
  {
    year: '2026', team: { count: 32, avg: 66.2, best: 52, bestNames: ['村上 遼'] }, edition: 73, date: '2026-01-25',
    weather: { code: 0, temp: 3.7, min: -1.0, max: 4.8, windDir: 325, wind: 7.4, windMax: 7.4, rain: 0 },
    men10k: { finishers: 3003 }, total10k: null,
    source: 'https://result.one.runnet.jp/races/379515/race-top',
  },
  {
    year: '2025', team: { count: 26, avg: 66.1, best: 45, bestNames: ['山口 真輝'] }, edition: 72, date: '2025-01-26',
    weather: { code: 0, temp: 8.5, min: 0.6, max: 9.2, windDir: 332, wind: 6.5, windMax: 6.8, rain: 0 },
    men10k: { finishers: 2667 }, total10k: null,
    source: 'https://result.one.runnet.jp/races/363733/race-top',
  },
  {
    year: '2024', team: { count: 19, avg: 71.7, best: 45, bestNames: ['山口 真輝'], retired: 1 }, edition: 71, date: '2024-01-28',
    weather: { code: 0, temp: 8.7, min: -1.3, max: 10.2, windDir: 346, wind: 2.1, windMax: 4.9, rain: 0 },
    men10k: { finishers: 2617 }, total10k: null,
    source: 'https://result.one.runnet.jp/races/337853/race-top',
  },
  {
    year: '2023', team: { count: 16, avg: 68.1, best: 57, bestNames: ['辻 秀人'], retired: 1 }, edition: 70, date: '2023-01-29',
    weather: { code: 0, temp: 4.2, min: -2.2, max: 7.4, windDir: 215, wind: 1.9, windMax: 5.4, rain: 0 },
    men10k: { finishers: 2356 }, total10k: null,
    source: 'https://result.one.runnet.jp/races/307694/race-top',
  },
  {
    year: '2020', team: { count: 9, avg: 67.9, best: 62, bestNames: ['谷川 徳彦', '鈴木 康夫'] }, edition: 68, date: '2020-01-26',
    weather: { code: 3, temp: 7.5, min: 3.4, max: 9.2, windDir: 360, wind: 2.9, windMax: 3.9, rain: 0 },
    men10k: { finishers: 3747 }, total10k: null,
    source: 'https://result.one.runnet.jp/races/235595/race-top',
  },
  {
    year: '2019', team: { count: 9, avg: 66.2, best: 60, bestNames: ['岡本 慎一', '櫛部 晃博'] }, edition: 67, date: '2019-01-27',
    weather: { code: 3, temp: 5.1, min: -1.6, max: 6.0, windDir: 315, wind: 5.5, windMax: 8.1, rain: 0 },
    men10k: { finishers: 3938 }, total10k: null,
    source: 'https://result.one.runnet.jp/races/203093/race-top',
  },
];

// 代走：エントリー名義 → 実際に走った人（年ごと）
export const SUBSTITUTES = {
};
export const subOf = (name, year) => SUBSTITUTES[year]?.[name] || null;
// 代走：実際に走った人 → エントリー名義（記録を走った本人に付けている場合）
export const RAN_FOR = {
  '2019': { '浅原 亮': '小川 啓之' },
  '2026': { '浦 和義': '谷川 徳彦' },
};
export const ranForOf = (name, year) => RAN_FOR[year]?.[name] || null;
export const displayName = (name, year) => {
  const sub = SUBSTITUTES[year]?.[name];
  if (sub) return `${name}（代走 ${sub}）`;
  const forName = RAN_FOR[year]?.[name];
  return forName ? `${name}（${forName}の代走）` : name;
};

// アプリのデータ（今年の参加者＋過去の参加者）から、その年の「わがチーム」10km成績を集計
const isFullRunner = u => {
  const nums = Object.values(u.history || {}).filter(v => v !== '' && v != null).map(Number).filter(n => !isNaN(n));
  return nums.length > 0 && nums.every(n => n >= 150);
};
export function teamOfYear(users, year) {
  const finishers = [];
  const retired = [];
  users.forEach(u => {
    const v = u.history?.[year];
    const n = Number(v);
    if (v !== '' && v != null && !isNaN(n) && n < 150) finishers.push({ user: u, time: n });
    else if (v === 'リタイア' && !isFullRunner(u)) retired.push({ user: u });
  });
  if (finishers.length === 0) return null;
  finishers.sort((a, b) => a.time - b.time);
  const avg = Math.round((finishers.reduce((s, f) => s + f.time, 0) / finishers.length) * 10) / 10;
  const best = finishers[0].time;
  return {
    count: finishers.length, avg, best, retired: retired.length,
    bestNames: finishers.filter(f => f.time === best).map(f => f.user.name),
    finishers, retiredList: retired,
  };
}
