import React, { useState } from 'react';
import { PAST_RACES, teamOfYear, displayName, subOf, ranForOf } from './pastRaces';
import { weatherOf, dirOf } from './weatherUtil';

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
const fmtDate = d => {
  const [y, m, day] = d.split('-').map(Number);
  return `${y}.${m}.${day}（${WEEK[new Date(y, m - 1, day).getDay()]}）`;
};

export default function PastRaces({ users = [], onBack, onSelect }) {
  const [openYear, setOpenYear] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'k' | 'm'
  const pass = u => filter === 'all' || u.category === filter;
  const teams = Object.fromEntries(PAST_RACES.map(r => [r.year, (users.length && teamOfYear(users, r.year)) || r.team]));
  const coldest = Math.min(...PAST_RACES.map(r => r.weather.temp));
  const windiest = Math.max(...PAST_RACES.map(r => r.weather.wind));
  const fastestAvg = Math.min(...PAST_RACES.map(r => teams[r.year].avg));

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
            const s = teams[r.year];
            const open = openYear === r.year && s.finishers;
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

                <div className="mt-3 grid grid-cols-5 gap-2">
                  <div className="col-span-2 bg-black/20 rounded-lg p-2 text-[11px]">
                    <p className="text-gray-400 mb-1">10km 男子</p>
                    {r.men10k?.finishers != null ? (
                      <p className="font-bold">完走 <span className="font-mono text-sm">{r.men10k.finishers.toLocaleString()}</span>名</p>
                    ) : <p className="text-gray-500">—</p>}
                    {r.source && <a href={r.source} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#34B6F3] underline">RUNNET記録</a>}
                  </div>
                  <button
                    onClick={() => s.finishers && setOpenYear(open ? null : r.year)}
                    className={`col-span-3 text-left rounded-lg p-2.5 border transition-colors ${open ? 'bg-[#0090DA]/20 border-[#0090DA]' : 'bg-[#0090DA]/10 border-[#0090DA]/40 hover:bg-[#0090DA]/20'}`}
                  >
                    <p className="text-xs text-[#34B6F3] font-bold mb-1 flex justify-between">
                      <span>わがチーム（10km）</span>
                      {s.finishers && <span>{open ? '▲ 閉じる' : '▼ 一覧'}</span>}
                    </p>
                    <p className="font-black text-base leading-snug">
                      完走 <span className="font-mono text-xl">{s.count}</span>名
                      {s.retired ? <span className="text-xs text-gray-400 font-normal">（ﾘﾀｲｱ{s.retired}）</span> : null}
                    </p>
                    <p className="font-black text-base leading-snug">
                      平均 <span className={`font-mono text-xl ${s.avg === fastestAvg ? 'text-yellow-300' : ''}`}>{s.avg}</span>分
                    </p>
                    <p className="text-sm text-gray-200 mt-1 leading-snug">
                      🏅 最速 <span className="font-mono font-black text-white text-lg">{s.best}</span>分 <span className="font-bold">{s.bestNames.map(n => displayName(n, r.year)).join('・')}</span>
                    </p>
                  </button>
                </div>

                {open && (() => {
                  const list = s.finishers.filter(f => pass(f.user));
                  const dnf = s.retiredList.filter(f => pass(f.user));
                  const avg = list.length ? Math.round((list.reduce((a, f) => a + f.time, 0) / list.length) * 10) / 10 : null;
                  return (
                  <div className="mt-3 bg-black/30 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-1 p-2 bg-black/30">
                      {[['all', 'すべて'], ['k', 'コマツ'], ['m', '協力企業']].map(([key, label]) => (
                        <button
                          key={key}
                          onClick={() => setFilter(key)}
                          className={`flex-1 py-1.5 rounded-lg text-sm font-bold border ${filter === key
                            ? (key === 'k' ? 'bg-[#0090DA] border-[#0090DA] text-white' : key === 'm' ? 'bg-[#00D060] border-[#00D060] text-[#002010]' : 'bg-white text-[#001026] border-white')
                            : 'border-white/20 text-gray-300'}`}
                        >{label}</button>
                      ))}
                    </div>
                    {filter !== 'all' && (
                      <p className="px-3 py-1.5 text-xs text-gray-400">完走 {list.length}名{dnf.length ? `（ﾘﾀｲｱ${dnf.length}）` : ''}{avg != null && ` ・ 平均 ${avg}分`}</p>
                    )}
                  <ol className="divide-y divide-white/5">
                    {list.length === 0 && dnf.length === 0 && <li className="px-3 py-3 text-sm text-gray-500 text-center">該当者なし</li>}
                    {list.map((f) => {
                      const rank = list.findIndex(g => g.time === f.time) + 1;
                      return (
                        <li key={f.user.id}>
                          <button onClick={() => onSelect?.(f.user)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-white/5">
                            <span className={`w-7 text-right font-mono font-black ${rank <= 3 ? 'text-yellow-300' : 'text-gray-500'}`}>{rank}</span>
                            <span className={`w-1 self-stretch rounded ${f.user.category === 'k' ? 'bg-[#0090DA]' : 'bg-[#00D060]'}`}></span>
                            <span className="flex-1 font-black text-lg leading-tight">{f.user.name}{subOf(f.user.name, r.year) && <span className="inline-block text-sm font-bold text-gray-300 whitespace-nowrap">（代走 {subOf(f.user.name, r.year)}）</span>}{ranForOf(f.user.name, r.year) && <span className="inline-block text-sm font-bold text-gray-300 whitespace-nowrap">（{ranForOf(f.user.name, r.year)}の代走）</span>}</span>
                            <span className="font-mono font-black text-lg">{f.time}<span className="text-xs text-gray-400 ml-0.5">分</span></span>
                          </button>
                        </li>
                      );
                    })}
                    {dnf.map(f => (
                      <li key={f.user.id}>
                        <button onClick={() => onSelect?.(f.user)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-white/5">
                          <span className="w-7 text-right font-mono text-gray-500">-</span>
                          <span className={`w-1 self-stretch rounded ${f.user.category === 'k' ? 'bg-[#0090DA]' : 'bg-[#00D060]'}`}></span>
                          <span className="flex-1 font-black text-lg leading-tight text-gray-300">{f.user.name}{subOf(f.user.name, r.year) && <span className="inline-block text-sm font-bold text-gray-300 whitespace-nowrap">（代走 {subOf(f.user.name, r.year)}）</span>}{ranForOf(f.user.name, r.year) && <span className="inline-block text-sm font-bold text-gray-300 whitespace-nowrap">（{ranForOf(f.user.name, r.year)}の代走）</span>}</span>
                          <span className="font-mono text-sm text-gray-400">DNF</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  </div>
                  );
                })()}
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
          <br />※わがチームは10km完走者で集計（アプリに登録された今年・過去の参加者の記録より。2019・2020年は当時の全員分ではない可能性があります）。わがチームの枠をタップすると成績順の一覧が開きます。
        </p>
      </div>
    </div>
  );
}
