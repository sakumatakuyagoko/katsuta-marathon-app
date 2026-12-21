import React from 'react';
import { PAST_RACES } from './pastRaces';
import { weatherOf, dirOf } from './weatherUtil';

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
const fmtDate = d => {
  const [y, m, day] = d.split('-').map(Number);
  return `${y}.${m}.${day}（${WEEK[new Date(y, m - 1, day).getDay()]}）`;
};

export default function PastRaces({ onBack }) {
  const coldest = Math.min(...PAST_RACES.map(r => r.weather.temp));
  const windiest = Math.max(...PAST_RACES.map(r => r.weather.wind));
  const fastestAvg = Math.min(...PAST_RACES.map(r => r.team.avg));

  return (
    <div className="min-h-screen bg-[#001026] text-white p-3 md:p-6 font-sans">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-black italic">過去の大会を<span className="text-[#0090DA]">ふりかえる</span></h2>
            <p className="text-xs text-gray-400 font-bold tracking-widest">RACE ARCHIVE</p>
          </div>
          <button onClick={onBack} className="bg-[#0090DA] hover:bg-[#34B6F3] text-white px-4 py-2 rounded-full text-sm font-bold">BACK</button>
        </div>

        <div className="space-y-3">
          {PAST_RACES.map((r) => {
            const w = r.weather;
            const { icon, label } = weatherOf(w.code);
            const s = r.team;
            return (
              <div key={r.year} className="bg-[#0B1E38] border border-white/10 rounded-2xl p-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-lg font-black">第{r.edition}回 <span className="font-mono text-base text-gray-300">{fmtDate(r.date)}</span></p>
                  <div className="flex gap-1">
                    {w.temp === coldest && <span className="text-[10px] font-bold text-sky-200 border border-sky-300/50 rounded px-1">🥶 最も寒い</span>}
                    {w.wind === windiest && <span className="text-[10px] font-bold text-gray-200 border border-gray-300/50 rounded px-1">💨 最も強風</span>}
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-3 flex-wrap text-sm">
                  <span className="font-bold"><span className="text-xl mr-1">{icon}</span>{label}</span>
                  <span className="font-mono font-bold">{w.temp.toFixed(1)}℃</span>
                  <span className="text-xs text-gray-400 font-mono">({Math.round(w.min)}〜{Math.round(w.max)}℃)</span>
                  <span className="font-bold flex items-center gap-1">
                    <span className="inline-block" style={{ transform: `rotate(${w.windDir + 180}deg)` }}>↑</span>
                    {dirOf(w.windDir)}の風 <span className="font-mono">{w.wind.toFixed(1)}m/s</span>
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-black/20 rounded-lg p-2">
                    <p className="text-gray-400 mb-1">10km 男子</p>
                    {r.men10k ? (
                      <p className="font-bold">
                        {r.men10k.starters != null && <>出走 <span className="font-mono text-sm">{r.men10k.starters.toLocaleString()}</span>名 </>}
                        {r.men10k.finishers != null && <>完走 <span className="font-mono text-sm">{r.men10k.finishers.toLocaleString()}</span>名</>}
                        {r.men10k.starters == null && r.men10k.finishers == null && r.men10k.entrants != null && <>申込 <span className="font-mono text-sm">{r.men10k.entrants.toLocaleString()}</span>名</>}
                      </p>
                    ) : r.total10k ? (
                      <p className="font-bold">
                        <span className="text-gray-400 font-normal">（男女計）</span>
                        出走 <span className="font-mono text-sm">{r.total10k.starters.toLocaleString()}</span>名
                      </p>
                    ) : <p className="text-gray-500">—</p>}
                    {r.source && <a href={r.source} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#34B6F3] underline">RUNNET記録</a>}
                  </div>
                  <div className="bg-black/20 rounded-lg p-2">
                    <p className="text-gray-400 mb-1">わがチーム（10km）</p>
                    {s ? (
                      <p className="font-bold leading-relaxed">
                        完走{s.count}名{s.retired ? <span className="text-gray-400 font-normal">（ﾘﾀｲｱ{s.retired}）</span> : null} ・ 平均 <span className={`font-mono text-sm ${s.avg === fastestAvg ? 'text-yellow-300' : ''}`}>{s.avg}</span>分
                        <span className="block text-gray-300 font-normal">最速 <span className="font-mono font-bold text-white">{s.best}</span>分 {s.bestNames.join('・')}</span>
                      </p>
                    ) : <p className="text-gray-500">—</p>}
                  </div>
                </div>
              </div>
            );
          })}

          <div className="bg-[#0B1E38]/60 border border-white/10 rounded-2xl p-4 text-center text-sm text-gray-400">
            2021年・2022年は新型コロナの影響で中止
          </div>
        </div>

        <p className="text-[10px] text-gray-500 mt-4 leading-relaxed">
          ※天候は気象再解析データ（Open-Meteo）による会場付近・11時頃の推計値で、気象台の公式観測値ではありません。<br />
          ※10km男子は完走者数（RUNNET大会記録、高校の部を含む）。
          <br />※わがチームの成績は10km完走者で集計（2023〜2025年は慰労会ボード、2026年は昨年アプリ、2019・2020年は第73回出走表の出走履歴より。2019・2020年は当時の全員分ではない可能性があります）。
        </p>
      </div>
    </div>
  );
}
