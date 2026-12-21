import React, { useState, useEffect, useMemo } from 'react';
import { fetchAll, post, parseDeadline, DEFAULT_DEADLINE, IS_MOCK } from './api';
import { HISTORY_YEARS } from './roster2027';
import HistoryChart from './HistoryChart';
import Weather from './Weather';
import PastRaces from './PastRaces';

const YEAR = 2027;
const EDITION = 74; // 第74回 勝田全国マラソン
const CHARITY_PER_MIN = 500;
const CHARITY_CAP = 5000;
const RETIRE = 'リタイア';

const isTrue = v => v === true || String(v).toUpperCase() === 'TRUE';
const hasValue = v => v !== '' && v != null;
const isRunner = u => u.entry === '10km' || u.entry === 'フル';
const isFull = u => u.entry === 'フル';

// 過去タイムの平均。10km の人は10km相当(150分未満)、フルの人はフル相当(150分以上)だけで計算
function averageOf(u) {
  const nums = HISTORY_YEARS
    .map(y => parseFloat(u.history?.[y]))
    .filter(n => !isNaN(n))
    .filter(n => (isFull(u) ? n >= 150 : n < 150));
  if (!nums.length) return null;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

function App() {
  const [view, setView] = useState('TOP'); // 'TOP' | 'ENTHUSIASM' | 'RESULT'
  const [users, setUsers] = useState([]);
  const [globalConfig, setGlobalConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedParticipant, setSelectedParticipant] = useState(null);

  const [targetTime, setTargetTime] = useState('');
  const [resultTime, setResultTime] = useState('');
  const [pinInput, setPinInput] = useState('');

  const [showFinalAnswerModal, setShowFinalAnswerModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [diceMinus, setDiceMinus] = useState('');
  const [dicePlus, setDicePlus] = useState('');
  const [adminTargetDeadline, setAdminTargetDeadline] = useState('');
  const [adminReadOnly, setAdminReadOnly] = useState(false);

  const [showRulesModal, setShowRulesModal] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    fetchAll()
      .then(data => {
        setUsers((data.users || []).map(u => ({ ...u, average: averageOf(u) })));
        setGlobalConfig(data.config || {});
      })
      .catch(err => {
        console.error('Fetch Error:', err);
        alert('データの読み込みに失敗しました');
      })
      .finally(() => setLoading(false));
  }, []);

  // 締切の瞬間に画面が切り替わるよう30秒ごとに時刻を更新
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const runners = useMemo(() => users.filter(isRunner), [users]);
  // 今回出場しない人（欠場・過去の参加者）。シートの id 順＝コマツ→協力企業・五十音順
  const absentees = useMemo(() => users.filter(u => !isRunner(u)).sort((a, b) => Number(a.id) - Number(b.id)), [users]);
  const komatsuUsers = runners.filter(u => u.category === 'k');
  const partnerUsers = runners.filter(u => u.category === 'm');

  const deadline = parseDeadline(globalConfig.target_deadline);
  const isTargetExpired = now > deadline;
  const IS_READ_ONLY = isTrue(globalConfig.read_only);
  const CHARITY_CLOSED = isTrue(globalConfig.charity_closed);
  // チャリティ確定後、すでに集計に入っている人の結果は変更不可
  const resultLocked = !!selectedParticipant && CHARITY_CLOSED && hasValue(selectedParticipant.result) && !isTrue(selectedParticipant.charity_excluded);
  const enteredCount = runners.filter(u => u.target !== '' && u.target != null).length;
  // 未入力者が10名を切ったら、トップ画面に名前を出す
  const NOT_ENTERED_SHOW_UNDER = 10;
  const notEntered = runners.filter(u => u.target === '' || u.target == null);

  // --- HANDLERS ---

  const openAdmin = () => {
    setDiceMinus(globalConfig.dice_minus ?? '');
    setDicePlus(globalConfig.dice_plus ?? '');
    // シートが日付型に変えて ISO(UTC) で返すことがあるので、入力欄用に日本時間 "YYYY-MM-DDTHH:mm" へ揃える
    const jst = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).format(parseDeadline(globalConfig.target_deadline || DEFAULT_DEADLINE));
    setAdminTargetDeadline(jst.replace(' ', 'T'));
    setAdminReadOnly(IS_READ_ONLY);
    setAdminPin('');
    setShowAdminModal(true);
  };

  const handleAdminSave = () => {
    post({
      type: 'config',
      admin_password: adminPin,
      dice_minus: diceMinus,
      dice_plus: dicePlus,
      target_deadline: adminTargetDeadline,
      read_only: adminReadOnly,
    })
      .then(result => {
        if (result.status === 'success') {
          alert('設定を保存しました');
          setGlobalConfig({
            ...globalConfig,
            dice_minus: diceMinus,
            dice_plus: dicePlus,
            target_deadline: adminTargetDeadline,
            read_only: adminReadOnly,
          });
          setShowAdminModal(false);
        } else {
          alert('保存エラー: ' + result.message);
        }
      })
      .catch(() => alert('通信エラー'));
  };

  const handleCharityClose = (close) => {
    if (!adminPin) { alert('ADMIN PASSWORD を入力してください'); return; }
    const ok = window.confirm(close
      ? `チャリティを締め切ります（合計 ¥${totalCharitySum.toLocaleString()} で確定）。\nこの後に入力された結果は記録のみになり、寄付の対象外になります。よろしいですか？`
      : 'チャリティの締切を解除しますか？');
    if (!ok) return;
    post({ type: 'config', admin_password: adminPin, charity_closed: close })
      .then(result => {
        if (result.status === 'success') {
          setGlobalConfig(c => ({ ...c, charity_closed: close }));
          alert(close ? 'チャリティを締め切りました' : '締切を解除しました');
          setShowAdminModal(false);
        } else {
          alert('保存エラー: ' + result.message);
        }
      })
      .catch(() => alert('通信エラー'));
  };

  const openDetail = (participant) => {
    if (!participant) return;
    setSelectedParticipant(participant);
    setTargetTime(participant.target ?? '');
    setResultTime(participant.result ?? '');
    setPinInput('');
  };

  const handleCloseDetail = () => {
    setSelectedParticipant(null);
    setTargetTime('');
    setResultTime('');
    setPinInput('');
    setShowFinalAnswerModal(false);
    setSuccessMessage(null);
  };

  const handleSaveClick = () => {
    if (isTargetExpired) {
      if (resultTime !== RETIRE && (resultTime === '' || isNaN(parseFloat(resultTime)))) {
        alert('結果タイムを入力してください');
        return;
      }
    } else {
      if (targetTime === '' || isNaN(parseFloat(targetTime))) {
        alert('目標タイムを入力してください');
        return;
      }
      if (!/^\d{4}$/.test(pinInput)) {
        alert('4桁の暗証番号を入力してください');
        return;
      }
    }
    setShowFinalAnswerModal(true);
  };

  const handleFinalConfirm = () => {
    setIsSaving(true);
    const id = selectedParticipant.id;
    const payload = isTargetExpired
      ? { id, result: resultTime }
      : { id, target: targetTime, pin: pinInput };

    post(payload)
      .then(result => {
        if (result.status === 'success') {
          const msg = !isTargetExpired
            ? '目標受け付けました！\n暗証番号を忘れないでね！'
            : result.charity_excluded
              ? 'ナイスラン！おつかれさまでした。\n結果入力ありがとうございます。記録として保存しました。\n\nチャリティイベントはすでに締め切られておりますので、ご寄付の必要はありません。'
              : `${selectedParticipant.name}さんの結果を保存しました`;
          const patch = isTargetExpired
            ? { result: resultTime, ...(result.charity_excluded ? { charity_excluded: true } : {}) }
            : { target: targetTime, has_pin: true };
          setUsers(prev => prev.map(u => (u.id === id ? { ...u, ...patch } : u)));
          setSelectedParticipant(p => ({ ...p, ...patch }));
          setShowFinalAnswerModal(false);
          setSuccessMessage(msg);
        } else {
          setShowFinalAnswerModal(false);
          alert('保存エラー: ' + result.message);
        }
      })
      .catch(error => {
        console.error('Error:', error);
        alert('通信エラーが発生しました。保存できていない可能性があります。');
      })
      .finally(() => setIsSaving(false));
  };

  // --- SORT ---
  const [sortConfig, setSortConfig] = useState({ key: 'id', direction: 'asc' });
  const [showAbsent, setShowAbsent] = useState(false);

  const handleSort = (key) => {
    if (sortConfig.key === key && sortConfig.direction === 'desc') {
      setSortConfig({ key: 'id', direction: 'asc' });
      return;
    }
    setSortConfig({ key, direction: sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc' });
  };

  const getEnthusiasmIcon = (u) => {
    if (!u.average || u.target === '' || u.target == null) return null;
    const target = parseFloat(u.target);
    if (isNaN(target)) return null;
    const diff = u.average - target;
    if (diff >= 10) return <span title="超本気！" className="filter drop-shadow-[0_0_5px_rgba(255,20,20,1)] text-lg animate-pulse">🔥</span>;
    if (diff >= 0) return <span title="やる気あり！">🔥</span>;
    return (
      <span title="安全第一" className="inline-flex items-center justify-center">
        <img src="/safety-first.png" alt="安全第一" className="w-6 h-6 object-contain" />
      </span>
    );
  };

  const dMinus = parseFloat(globalConfig.dice_minus) || 0;
  const dPlus = parseFloat(globalConfig.dice_plus) || 0;
  const diceSet = globalConfig.dice_minus !== undefined && globalConfig.dice_minus !== '' &&
    globalConfig.dice_plus !== undefined && globalConfig.dice_plus !== '';
  const diceTotal = dPlus - dMinus;

  // チャリティ額 = |(結果 - Dice1 + Dice2) - 目標| × 500円（上限5,000円、リタイアは5,000円）
  const calculateCharity = (u) => {
    if (isTrue(u.charity_excluded)) return null; // チャリティ締切後に入力＝記録のみ
    if (u.result === RETIRE) return CHARITY_CAP;
    if (u.result === '' || u.result == null || u.target === '' || u.target == null) return null;
    const result = parseFloat(u.result);
    const target = parseFloat(u.target);
    if (isNaN(result) || isNaN(target)) return null;
    const diff = result - dMinus + dPlus - target;
    return Math.min(Math.ceil(Math.abs(diff)) * CHARITY_PER_MIN, CHARITY_CAP);
  };

  const totalCharitySum = runners.reduce((sum, u) => sum + (calculateCharity(u) || 0), 0);

  const sortedRunners = [...runners].sort((a, b) => {
    const key = sortConfig.key;
    const num = v => { const n = parseFloat(v); return isNaN(n) ? 9999 : n; };
    const valA = ['average', 'target', 'result'].includes(key) ? num(a[key]) : key === 'charity' ? (calculateCharity(a) ?? -1) : a[key];
    const valB = ['average', 'target', 'result'].includes(key) ? num(b[key]) : key === 'charity' ? (calculateCharity(b) ?? -1) : b[key];
    if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
    if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const sortIcon = (column) => {
    if (sortConfig.key !== column) return <span className="text-gray-600 ml-1">⇅</span>;
    return sortConfig.direction === 'asc' ? <span className="text-blue-400 ml-1">↑</span> : <span className="text-blue-400 ml-1">↓</span>;
  };

  const entryBadge = (u) => isFull(u)
    ? <span className="mr-1 text-[10px] text-yellow-300 border border-yellow-500/60 px-1 rounded">FULL</span>
    : null;

  const formatDeadline = d => new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(d);

  // --- RENDERERS ---

  if (loading) {
    return (
      <div className="min-h-screen bg-[#001026] flex items-center justify-center text-white">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="font-bold tracking-widest animate-pulse">LOADING DATA...</p>
        </div>
      </div>
    );
  }

  const detailModal = selectedParticipant && (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-200">
      <div className={`bg-[#0B1E38] w-full max-w-sm rounded-3xl shadow-2xl my-auto overflow-hidden border-2 ${selectedParticipant.category === 'k' ? 'border-[#0090DA]' : 'border-[#00D060]'}`}>
        <div className={`p-8 text-white bg-gradient-to-br ${selectedParticipant.category === 'k' ? 'from-[#0090DA] to-[#005090]' : 'from-[#00D060] to-[#008040]'} relative`}>
          <button onClick={handleCloseDetail} aria-label="閉じる" className="absolute top-4 right-4 p-2 bg-black/20 hover:bg-black/30 rounded-full text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
          <div className="inline-block px-3 py-1 rounded text-[10px] font-black uppercase tracking-[0.2em] bg-black/30 text-white mb-2">
            {selectedParticipant.category === 'k' ? 'KOMATSU RACING' : 'PARTNER TEAM'}
          </div>
          <h2 className="text-4xl font-black italic tracking-tight">{selectedParticipant.name}</h2>
          <div className="mt-2 flex flex-wrap gap-2 items-center">
            {selectedParticipant.team && <span className="text-xs font-bold text-white/80">{selectedParticipant.team}</span>}
            <span className="bg-black/40 text-white text-xs px-2 py-1 rounded font-bold border border-white/20">{selectedParticipant.entry}</span>
            {selectedParticipant.memo && <span className="bg-black/40 text-yellow-200 text-xs px-2 py-1 rounded font-bold border border-white/20">{selectedParticipant.memo}</span>}
          </div>
        </div>

        <div className="p-8 space-y-8 bg-[#0B1E38]">
          <div>
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] mb-4 border-b border-gray-700 pb-2">RACE HISTORY</h3>
            <div className="grid grid-cols-6 gap-1.5 text-center text-sm">
              {HISTORY_YEARS.map(y => {
                const v = selectedParticipant.history?.[y];
                const has = v !== '' && v != null;
                return (
                  <div key={y} className="flex flex-col">
                    <div className="text-[10px] text-gray-500 mb-1">'{y.slice(2)}</div>
                    <div className={`py-2 rounded font-black font-mono text-xs ${has ? 'bg-white/10 text-white' : 'bg-white/5 text-gray-600'}`}>
                      {has ? (v === RETIRE ? 'DNF' : v) : '-'}
                    </div>
                  </div>
                );
              })}
            </div>
            {selectedParticipant.average && (
              <div className="mt-4 text-right text-xs text-blue-300">
                AVG LAP: <span className="font-black text-xl text-white font-mono">{selectedParticipant.average}</span> MIN
              </div>
            )}
            <HistoryChart
              years={HISTORY_YEARS}
              history={selectedParticipant.history}
              full={isFull(selectedParticipant)}
              average={selectedParticipant.average}
              target={targetTime}
              year={YEAR}
              color={selectedParticipant.category === 'k' ? '#0090DA' : '#00D060'}
            />
          </div>

          {!isRunner(selectedParticipant) ? (
            <div className="text-center space-y-4">
              <p className="text-gray-400 font-bold">今回（{YEAR}年）は出場しません</p>
              <button onClick={handleCloseDetail} className="text-blue-400 hover:text-white text-sm font-bold underline decoration-blue-500/30">← 一覧に戻る</button>
            </div>
          ) : (
          <div className="space-y-6">
            <div className={`relative ${isTargetExpired ? 'opacity-30 grayscale pointer-events-none' : ''}`}>
              <label className="block text-sm font-bold text-gray-300 mb-2 flex justify-between items-end">
                <span className="italic">TARGET TIME ({YEAR}{isFull(selectedParticipant) ? ' / FULL' : ''})</span>
                {!isTargetExpired && !IS_READ_ONLY && <span className="text-[10px] text-[#0090DA] animate-pulse">EDITABLE</span>}
                {selectedParticipant.has_pin && <span className="text-[10px] text-red-400 font-bold">🔒 LOCKED</span>}
              </label>
              <div className="relative">
                <input
                  type="number"
                  inputMode="numeric"
                  value={targetTime}
                  onChange={(e) => setTargetTime(e.target.value)}
                  disabled={IS_READ_ONLY || isTargetExpired}
                  className={`w-full text-5xl font-black text-center p-6 bg-[#051426] border-2 rounded-2xl outline-none transition-all font-mono text-white ${IS_READ_ONLY ? 'border-gray-700 text-gray-500' : (selectedParticipant.category === 'k' ? 'border-[#0090DA] focus:shadow-[0_0_20px_rgba(0,144,218,0.3)]' : 'border-[#00D060] focus:shadow-[0_0_20px_rgba(0,208,96,0.3)]')}`}
                />
                <span className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-600 font-bold text-sm tracking-widest">MIN</span>
              </div>
            </div>

            {isTargetExpired && (
              <div className="bg-red-500/10 p-6 rounded-2xl border border-red-500/50">
                <label className="block text-sm font-black text-red-500 mb-2 text-center italic tracking-wider">OFFICIAL RESULT</label>
                <div className="flex justify-center mb-4">
                  <label className="flex items-center gap-2 cursor-pointer bg-red-900/30 px-3 py-1 rounded-full border border-red-500/30">
                    <input
                      type="checkbox"
                      className="accent-red-500"
                      checked={resultTime === RETIRE}
                      disabled={IS_READ_ONLY || resultLocked}
                      onChange={(e) => setResultTime(e.target.checked ? RETIRE : '')}
                    />
                    <span className="text-white text-xs font-bold">途中棄権 (RETIRE)</span>
                  </label>
                </div>
                {resultTime !== RETIRE ? (
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="numeric"
                      value={resultTime}
                      onChange={(e) => setResultTime(e.target.value)}
                      disabled={IS_READ_ONLY || resultLocked}
                      className={`w-full text-4xl font-black text-center p-4 bg-black/50 border border-red-500/30 text-white rounded-xl outline-none focus:border-red-500 font-mono ${IS_READ_ONLY || resultLocked ? 'opacity-50' : ''}`}
                      placeholder="000"
                    />
                    <span className="absolute right-6 top-1/2 -translate-y-1/2 text-red-500/50 font-bold text-xs">MIN</span>
                  </div>
                ) : (
                  <div className="w-full text-4xl font-black text-center p-4 bg-black/50 border border-gray-500 text-gray-400 rounded-xl font-mono">RETIRED</div>
                )}
                {CHARITY_CLOSED && !IS_READ_ONLY && (
                  <p className="text-xs text-yellow-300 text-center mt-3 leading-relaxed">
                    {resultLocked
                      ? 'チャリティ確定済みのため、結果は変更できません'
                      : isTrue(selectedParticipant.charity_excluded)
                        ? '記録として保存済みです（チャリティ対象外）'
                        : 'チャリティは締め切り済みです。結果は記録として保存されます（ご寄付は不要です）'}
                  </p>
                )}
              </div>
            )}

            {(!isTargetExpired && !IS_READ_ONLY) && (
              <div>
                <label className="text-xs text-[#0090DA] font-bold mb-2 block uppercase tracking-widest">
                  {selectedParticipant.has_pin ? 'ENTER PIN TO UPDATE (4 digits)' : 'SET PIN (4 digits)'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength="4"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={selectedParticipant.has_pin ? '****' : '0000'}
                  className="w-full bg-black/30 border border-gray-600 rounded-lg p-3 text-white text-center text-xl tracking-[0.5em] font-mono focus:border-[#0090DA] outline-none placeholder-gray-700"
                />
                <p className="text-[10px] text-gray-500 text-center mt-1">
                  {selectedParticipant.has_pin
                    ? '※変更するには設定した暗証番号を入力してください'
                    : '※初回入力です。他人に変更されないよう設定してください'}
                </p>
              </div>
            )}

            {resultLocked ? null : !IS_READ_ONLY ? (
              <button
                onClick={handleSaveClick}
                className={`w-full font-black py-5 px-6 rounded-xl shadow-lg transition-all active:scale-95 text-xl flex items-center justify-center gap-2 italic ${isTargetExpired
                  ? 'bg-gradient-to-r from-red-600 to-red-500 text-white'
                  : (selectedParticipant.category === 'k' ? 'bg-gradient-to-r from-[#0090DA] to-[#34B6F3] text-[#001026]' : 'bg-gradient-to-r from-[#00D060] to-[#40F080] text-[#002010]')}`}
              >
                {isTargetExpired ? 'SAVE RESULT' : (selectedParticipant.has_pin ? 'UPDATE TARGET' : 'LOCK TARGET')}
              </button>
            ) : (
              <div className="text-center p-4 bg-white/5 rounded-xl border border-white/10">
                <p className="text-gray-400 font-bold mb-1">REGISTRATION CLOSED</p>
                <p className="text-xs text-gray-500">{YEAR}大会は終了しました。<br />THANK YOU FOR PARTICIPATING!</p>
              </div>
            )}

            <div className="text-center">
              <button onClick={handleCloseDetail} className="text-blue-400 hover:text-white text-sm font-bold underline decoration-blue-500/30 hover:decoration-white transition-all">
                ← 一覧に戻る
              </button>
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );

  const confirmModal = showFinalAnswerModal && (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[60] animate-in fade-in duration-200">
      <div className="bg-[#0B1E38] w-full max-w-sm rounded-3xl p-8 shadow-2xl border border-blue-500/30 text-center">
        <h3 className="text-3xl font-black text-white italic mb-2 tracking-tighter">FINAL ANSWER?</h3>
        <p className="text-blue-300 font-bold mb-2">{selectedParticipant?.name}</p>
        <p className="text-5xl font-black text-white font-mono mb-2">
          {isTargetExpired ? (resultTime === RETIRE ? 'RETIRE' : resultTime) : targetTime}
          {!(isTargetExpired && resultTime === RETIRE) && <span className="text-base text-gray-400 ml-1">分</span>}
        </p>
        <p className="text-blue-300 text-sm font-bold mb-8">
          {isTargetExpired ? 'この結果で保存しますか？' : 'この目標で保存しますか？（締切までは暗証番号で変更できます）'}
        </p>
        <div className="flex gap-4">
          <button onClick={() => setShowFinalAnswerModal(false)} className="flex-1 py-4 text-gray-400 font-bold hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition-colors">BACK</button>
          <button
            onClick={handleFinalConfirm}
            disabled={isSaving}
            className="flex-1 py-4 bg-gradient-to-r from-[#0090DA] to-[#34B6F3] text-[#001026] font-black rounded-xl shadow-[0_0_20px_rgba(0,144,218,0.4)] transition-all italic text-xl disabled:opacity-50"
          >
            {isSaving ? 'SAVING...' : 'YES!'}
          </button>
        </div>
      </div>
    </div>
  );

  const successModal = successMessage && (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[70] animate-in fade-in duration-200">
      <div className="bg-[#0B1E38] w-full max-w-sm rounded-3xl p-8 shadow-2xl border border-[#0090DA] text-center">
        <div className="text-6xl mb-4">👍</div>
        <h3 className="text-2xl font-black text-white italic mb-4 tracking-tighter">SUCCESS!</h3>
        <p className="text-white font-bold text-lg mb-8 whitespace-pre-line">{successMessage}</p>
        <button onClick={handleCloseDetail} className="w-full py-4 bg-gradient-to-r from-[#0090DA] to-[#34B6F3] text-[#001026] font-black rounded-xl italic text-xl">OK</button>
      </div>
    </div>
  );

  if (view === 'PAST') {
    return (
      <>
        <PastRaces users={users} onSelect={openDetail} onBack={() => { setView('TOP'); window.scrollTo(0, 0); }} />
        {detailModal}
        {confirmModal}
        {successModal}
      </>
    );
  }

  if (view === 'ENTHUSIASM' || view === 'RESULT') {
    const isResult = view === 'RESULT';
    return (
      <div className="min-h-screen bg-[#001026] text-white p-2 md:p-4 font-sans">
        <div className="max-w-6xl mx-auto bg-[#0B1E38] rounded-3xl shadow-2xl overflow-hidden border border-blue-900/30">
          <div className="bg-[#051426] p-4 md:p-6 flex flex-col md:flex-row justify-between items-center sticky top-0 z-10 border-b border-blue-900/50 gap-4">
            <div className="text-center md:text-left">
              <h2 className="text-2xl font-black italic tracking-wider text-white">
                {isResult ? <>RACE <span className="text-yellow-400">RESULTS</span></> : <>みんなの<span className="text-[#0090DA]">意気込み</span></>}
              </h2>
              <p className="text-sm text-gray-400 font-bold">PARTICIPANT LIST // {YEAR} — {runners.length} RUNNERS / 目標入力 {enteredCount}名</p>
              {!isResult && absentees.length > 0 && (
                <label className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-gray-200 cursor-pointer select-none">
                  <input type="checkbox" checked={showAbsent} onChange={e => setShowAbsent(e.target.checked)} className="w-4 h-4 accent-[#0090DA]" />
                  今回出場しない人も表示（{absentees.length}名）
                </label>
              )}
              {isTargetExpired && diceSet && (
                <div className="mt-2 flex gap-4 text-xs font-mono bg-white/5 p-2 rounded inline-flex">
                  <span className="text-red-400">DICE1: -{dMinus}</span>
                  <span className="text-green-400">DICE2: +{dPlus}</span>
                  <span className="text-blue-300 border-l border-gray-600 pl-4">TOTAL: {diceTotal > 0 ? '+' : ''}{diceTotal}</span>
                </div>
              )}
            </div>
            {isResult && (
              <div className="bg-gradient-to-r from-yellow-600/20 to-yellow-500/10 border border-yellow-500/30 px-6 py-2 rounded-xl text-center">
                <p className="text-[10px] text-yellow-500 uppercase tracking-widest font-bold">TOTAL CHARITY{CHARITY_CLOSED ? ' 🔒 確定' : ''}</p>
                <p className="text-3xl font-black text-yellow-400 font-mono">¥{totalCharitySum.toLocaleString()}</p>
              </div>
            )}
            <button onClick={() => setView('TOP')} className="bg-[#0090DA] hover:bg-[#34B6F3] text-white px-6 py-2 rounded-full text-sm font-bold transition-all shadow-lg shadow-blue-900/50">
              BACK TO TOP
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-blue-300 uppercase bg-[#08182E] border-b border-blue-900 cursor-pointer select-none">
                <tr>
                  <th className="px-2 py-4 w-10" onClick={() => handleSort('id')}>No.{sortIcon('id')}</th>
                  <th className="px-2 py-4" onClick={() => handleSort('name')}>Name{sortIcon('name')}</th>
                  {!isResult && <th className="px-2 py-4 w-16 text-center" onClick={() => handleSort('average')}>Avg{sortIcon('average')}</th>}
                  <th className="px-1 py-4 text-center" onClick={() => handleSort('target')}>{isResult ? '目標' : 'Target'}{sortIcon('target')}</th>
                  {isResult && (
                    <>
                      <th className="px-1 py-4 text-center" onClick={() => handleSort('result')}>結果{sortIcon('result')}</th>
                      <th className="px-1 py-4 text-center text-gray-400">補正</th>
                      <th className="px-1 py-4 text-center" onClick={() => handleSort('charity')}>寄付{sortIcon('charity')}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-900/30 text-gray-300">
                {sortedRunners.map((u) => {
                  const charity = calculateCharity(u);
                  const icon = getEnthusiasmIcon(u);
                  let adjustedTime = '-';
                  if (u.result === RETIRE) adjustedTime = 'DNF';
                  else if (u.result !== '' && u.result != null && isTargetExpired && diceSet) adjustedTime = parseFloat(u.result) - dMinus + dPlus;
                  return (
                    <tr key={u.id} className="hover:bg-white/5 transition-colors cursor-pointer" onClick={() => openDetail(u)}>
                      <td className={`pl-2 pr-1 py-3 font-mono font-bold border-l-4 ${u.category === 'k' ? 'border-[#0090DA] text-[#0090DA]' : 'border-[#00D060] text-[#00D060]'}`}>{String(u.id).padStart(2, '0')}</td>
                      <td className="px-2 py-3">
                        <div className="font-black text-white text-lg leading-tight whitespace-nowrap">{u.name}</div>
                        <div className="text-xs text-gray-400 truncate max-w-[8.5rem] mt-0.5">{entryBadge(u)}{u.team}</div>
                      </td>
                      {!isResult && (
                        <td className="px-2 py-3 text-center font-mono text-gray-400">{u.average ? u.average.toFixed(1) : '-'}</td>
                      )}
                      <td className={`px-1 py-3 text-center font-bold text-[#0090DA] font-mono ${isResult ? 'text-lg' : 'text-xl'}`}>
                        <div className="flex items-center justify-center gap-2">
                          {u.target !== '' && u.target != null ? u.target : '-'}
                          {!isResult && icon && <span className="scale-125">{icon}</span>}
                        </div>
                      </td>
                      {isResult && (
                        <>
                          <td className="px-1 py-3 text-center font-mono text-lg text-white font-black">{u.result !== '' && u.result != null ? (u.result === RETIRE ? 'DNF' : u.result) : '-'}</td>
                          <td className="px-1 py-3 text-center font-mono text-base text-gray-400">{adjustedTime}</td>
                          <td className="px-1 pr-2 py-3 text-center">
                            {charity !== null
                              ? <span className="text-yellow-400 font-bold font-mono text-sm whitespace-nowrap">¥{charity.toLocaleString()}</span>
                              : isTrue(u.charity_excluded)
                                ? <span className="text-[10px] text-gray-400 border border-gray-600 rounded px-1 whitespace-nowrap">記録のみ</span>
                                : <span className="text-gray-600">-</span>}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
                {!isResult && showAbsent && absentees.length > 0 && (
                  <tr><td colSpan={4} className="px-3 pt-6 pb-2 text-xs font-bold text-gray-400 tracking-widest bg-[#08182E]">今回出場しない人（過去の参加者）</td></tr>
                )}
                {!isResult && showAbsent && absentees.map(u => (
                  <tr key={u.id} className="hover:bg-white/5 transition-colors cursor-pointer opacity-70" onClick={() => openDetail(u)}>
                    <td className={`pl-2 pr-1 py-3 font-mono font-bold border-l-4 text-gray-500 ${u.category === 'k' ? 'border-[#0090DA]/50' : 'border-[#00D060]/50'}`}>—</td>
                    <td className="px-2 py-3">
                      <div className="font-black text-gray-200 text-lg leading-tight whitespace-nowrap">{u.name}</div>
                      <div className="text-xs text-gray-500 truncate max-w-[8.5rem] mt-0.5">{u.entry === '欠場' ? '欠場' : '不参加'}{u.team ? ` ・ ${u.team}` : ''}</div>
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-gray-500">{u.average ? u.average.toFixed(1) : '-'}</td>
                    <td className="px-1 py-3 text-center text-gray-600">-</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {detailModal}
        {confirmModal}
        {successModal}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#001026] flex flex-col items-center py-12 px-4 font-sans text-white overflow-y-auto">
      {IS_MOCK && <div className="fixed top-0 inset-x-0 bg-yellow-500 text-black text-xs font-bold text-center py-1 z-[200]">テストモード（データはこの端末内だけに保存されます）</div>}

      <header className="mb-4 w-full max-w-lg text-center relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-32 bg-blue-500/20 blur-[100px] rounded-full -z-10"></div>
        <p className="text-xs font-bold text-gray-400 tracking-[0.3em] mb-2">第{EDITION}回 勝田全国マラソン ・ {YEAR}.1.31 SUN</p>
        <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-none mb-2 italic">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-white to-gray-400">君よ、勝田の風になれ！</span>
        </h1>

        <div className="flex justify-center items-center text-xs md:text-sm font-bold text-[#0090DA] uppercase tracking-[0.2em] border-y border-[#0090DA]/30 py-2 mx-4 mt-4 bg-black/20 backdrop-blur-sm px-4">
          <div className="flex gap-2 md:gap-4 text-center w-full justify-center">
            <span>KOMATSU</span><span>PRESENCE</span><span>BOOST</span><span>CLUB</span>
          </div>
        </div>

        <div className="mx-4 mt-3 flex items-stretch gap-2">
          {IS_READ_ONLY ? <div className="flex-1" /> : <Weather raceDate="2027-01-31" className="flex-1 min-w-0" />}
          <button onClick={() => setShowRulesModal(true)} className="shrink-0 text-[10px] leading-tight font-bold text-blue-300 border border-blue-300/30 px-2 py-1 rounded-xl hover:bg-blue-300/10 transition-colors whitespace-nowrap flex items-center gap-1">
            <span className="text-sm">ℹ️</span><span className="text-left">使い方<br />ルール</span>
          </button>
        </div>

        {IS_READ_ONLY ? (
          <div className="mx-4 mt-3 bg-[#0B1E38]/80 backdrop-blur border border-blue-500/30 p-4 rounded-xl text-center shadow-[0_0_20px_rgba(0,144,218,0.2)]">
            <p className="text-[#0090DA] text-sm md:text-base font-bold mb-1">Thank you for the great race!</p>
            <p className="text-white font-bold text-sm md:text-base leading-relaxed">{YEAR}年大会は終了しました。<br />また来年お会いしましょう！</p>
          </div>
        ) : (
          <div className="mx-4 mt-3 bg-[#0B1E38]/80 border border-white/10 p-3 rounded-xl text-center">
            {isTargetExpired ? (
              <p className="text-sm font-bold text-red-400">
                🏁 結果入力受付中！走り終わったら自分の名前を選んで入力してください
                {CHARITY_CLOSED && <span className="block text-xs text-yellow-300 mt-1">チャリティは締め切りました（これからの入力は記録として保存されます）</span>}
              </p>
            ) : (
              <p className="text-sm font-bold text-white">
                目標タイム入力締切：<span className="text-yellow-400 font-mono">{formatDeadline(deadline)}</span>
                <span className="block text-xs text-gray-400 mt-1">入力済み {enteredCount} / {runners.length} 名</span>
              </p>
            )}
            {!isTargetExpired && notEntered.length > 0 && notEntered.length < NOT_ENTERED_SHOW_UNDER && (
              <div className="mt-3 pt-3 border-t border-white/10">
                <p className="text-xs font-bold text-yellow-300 mb-2">⏰ まだ目標が未入力の方（あと {notEntered.length} 名）</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {notEntered.map(u => (
                    <button
                      key={u.id}
                      onClick={() => openDetail(u)}
                      className={`text-sm font-bold text-white px-3 py-1 rounded-full border bg-white/5 hover:bg-white/10 ${u.category === 'k' ? 'border-[#0090DA]/70' : 'border-[#00D060]/70'}`}
                    >
                      {u.name}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-gray-500 mt-2">名前をタップすると入力画面が開きます</p>
              </div>
            )}
            {!isTargetExpired && runners.length > 0 && notEntered.length === 0 && (
              <p className="mt-2 text-xs font-bold text-green-400">🎉 全員の目標がそろいました！</p>
            )}
          </div>
        )}


        {isTargetExpired && (
          <div className="mt-6 mx-2 flex justify-center items-stretch gap-2 md:gap-4">
            <div className="bg-gradient-to-br from-red-900/40 to-red-600/10 border border-red-500/30 px-4 py-4 rounded-xl text-center flex-1">
              <p className="text-[10px] text-red-300 uppercase tracking-widest mb-2 font-bold whitespace-nowrap">1st Dice(-)</p>
              <p className="text-4xl md:text-5xl font-black text-white font-mono leading-none">{globalConfig.dice_minus !== undefined && globalConfig.dice_minus !== '' ? `-${globalConfig.dice_minus}` : '❓'}</p>
            </div>
            <div className="bg-gradient-to-br from-green-900/40 to-green-600/10 border border-green-500/30 px-4 py-4 rounded-xl text-center flex-1">
              <p className="text-[10px] text-green-300 uppercase tracking-widest mb-2 font-bold whitespace-nowrap">Final Dice(+)</p>
              <p className="text-4xl md:text-5xl font-black text-white font-mono leading-none">{globalConfig.dice_plus !== undefined && globalConfig.dice_plus !== '' ? `+${globalConfig.dice_plus}` : '❓'}</p>
            </div>
            <div className="bg-gradient-to-br from-blue-900/40 to-blue-600/10 border border-blue-500/30 px-4 py-4 rounded-xl text-center flex-1 flex flex-col justify-center">
              <p className="text-[10px] text-blue-300 uppercase tracking-widest mb-1 font-bold">TOTAL</p>
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-4xl md:text-5xl font-black text-white font-mono leading-none">{diceSet ? `${diceTotal > 0 ? '+' : ''}${diceTotal}` : '❓'}</span>
                {diceSet && <span className="text-xs text-blue-300 font-bold">MIN</span>}
              </div>
            </div>
          </div>
        )}

        {isTargetExpired && (
          <div className="mt-6 mx-4">
            <div className="bg-gradient-to-r from-yellow-600/30 via-yellow-500/20 to-yellow-600/30 border border-yellow-500/50 p-4 rounded-2xl text-center shadow-[0_0_40px_rgba(234,179,8,0.2)]">
              <p className="text-yellow-500 text-xs uppercase tracking-[0.3em] font-bold mb-1">TOTAL CHARITY</p>
              <p className="text-5xl md:text-6xl font-black text-yellow-400 font-mono tracking-tighter drop-shadow-[0_0_10px_rgba(250,204,21,0.5)]">¥{totalCharitySum.toLocaleString()}</p>
              <p className="text-[10px] text-yellow-500/70 mt-2 uppercase tracking-widest">{CHARITY_CLOSED ? '🔒 FINAL — ご協力ありがとうございました！' : 'CURRENT POOL'}</p>
            </div>
          </div>
        )}
      </header>

      <div className="w-full max-w-lg space-y-6 mb-8">
        {[
          { label: 'KOMATSU MEMBERS', list: komatsuUsers, color: '#0090DA', ring: 'focus:ring-[#0090DA]', border: 'border-blue-900' },
          { label: 'PARTNER MEMBERS', list: partnerUsers, color: '#00D060', ring: 'focus:ring-[#00D060]', border: 'border-green-900' },
        ].map(g => (
          <div key={g.label} className="bg-[#0B1E38] p-1 rounded-xl border relative overflow-hidden" style={{ borderColor: `${g.color}80`, boxShadow: `0 0 20px ${g.color}26` }}>
            <div className="absolute top-0 left-0 w-1 h-full" style={{ background: g.color }}></div>
            <div className="p-6">
              <label className="block font-black mb-3 text-xl italic" style={{ color: g.color }}>{g.label}</label>
              <select
                className={`w-full p-4 bg-[#051426] border ${g.border} rounded-lg text-white font-bold text-lg focus:ring-2 ${g.ring} outline-none cursor-pointer`}
                onChange={(e) => {
                  openDetail(g.list.find(u => String(u.id) === e.target.value));
                  e.target.value = '';
                }}
                defaultValue=""
              >
                <option value="" disabled>名前を選択してください ▼</option>
                {g.list.map(u => (
                  <option key={u.id} value={u.id}>{u.name}（{u.team}）{u.target !== '' && u.target != null ? ' ✓' : ''}</option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 w-full max-w-lg mb-8">
        <button onClick={() => setView('ENTHUSIASM')} className="group relative overflow-hidden bg-gradient-to-br from-[#0090DA] to-[#0060A0] p-6 rounded-2xl shadow-xl hover:-translate-y-1 transition-all duration-300 text-left">
          <p className="text-[#001026] text-xs font-black uppercase tracking-widest mb-1">VIEW LIST</p>
          <p className="text-white text-lg md:text-xl font-black italic leading-tight">みんなの<br />意気込み</p>
          <span className="absolute bottom-4 right-4 text-white/30 text-4xl">🔥</span>
        </button>
        <button onClick={() => setView('RESULT')} className="group relative overflow-hidden bg-gradient-to-br from-[#ffffff] to-[#e0e0e0] p-6 rounded-2xl shadow-xl hover:-translate-y-1 transition-all duration-300 text-left">
          <p className="text-gray-500 text-xs font-black uppercase tracking-widest mb-1">VIEW RESULTS</p>
          <p className="text-[#001026] text-lg md:text-xl font-black italic leading-tight">みんなの<br />結果</p>
          <span className="absolute bottom-4 right-4 text-black/10 text-4xl">🏆</span>
        </button>
      </div>

      <button onClick={() => { setView('PAST'); window.scrollTo(0, 0); }} className="group relative overflow-hidden w-full max-w-lg mb-8 p-6 pr-16 rounded-2xl border-2 border-[#34B6F3]/50 bg-gradient-to-br from-[#0B1E38] to-[#12305a] shadow-xl hover:-translate-y-1 transition-all duration-300 text-left">
        <p className="text-[#34B6F3] text-xs font-black uppercase tracking-widest mb-1">RACE ARCHIVE</p>
        <p className="text-white text-xl sm:text-2xl font-black italic leading-tight whitespace-nowrap">過去の大会をふりかえる</p>
        <p className="text-gray-400 text-xs font-bold mt-2">天気・出走者数・わがチームのランキング</p>
        <span className="absolute top-1/2 -translate-y-1/2 right-4 text-4xl">📜</span>
      </button>

      {detailModal}
      {confirmModal}
      {successModal}

      <div className="fixed bottom-4 right-4 z-40 opacity-50 hover:opacity-100 transition-opacity">
        <button onClick={openAdmin} aria-label="管理者設定" className="bg-black/80 text-white text-sm px-3 py-2 rounded-full border border-white/40 shadow-lg">⚙️</button>
      </div>

      {showAdminModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-[80]">
          <div className="bg-[#0B1E38] w-full max-w-sm rounded-2xl p-6 border border-gray-700">
            <h3 className="text-xl font-bold text-white mb-4">Admin Config</h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-gray-400 block mb-1">DICE 1（1投目）- タイムから引く</label>
                <input type="number" value={diceMinus} onChange={(e) => setDiceMinus(e.target.value)} className="w-full bg-black/30 border border-red-900 rounded p-2 text-white font-mono text-xl text-center" placeholder="Minus" />
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">DICE 2（最終投）- タイムに足す</label>
                <input type="number" value={dicePlus} onChange={(e) => setDicePlus(e.target.value)} className="w-full bg-black/30 border border-green-900 rounded p-2 text-white font-mono text-xl text-center" placeholder="Plus" />
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">TARGET DEADLINE（目標入力期限・日本時間）</label>
                <input type="datetime-local" value={adminTargetDeadline} onChange={(e) => setAdminTargetDeadline(e.target.value)} className="w-full bg-black/30 border border-yellow-600 rounded p-2 text-white font-mono text-sm text-center mb-1" />
                <p className="text-[10px] text-gray-500 text-center">※この期限を過ぎると結果入力モードに切り替わります</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-300">
                <input type="checkbox" checked={adminReadOnly} onChange={(e) => setAdminReadOnly(e.target.checked)} />
                大会終了（閲覧専用モードにする）
              </label>
              <div className="pt-4 border-t border-gray-700">
                <label className="text-xs text-gray-400 block mb-1">ADMIN PASSWORD</label>
                <input type="password" value={adminPin} onChange={(e) => setAdminPin(e.target.value)} className="w-full bg-black/30 border border-gray-600 rounded p-2 text-white text-center" />
              </div>
              <div className="pt-4 border-t border-gray-700">
                <p className="text-xs text-gray-400 mb-2">CHARITY（慰労会で確定）— 現在 ¥{totalCharitySum.toLocaleString()}</p>
                {CHARITY_CLOSED ? (
                  <button onClick={() => handleCharityClose(false)} className="w-full py-3 bg-gray-700 rounded text-gray-200 text-sm font-bold">🔓 チャリティ締切を解除</button>
                ) : (
                  <button onClick={() => handleCharityClose(true)} className="w-full py-3 bg-yellow-500 rounded text-black text-base font-black">🔒 チャリティを締め切る（確定）</button>
                )}
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => setShowAdminModal(false)} className="flex-1 py-2 bg-gray-700 rounded text-gray-300 text-sm">CANCEL</button>
                <button onClick={handleAdminSave} className="flex-1 py-2 bg-blue-600 rounded text-white font-bold text-sm">SAVE CONFIG</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showRulesModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-[90] animate-in fade-in duration-200">
          <div className="bg-[#0B1E38] w-full max-w-lg rounded-3xl p-5 md:p-8 border border-white/10 shadow-2xl relative max-h-[92vh] overflow-y-auto">
            <button onClick={() => setShowRulesModal(false)} className="absolute top-3 right-3 w-10 h-10 text-2xl text-gray-400 hover:text-white">✕</button>
            <h2 className="text-xl md:text-2xl font-black text-white italic mb-5 border-b border-white/10 pb-4 pr-8">使い方・チャリティールール</h2>
            <div className="space-y-8 text-base leading-relaxed text-gray-100">
              <section>
                <h3 className="text-[#0090DA] font-black text-xl mb-3">🏁 使い方</h3>
                <ul className="list-disc pl-5 space-y-3">
                  <li>自分の名前を選択して、目標タイム（分）を入力してください。</li>
                  <li><span className="text-white font-bold">初回入力時に4桁の暗証番号を設定</span>します。後から変更する場合に必要になるので忘れないでください。</li>
                  <li>目標入力期限（<span className="text-yellow-400 font-bold">{formatDeadline(deadline)}</span>）までは何度でも変更可能です。</li>
                  <li>期限を過ぎると<span className="text-white font-bold">結果入力モード</span>に切り替わります。</li>
                  <li><span className="text-yellow-400 font-bold">走り終わったら</span>、自分の名前を選択し、結果「<span className="text-white font-black">ネットタイム（分）</span>」を入力してください。<br />秒は切り捨ててください。<span className="text-gray-300">例：65分35秒 → 65分</span></li>
                  <li>フルマラソンの方はフルの目標・結果（分）を入力してください。</li>
                </ul>
              </section>
              <section>
                <h3 className="text-[#00D060] font-black text-xl mb-3">💰 チャリティー額の決定ルール</h3>
                <p className="mb-3">目標タイムと実際のタイム（サイコロ補正後）の差分に応じてチャリティー（寄付）をしていただきます。</p>
                <div className="bg-black/30 p-4 rounded-xl font-mono text-sm md:text-base border border-white/5">
                  <p className="font-bold text-center text-white mb-2">[ 計算式 ]</p>
                  <p className="text-center">| ( 結果 - <span className="text-red-400">Dice1</span> + <span className="text-green-400">Dice2</span> ) - 目標 | × 500円</p>
                </div>
                <ul className="list-disc pl-5 space-y-3 mt-4">
                  <li>調整後タイムと目標タイムの差 <span className="text-white font-bold">1分につき500円</span>。</li>
                  <li>速くても遅くても、差分がそのままチャリティー額になります。</li>
                  <li><span className="text-white font-bold">上限は 5,000円</span> です。</li>
                  <li><span className="text-white font-bold">リタイア</span> の場合は一律 5,000円 となります。</li>
                  <li>サイコロは出走慰労会で振ります。お楽しみに！</li>
                  <li>慰労会でチャリティを締め切った後に入力した結果（フルマラソンで慰労会に間に合わなかった方など）は、<span className="text-white font-bold">記録としてのみ保存</span>され、寄付の対象にはなりません。</li>
                </ul>
              </section>
            </div>
            <button onClick={() => setShowRulesModal(false)} className="w-full mt-8 py-4 text-lg bg-white/10 hover:bg-white/20 rounded-xl font-bold text-white transition-colors">CLOSE</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
