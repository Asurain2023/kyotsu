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
const blank = () => ({ stat: {}, note: {}, grad: {}, done: {}, part: {} });
const clean = o => { const b = blank(); if (o && typeof o === 'object') for (const k in b) if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) b[k] = o[k]; for (const k in b.note) if (typeof b.note[k]?.due !== 'string') delete b.note[k]; return b; };
let S = blank(), Q = [], P = {}, D = [],  by = {}, run = null, cur, opts, pick = [], t0 = 0, tick = 0, noStore = false;
try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { noStore = true; } };
const show = v => { for (const k of ['home', 'play', 'end']) $(k).hidden = k !== v; $('head').hidden = v !== 'home'; scrollTo(0, 0); };
// 文字の飾り。**太字**は下線、漢字問題の【 】は傍線にする
const rich = (s, kanji) => { s = esc(s).replace(/\*\*(.+?)\*\*/g, '<em>$1</em>'); return kanji ? s.replace(/【(.+?)】/g, '<u>$1</u>') : s; };
const paras = (s, k) => s.split('\n').filter(Boolean).map(x => `<p>${rich(x, k)}</p>`).join('');
const isK = q => q.u === '漢字';
const right = q => q.order ? q.o.join('→') : q.o[0];
const noted = () => Q.filter(q => S.note[q.id]);
const due = () => noted().filter(q => S.note[q.id].due <= day());
const good = a => a.filter(q => S.stat[q.id]?.good).length;
const uniq = a => [...new Set(a)];
const bar = a => `<div class="bar"><i style="width:${good(a) / a.length * 100}%"></i></div>`;

function item(q) { const n = S.note[q.id], t = S.stat[q.id] || {};
  return `<details class="n"><summary>${esc(q.s)}　${rich(q.q.split('\n')[0], 0)}</summary>${q.p ? `<p class="sub">（${esc(P[q.p].t)}つきの問題）</p>` : ''}<p class="a">正解：${rich(right(q), isK(q))}</p>${t.last ? `<p>前に選んだ答え：${rich(t.last, isK(q))}</p>` : ''}<p>${esc(q.e)}</p>${q.t ? `<p class="tip"><b>コツ</b>${esc(q.t)}</p>` : ''}${n ? `<p class="sub">続けて正解 ${Number(n.s) || 0}/3、次の復習 ${n.due <= day() ? '今日' : esc(n.due.slice(5).replace('-', '/'))}</p>` : ''}</details>`; }

