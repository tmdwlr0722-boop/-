/* eslint-disable @typescript-eslint/no-require-imports */
// capture.js가 만든 A안·B안 화면을 합쳐, 해시로 이동하는 단일 미리보기 HTML을 만든다.
const fs = require('fs');
const path = require('path');
const D = process.argv[2];
const PUBLIC = process.argv[3] === '--public';
const OUTFILE = PUBLIC ? '/index-public.html' : '/index.html';
const isOps = (k) => /^(b-)?(coach-(center|schedule|products|settlements|profile)|admin-)/.test(k);
const VARIANTS = ['A', 'B'].filter((v) => fs.existsSync(`${D}/sections-${v}.json`));
// 화면(section) 단위로 고른다. 예전엔 줄 단위로 걸러서, 여러 줄짜리 화면(코치 소개 입력칸 등)의
// 첫 줄만 빠지고 나머지 내용이 화면 밖으로 새어 나와 모든 페이지 아래에 붙는 버그가 있었다.
const views = (v) => JSON.parse(fs.readFileSync(`${D}/sections-${v}.json`, 'utf8')).filter((x) => !PUBLIC || !isOps(x.key));
let sections = VARIANTS.map((v) => `<div class="kp-v" data-variant="${v}">\n${views(v).map((x) => x.html).join('\n')}\n</div>`).join('\n');
if (PUBLIC) {
  // 공유용에서는 코치센터·관리자 링크를 '준비 중'으로
  sections = sections.replace(/href="#(?:b-)?(coach-center|coach-schedule|coach-products|coach-settlements|coach-profile|admin-[a-z-]+)"/g, 'href="#soon"');
}
// 앱 CSS의 @font-face는 /_next 경로라 미리보기에서 못 쓰므로 제거하고, 컨덴스드 숫자 서체만 직접 넣는다
const css = [...new Set(VARIANTS.flatMap((v) => fs.readFileSync(`${D}/app-${v}.css`, 'utf8').split(/(?=@font-face)/)))]
  .join('')
  .replace(/@font-face\s*\{[^}]*\}/g, '');
const fontDir = path.join(__dirname, '../../node_modules/@fontsource/barlow-condensed/files');
const barlow = [['600', 'normal'], ['800', 'normal'], ['800', 'italic']]
  .map(([w, st]) => `@font-face{font-family:"Barlow Condensed";font-weight:${w};font-style:${st};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`${fontDir}/barlow-condensed-latin-${w}-${st}.woff2`).toString('base64')}) format("woff2")}`)
  .join('\n');
const meta = JSON.parse(fs.readFileSync(`${D}/meta-${VARIANTS[0]}.json`, 'utf8'));

const soon = (key, title, items) => `<section data-view="${key}" hidden>
<div class="kp-soon"><a href="#home" class="kp-back">← 홈으로</a><h1>${title}</h1><p>지금 만들고 있는 화면입니다. 완성되면 이 미리보기에 추가됩니다.</p><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul></div></section>`;

