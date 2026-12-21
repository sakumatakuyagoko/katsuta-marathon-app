// 過去大会の振り返りデータ
// 天候: Open-Meteo 過去気象アーカイブ（気象再解析データ）による ひたちなか市 石川運動ひろば付近 11時の推計値
//       https://open-meteo.com/en/docs/historical-weather-api  ※気象台の公式観測値ではない
// 出走者数: 大会公式発表・RUNNET 等（出典は各 source に記載）
// team: わがチームの10km成績。2019〜2025年は大橋さん作成「勝田マラソンタイム履歴」、2026年は昨年アプリの結果入力から集計
export const PAST_RACES = [
  {
    year: '2026', team: { count: 32, avg: 66.2, best: 52, bestNames: ['村上 遼'] }, edition: 73, date: '2026-01-25',
    weather: { code: 0, temp: 3.7, min: -1.0, max: 4.8, windDir: 325, wind: 7.4, windMax: 7.4, rain: 0 },
    men10k: null, total10k: null, source: null,
  },
  {
    year: '2025', team: { count: 25, avg: 66.9, best: 52, bestNames: ['村上 遼'] }, edition: 72, date: '2025-01-26',
    weather: { code: 0, temp: 8.5, min: 0.6, max: 9.2, windDir: 332, wind: 6.5, windMax: 6.8, rain: 0 },
    men10k: null, total10k: null, source: null,
  },
  {
    year: '2024', team: { count: 16, avg: 72.5, best: 59, bestNames: ['大橋 嵩', '音頭 和弥'] }, edition: 71, date: '2024-01-28',
    weather: { code: 0, temp: 8.7, min: -1.3, max: 10.2, windDir: 346, wind: 2.1, windMax: 4.9, rain: 0 },
    men10k: null, total10k: null, source: null,
  },
  {
    year: '2023', team: { count: 15, avg: 68.9, best: 58, bestNames: ['大橋 嵩'] }, edition: 70, date: '2023-01-29',
    weather: { code: 0, temp: 4.2, min: -2.2, max: 7.4, windDir: 215, wind: 1.9, windMax: 5.4, rain: 0 },
    men10k: null, total10k: null, source: null,
  },
  {
    year: '2020', team: { count: 9, avg: 67.9, best: 62, bestNames: ['谷川 徳彦', '鈴木 康夫'] }, edition: 68, date: '2020-01-26',
    weather: { code: 3, temp: 7.5, min: 3.4, max: 9.2, windDir: 360, wind: 2.9, windMax: 3.9, rain: 0 },
    men10k: null, total10k: null, source: null,
  },
  {
    year: '2019', team: { count: 9, avg: 66.2, best: 60, bestNames: ['岡本 慎一', '櫛部 晃博'] }, edition: 67, date: '2019-01-27',
    weather: { code: 3, temp: 5.1, min: -1.6, max: 6.0, windDir: 315, wind: 5.5, windMax: 8.1, rain: 0 },
    men10k: null, total10k: { starters: 5633, finishers: 5625 },
    source: 'https://runnet.jp/topics/race/190129_2.html',
  },
];