function home() { run = null; clearInterval(tick);
  const n = new Date(), left = Math.round((new Date(...EXAM) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  $('days').innerHTML = left > 0 ? `本番まで、あと <b>${left}</b> 日` : left > -2 ? '本番の日や。いつもどおりやれば大丈夫。' : '共通テスト、おつかれさん！';
  $('sheet').hidden = left <= 0 || left > 20; $('sheet').innerHTML = Array.from({ length: 20 }, (_, i) => `<i class="${i < 20 - left ? 'on' : ''}"></i>`).join('');
  const d = due().length, all = noted();
  const k = next(), all20 = k >= D.length, t = all20 ? D.length - 1 : k, l = all20 ? [] : rest(t), rv0 = all20 ? [] : review(t), on = Math.min(D.length, Math.max(1, D.length + 1 - left)), late = on - 1 - k, half = !all20 && l.length < D[t].length;
  $('tH').textContent = all20 ? '20回、ぜんぶ終わった！' : `第${t + 1}回${half ? '（つづきから）' : ''}`;
  $('tInfo').textContent = (all20 ? '残りの日は、復習と「間違い直し」で仕上げよか。' : `${uniq(l.map(q => q.s)).map(s => `${s}${l.filter(q => q.s === s).length}問`).join('、')}${rv0.length ? `、復習${rv0.length}問` : ''}。解説を読む時間も入れて、約${need([...rv0, ...l])}分や。`)
    + (all20 || left <= 0 ? '' : S.done[k - 1] === day() && late < 0 ? '今日の分は終わってるで。先に進んでもええし、休んでもええ。' : late > 0 ? `予定より${late}回おくれてる。1日2回の日をつくったら追いつくで。` : '途中でやめても、続きから始められるで。') + (noStore ? '（この画面やと、記録を残されへんねん）' : '');
  $('bToday').hidden = all20; $('bToday').textContent = half ? '続きをやる' : 'この回をやる';
  $('sets').innerHTML = D.map((_, i) => `<button data-n="${i}" class="${S.done[i] ? 'ok' : i === t && !all20 ? 'now' : ''}" aria-label="第${i + 1}回${S.done[i] ? '。終わった' : ''}">${i + 1}</button>`).join('');
  $('bDue').disabled = !d; $('bDue').textContent = `復習だけやる（${d}問）`;
  const rv = Q.filter(q => q.r);
  $('rev').innerHTML = uniq(rv.map(q => q.s)).map(s => { const a = rv.filter(q => q.s === s); return `<div class="unit"><span>${esc(s)} <span class="sub">${good(a)}/${a.length}問</span></span>${bar(a)}<button data-r="${esc(s)}" aria-label="${esc(s)}の間違い直しをする">直す</button></div>`; }).join('');
  $('units').innerHTML = uniq(Q.map(q => q.s)).map(s => `<h3>${esc(s)}</h3>` + uniq(Q.filter(q => q.s === s).map(q => q.u)).map(u => { const a = Q.filter(q => q.s === s && q.u === u); return `<div class="unit"><span>${esc(u)} <span class="sub">${good(a)}/${a.length}問</span></span>${bar(a)}<button data-s="${esc(s)}" data-u="${esc(u)}" aria-label="${esc(s)}の${esc(u)}を解く">解く</button></div>`; }).join('')).join('');
  $('note').innerHTML = all.length ? all.map(item).join('') : '<p style="margin-top:12px">まだ空っぽや。まずは「今日の分をやる」からいこか。</p>';
  show('home'); }

// まだ解いてへん問題、間違えた問題を先に出す
const rank = a => mix(a).map(q => [S.stat[q.id] ? (S.stat[q.id].good ? 2 : 1) : (q.w ? -1 : q.r ? -.5 : 0), q]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const group = a => { const seen = [], r = []; for (const q of a) { if (!q.p) r.push(q); else if (!seen.includes(q.p)) { seen.push(q.p); r.push(...a.filter(x => x.p === q.p)); } } return r; };
// 1日1回、20回で本番。n は 0 から数えた回
const next = () => { const i = D.findIndex((_, n) => !S.done[n]); return i < 0 ? D.length : i; };
const rest = n => D[n].filter(id => S.part.n !== n || !S.part[id]).map(id => by[id]);
// 復習は、全体が40分をこえない分だけ先に入れる。残りは「復習だけやる」から
const review = n => { const r = []; for (const q of due().filter(q => !D[n].includes(q.id))) { if (need([...r, q, ...rest(n)]) > 40) break; r.push(q); } return r; };
const need = l => { const p = run; run = { l, i: 0 }; let t = 0; l.forEach((q, i) => { run.i = i; cur = q; t += goal() / .8 + 40; }); run = p; return Math.round(t / 60); };
function setRun(n) { if (S.part.n !== n) S.part = { n }; start([...review(n), ...rest(n)], n); }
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
const NEG = q => /適当でないもの/.test(q.q);
function ask() {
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
  t0 = Date.now(); lim = goal(); clearInterval(tick); $('top').classList.remove('stop'); gauge(); tick = setInterval(gauge, 200);
  show('play'); }
$('opts').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled || !$('fb').hidden) return;
  if (b.dataset.m) { const m = { '　': '○', '○': '×', '×': '　' }[b.textContent]; b.textContent = m; b.setAttribute('aria-label', `選択肢${+b.dataset.m + 1}の○×メモ。今は${{ '　': '空白', '○': 'まる', '×': 'ばつ' }[m]}`); return; }
  const i = +b.dataset.i; pick = cur.order ? (pick.includes(i) ? pick.filter(x => x !== i) : [...pick, i]) : [i];
  document.querySelectorAll('.pick').forEach((p, k) => { const n = pick.indexOf(k); p.setAttribute('aria-pressed', n >= 0); if (cur.order) p.firstChild.textContent = n >= 0 ? n + 1 : ''; });
  $('bSure').disabled = $('bHmm').disabled = pick.length < (cur.order ? opts.length : 1); };
function answer(sure) {
  if (!$('fb').hidden) return; clearInterval(tick); gauge(); $('top').classList.add('stop');
  const s = Math.round((Date.now() - t0) / 1000), mine = pick.map(i => opts[i]).join('→'), ok = mine === right(cur), id = cur.id, t = S.stat[id] ||= { n: 0, miss: 0 }, n = S.note[id]; let m = '';
  t.n++; t.good = ok && sure; if (ok) run.ok++; else { t.miss++; t.last = mine; run.bad.push(cur); }
  if (ok && sure) { if (n && n.due <= day()) { n.s++; if (n.s >= 3) { delete S.note[id]; S.grad[id] = 1; m = '3回続けて正解。ノートから卒業や！'; } else { n.due = day(n.s); m = `続けて正解 ${n.s}/3。次は${n.s === 1 ? '明日' : '2日後'}に出すで。`; } } else if (n) m = '次の復習日に、もう一回確かめよか。'; }
  else { S.note[id] = { s: 0, due: day(ok ? 1 : 0) }; delete S.grad[id]; m = ok ? '明日の復習に入れといた。' : '復習ノートに入れといた。'; }
  m += `　かかった時間は${s}秒、目標は${lim}秒。${s > lim ? `あと${s - lim}秒縮めよか。` : '時間も合格や。'}`; run.t = (run.t || 0) + s; run.g = (run.g || 0) + lim;
  if (run.set >= 0 && D[run.set].includes(id)) { S.part[id] = 1; if (!rest(run.set).length) { S.done[run.set] = day(); S.part = {}; } }
  run.i++; save();
  document.querySelectorAll('.o').forEach((o, k) => { const p = o.querySelector('.pick'), sp = p.lastChild; p.disabled = true; const mm = o.querySelector('.memo'); if (mm) mm.disabled = true;
    if (cur.order) { const c = cur.o.indexOf(opts[k]), h = pick[c] === k; o.classList.add(h ? 'hit' : 'miss'); sp.insertAdjacentHTML('beforeend', `<small>${h ? '○' : `× 正しくは${c + 1}番`}</small>`); }
    else if (opts[k] === cur.o[0]) { o.classList.add('hit'); sp.insertAdjacentHTML('beforeend', '<small>○ 正解</small>'); } else if (pick[0] === k) { o.classList.add('miss'); sp.insertAdjacentHTML('beforeend', '<small>× 選んだ答え</small>'); } });
  if (cur.fa) $('fig').innerHTML = cur.fa;
  $('res').textContent = ok ? '正解や！' : '不正解や'; $('cheer').textContent = ok ? (sure ? any(YES) : LUCK) : any(NO); $('ex').textContent = cur.e; $('tip').hidden = !cur.t; $('tipT').textContent = cur.t || ''; $('nt').textContent = m;
  $('bNext').textContent = run.i < run.l.length ? '次へ' : '結果を見る'; $('act').hidden = true; $('fb').hidden = false; $('res').focus({ preventScroll: true }); $('fb').scrollIntoView({ block: 'nearest' }); }
function finish() { clearInterval(tick); const n = run.l.length, p = run.ok / n;
  $('win').hidden = p < 1; $('eH').textContent = `${n}問中 ${run.ok}問正解`; const mm = x => `${Math.floor(x / 60)}分${x % 60}秒`; $('eS').textContent = `かかった時間 ${mm(run.t)}（目標 ${mm(run.g)}）`; $('eT').textContent = p === 1 ? '今日はもう閉じて、ほかの科目に行ってよし。' : p >= .7 ? 'ええ感じや。間違えた分だけ、寝る前にもう一回見とこか。' : 'ここで転んだ分、本番では転ばへん。解説のコツだけ、声に出して読んどこか。';
  $('eL').innerHTML = run.bad.map(item).join(''); show('end'); }
$('bSure').onclick = () => answer(true); $('bHmm').onclick = () => answer(false); $('bNext').onclick = ask; $('bQuit').onclick = $('bHome').onclick = home;
$('bToday').onclick = today; $('sets').onclick = e => { const b = e.target.closest('button'); if (b) setRun(+b.dataset.n); }; $('bDue').onclick = () => start(group(due()));
$('rev').onclick = e => { const b = e.target.closest('button'); if (b) start(group(rank(Q.filter(q => q.r && q.s === b.dataset.r)).slice(0, 10))); };
$('units').onclick = e => { const b = e.target.closest('button'); if (b) start(group(rank(Q.filter(q => q.s === b.dataset.s && q.u === b.dataset.u)).slice(0, 10))); };
$('bOut').onclick = async () => { const c = $('code'); c.value = JSON.stringify(S); c.select(); try { await navigator.clipboard.writeText(c.value); $('ioMsg').textContent = 'コピーしたで。'; } catch (e) { $('ioMsg').textContent = '上の文字を全部選んでコピーしてな。'; } };
$('bIn').onclick = () => { try { const o = JSON.parse($('code').value); if (!o.stat || !o.note) throw 0; S = clean(o); save(); home(); $('ioMsg').textContent = '読みこんだで。'; } catch (e) { $('ioMsg').textContent = '記録の文字がおかしいみたいや。全部コピーできてるか確かめてな。'; } };
fetch('questions.json?v=4').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { Q = d.q; P = d.p; D = d.d; by = Object.fromEntries(Q.map(q => [q.id, q])); $('msg').hidden = true; home(); })
.catch(() => { $('msg').textContent = '問題を読みこまれへんかったわ。電波を確かめて、開き直してみてな。'; });
}