const abSwitch = VARIANTS.length > 1 ? '<span class="kp-ab" role="group" aria-label="디자인 안"><a href="#" data-ab="A">A안</a><a href="#" data-ab="B">B안</a></span>' : '';
const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>킥업 미리보기 (A/B)</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.min.css">
<style>
/* VOICE: 실제 서비스 화면 그대로 / IDEA: 킥업 웹앱의 클릭 가능한 스냅샷 / PICTURE: 화면 자체 / COLOUR and TYPE: A안 초록 / B안 잉크·볼트, Pretendard + Barlow Condensed / LAYOUT: 모바일 우선 단일 열 */
:root{color-scheme:light}
${barlow}
${css}
section[data-view][hidden]{display:none!important}
.kp-pill{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:50;display:flex;align-items:center;gap:4px;background:#0f172a;color:#cbd5e1;font:600 13px/1.2 Pretendard,system-ui,sans-serif;padding:5px 5px 5px 14px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.25);white-space:nowrap}
.kp-pill span{margin-right:4px;font-weight:500;font-size:12px}
.kp-pill a{color:#fff;text-decoration:none;padding:8px 12px;border-radius:999px}
.kp-pill a.on{background:#16b35a}
body{padding-bottom:0;background:#f8fafc}
.kp-v>section{background:var(--page-bg);min-height:100vh;padding-bottom:64px;display:flex;flex-direction:column}
.kp-ab{display:flex;gap:2px;margin-left:6px;padding:3px;background:#1e293b;border-radius:999px}
.kp-pill .kp-ab a{padding:6px 10px}
.kp-pill .kp-ab a.on{background:#d4ff3a;color:#0b1220}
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
${PUBLIC
  ? `<nav class="kp-pill" aria-label="디자인 전환"><span>킥업 미리보기 · 저장 안 됨</span>${abSwitch}</nav>`
  : `<nav class="kp-pill" aria-label="보기 전환"><span>미리보기</span><a href="#home" data-role="member">학부모</a><a href="#coach-center" data-role="coach">코치</a><a href="#admin-home" data-role="admin">관리자</a>${abSwitch}</nav>`}
<div class="kp-toast" id="kp-toast" role="status"></div>
<script>
{
  const views = [...document.querySelectorAll('section[data-view]')];
  const keys = new Set(views.map((v) => v.dataset.view));
  const toastEl = document.getElementById('kp-toast');
  let timer;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => toastEl.classList.remove('on'), 2600); };
  const base = (k) => k.replace(/^b-/, '');
  const ab = (k) => (k.startsWith('b-') ? 'B' : 'A');
  const withAb = (k, v) => (k === 'soon' ? k : (v === 'B' ? 'b-' : '') + base(k));
  const show = () => {
    const k = location.hash.slice(1);
    const key = keys.has(k) ? k : keys.has(withAb('home', ab(k))) ? withAb('home', ab(k)) : views[0].dataset.view;
    for (const v of views) v.hidden = v.dataset.view !== key;
    const b = base(key);
    if (key !== 'soon') cur = ab(key);
    const role = b.startsWith('coach-') && !/^coach-\d/.test(b) ? 'coach' : b.startsWith('admin-') ? 'admin' : 'member';
    for (const a of document.querySelectorAll('.kp-pill a[data-role]')) {
      a.classList.toggle('on', a.dataset.role === role);
      a.setAttribute('href', '#' + withAb(a.getAttribute('href').slice(1), cur));
    }
    for (const a of document.querySelectorAll('.kp-pill a[data-ab]')) a.classList.toggle('on', a.dataset.ab === cur);
    window.scrollTo(0, 0);
  };
  let cur = 'A';
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-ab]');
    if (!a) return;
    e.preventDefault();
    const k = location.hash.slice(1) || 'home';
    const target = withAb(k === 'soon' ? 'home' : k, a.dataset.ab);
    location.hash = keys.has(target) ? target : withAb('home', a.dataset.ab);
  });
  // 코치 목록 필터 (지역·연령·경력) — 미리보기에서는 브라우저에서 바로 거른다
  const filter = { region: '', age: '', level: '' };
  let chipClicked = false;
  const empties = new Map();
  const applyFilter = () => {
    const coachesView = document.querySelector('section[data-view="' + location.hash.slice(1) + '"]');
    if (!coachesView) return;
    const chips = [...coachesView.querySelectorAll('a[data-dim]')];
    const activeCls = chips.find((c) => c.dataset.val === '')?.dataset.cls ?? (chips.find((c) => c.dataset.val === '')?.className ?? '');
    const inactiveCls = chips.find((c) => c.dataset.val !== '')?.dataset.cls ?? (chips.find((c) => c.dataset.val !== '')?.className ?? '');
    for (const c of chips) if (!c.dataset.cls) c.dataset.cls = c.className;
    let emptyEl = empties.get(coachesView);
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
        empties.set(coachesView, emptyEl);
      }
      emptyEl.hidden = shown > 0;
    }
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-dim]');
    if (!a) return;
    if (!/^(b-)?coaches$/.test(a.closest('section[data-view]')?.dataset.view ?? '')) { filter.region = ''; filter.age = ''; filter.level = ''; }
    filter[a.dataset.dim] = a.dataset.val;
    chipClicked = true;
    if (/^#(b-)?coaches$/.test(location.hash)) { applyFilter(); e.preventDefault(); }
  });
  window.addEventListener('hashchange', () => {
    if (/^#(b-)?coaches$/.test(location.hash)) {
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
