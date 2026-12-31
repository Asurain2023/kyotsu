{
const KEY = 'kyotsu-note-v1', EXAM = [2027, 0, 16];
const $ = i => document.getElementById(i);
const any = a => a[Math.floor(Math.random() * a.length)];
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const YES = ['やるやん。その顔のまま本番行こか。', '出題者、いま机たたいて悔しがってるで。', 'お見事。マークも一発で枠内やったやろ？', 'さすがや。ドヤ顔は3秒までな。', '完璧や。ついでに部屋も片づけよか。'];
const NO = ['本番やのうてよかったな。今のうちに全部ここで転んどき。', '出題者の思うつぼや。つぼごと割ったろ。', 'ええ間違いや。これで本番の1問が浮いた。', '今の、問いの最後まで読んだ？ 怒らへんから言うてみ。', '惜しい。消しゴムのカスほどの差や。'];
const LUCK = '合うてるけど「迷った」やな。まぐれは貯金でけへんから、ノートに入れとくで。';
// stat: 解いた記録 / note: 復習ノート（s=続けて正解した回数, due=次に出す日）/ grad: 卒業
// done: 終えた回 / part: 今の回で解いた問題
// plan: 日割りの版。日割りを組みかえたら VER を上げる（解いた記録は残し、回の進みぐあいだけ始めからにする）
const VER = 3;
// 似せて作った誤答の「わな」。q.z の番号と対応する
const TRAP = ['', '似た言葉の取りちがえ', '条件の見落とし', '前の答えの使い忘れ', '向き・符号・順番の逆', '経験や印象で選ぶ', 'うろ覚え'];
const blank = () => ({ stat: {}, note: {}, grad: {}, done: {}, part: {}, plan: { v: VER } });
const clean = o => { const b = blank(); if (o && typeof o === 'object') for (const k in b) if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) b[k] = o[k]; for (const k in b.note) if (typeof b.note[k]?.due !== 'string') delete b.note[k]; if (o?.plan?.v !== VER) { b.done = {}; b.part = {}; b.plan = { v: VER }; } return b; };
let S = blank(), Q = [], P = {}, D = [],  by = {}, run = null, cur, opts, pick = [], t0 = 0, tick = 0, noStore = false;
try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { noStore = true; } };
const save = () => { keep(); Sync.later(); };

