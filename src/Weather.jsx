import React, { useEffect, useState } from 'react';

// 大会当日の天気予報（Open-Meteo：無料・APIキー不要）
// 予報は約16日先までしか出ないので、それより前は「○/○頃から表示」と案内する。
// 動作確認用: URL に ?wxdate=2026-12-28 を付けると、その日の予報で表示できる。
const LAT = 36.40, LON = 140.53; // ひたちなか市 石川運動ひろば付近
const HOUR = '11:00';            // スタート前後の時間帯

const WMO = [
  [[0], '☀️', '快晴'], [[1], '🌤️', '晴れ'], [[2], '⛅', '晴れ時々曇り'], [[3], '☁️', '曇り'],
  [[45, 48], '🌫️', '霧'], [[51, 53, 55, 56, 57], '🌦️', '霧雨'], [[61, 63, 65, 66, 67], '🌧️', '雨'],
  [[71, 73, 75, 77], '🌨️', '雪'], [[80, 81, 82], '🌦️', 'にわか雨'], [[85, 86], '🌨️', 'にわか雪'],
  [[95, 96, 99], '⛈️', '雷雨'],
];
const DIRS = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'];

const weatherOf = code => WMO.find(([codes]) => codes.includes(code)) || [[], '🌡️', '—'];
const dirOf = deg => DIRS[Math.round(deg / 22.5) % 16];

export default function Weather({ raceDate }) {
  const override = new URLSearchParams(window.location.search).get('wxdate');
  const date = override || raceDate;
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    const url = 'https://api.open-meteo.com/v1/forecast'
      + `?latitude=${LAT}&longitude=${LON}&timezone=Asia%2FTokyo&wind_speed_unit=ms`
      + '&hourly=weather_code,temperature_2m,wind_speed_10m,wind_direction_10m,precipitation_probability'
      + '&daily=temperature_2m_max,temperature_2m_min'
      + `&start_date=${date}&end_date=${date}`;
    fetch(url)
      .then(r => r.json())
      .then(d => {
        if (d.error) { setState({ status: 'notyet' }); return; }
        const i = d.hourly.time.indexOf(`${date}T${HOUR}`);
        if (i < 0) { setState({ status: 'notyet' }); return; }
        setState({
          status: 'ok',
          code: d.hourly.weather_code[i],
          temp: d.hourly.temperature_2m[i],
          wind: d.hourly.wind_speed_10m[i],
          dir: d.hourly.wind_direction_10m[i],
          pop: d.hourly.precipitation_probability?.[i],
          max: d.daily.temperature_2m_max[0],
          min: d.daily.temperature_2m_min[0],
        });
      })
      .catch(() => setState({ status: 'error' }));
  }, [date]);

  const [m, dd] = date.slice(5).split('-').map(Number);
  // 予報が出始める目安（16日前）
  const from = new Date(new Date(`${date}T00:00:00+09:00`).getTime() - 16 * 86400000);
  const fromLabel = `${from.getMonth() + 1}/${from.getDate()}`;

  if (state.status === 'loading' || state.status === 'error') return null;

  return (
    <div className="mx-4 mt-4 bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-xs text-gray-300">
      {state.status === 'notyet' ? (
        <p>🌤️ {m}/{dd} 勝田の天気予報は <span className="text-white font-bold">{fromLabel}頃</span> から表示されます</p>
      ) : (() => {
        const [, icon, label] = weatherOf(state.code);
        return (
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <span className="text-gray-400">{m}/{dd} 勝田 {HOUR}頃</span>
            <span className="text-white font-bold text-sm"><span className="text-lg mr-1">{icon}</span>{label}</span>
            <span className="text-white font-bold font-mono text-sm">{Math.round(state.temp)}℃</span>
            <span className="text-gray-400 font-mono">({Math.round(state.min)}〜{Math.round(state.max)}℃)</span>
            <span className="text-white font-bold flex items-center gap-1">
              {/* 矢印は風が吹いていく向き */}
              <span className="inline-block" style={{ transform: `rotate(${state.dir + 180}deg)` }}>↑</span>
              {dirOf(state.dir)}の風 <span className="font-mono">{state.wind.toFixed(1)}m/s</span>
            </span>
            {state.pop != null && <span className="text-gray-400">☔ {state.pop}%</span>}
          </div>
        );
      })()}
    </div>
  );
}
