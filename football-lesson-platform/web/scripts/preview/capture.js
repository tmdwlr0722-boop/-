/* eslint-disable @typescript-eslint/no-require-imports */
// 실행 중인 킥업(포트 3200)을 돌아다니며 화면을 수집해, 해시로 이동하는 단일 미리보기 HTML을 만든다.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const B = 'http://localhost:3200';
const OUT = process.argv[2];
const V = process.argv[3] === 'B' ? 'B' : 'A'; // 디자인 안
const P = V === 'B' ? 'b-' : ''; // B안 화면 키 접두사
// ?ab= 강제 지정과 같은 쿠키 (집계 제외)
const forceAb = (c) => c.addCookies([{ name: 'ku_ab', value: V, url: B }, { name: 'ku_abf', value: '1', url: B }]);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  await forceAb(ctx);
  let p = await ctx.newPage();
  const pages = []; // {key, path, html, form}
  const css = new Map();

  async function grab(key, form) {
    await p.waitForLoadState('networkidle');
    const data = await p.evaluate(() => {
      document.querySelectorAll('script, nextjs-portal, next-route-announcer, template, link[rel=preload]').forEach((e) => e.remove());
      return {
        html: document.body.innerHTML,
        bodyClass: document.body.className,
        sheets: [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href),
        styles: [...document.querySelectorAll('style')].map((s) => s.textContent),
      };
    });
    for (const h of data.sheets) if (!css.has(h)) css.set(h, await (await p.request.get(h)).text());
    data.styles.forEach((s, i) => css.set(`inline-${key}-${i}`, s));
    pages.push({ key: P + key, path: new URL(p.url()).pathname, html: data.html, bodyClass: data.bodyClass, form: form && P + form });
    console.log('captured', key, p.url());
  }
  const go = async (path, key, form) => { await p.goto(B + path); await grab(key, form); };

  // 로그아웃 상태: 로그인·회원가입
  await go('/login', 'login', 'my');
  await go('/signup', 'signup', 'students');

  // 학부모로 로그인
  await p.goto(B + '/login');
  await p.fill('input[name=email]', 'parent@kickup.kr');
  await p.fill('input[name=password]', 'kickup1234');
  await p.click('button:has-text("로그인")');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));

  await go('/', 'home');
  await go('/coaches', 'coaches');
  const coachIds = await p.$$eval('a[href^="/coaches/c"]', (as) => [...new Set(as.map((a) => a.getAttribute('href').split('/')[2]))]);
  const productIds = [];
  for (const [i, id] of coachIds.entries()) {
    await go(`/coaches/${id}`, `coach-${i + 1}`);
    for (const h of await p.$$eval('a[href^="/book/"]', (as) => as.map((a) => a.getAttribute('href').split('/')[2]))) productIds.push(h);
  }
  await go('/become-coach', 'become-coach');
  await go('/refund-policy', 'refund-policy');
  await go('/terms', 'terms');

  // 상품별 예약 → 결제 → 완료
  for (const [i, pid] of productIds.entries()) {
    const n = i + 1;
    await go(`/book/${pid}`, `book-${n}`, `checkout-${n}`);
    await p.locator('label:has(input[name=slotId])').nth(i % 3).click();
    await p.check('input[name=agree]');
    await p.click('button:has-text("결제하기")');
    await p.waitForURL(/\/checkout\/c/);
    await grab(`checkout-${n}`, `done-${n}`);
    await p.click('button:has-text("테스트 결제하기")');
    await p.waitForURL(/\/checkout\/done/);
    await grab(`done-${n}`);
  }

  // 문의 1건 작성
  await p.goto(B + '/my/inquiries');
  await p.selectOption('select[name=category]', 'BOOKING');
  await p.fill('input[name=title]', '우천 시 레슨은 어떻게 되나요?');
  await p.fill('textarea[name=body]', '토요일 오전 레슨인데 비 예보가 있어서요. 일정 변경이 가능한지 궁금합니다.');
  await p.click('button:has-text("문의하기")');
  await p.waitForURL(/inquiries/);

  await go('/my', 'my');
  const passIds = await p.$$eval('a[href^="/my/passes/"]', (as) => as.map((a) => a.getAttribute('href').split('/')[3]));
  for (const [i, id] of passIds.entries()) await go(`/my/passes/${id}`, `pass-${i + 1}`);
  await go('/my/students', 'students');
  await go('/my/inquiries', 'inquiries');

  // 코치·관리자 시점 (학부모 예약 이후라 데이터가 채워진 상태)
  const asRole = async (email, list) => {
    const c2 = await browser.newContext({ ...devices['iPhone 13'] });
    await forceAb(c2);
    const q = await c2.newPage();
    await q.goto(B + '/login');
    await q.fill('input[name=email]', email);
    await q.fill('input[name=password]', 'kickup1234');
    await q.click('button:has-text("로그인")');
    await q.waitForURL((u) => !u.pathname.startsWith('/login'));
    const prev = p;
    p = q;
    for (const [path, key] of list) await go(path, key);
    p = prev;
    await c2.close();
  };
  await asRole('coach1@kickup.kr', [['/coach', 'coach-center'], ['/coach/schedule', 'coach-schedule'], ['/coach/products', 'coach-products'], ['/coach/settlements', 'coach-settlements'], ['/coach/profile', 'coach-profile']]);
  await asRole('admin@kickup.kr', [['/admin', 'admin-home'], ['/admin/coaches', 'admin-coaches'], ['/admin/bookings', 'admin-bookings'], ['/admin/bookings?f=consumed', 'admin-bookings-consumed'], ['/admin/refunds', 'admin-refunds'], ['/admin/settlements', 'admin-settlements'], ['/admin/tickets', 'admin-tickets'], ['/admin/settings', 'admin-config']]);
  await browser.close();

  // 경로 → 화면 이름
  const map = (path) => { const k = mapKey(path); return k === 'soon' ? k : P + k; };
  const mapKey = (path) => {
    const s = path.split('?')[0].split('#')[0];
    const parts = s.split('/').filter(Boolean);
    if (s === '/') return 'home';
    if (s === '/coaches') return 'coaches';
    if (parts[0] === 'coaches' && coachIds.includes(parts[1])) return `coach-${coachIds.indexOf(parts[1]) + 1}`;
    if (parts[0] === 'book' && productIds.includes(parts[1])) return `book-${productIds.indexOf(parts[1]) + 1}`;
    if (parts[0] === 'my' && parts[1] === 'passes' && passIds.includes(parts[2])) return `pass-${passIds.indexOf(parts[2]) + 1}`;
    if (s === '/my') return 'my';
    if (s === '/my/students') return 'students';
    if (s === '/my/inquiries') return 'inquiries';
    if (['/login', '/signup', '/become-coach', '/refund-policy', '/terms'].includes(s)) return s.slice(1);
    if (s === '/coach') return 'coach-center';
    if (['/coach/schedule', '/coach/products', '/coach/settlements', '/coach/profile'].includes(s)) return 'coach-' + parts[1];
    if (s === '/admin') return 'admin-home';
    if (s === '/admin/bookings' && path.includes('f=consumed')) return 'admin-bookings-consumed';
    if (s === '/admin/settings') return 'admin-config';
    if (['/admin/coaches', '/admin/bookings', '/admin/refunds', '/admin/settlements', '/admin/tickets'].includes(s)) return 'admin-' + parts[1];
    return 'soon';
  };

  const views = []; // 화면 단위로 저장 (HTML 안의 줄바꿈과 무관하게 화면을 통째로 다루기 위해)
  for (const pg of pages) {
    let h = pg.html
      .replace(/href="(\/[^"]*)"/g, (_, path) => `href="#${map(path.replace(/&amp;/g, '&'))}"`)
      .replace(/<form([^>]*)>/g, (_, attrs) => {
        return `<form${attrs.replace(/\saction="[^"]*"/g, '').replace(/\smethod="[^"]*"/g, '').replace(/\senctype="[^"]*"/g, '')} data-next="${pg.form ?? ''}">`;
      });
    views.push({ key: pg.key, html: `<section data-view="${pg.key}" hidden>${h}</section>` });
  }
  const allCss = [...css.values()].join('\n');
  fs.writeFileSync(OUT + `/sections-${V}.json`, JSON.stringify(views));
  const sections = views.map((x) => x.html).join('\n');
  fs.writeFileSync(OUT + `/app-${V}.css`, allCss);
  fs.writeFileSync(OUT + `/meta-${V}.json`, JSON.stringify({ bodyClass: pages[0].bodyClass, keys: pages.map((x) => x.key) }));
  console.log('pages', pages.length, 'css bytes', allCss.length, 'html bytes', sections.length);
})().catch((e) => { console.error(e); process.exit(1); });