// ── 記録の保存 ── IDと合言葉から鍵を作り、鍵と解答の記録だけを保存先に送る（IDも合言葉も送らない）
const URL_ = window.SYNC_URL || '';
const Sync = (() => { const K = 'kyotsu-sync'; let me = null, st = '', timer = 0, busy = false, again = false, rev = 0;
  try { me = JSON.parse(localStorage.getItem(K)); } catch (e) {}
  const post = async o => { const c = new AbortController(), t = setTimeout(() => c.abort(), 25000); try { const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o), signal: c.signal }); if (!r.ok) throw Error('net'); const j = await r.json(); if (j.err) throw Error(j.err); return j; } finally { clearTimeout(t); } };
  const key = async (id, pw) => { const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pw), 'PBKDF2', false, ['deriveBits']); const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('kyotsu-note:' + id), iterations: 300000 }, k, 256); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
  const text = t => { st = t; $('syMsg').textContent = t; };
  // 問題ごとに、あとから解いたほうの記録を残す
  const merge = o => { o = clean(o); const m = blank(), A = S;
    for (const id of uniq([...Object.keys(A.stat), ...Object.keys(o.stat)])) { const a = A.stat[id], b = o.stat[id], w = !b || (a && ((a.at || 0) - (b.at || 0) || (a.n || 0) - (b.n || 0)) >= 0) ? A : o; m.stat[id] = w.stat[id]; if (w.note[id]) m.note[id] = w.note[id]; if (w.grad[id]) m.grad[id] = w.grad[id]; }
    m.done = { ...o.done, ...A.done }; m.part = A.part.n === undefined ? o.part : A.part.n === o.part.n ? { ...o.part, ...A.part } : A.part;
    S = m; };
  const same = (a, b) => JSON.stringify(sort(a)) === JSON.stringify(sort(b)), sort = x => x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sort(x[k])])) : x;
  async function go() { if (!me || !URL_) return; if (busy) { again = true; return; } busy = true; clearTimeout(timer); text('保存先とそろえてるで…');
    try { for (let i = 0; i < 4; i++) { const r = await post({ op: 'get', k: me.k }); rev = r.rev || 0; const before = JSON.stringify(S), srv = r.d ? clean(JSON.parse(r.d)) : null; if (srv) merge(srv);
        if (JSON.stringify(S) !== before) keep();
        if (srv && same(srv, S)) break;
        const w = await post({ op: 'put', k: me.k, rev, d: JSON.stringify(S) }); if (w.ok) break; }
      const d = new Date(); st = `保存ずみ（${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}）。別の日でも別の端末でも、続きからできるで。`; if (!run && !$('home').hidden) home(); else text(st); }
    catch (e) { text('今は保存先につながらへん。記録はこの端末に残してあるから、つながったら自動で送るで。'); }
    busy = false; if (again) { again = false; api.later(); } }
  async function enter(neu) { const id = $('syId').value.normalize('NFKC').trim().toLowerCase(), pw = $('syPw').value.normalize('NFKC').trim(), f = $('syForm');
    if (id.length < 3 || pw.length < 6) return text('IDは3文字以上、合言葉は6文字以上にしてな。');
    f.inert = true; text('確かめてるで…');
    try { const k = await key(id, pw), r = await post({ op: 'get', k });
      if (!neu && !r.d) throw Error('none'); if (neu && r.d) throw Error('used');
      me = { id, k }; try { localStorage.setItem(K, JSON.stringify(me)); } catch (e) {} f.inert = false; $('syPw').value = ''; await go(); }
    catch (e) { f.inert = false; text(e.message === 'none' ? 'そのIDと合言葉の記録は見つからへん。打ちまちがいやないか、見直してな。初めてなら「はじめて使う」を押してな。' : e.message === 'used' ? 'その組合せは、もう使われてるで。自分のものなら「続きから使う」を押してな。' : e.message === 'full' ? '保存先がいっぱいや。' : '保存先につながらへん。電波を確かめて、もう一回やってみてな。'); } }
  const api = { later() { if (me && URL_) { clearTimeout(timer); timer = setTimeout(go, 4000); } }, now() { if (me) go(); },
    draw() { $('sync').hidden = !URL_; $('syForm').hidden = !!me; $('syOn').hidden = !me; $('syWho').textContent = me ? `ID「${me.id}」で保存中` : ''; $('syMsg').textContent = st; },
    init() { if (!URL_) return; $('syForm').onsubmit = e => { e.preventDefault(); enter(e.submitter?.id === 'syNew'); }; $('syNow').onclick = go; $('syOut').onclick = () => { me = null; st = 'この端末でのログインをやめた。記録は保存先に残ってるで。'; try { localStorage.removeItem(K); } catch (e) {} api.draw(); };
      addEventListener('online', go); document.addEventListener('visibilitychange', () => { if (document.hidden ? timer : true) go(); }); go(); } };
  return api; })();
