/**
 * 共通テスト 弱点リベンジ：解答の記録の保存先
 * 受け取るのは「IDと合言葉から作った64文字の鍵」と「解答の記録」だけ。ID・合言葉・氏名は受け取らない。
 */
const MAX_ROWS = 100;          // 使う人数の上限
const MAX_LEN = 600000;        // 1人分の記録の上限（文字）
const CELL = 45000;            // 1セルに入れる文字数

function doPost(e) {
  let out;
  try { out = handle_(JSON.parse(e.postData.contents)); } catch (x) { out = { err: 'bad' }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() { return ContentService.createTextOutput('ok'); }

function sheet_() {
  const p = PropertiesService.getScriptProperties(); let id = p.getProperty('SHEET');
  if (!id) { const s = SpreadsheetApp.create('共通テスト弱点リベンジ_解答の記録'); id = s.getId(); p.setProperty('SHEET', id); s.getSheets()[0].getRange(1, 1, 1, 4).setValues([['鍵', '版', '更新', '記録']]); }
  return SpreadsheetApp.openById(id).getSheets()[0];
}
/** はじめに1回だけ手で実行する。表を作り、許可の画面を出すため */
function setup() { sheet_(); }

function handle_(q) {
  if (!/^[0-9a-f]{64}$/.test(q.k)) return { err: 'bad' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_(), n = sh.getLastRow() - 1;
    const keys = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map(r => r[0]) : [], i = keys.indexOf(q.k), row = i + 2;
    const rev = i < 0 ? 0 : Number(sh.getRange(row, 2).getValue());
    if (q.op === 'get') { if (i < 0) return { rev: 0, d: null }; return { rev: rev, d: sh.getRange(row, 4, 1, Math.max(1, sh.getLastColumn() - 3)).getValues()[0].map(x => String(x).slice(1)).join('') }; }
    if (q.op !== 'put' || typeof q.d !== 'string' || q.d.length > MAX_LEN) return { err: 'bad' };
    JSON.parse(q.d);
    if (q.rev !== rev) return { ok: false };              // 別の端末が先に保存した。読み直してもらう
    if (i < 0 && n >= MAX_ROWS) return { err: 'full' };
    const cut = []; for (let a = 0; a < q.d.length; a += CELL) cut.push('~' + q.d.slice(a, a + CELL));
    const w = Math.max(sh.getLastColumn(), 3 + cut.length); if (w > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
    const r = i < 0 ? n + 2 : row, vals = [q.k, rev + 1, new Date().toISOString()].concat(cut); while (vals.length < w) vals.push('');
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 10);
    sh.getRange(r, 1, 1, w).setNumberFormat('@').setValues([vals]); SpreadsheetApp.flush();
    return { ok: true, rev: rev + 1 };
  } finally { lock.releaseLock(); }
}
