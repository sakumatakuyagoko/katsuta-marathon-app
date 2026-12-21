import React, { useState } from 'react';

// 過去タイムの推移グラフ（下ほど速い）。目標を入れると今年の位置に点線で表示。
// years: 過去の年 ['2019', ...]、history: { '2019': 67, ... }、full: フル出走か
export default function HistoryChart({ years, history, full, average, target, year, color }) {
  const [active, setActive] = useState(null);

  const inClass = n => !isNaN(n) && (full ? n >= 150 : n < 150);
  const slots = [...years, String(year)];
  const pts = years
    .map((y, i) => ({ i, y, v: parseFloat(history?.[y]) }))
    .filter(p => inClass(p.v));
  const t = parseFloat(target);
  const tgt = inClass(t) ? { i: slots.length - 1, y: String(year), v: t, target: true } : null;
  const all = tgt ? [...pts, tgt] : pts;
  if (all.length < 2) return null;

  const W = 300, H = 150, L = 34, R = 12, T = 14, B = 24;
  const vals = all.map(p => p.v).concat(average ? [average] : []);
  const step = full ? 30 : 5;
  let lo = Math.floor((Math.min(...vals) - 1) / step) * step;
  let hi = Math.ceil((Math.max(...vals) + 1) / step) * step;
  if (hi - lo < step * 2) hi = lo + step * 2;
  const x = i => L + (i * (W - L - R)) / (slots.length - 1);
  const y = v => T + ((hi - v) * (H - T - B)) / (hi - lo); // 小さい（速い）ほど下
  const ticks = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  const fmt = v => (full ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}` : v);

  const path = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join(' ');
  const last = pts[pts.length - 1];
  const sel = active != null ? all[active] : null;

  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img"
        aria-label={`タイム推移: ${pts.map(p => `${p.y}年 ${p.v}分`).join('、')}${tgt ? `、${year}年目標 ${tgt.v}分` : ''}`}
        onClick={() => setActive(null)}>
        {ticks.map(v => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#ffffff" strokeOpacity="0.08" />
            <text x={L - 6} y={y(v)} dy="0.35em" textAnchor="end" fontSize="10" fill="#8B9BB4" fontFamily="monospace">{fmt(v)}</text>
          </g>
        ))}
        {slots.map((s, i) => (
          <text key={s} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10"
            fill={i === slots.length - 1 ? '#FACC15' : '#8B9BB4'} fontFamily="monospace">'{s.slice(2)}</text>
        ))}
        {average && (
          <line x1={L} x2={W - R} y1={y(average)} y2={y(average)} stroke="#8B9BB4" strokeWidth="1" strokeDasharray="3 3" />
        )}
        {pts.length > 1 && <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
        {tgt && last && (
          <line x1={x(last.i)} y1={y(last.v)} x2={x(tgt.i)} y2={y(tgt.v)} stroke="#FACC15" strokeWidth="2" strokeDasharray="4 4" />
        )}
        {all.map((p, k) => (
          <g key={p.y} onClick={(e) => { e.stopPropagation(); setActive(active === k ? null : k); }} style={{ cursor: 'pointer' }}>
            <circle cx={x(p.i)} cy={y(p.v)} r="14" fill="transparent" />
            {p.target
              ? <rect x={x(p.i) - 5} y={y(p.v) - 5} width="10" height="10" transform={`rotate(45 ${x(p.i)} ${y(p.v)})`} fill="#FACC15" stroke="#0B1E38" strokeWidth="2" />
              : <circle cx={x(p.i)} cy={y(p.v)} r="5" fill={color} stroke="#0B1E38" strokeWidth="2" />}
          </g>
        ))}
        {sel && (() => {
          const label = `${sel.target ? '目標 ' : `${sel.y}年 `}${fmt(sel.v)}${full ? '' : '分'}`;
          const w = label.length * 7 + 14;
          const bx = Math.min(Math.max(x(sel.i) - w / 2, 2), W - w - 2);
          const by = y(sel.v) - 34 < 0 ? y(sel.v) + 12 : y(sel.v) - 34;
          return (
            <g pointerEvents="none">
              <rect x={bx} y={by} width={w} height="22" rx="6" fill="#000000" fillOpacity="0.85" stroke="#ffffff" strokeOpacity="0.2" />
              <text x={bx + w / 2} y={by + 11} dy="0.35em" textAnchor="middle" fontSize="12" fontWeight="700" fill="#ffffff">{label}</text>
            </g>
          );
        })()}
      </svg>
      <div className="flex justify-center gap-4 text-[11px] text-gray-400 mt-1">
        <span className="flex items-center gap-1"><span className="inline-block w-4 h-0.5" style={{ background: color }}></span>記録</span>
        {average && <span className="flex items-center gap-1"><span className="inline-block w-4 border-t border-dashed border-gray-400"></span>平均</span>}
        {tgt && <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rotate-45 bg-yellow-400"></span>{year}目標</span>}
        <span>↓速い</span>
      </div>
    </div>
  );
}
