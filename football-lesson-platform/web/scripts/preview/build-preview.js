const fs = require('fs');
const D = process.argv[2];
const PUBLIC = process.argv[3] === '--public';
const OUTFILE = PUBLIC ? '/index-public.html' : '/index.html';
const isOps = (k) => /^(coach-(center|schedule|products|settlements|profile)|admin-)/.test(k);
let sections = fs.readFileSync(D + '/sections.html', 'utf8');
if (PUBLIC) {
  sections = sections.split('\n').filter((l) => { const m = l.match(/^<section data-view="([^"]+)"/); return !m || !isOps(m[1]); }).join('\n');
  // 공유용에서는 코치센터·관리자 링크를 '준비 중'으로
  sections = sections.replace(/href="#(coach-center|coach-schedule|coach-products|coach-settlements|coach-profile|admin-[a-z-]+)"/g, 'href="#soon"');
}
const css = fs.readFileSync(D + '/app.css', 'utf8').replace(/@font-face\s*\{[^}]*__nextjs_font[^}]*\}/g, '');
const meta = JSON.parse(fs.readFileSync(D + '/meta.json', 'utf8'));

const soon = (key, title, items) => `<section data-view="${key}" hidden>
<div class="kp-soon"><a href="#home" class="kp-back">← 홈으로</a><h1>${title}</h1><p>지금 만들고 있는 화면입니다. 완성되면 이 미리보기에 추가됩니다.</p><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul></div></section>`;

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>킥업 미리보기</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.min.css">
<style>
/* VOICE: 실제 서비스 화면 그대로 / IDEA: 킥업 웹앱의 클릭 가능한 스냅샷 / PICTURE: 화면 자체 / COLOUR and TYPE: 킥업 앱의 초록·Pretendard / LAYOUT: 모바일 우선 단일 열 */
:root{color-scheme:light}
${css}
section[data-view][hidden]{display:none!important}
.kp-pill{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:50;display:flex;align-items:center;gap:4px;background:#0f172a;color:#cbd5e1;font:600 13px/1.2 Pretendard,system-ui,sans-serif;padding:5px 5px 5px 14px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.25);white-space:nowrap}
.kp-pill span{margin-right:4px;font-weight:500;font-size:12px}
.kp-pill a{color:#fff;text-decoration:none;padding:8px 12px;border-radius:999px}
.kp-pill a.on{background:#16b35a}
body{padding-bottom:64px}
.kp-toast{position:fixed;left:50%;bottom:62px;transform:translateX(-50%);z-index:51;background:#0e9447;color:#fff;font:500 14px/1.4 Pretendard,system-ui,sans-serif;padding:10px 16px;border-radius:12px;max-width:min(92vw,420px);text-align:center;opacity:0;transition:opacity .2s;pointer-events:none}
.kp-toast.on{opacity:1}
.kp-soon{max-width:640px;margin:0 auto;padding:40px 20px 120px;font-family:Pretendard,system-ui,sans-serif;color:#0f172a}
.kp-soon h1{font-size:28px;margin:16px 0 8px}.kp-soon p{color:#475569}.kp-soon li{margin:6px 0}
.kp-back{color:#0e9447;font-weight:600;text-decoration:none}
@media (prefers-reduced-motion:reduce){.kp-toast{transition:none}}
</style>
</head>
<body class="${meta.bodyClass}">
${sections}
${soon('soon', '준비 중인 화면', ['곧 추가됩니다.'])}
${PUBLIC ? '<div class="kp-pill"><span style="margin:4px 10px 4px 0">킥업 미리보기 · 입력 내용은 저장되지 않아요</span></div>' : '<nav class="kp-pill" aria-label="보기 전환"><span>미리보기 · 저장 안 됨</span><a href="#home" data-role="member">학부모</a><a href="#coach-center" data-role="coach">코치</a><a href="#admin-home" data-role="admin">관리자</a></nav>'}
<div class="kp-toast" id="kp-toast" role="status"></div>
<script>
{
  const views = [...document.querySelectorAll('section[data-view]')];
  const keys = new Set(views.map((v) => v.dataset.view));
  const toastEl = document.getElementById('kp-toast');
  let timer;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => toastEl.classList.remove('on'), 2600); };
  const show = () => {
    const k = location.hash.slice(1);
    const key = keys.has(k) ? k : 'home';
    for (const v of views) v.hidden = v.dataset.view !== key;
    const role = key.startsWith('coach-') && !/^coach-\d/.test(key) ? 'coach' : key.startsWith('admin-') ? 'admin' : 'member';
    for (const a of document.querySelectorAll('.kp-pill a')) a.classList.toggle('on', a.dataset.role === role);
    window.scrollTo(0, 0);
  };
  // 코치 목록 필터 (지역·연령·경력) — 미리보기에서는 브라우저에서 바로 거른다
  const filter = { region: '', age: '', level: '' };
  let chipClicked = false;
  const coachesView = document.querySelector('section[data-view="coaches"]');
  const chips = coachesView ? [...coachesView.querySelectorAll('a[data-dim]')] : [];
  const activeCls = chips.find((c) => c.dataset.val === '')?.className ?? '';
  const inactiveCls = chips.find((c) => c.dataset.val !== '')?.className ?? '';
  let emptyEl = null;
  const applyFilter = () => {
    if (!coachesView) return;
    for (const c of chips) c.className = filter[c.dataset.dim] === c.dataset.val ? activeCls : inactiveCls;
    const cards = [...coachesView.querySelectorAll('a[data-regions]')];
    let shown = 0;
    for (const a of cards) {
      const ok = (!filter.region || a.dataset.regions.split(',').includes(filter.region))
        && (!filter.age || a.dataset.ages.split(',').includes(filter.age))
        && (!filter.level || a.dataset.level === filter.level);
      a.hidden = !ok;
      if (ok) shown++;
    }
    const grid = cards[0]?.parentElement;
    if (grid) {
      if (!emptyEl) {
        emptyEl = document.createElement('p');
        emptyEl.className = 'rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400';
        emptyEl.textContent = '조건에 맞는 코치가 없습니다.';
        grid.after(emptyEl);
      }
      emptyEl.hidden = shown > 0;
    }
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-dim]');
    if (!a) return;
    if (!a.closest('section[data-view="coaches"]')) { filter.region = ''; filter.age = ''; filter.level = ''; }
    filter[a.dataset.dim] = a.dataset.val;
    chipClicked = true;
    if (location.hash === '#coaches') { applyFilter(); e.preventDefault(); }
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#coaches') {
      if (!chipClicked) { filter.region = ''; filter.age = ''; filter.level = ''; }
      applyFilter();
    }
    chipClicked = false;
    show();
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (/로그아웃/.test(f.textContent)) { location.hash = 'login'; return; }
    const next = f.dataset.next;
    if (next && keys.has(next)) { location.hash = next; return; }
    toast('미리보기에서는 저장되지 않아요. PC 실행 버전에서는 실제로 처리됩니다.');
  });
  show();
}
</script>
</body>
</html>`;
fs.writeFileSync(D + OUTFILE, html);
console.log('index.html', html.length);
