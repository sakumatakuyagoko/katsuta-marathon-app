import { ROSTER_2027 } from './roster2027';

// 本番の GAS ウェブアプリ URL（スプレッドシート「FY26勝田マラソン アプリ用（2027.1.31）」の Apps Script）
export const GAS_API_URL =
  import.meta.env.VITE_GAS_API_URL ||
  'https://script.google.com/macros/s/AKfycbzGSO2OMKZJLqbTSDmKZC9uo-YtBmdojYJ6exExXweTF3o1E_2Of2Hw2Pl0zI2U5Qgc/exec';

// URL に ?mock を付けると、スプレッドシートを使わずブラウザ内だけで動く（動作確認用）
const USE_MOCK = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mock');
const MOCK_KEY = 'katsuta-mock-2027';
const MOCK_ADMIN = '2027';
const MOCK_MASTER = '5555';

export const DEFAULT_DEADLINE = '2027-01-31T10:59';

// "2027-01-31T10:59" は日本時間として解釈する
export function parseDeadline(d) {
  const s = String(d || DEFAULT_DEADLINE);
  return new Date(s.length === 16 ? `${s}:00+09:00` : s);
}

function loadMock() {
  const saved = localStorage.getItem(MOCK_KEY);
  if (saved) return JSON.parse(saved);
  const fresh = { users: ROSTER_2027.map(u => ({ ...u, pin: '' })), config: {} };
  localStorage.setItem(MOCK_KEY, JSON.stringify(fresh));
  return fresh;
}

function saveMock(db) {
  localStorage.setItem(MOCK_KEY, JSON.stringify(db));
}

function publicView(db) {
  return {
    users: db.users.map(({ pin, ...u }) => ({ ...u, has_pin: !!pin })),
    config: db.config,
  };
}

export async function fetchAll() {
  if (USE_MOCK) return publicView(loadMock());
  const res = await fetch(GAS_API_URL);
  return res.json();
}

export async function post(payload) {
  if (USE_MOCK) return mockPost(payload);
  // Content-Type を付けない（text/plain 扱い）ことで GAS の CORS プリフライトを回避
  const res = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify(payload) });
  return res.json();
}

function mockPost(p) {
  const db = loadMock();
  const err = message => ({ status: 'error', message });
  if (p.type === 'config') {
    if (String(p.admin_password) !== MOCK_ADMIN) return err('パスワードが違います');
    ['dice_minus', 'dice_plus', 'target_deadline', 'charity_closed', 'read_only'].forEach(k => {
      if (p[k] !== undefined) db.config[k] = p[k];
    });
    saveMock(db);
    return { status: 'success', config: db.config };
  }
  const u = db.users.find(x => String(x.id) === String(p.id));
  if (!u) return err('参加者が見つかりません');
  const passed = new Date() > parseDeadline(db.config.target_deadline);
  if (p.target !== undefined) {
    if (passed) return err('目標入力の締切を過ぎています');
    if (!/^\d{4}$/.test(p.pin || '')) return err('4桁の暗証番号を入力してください');
    if (u.pin && p.pin !== u.pin && p.pin !== MOCK_MASTER) return err('暗証番号が違います');
    u.target = p.target;
    if (!u.pin) u.pin = p.pin;
  }
  let excluded = false;
  if (p.result !== undefined) {
    if (!passed) return err('結果はスタート後に入力できます');
    if (db.config.charity_closed === true) {
      if (u.result !== '' && u.result != null && !u.charity_excluded) return err('チャリティ確定後のため、結果は変更できません。幹事にご連絡ください');
      excluded = true;
      u.charity_excluded = true;
    }
    u.result = p.result;
  }
  saveMock(db);
  return { status: 'success', id: p.id, charity_excluded: excluded };
}

export const IS_MOCK = USE_MOCK;
