// =============================================================================
//  勝田マラソン アプリ用 Google Apps Script（2027年版〜 毎年使い回せる版）
//
//  ■ 年の切り替え
//    下の YEAR を変えるだけ。データは「data{YEAR}」タブ、設定は「config{YEAR}」タブを使う。
//    過去年のタブはそのまま残る（上書きしない）。
//
//  ■ data{YEAR} タブの1行目（見出し）
//    id | name | category | team | 2019 | 2020 | ... | entry | memo | target | result | pin
//    ・4桁の数字の見出し（2019 など）は自動で「過去タイム」として扱う
//    ・category: k=コマツ / m=協力企業
//    ・entry: 10km / フル（それ以外＝不参加などは一覧に出ない）
//    ・charity_excluded: チャリティ締切後に結果を入れた人は TRUE（記録のみ・寄付なし）
//
//  ■ セキュリティ
//    暗証番号(pin)と管理者パスワードは画面側に送らず、ここで照合する。
// =============================================================================

const YEAR = 2027;
const ADMIN_PASSWORD = '2027'; // 管理画面(⚙️)のパスワード
const MASTER_PIN = '5555';     // 本人が暗証番号を忘れたとき用（幹事のみ）

const DATA_SHEET = 'data' + YEAR;
const CONFIG_SHEET = 'config' + YEAR;
const CONFIG_KEYS = ['dice_minus', 'dice_plus', 'target_deadline', 'charity_closed', 'read_only'];
// 画面に送る列（これ以外の列＝年齢・よみ・メモ書きなどはシートに置いても外に出ない）
const PUBLIC_KEYS = ['id', 'name', 'category', 'team', 'entry', 'memo', 'target', 'result', 'charity_excluded'];

function doGet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const { headers, rows } = readData_(ss);
  const yearCols = headers.filter(h => /^\d{4}$/.test(h));

  const users = rows.map(row => {
    const u = { history: {} };
    headers.forEach((h, i) => {
      if (!h) return;
      if (yearCols.includes(h)) u.history[h] = row[i];
      else if (h === 'pin') u.has_pin = String(row[i]).trim() !== '';
      else if (PUBLIC_KEYS.includes(h)) u[h] = row[i];
    });
    return u;
  }).filter(u => u.id !== '' && u.name !== '');

  return json_({ year: YEAR, users: users, config: readConfig_(ss) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // --- 管理者設定 ---
    if (p.type === 'config') {
      if (String(p.admin_password) !== ADMIN_PASSWORD) return error_('パスワードが違います');
      const sheet = ss.getSheetByName(CONFIG_SHEET) || ss.insertSheet(CONFIG_SHEET);
      const current = readConfig_(ss);
      CONFIG_KEYS.forEach(k => { if (p[k] !== undefined) current[k] = p[k]; });
      sheet.clear();
      const values = CONFIG_KEYS.map(k => [k, current[k] === undefined ? '' : current[k]]);
      sheet.getRange(1, 1, values.length, 2).setValues(values);
      return json_({ status: 'success', config: readConfig_(ss) });
    }

    // --- 参加者の目標/結果 ---
    const sheet = ss.getSheetByName(DATA_SHEET);
    const { headers, rows } = readData_(ss);
    const col = name => headers.indexOf(name) + 1;
    const idx = rows.findIndex(r => String(r[col('id') - 1]) === String(p.id));
    if (idx === -1) return error_('参加者が見つかりません');
    const rowNo = idx + 2;
    const savedPin = String(rows[idx][col('pin') - 1]).trim();
    const pin = String(p.pin || '').trim();

    const config = readConfig_(ss);
    if (isTrue_(config.read_only)) return error_('今年の大会は終了しました');

    if (p.target !== undefined) {
      if (isDeadlinePassed_(config)) return error_('目標入力の締切を過ぎています');
      if (!/^\d{4}$/.test(pin)) return error_('4桁の暗証番号を入力してください');
      if (savedPin && pin !== savedPin && pin !== MASTER_PIN) return error_('暗証番号が違います');
      sheet.getRange(rowNo, col('target')).setValue(p.target);
      if (!savedPin) sheet.getRange(rowNo, col('pin')).setNumberFormat('@').setValue(pin);
    }

    let excluded = false;
    if (p.result !== undefined) {
      if (!isDeadlinePassed_(config)) return error_('結果はスタート後に入力できます');
      // チャリティ締切後：まだ結果のない人は「記録のみ」で受け付け、集計済みの人は変更不可
      if (isTrue_(config.charity_closed)) {
        if (col('charity_excluded') === 0) return error_('charity_excluded 列がありません');
        const savedResult = String(rows[idx][col('result') - 1]).trim();
        const wasExcluded = isTrue_(rows[idx][col('charity_excluded') - 1]);
        if (savedResult !== '' && !wasExcluded) return error_('チャリティ確定後のため、結果は変更できません。幹事にご連絡ください');
        excluded = true;
        sheet.getRange(rowNo, col('charity_excluded')).setValue(true);
      }
      sheet.getRange(rowNo, col('result')).setValue(p.result);
    }

    return json_({ status: 'success', id: p.id, charity_excluded: excluded });
  } catch (err) {
    return error_(String(err));
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------

function readData_(ss) {
  const sheet = ss.getSheetByName(DATA_SHEET);
  if (!sheet) throw new Error(DATA_SHEET + ' タブがありません');
  const values = sheet.getDataRange().getValues();
  const headers = values.shift().map(h => String(h).trim());
  return { headers: headers, rows: values };
}

function readConfig_(ss) {
  const sheet = ss.getSheetByName(CONFIG_SHEET);
  const config = {};
  if (!sheet || sheet.getLastRow() === 0) return config;
  sheet.getDataRange().getValues().forEach(r => {
    if (!r[0]) return;
    const v = r[1];
    config[r[0]] = v instanceof Date
      ? Utilities.formatDate(v, 'Asia/Tokyo', "yyyy-MM-dd'T'HH:mm")
      : v;
  });
  return config;
}

function isDeadlinePassed_(config) {
  const d = config.target_deadline || (YEAR + '-01-31T10:59');
  return new Date() > new Date(String(d).length === 16 ? d + ':00+09:00' : d);
}

function isTrue_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function error_(message) {
  return json_({ status: 'error', message: message });
}