// LINEなどのアプリの中の画面は、閉じると記録が消えることがある
// 開きっぱなしの画面に古い版が残らんように、新しい版が出ていたら読みこみ直す（問題を解いている間と入力中はしない）
const VERS = (document.querySelector('script[src*="app.js"]')?.src.match(/v=(\d+)/) || [])[1];
$('ver').textContent = `版 ${VERS}`;
const fresh = async () => { try { const h = await (await fetch('./?n=' + Date.now(), { cache: 'no-store' })).text(), v = (h.match(/app\.js\?v=(\d+)/) || [])[1]; if (!v || +v <= +VERS || run || $('syId').value || $('syPw').value || sessionStorage.getItem('kyotsu-up') === v) return; sessionStorage.setItem('kyotsu-up', v); location.replace('./?v=' + v); } catch (e) {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); }); addEventListener('pageshow', e => { if (e.persisted) fresh(); }); setTimeout(fresh, 3000);
const inApp = /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger|\bGSA\//i.test(navigator.userAgent);
$('inapp').hidden = !inApp; if (/\bLine\//i.test(navigator.userAgent)) $('inapp').innerHTML += ' <a href="./?openExternalBrowser=1">ふつうのブラウザで開く</a>';
navigator.storage?.persist?.().catch(() => {});
const show = v => { for (const k of ['home', 'play', 'end']) $(k).hidden = k !== v; $('head').hidden = v !== 'home'; scrollTo(0, 0); };
// 文字の飾り。**太字**は下線、漢字問題の【 】は傍線にする
const rich = (s, kanji) => { s = esc(s).replace(/\*\*(.+?)\*\*/g, '<em>$1</em>'); return kanji ? s.replace(/【(.+?)】/g, '<u>$1</u>') : s; };
const paras = (s, k) => s.split('\n').filter(Boolean).map(x => `<p>${rich(x, k)}</p>`).join('');
const NEN = '年末の弱点つぶし';
const isK = q => q.u === '漢字';
const right = q => q.order ? q.o.join('→') : q.o[0];
const noted = () => Q.filter(q => S.note[q.id]);
const due = () => noted().filter(q => S.note[q.id].due <= day());
const good = a => a.filter(q => S.stat[q.id]?.good).length;
const uniq = a => [...new Set(a)];
const bar = a => `<div class="bar"><i style="width:${good(a) / a.length * 100}%"></i></div>`;

function item(q) { const n = S.note[q.id], t = S.stat[q.id] || {};
  return `<details class="n"><summary>${esc(q.s)}　${rich(q.q.split('\n')[0], 0)}</summary>${q.p ? `<p class="sub">（${esc(P[q.p].t)}つきの問題）</p>` : ''}<p class="a">正解：${rich(right(q), isK(q))}</p>${t.last ? `<p>前に選んだ答え：${rich(t.last, isK(q))}</p>` : ''}<p>${esc(q.e)}</p>${q.t ? `<p class="tip"><b>コツ</b>${esc(q.t)}</p>` : ''}${n ? `<p class="sub">続けて正解 ${Number(n.s) || 0}/3、次の復習 ${n.due <= day() ? '今日' : esc(n.due.slice(5).replace('-', '/'))}</p>` : ''}</details>`; }

function home() { run = null; clearInterval(tick); hush(); tidy();
  const n = new Date(), left = Math.round((new Date(...EXAM) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  $('days').innerHTML = left > 0 ? `本番まで、あと <b>${left}</b> 日` : left > -2 ? '本番の日や。いつもどおりやれば大丈夫。' : '共通テスト、おつかれさん！';
  $('sheet').hidden = left <= 0 || left > 20; $('sheet').innerHTML = Array.from({ length: 20 }, (_, i) => `<i class="${i < 20 - left ? 'on' : ''}"></i>`).join('');
  const d = due().length, all = noted();
  const k = next(), all20 = k >= D.length, t = all20 ? D.length - 1 : k, l = all20 ? [] : rest(t), rv0 = all20 ? [] : review(t), on = Math.min(D.length, Math.max(1, D.length + 1 - left)), late = on - 1 - k, half = !all20 && l.length < D[t].length;
  $('tH').textContent = all20 ? `${D.length}回、ぜんぶ終わった！` : `第${t + 1}回${half ? '（つづきから）' : ''}`;
  $('tInfo').textContent = (all20 ? '残りの日は、復習と「間違い直し」で仕上げよか。' : `${uniq(l.map(q => q.s)).map(s => `${s}${l.filter(q => q.s === s).length}問`).join('、')}${rv0.length ? `、復習${rv0.length}問` : ''}。解説を読む時間も入れて、約${need([...l, ...rv0])}分や。`)
    + (all20 || left <= 0 ? '' : S.done[k - 1] === day() && late < 0 ? '今日の分は終わってるで。先に進んでもええし、休んでもええ。' : late > 0 ? `予定より${late}回おくれてる。1日2回の日をつくったら追いつくで。` : '途中でやめても、続きから始められるで。') + (noStore ? '（この画面やと、記録を残されへんねん）' : '');
  $('bToday').hidden = all20; $('bToday').textContent = half ? '続きをやる' : 'この回をやる';
  $('sets').innerHTML = D.map((_, i) => `<button data-n="${i}" class="${S.done[i] ? 'ok' : i === t && !all20 ? 'now' : ''}" aria-label="第${i + 1}回${S.done[i] ? '。終わった' : ''}">${i + 1}</button>`).join('');
  $('bDue').disabled = !d; $('bDue').textContent = `復習だけやる（${d}問）`;
  const zs = Q.filter(q => q.z);
  $('traps').innerHTML = TRAP.slice(1).map((t, i) => { const a = zs.filter(q => q.z === i + 1), did = a.filter(q => S.stat[q.id]?.n), bad = did.filter(q => !S.stat[q.id].good).length; return `<div class="unit"><span>${t} <span class="sub">${did.length ? `解いた${did.length}問のうち、今も苦手${bad}問` : `${a.length}問、まだ手つかず`}</span></span>${bar(a)}<button data-z="${i + 1}" aria-label="わな「${t}」の問題を解く">解く</button></div>`; }).join('');
  const nw = Q.filter(q => q.u === NEN); $('nenS').textContent = `${good(nw)}/${nw.length}問`;
  const rv = Q.filter(q => q.r);
  $('rev').innerHTML = uniq(rv.map(q => q.s)).map(s => { const a = rv.filter(q => q.s === s); return `<div class="unit"><span>${esc(s)} <span class="sub">${good(a)}/${a.length}問</span></span>${bar(a)}<button data-r="${esc(s)}" aria-label="${esc(s)}の間違い直しをする">直す</button></div>`; }).join('');
  const opened = [...document.querySelectorAll('#units details[open]')].map(x => x.dataset.s);
  $('units').innerHTML = uniq(Q.map(q => q.s)).map(s => { const all = Q.filter(q => q.s === s); return `<details class="n" data-s="${esc(s)}" ${opened.includes(s) ? 'open' : ''}><summary>${esc(s)}　<span class="sub">${good(all)}/${all.length}問</span></summary>` + uniq(all.map(q => q.u)).map(u => { const a = all.filter(q => q.u === u); return `<div class="unit"><span>${esc(u)} <span class="sub">${good(a)}/${a.length}問</span></span>${bar(a)}<button data-s="${esc(s)}" data-u="${esc(u)}" aria-label="${esc(s)}の${esc(u)}を解く">解く</button></div>`; }).join('') + '</details>'; }).join('');
  $('note').innerHTML = all.length ? all.map(item).join('') : '<p style="margin-top:12px">まだ空っぽや。まずは「今日の分をやる」からいこか。</p>';
  Sync.draw(); show('home'); }

// まだ解いてへん問題、間違えた問題を先に出す
const rank = a => mix(a).map(q => [S.stat[q.id] ? (S.stat[q.id].good ? 2 : 1) : (q.w ? -1 : q.r ? -.5 : 0), q]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const group = a => { const seen = [], r = []; for (const q of a) { if (!q.p) r.push(q); else if (!seen.includes(q.p)) { seen.push(q.p); r.push(...a.filter(x => x.p === q.p)); } } return r; };
// 1日1回、16回で本番。n は 0 から数えた回
const next = () => { const i = D.findIndex((_, n) => !S.done[n]); return i < 0 ? D.length : i; };
// 初めての回は「この版で解いた記録(at)がまだない問題」、終わった回の解き直しは「今回まだの問題(part)」を出す
const rest = n => D[n].filter(id => S.done[n] ? S.part.n !== n || !S.part[id] : !S.stat[id]?.at).map(id => by[id]);
const tidy = () => D.forEach((_, n) => { if (!S.done[n] && !rest(n).length) S.done[n] = day(); });
// 復習は、全体が40分をこえない分だけ先に入れる。残りは「復習だけやる」から
const review = n => { const r = []; for (const q of due().filter(q => !D[n].includes(q.id) && !today0(q.id))) { if (need([...r, q, ...rest(n)]) > 40) break; r.push(q); } return r; };
const today0 = id => (S.stat[id]?.at || 0) >= new Date().setHours(0, 0, 0, 0); // 今日もう解いた問題は、つづきの頭に出さない
const need = l => { const p = run; run = { l, i: 0 }; let t = 0; l.forEach((q, i) => { run.i = i; cur = q; t += goal() / .8 + 40; }); run = p; return Math.round(t / 60); };
// 新しい問題が先、復習はそのあと。前回、答えずにやめた問題は後ろに回して、同じ問題から始まらんようにする
const SEEN = 'kyotsu-seen';
const seen = v => { try { if (v === undefined) return localStorage.getItem(SEEN); v ? localStorage.setItem(SEEN, v) : localStorage.removeItem(SEEN); } catch (e) {} };
const back = (l, id) => { const q = by[id]; if (!q) return l; const same = x => x.id === id || (q.p && x.p === q.p); return [...l.filter(x => !same(x)), ...l.filter(same)]; };
function setRun(n) { if (S.part.n !== n) S.part = { n }; const id = seen(); start([...back(rest(n), id), ...back(review(n), id)], n); }
function today() { setRun(Math.min(next(), D.length - 1)); }
function start(l, set = -1) { if (!l.length) return; run = { l, i: 0, ok: 0, bad: [], set }; ask(); }

// 目標時間は、ふつうに解く時間の8割。同じ文章の2問目からは、読む時間の分も引く
const goal = () => Math.max(20, Math.round((cur.sec - (cur.p && run.l[run.i - 1]?.p === cur.p ? 35 : 0)) * .8 / 5) * 5);
let lim = 0;
// 残り時間のゲージ。半分で黄、残り2割で赤、0になったら帯ごと赤にする
function gauge() { const left = lim - (Date.now() - t0) / 1000, r = Math.max(0, left / lim);
  $('gauge').firstChild.style.width = r * 100 + '%';
  $('clock').textContent = left > 0 ? `あと ${Math.ceil(left)}秒` : `時間切れ ＋${Math.floor(-left)}秒`;
  $('top').dataset.t = left <= 0 ? 'over' : r <= .2 ? 'low' : r <= .5 ? 'half' : 'ok'; }
// 放送問題（q.au）。端末の読み上げ機能で1回だけ流し、流し終わったら時計を動かす
const TTS = window.speechSynthesis; let talk = 0;
const hush = () => { talk++; try { TTS?.cancel(); } catch (e) {} };
const parts = t => t.split(/(?=\b[MW]: )/).map(x => ({ w: x[0] === 'W' && x[1] === ':', t: x.replace(/^[MW]: /, '').trim() })).filter(x => x.t);
function speak(text, end, fail) { hush(); const me = talk; let began = false; const l = parts(text);
  if (!TTS || !window.SpeechSynthesisUtterance) return fail();
  const en = TTS.getVoices().filter(v => /^en/i.test(v.lang)), us = en.filter(v => /US/i.test(v.lang)), vs = us.length ? us : en;
  const one = i => { if (me !== talk) return; if (i >= l.length) return end(); const u = new SpeechSynthesisUtterance(l[i].t); u.lang = 'en-US'; u.rate = .95; u.pitch = l[i].w ? 1.25 : .85;
    const v = vs.length > 1 ? (l[i].w ? vs.find(v => /samantha|female|zira|aria|jenny|ava/i.test(v.name)) : vs.find(v => /\bmale|david|guy|alex|aaron|fred/i.test(v.name))) || vs[0] : vs[0]; if (v) u.voice = v;
    u.onstart = () => { began = true; }; u.onend = () => one(i + 1); u.onerror = () => { if (me === talk) { hush(); fail(); } }; TTS.speak(u); };
  one(0); setTimeout(() => { if (me === talk && !began) { hush(); fail(); } }, 4000); }
const script = () => `<p class="cap">放送文</p><p class="scr">${parts(cur.au).map(x => (/\b[MW]: /.test(cur.au) ? (x.w ? '女：' : '男：') : '') + esc(x.t)).join('<br>')}</p>`;
let heard = true;
const begin = () => { heard = true; t0 = Date.now(); clearInterval(tick); gauge(); tick = setInterval(gauge, 200); ready(); };
const ready = () => { $('bSure').disabled = $('bHmm').disabled = !heard || pick.length < (cur.order ? opts.length : 1); };
$('bPlay').onclick = () => { const id = cur.id, after = !$('fb').hidden; $('bPlay').disabled = true; $('bPlay').textContent = '放送中…';
  speak(cur.au, () => { if (cur.id !== id) return; $('bPlay').textContent = after || !$('fb').hidden ? 'もう一回聞く' : '放送は終わり。1回だけやで'; $('bPlay').disabled = $('fb').hidden; if (!heard) begin(); },
    () => { if (cur.id !== id) return; $('bPlay').hidden = true; $('scr').innerHTML = '<p class="cap">この画面では音が出されへんから、文字で出すで。1回だけ読んで答えてな。</p>' + script(); if (!heard) begin(); }); };
const NEG = q => /適当でないもの/.test(q.q);
function ask() { if (run.i < run.l.length && run.set >= 0) seen(run.l[run.i].id);
  if (run.i >= run.l.length) return finish();
  cur = run.l[run.i]; pick = []; const k = isK(cur);
  opts = cur.fix ? [...cur.o].sort() : mix(cur.o); if (cur.order) while (opts.join() === cur.o.join()) opts = mix(cur.o);
  $('pos').textContent = `${run.i + 1} / ${run.l.length}問`;
  $('chips').innerHTML = `<span class="chip">${esc(cur.s)}・${esc(cur.u)}</span>` + (NEG(cur) ? '<span class="chip ng">×を選ぶ問題</span>' : '');
  $('psg').hidden = !cur.p; if (cur.p) { const same = run.l[run.i - 1]?.p === cur.p; $('psg').open = !same || $('psg').open; $('pT').textContent = P[cur.p].t + '（タップで開閉）'; $('pX').innerHTML = esc(P[cur.p].x).replace(/\n/g, '<br>') + (P[cur.p].h || ''); }
  $('q').innerHTML = paras(cur.q, k) + (cur.code ? `<pre>${esc(cur.code)}</pre>` : ''); $('fig').innerHTML = cur.f || '';
  const memo = !cur.order && !cur.fix && opts.some(x => x.length > 14);
  $('opts').innerHTML = opts.map((t, i) => `<div class="o"><button class="pick" data-i="${i}" aria-pressed="false"><i>${cur.order ? '' : i + 1}</i><span>${rich(cur.fix ? t.slice(2) : t, k)}</span></button>${memo ? `<button class="memo" data-m="${i}" aria-label="選択肢${i + 1}の○×メモ。今は空白">　</button>` : ''}</div>`).join('');
  $('hint').textContent = cur.order ? '順番どおりにタップ。もう一度タップしたら取り消せるで。' : memo ? '右の点線は○×メモ。全部に付けてから選ぼか。' : '';
  $('bSure').disabled = $('bHmm').disabled = true; $('act').hidden = false; $('fb').hidden = true;
  hush(); lim = goal(); clearInterval(tick); $('top').classList.remove('stop'); $('trap').hidden = true; $('scr').innerHTML = ''; $('aud').hidden = !cur.au; heard = !cur.au;
  if (heard) begin(); else { t0 = Date.now(); gauge(); $('clock').textContent = '放送を待ってるで'; $('bPlay').hidden = false; $('bPlay').disabled = false; $('bPlay').textContent = '▶ 放送を聞く（1回だけ）'; $('hint').textContent = '先に選択肢を読んで、何を聞き取るか決めてから押そか。'; }
  show('play'); }
$('opts').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled || !$('fb').hidden) return;
  if (b.dataset.m) { const m = { '　': '○', '○': '×', '×': '　' }[b.textContent]; b.textContent = m; b.setAttribute('aria-label', `選択肢${+b.dataset.m + 1}の○×メモ。今は${{ '　': '空白', '○': 'まる', '×': 'ばつ' }[m]}`); return; }
  const i = +b.dataset.i; pick = cur.order ? (pick.includes(i) ? pick.filter(x => x !== i) : [...pick, i]) : [i];
  document.querySelectorAll('.pick').forEach((p, k) => { const n = pick.indexOf(k); p.setAttribute('aria-pressed', n >= 0); if (cur.order) p.firstChild.textContent = n >= 0 ? n + 1 : ''; });
  ready(); };
function answer(sure) {
  if (!$('fb').hidden || !heard) return; clearInterval(tick); gauge(); $('top').classList.add('stop');
  const s = Math.round((Date.now() - t0) / 1000), mine = pick.map(i => opts[i]).join('→'), ok = mine === right(cur), id = cur.id, t = S.stat[id] ||= { n: 0, miss: 0 }, n = S.note[id]; let m = '';
  t.n++; t.at = Date.now(); t.good = ok && sure; if (ok) run.ok++; else { t.miss++; t.last = mine; run.bad.push(cur); }
  if (ok && sure) { if (n && n.due <= day()) { n.s++; if (n.s >= 3) { delete S.note[id]; S.grad[id] = 1; m = '3回続けて正解。ノートから卒業や！'; } else { n.due = day(n.s); m = `続けて正解 ${n.s}/3。次は${n.s === 1 ? '明日' : '2日後'}に出すで。`; } } else if (n) m = '次の復習日に、もう一回確かめよか。'; }
  else { S.note[id] = { s: 0, due: day(ok ? 1 : 0) }; delete S.grad[id]; m = ok ? '明日の復習に入れといた。' : '復習ノートに入れといた。'; }
  m += `　かかった時間は${s}秒、目標は${lim}秒。${s > lim ? `あと${s - lim}秒縮めよか。` : '時間も合格や。'}`; run.t = (run.t || 0) + s; run.g = (run.g || 0) + lim;
  if (run.set >= 0 && D[run.set].includes(id)) { if (S.part.n !== run.set) S.part = { n: run.set }; S.part[id] = 1; if (!rest(run.set).length) { S.done[run.set] = day(); S.part = {}; } }
  run.i++; if (seen() === id) seen(''); save();
  document.querySelectorAll('.o').forEach((o, k) => { const p = o.querySelector('.pick'), sp = p.lastChild; p.disabled = true; const mm = o.querySelector('.memo'); if (mm) mm.disabled = true;
    if (cur.order) { const c = cur.o.indexOf(opts[k]), h = pick[c] === k; o.classList.add(h ? 'hit' : 'miss'); sp.insertAdjacentHTML('beforeend', `<small>${h ? '○' : `× 正しくは${c + 1}番`}</small>`); }
    else if (opts[k] === cur.o[0]) { o.classList.add('hit'); sp.insertAdjacentHTML('beforeend', '<small>○ 正解</small>'); } else if (pick[0] === k) { o.classList.add('miss'); sp.insertAdjacentHTML('beforeend', '<small>× 選んだ答え</small>'); } });
  if (cur.fa) $('fig').innerHTML = cur.fa;
  if (cur.au) { $('scr').innerHTML = script(); if (!$('bPlay').hidden) { $('bPlay').textContent = 'もう一回聞く'; $('bPlay').disabled = false; } }
  $('trap').hidden = !cur.z; $('trap').innerHTML = cur.z ? `<b>わな</b>${TRAP[cur.z]}` : '';
  $('res').textContent = ok ? '正解や！' : '不正解や'; $('cheer').textContent = ok ? (sure ? any(YES) : LUCK) : any(NO); $('ex').textContent = cur.e; $('tip').hidden = !cur.t; $('tipT').textContent = cur.t || ''; $('nt').textContent = m;
  $('bNext').textContent = run.i < run.l.length ? '次へ' : '結果を見る'; $('act').hidden = true; $('fb').hidden = false; $('res').focus({ preventScroll: true }); $('fb').scrollIntoView({ block: 'nearest' }); }
function finish() { clearInterval(tick); hush(); Sync.now(); const n = run.l.length, p = run.ok / n;
  $('win').hidden = p < 1; $('eH').textContent = `${n}問中 ${run.ok}問正解`; const mm = x => `${Math.floor(x / 60)}分${x % 60}秒`; $('eS').textContent = `かかった時間 ${mm(run.t)}（目標 ${mm(run.g)}）`; $('eT').textContent = p === 1 ? '今日はもう閉じて、ほかの科目に行ってよし。' : p >= .7 ? 'ええ感じや。間違えた分だけ、寝る前にもう一回見とこか。' : 'ここで転んだ分、本番では転ばへん。解説のコツだけ、声に出して読んどこか。';
  $('eL').innerHTML = run.bad.map(item).join(''); show('end'); }
$('traps').onclick = e => { const b = e.target.closest('button'); if (b) start(rank(Q.filter(q => q.z === +b.dataset.z)).slice(0, 10)); };
$('bSure').onclick = () => answer(true); $('bHmm').onclick = () => answer(false); $('bNext').onclick = ask; $('bQuit').onclick = $('bHome').onclick = home;
$('bToday').onclick = today; $('sets').onclick = e => { const b = e.target.closest('button'); if (b) setRun(+b.dataset.n); }; $('bDue').onclick = () => start(group(due()));
$('bNen').onclick = () => start(group(rank(Q.filter(q => q.u === NEN)).slice(0, 10)));
$('rev').onclick = e => { const b = e.target.closest('button'); if (b) start(group(rank(Q.filter(q => q.r && q.s === b.dataset.r)).slice(0, 10))); };
$('units').onclick = e => { const b = e.target.closest('button'); if (b) start(group(rank(Q.filter(q => q.s === b.dataset.s && q.u === b.dataset.u)).slice(0, 10))); };
$('bOut').onclick = async () => { const c = $('code'); c.value = JSON.stringify(S); c.select(); try { await navigator.clipboard.writeText(c.value); $('ioMsg').textContent = 'コピーしたで。'; } catch (e) { $('ioMsg').textContent = '上の文字を全部選んでコピーしてな。'; } };
$('bIn').onclick = () => { try { const o = JSON.parse($('code').value); if (!o.stat || !o.note) throw 0; S = clean(o); save(); home(); $('ioMsg').textContent = '読みこんだで。'; } catch (e) { $('ioMsg').textContent = '記録の文字がおかしいみたいや。全部コピーできてるか確かめてな。'; } };
fetch('questions.json?v=7').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { Q = d.q; P = d.p; D = d.d; by = Object.fromEntries(Q.map(q => [q.id, q])); $('msg').hidden = true; home(); Sync.init(); })
.catch(() => { $('msg').textContent = '問題を読みこまれへんかったわ。電波を確かめて、開き直してみてな。'; });
}
