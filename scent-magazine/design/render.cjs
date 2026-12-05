// 잔향 JANHYANG — 카드뉴스 렌더러
// 사용법: node design/render.cjs   → output/<post-id>/01.png ... (1080×1350)
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const posts = require('./content.cjs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'output');
const FONT = pathToFileURL(path.join(__dirname, 'fonts')).href;

const C = {
  paper: '#F2EDE4', ink: '#1F1C19', amber: '#A8703F', smoke: '#2B2724', sage: '#8A8F7A',
};

const css = `
@font-face{font-family:'Serif';font-weight:400;src:url(${FONT}/noto-serif-kr-korean-400-normal.woff2)}
@font-face{font-family:'Serif';font-weight:700;src:url(${FONT}/noto-serif-kr-korean-700-normal.woff2)}
@font-face{font-family:'Serif';font-weight:900;src:url(${FONT}/noto-serif-kr-korean-900-normal.woff2)}
@font-face{font-family:'SerifL';font-weight:400;src:url(${FONT}/noto-serif-kr-latin-400-normal.woff2)}
@font-face{font-family:'SerifL';font-weight:700;src:url(${FONT}/noto-serif-kr-latin-700-normal.woff2)}
@font-face{font-family:'SerifL';font-weight:900;src:url(${FONT}/noto-serif-kr-latin-900-normal.woff2)}
@font-face{font-family:'Sans';font-weight:400;src:url(${FONT}/Pretendard-Regular.woff2)}
@font-face{font-family:'Sans';font-weight:500;src:url(${FONT}/Pretendard-Medium.woff2)}
@font-face{font-family:'Sans';font-weight:700;src:url(${FONT}/Pretendard-Bold.woff2)}
@font-face{font-family:'Sans';font-weight:800;src:url(${FONT}/Pretendard-ExtraBold.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px}
body{font-family:'Sans';background:${C.paper};color:${C.ink};-webkit-font-smoothing:antialiased;word-break:keep-all}
.serif{font-family:'SerifL','Serif',serif}
.page{position:relative;width:1080px;height:1350px;padding:96px;display:flex;flex-direction:column;overflow:hidden}
.page.dark{background:${C.smoke};color:${C.paper}}
.grain{position:absolute;inset:0;pointer-events:none;opacity:.35;
  background-image:radial-gradient(rgba(0,0,0,.05) 1px,transparent 1px);background-size:5px 5px}
.dark .grain{background-image:radial-gradient(rgba(255,255,255,.035) 1px,transparent 1px)}
.top{display:flex;justify-content:space-between;align-items:center;font-size:22px;letter-spacing:.24em;font-weight:700;position:relative}
.top .r{font-weight:500;opacity:.6;letter-spacing:.12em}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;font-size:22px;letter-spacing:.04em;position:relative}
.foot .pg{opacity:.55;font-weight:500}
.rule{height:2px;background:currentColor;opacity:.85;margin:28px 0 0}
.kicker{font-size:28px;font-weight:700;color:${C.amber};letter-spacing:.04em;margin-bottom:36px}
.dark .kicker{color:#C99467}
h1{font-family:'SerifL','Serif';font-weight:900;font-size:118px;line-height:1.18;letter-spacing:-.02em}
h2{font-family:'SerifL','Serif';font-weight:700;font-size:86px;line-height:1.24;letter-spacing:-.02em}
h2 em,h1 em{font-style:normal;color:${C.amber}}
.dark h1 em,.dark h2 em{color:#C99467}
.body{font-size:38px;line-height:1.72;font-weight:400;margin-top:56px;opacity:.88;max-width:860px}
.sub{font-size:36px;font-weight:500;margin-top:48px;opacity:.75}
.center{margin:auto 0;position:relative}
.center.cv{margin:auto 0 72px}
.cv .kicker{font-size:32px}
/* timeline motif */
.tl{display:flex;align-items:center;gap:0;margin-top:56px;width:360px}
.tl i{width:18px;height:18px;border-radius:50%;background:currentColor;flex:none}
.tl i.a{background:${C.amber}}
.tl b{flex:1;height:2px;background:currentColor;opacity:.6}
/* step */
.stepn{font-family:'SerifL';font-weight:900;font-size:300px;line-height:.9;color:${C.amber};opacity:.95;margin-bottom:40px}
/* dict */
.dict .idx{font-family:'SerifL';font-size:30px;letter-spacing:.2em;opacity:.55;margin-bottom:24px}
.dict .term{font-family:'Serif';font-weight:900;font-size:120px;line-height:1.1}
.dict .en{font-family:'SerifL';font-size:40px;font-style:italic;opacity:.6;margin-top:16px}
.dict .eq{display:flex;align-items:center;gap:28px;margin-top:80px}
.dict .eq span{font-family:'SerifL';font-size:80px;color:${C.amber};line-height:1}
.dict .eq div{font-family:'Serif';font-weight:700;font-size:70px;line-height:1.2}
.dict .card{margin-top:72px;padding-top:40px;border-top:2px solid ${C.ink}}
.dict .card p{font-size:36px;line-height:1.7;opacity:.85}
/* timeline slide */
.tlbig{position:relative;margin-top:110px}
.tlbig .line{position:absolute;left:0;right:0;top:27px;height:3px;background:${C.ink};opacity:.8}
.tlbig .pts{display:flex;justify-content:space-between;position:relative}
.tlbig .pt{width:270px}
.tlbig .pt:nth-child(2){text-align:center}.tlbig .pt:nth-child(3){text-align:right}
.tlbig .dot{width:56px;height:56px;border-radius:50%;background:${C.paper};border:3px solid ${C.ink};display:inline-block}
.tlbig .pt:last-child .dot{background:${C.amber};border-color:${C.amber}}
.tlbig .t{font-family:'Serif';font-weight:900;font-size:64px;margin-top:36px}
.tlbig .l{font-size:34px;font-weight:700;margin-top:14px;color:${C.amber}}
.tlbig .d{font-size:30px;margin-top:10px;opacity:.7}
/* cta */
.cta .mark{font-family:'Serif';font-weight:900;font-size:64px;margin-top:80px;display:flex;flex-direction:column;gap:6px}
.cta .handle{font-size:30px;letter-spacing:.14em;opacity:.65;font-weight:500}
.save{display:inline-flex;align-items:center;gap:16px;margin-top:56px;font-size:30px;font-weight:700;border:2px solid currentColor;padding:18px 30px;border-radius:999px}
`;

function tl() { return `<div class="tl"><i></i><b></b><i></i><b></b><i class="a"></i></div>`; }

function slideHTML(post, s, i, total) {
  const dark = s.theme === 'dark' || s.type === 'cta';
  const pg = `${String(i + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  let inner = '';
  switch (s.type) {
    case 'cover':
      inner = `<div class="center cv"><div class="kicker">${s.kicker}</div><h1>${s.title}</h1><div class="sub">${s.sub}</div>${tl()}</div>`;
      break;
    case 'text':
      inner = `<div class="center"><div class="kicker">${s.kicker}</div><h2>${s.title}</h2><div class="body">${s.body}</div></div>`;
      break;
    case 'step':
      inner = `<div class="center"><div class="stepn">${s.n}</div><h2>${s.title}</h2><div class="body">${s.body}</div></div>`;
      break;
    case 'dict':
      inner = `<div class="center dict"><div class="idx">ENTRY ${s.idx}</div><div class="term">${s.term}</div><div class="en">${s.en}</div>
        <div class="eq"><span>=</span><div>${s.scene}</div></div><div class="card"><p>${s.body}</p></div></div>`;
      break;
    case 'timeline':
      inner = `<div class="center"><div class="kicker">${s.kicker}</div><h2>${s.title}</h2>
        <div class="tlbig"><div class="line"></div><div class="pts">${s.points.map(p =>
          `<div class="pt"><span class="dot"></span><div class="t">${p[0]}</div><div class="l">${p[1]}</div><div class="d">${p[2]}</div></div>`).join('')}</div></div></div>`;
      break;
    case 'cta':
      inner = `<div class="center cta"><h2>${s.title}</h2><div class="body">${s.body}</div>
        <div class="save">📌 저장하기 &nbsp;·&nbsp; ✈ 공유하기</div>
        <div class="mark"><span>잔향</span><span class="handle">@JANHYANG.MAG</span></div>${tl()}</div>`;
      break;
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
  <div class="page ${dark ? 'dark' : ''}"><div class="grain"></div>
    <div class="top"><span>JANHYANG</span><span class="r">${post.series} · ${post.no}</span></div>
    ${inner}
    <div class="foot"><span>향은 3시간 뒤에 판단한다</span><span class="pg">${pg}</span></div>
  </div></body></html>`;
}

function profileHTML() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}
  html,body{width:1080px;height:1080px}
  .p{width:1080px;height:1080px;background:${C.smoke};color:${C.paper};display:flex;flex-direction:column;align-items:center;justify-content:center}
  .p .w{font-family:'Serif';font-weight:900;font-size:300px;line-height:1;letter-spacing:-.02em}
  .p .tl{width:420px;margin-top:70px}.p .tl i{width:30px;height:30px}.p .tl b{height:4px}
  </style></head><body><div class="p"><div class="w">잔향</div>${tl()}</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const tmp = path.join(OUT, '.tmp.html');
  const render = async (html, file, h = 1350) => {
    fs.writeFileSync(tmp, html);
    await page.setViewportSize({ width: 1080, height: h });
    await page.goto(pathToFileURL(tmp).href);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file, type: 'png' });
  };
  for (const post of posts) {
    const dir = path.join(OUT, post.id);
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < post.slides.length; i++) {
      await render(slideHTML(post, post.slides[i], i, post.slides.length), path.join(dir, `${String(i + 1).padStart(2, '0')}.png`));
    }
    console.log('✓', post.id, post.slides.length, 'slides');
  }
  await render(profileHTML(), path.join(OUT, 'profile.png'), 1080);
  fs.unlinkSync(tmp);
  await browser.close();
})();
