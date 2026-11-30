// Тести 2.13.0: «Небезпечні міфи» — 40 розвінчань з «Чому це небезпечно», «Що робити замість» і «Цікаво знати». Запуск: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MYTH_LIST, MYTH_GROUPS, MYTH_GROUP_ORDER } from './myths.js';
import { MYTHS, MYTH_BY_ID, BY_ID, findAny } from './solutions.js';
import { TIPS, TIP_SETS, TIPS_MYTHS, ALL_TIP_GROUPS, TIP_GO, tipNo } from './tips.js';
import { SOURCES, NEEDS } from './data.js';
import { sectionsFor, SECTIONS } from './shelter.js';
import { buildContext, recommend, searchLibrary } from './engine.js';

const T = MYTH_LIST;
const byId = (id) => T.find((m) => m.id === id);
const all = (m) => [m.title, m.truth, m.why, m.fact || '', ...m.how, ...(m.warn || [])].filter(Boolean);
const text = (m) => all(m).join(' ');
const MIX = /[Ѐ-ӿ][A-Za-z]|[A-Za-z][Ѐ-ӿ]/;
const OLD = ['myth-gas-stove', 'myth-generator', 'myth-grill', 'myth-candle-heater', 'myth-car-garage', 'myth-boil-chem', 'myth-smell-food', 'myth-seal-vents', 'myth-diy-heater'];

/** Базовий контекст: квартира, зима, без світла й газу */
const ctx = () => buildContext({
  profile: { place: 'apartment', equip: [], limits: [], duration: 'd3', budget: 0 },
  state: { power: false, gas: false, tap: true, waterL: null, batteryPct: null, roomC: null, adults: 1, kids: 0, elderly: 0, pets: 0, petKg: 0 },
  reserve: [],
  season: 'winter',
});

test('2.13.0: 40 міфів, 8 головних, 8 тем по порядку; давні 9 міфів на місці', () => {
  assert.equal(T.length, 40);
  assert.equal(new Set(T.map((m) => m.id)).size, 40, 'повтор id');
  assert.equal(new Set(T.map((m) => m.title)).size, 40, 'повтор міфу');
  assert.ok(T.every((m) => /^myth-[a-z0-9-]+$/.test(m.id) && m.myth === true && m.risk === 'danger'));
  assert.equal(T.filter((m) => m.top).length, 8);
  assert.deepEqual([...MYTH_GROUP_ORDER].sort(), Object.keys(MYTH_GROUPS).sort());
  for (const g of MYTH_GROUP_ORDER) {
    assert.ok(T.filter((m) => m.g === g).length >= 3, `замало міфів у темі ${g}`);
    assert.equal(T.filter((m) => m.g === g && m.top).length, 1, `у темі ${g} — рівно один головний`);
    assert.equal(ALL_TIP_GROUPS[g], MYTH_GROUPS[g], `тема ${g} — у спільному довіднику груп`);
  }
  const order = T.map((m) => MYTH_GROUP_ORDER.indexOf(m.g));
  assert.ok(order.every((v) => v >= 0));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'теми йдуть підряд');
  // Давні міфи не зникли й не змінили id: на них посилаються «Що маю», поради й обране
  for (const id of OLD) assert.ok(byId(id), id);
  // Міфи з потребою — у підборі й пошуку; решта — лише в добірці, але картка відкривається
  assert.equal(MYTHS.length, T.filter((m) => m.need).length);
  assert.equal(MYTHS.length, 30);
  assert.ok(MYTHS.every((m) => m.need in NEEDS));
  for (const m of T) assert.equal(findAny(m.id), m);
  assert.equal(MYTH_BY_ID.size, 40);
  // Добірка в шаблоні порад: міф — пункт, правда — короткий опис, номер сталий
  assert.equal(TIP_SETS.myths.list, TIPS_MYTHS);
  T.forEach((m, i) => {
    const t = TIPS_MYTHS[i];
    assert.equal(t.id, m.id);
    assert.equal(t.t, m.title);
    assert.equal(t.d, m.truth);
    assert.deepEqual(t.src, m.sources);
    assert.equal(t.sol, m.instead[0]);
    assert.equal(tipNo(t), i + 1);
  });
  // Ідентифікатори не перетинаються з порадами інших добірок
  const other = new Set(Object.entries(TIP_SETS).filter(([k]) => k !== 'myths').flatMap(([, s]) => s.list).map((t) => t.id));
  assert.ok(T.every((m) => !other.has(m.id)));
  assert.equal(TIPS.myths, undefined, 'міфи — не потреба головного екрана');
});

test('2.13.0: джерела, безпечні рішення й переходи існують; у головних — перехід далі', () => {
  for (const m of T) {
    assert.ok(m.sources.length >= 1, `${m.id}: без джерела`);
    assert.equal(new Set(m.sources).size, m.sources.length, `${m.id}: повтор джерела`);
    for (const k of m.sources) {
      const s = SOURCES[k];
      assert.ok(s, `${m.id}: немає джерела ${k}`);
      assert.match(s.url, /^https:\/\//, `${k}: посилання не https`);
      assert.ok(!/[Zz]/.test(k + s.org + s.title) && !MIX.test(s.title), `${k}: ${s.org} — ${s.title}`);
    }
    assert.ok(m.instead.every((id) => BY_ID.has(id)), `${m.id}: невідоме рішення`);
    if (m.need) assert.ok(m.instead.length >= 1, `${m.id}: міф із потребою має вести до безпечного рішення`);
    if (m.go) assert.ok(TIP_GO[m.go], `${m.id}: невідомий розділ ${m.go}`);
    assert.ok(m.instead.length || m.go, `${m.id}: немає «що робити замість» поза текстом`);
    assert.ok(m.tags.length >= 3, `${m.id}: теги для пошуку`);
  }
  for (const m of T.filter((x) => x.top)) assert.ok(m.instead.length || m.go, `${m.id}: головний без переходу`);
  assert.ok(new Set(T.flatMap((m) => m.sources)).size >= 80, 'джерел замало');
  // Українські відомства — основа: щонайменше 40 % посилань і більшість міфів
  const UA = /МОЗ|ЦГЗ|Центр громадського|ЮНІСЕФ|ДСНС|КМДА|Київ|Мінреінтеграції|Держпродспожив|СБУ|Національна поліція|Газмережі|ОВА|Уряд|РДА|Держенергонагляд|Центр стратегічних|БДПУ|Чугуїв|МВС|українською/;
  const ua = (k) => UA.test(`${SOURCES[k].org} ${SOURCES[k].title}`);
  const keys = T.flatMap((m) => m.sources);
  assert.ok(keys.filter(ua).length * 10 >= keys.length * 4, 'українських посилань менше 40 %');
  assert.ok(T.filter((m) => m.sources.some(ua)).length >= 30, 'міфів з українським джерелом замало');
  // Тривога й укриття — лише з українськими джерелами й переходом у розділ «Укриття»
  for (const m of T.filter((x) => x.g === 'sirens')) {
    assert.equal(m.need, undefined, `${m.id}: тривога — не потреба`);
    assert.ok(m.sources.every(ua), `${m.id}: джерело тривоги має бути українським`);
    assert.match(m.go || '', /^#\/(shelter|tips\/shelter\?g=(alarm|house|after))$/, m.id);
  }
});

test('2.13.0: текст охайний — без латинської «зет», змішаних слів, прямого апострофа й зайвих пробілів', () => {
  for (const m of T) {
    assert.ok(m.title.length >= 12 && m.title.length <= 110, `${m.id}: довжина ${m.title.length}`);
    assert.ok(!/[.!]$/.test(m.title), `${m.id}: міф без крапки в кінці`);
    assert.ok(m.truth.length <= 230 && /[.!]$/.test(m.truth), `${m.id}: «Насправді» ${m.truth.length}`);
    assert.match(m.truth, /^([a-zа-яіїєґ«]|[A-ZА-ЯІЇЄҐ]{2,})/, `${m.id}: «Насправді:» продовжується з малої літери`);
    for (const s of all(m)) {
      assert.ok(!/[Zz]/.test(s), `${m.id}: латинська «зет»`);
      assert.ok(!MIX.test(s), `${m.id}: змішані літери — ${s}`);
      assert.ok(!s.includes("'"), `${m.id}: апостроф має бути ’`);
      assert.ok(!/\s{2,}|^\s|\s$/.test(s), `${m.id}: зайві пробіли`);
      assert.ok(!/\d-\d/.test(s), `${m.id}: діапазон пишемо через «–»`);
      assert.ok(!/(^|\s)-\d/.test(s), `${m.id}: мінус пишемо знаком «−»`);
      assert.ok(!/(^|\s)(а|і|й|та|що|не)\s\2(\s|$)/i.test(s), `${m.id}: подвоєне слово — ${s}`);
    }
    for (const t of m.tags) assert.ok(!/[Zz']/.test(t), `${m.id}: тег ${t}`);
  }
  for (const g of Object.values(MYTH_GROUPS)) for (const s of [g.label, g.sub]) assert.ok(!/[Zz]/.test(s) && !MIX.test(s), s);
  const src = readFileSync(new URL('./myths.js', import.meta.url), 'utf8').replace(/https?:\/\/\S+/g, '');
  assert.ok(!/[Zz]/.test(src), 'myths.js: латинська «зет»');
});

test('2.13.0: більше тексту — довге «чому небезпечно», 2–6 кроків «що робити замість» і «Цікаво знати» в більшості', () => {
  let why = 0;
  let steps = 0;
  for (const m of T) {
    assert.ok(m.why.length >= 250 && m.why.length <= 520, `${m.id}: «чому» ${m.why.length}`);
    assert.match(m.why, /[.!]$/);
    why += m.why.length;
    assert.ok(m.how.length >= 2 && m.how.length <= 6, `${m.id}: кроків ${m.how.length}`);
    steps += m.how.length;
    assert.ok(!m.warn || (m.warn.length >= 1 && m.warn.length <= 2), `${m.id}: застережень`);
    for (const s of [...m.how, ...(m.warn || [])]) {
      assert.ok(s.length >= 6 && s.length <= 170, `${m.id}: довжина «${s}»`);
      assert.match(s, /[.!]$/, `${m.id}: крапка в кінці — «${s}»`);
    }
    if (m.fact) {
      assert.ok(m.fact.length >= 40 && m.fact.length <= 300, `${m.id}: «цікаво знати» ${m.fact.length}`);
      assert.match(m.fact, /[.!]$/);
      assert.ok(!m.why.includes(m.fact) && m.fact !== m.truth, `${m.id}: факт повторює пояснення`);
    }
    assert.notEqual(m.why, m.truth);
  }
  assert.ok(why / T.length >= 380, `«чому» в середньому коротке: ${Math.round(why / T.length)}`);
  assert.ok(T.filter((m) => m.fact).length >= 32, '«Цікаво знати» — у більшості міфів');
  assert.ok(steps >= 120, `кроків замало: ${steps}`);
  const facts = T.map((m) => m.fact).filter(Boolean);
  assert.equal(new Set(facts).size, facts.length, 'один факт у двох міфах');
});

test('2.13.0: безпека змісту — «що робити замість» лише безпечне, без доз, рецептів і медичних процедур', () => {
  for (const m of T) {
    const s = text(m);
    // Жодних доз ліків, медичних процедур і саморобних пристроїв
    assert.ok(!/\d\s?мг\b|парацетамол|ібупрофен|аспірин|промийте шлунок|викличте блювання|марганц|перманганат|розітріть|розтирайте/i.test(s), `${m.id}: медична інструкція`);
    // Кроки не радять відкритий вогонь для тепла, генератор у житлі чи змішування засобів
    for (const step of m.how) {
      assert.ok(!/(розпаліть|запаліть).{0,30}(для тепла|щоб зігрітися)|змішайте відбілювач|генератор.{0,20}(у квартир|на балкон|у під’їзд)/i.test(step), `${m.id}: небезпечний крок — ${step}`);
    }
    // Відбілювач у дозах — лише в темі «Гігієна» й лише з офіційним розведенням CDC
    if (/чайн\S* ложк|столов\S* ложк|\d\s?мл\b/i.test(s)) {
      assert.equal(m.g, 'chores', `${m.id}: дозування поза гігієною`);
      assert.ok(m.sources.includes('cdcBleach'), `${m.id}: дозування без CDC`);
    }
    // Таблетки — лише для води й лише за інструкцією
    if (/таблет/i.test(s)) assert.ok(m.g === 'drink' && /таблетками за інструкцією/.test(s), `${m.id}: таблетки`);
  }
  // Екстрені номери там, де без них не обійтися
  assert.ok(byId('myth-gas-smell')?.how.some((x) => /104/.test(x)), 'газ — 104');
  assert.ok(byId('myth-debris')?.how.some((x) => /101 чи 102/.test(x)), 'уламки — 101 чи 102');
  assert.ok(byId('myth-co-smell')?.how.some((x) => /103/.test(x)), 'чадний газ — 103');
  assert.ok(byId('myth-gas-stove')?.warn?.some((x) => /103/.test(x)), 'газова плита — 103');
  assert.ok(byId('myth-swollen')?.how.some((x) => /101/.test(x)), 'акумулятор горить — 101');
  assert.ok(byId('myth-oil-water')?.how.some((x) => /101/.test(x)), 'олія горить — 101');
  // Ключові правди — у коротких описах
  assert.match(byId('myth-co-smell')?.truth || '', /ні кольору, ні запаху/);
  assert.match(byId('myth-open-window')?.truth || '', /не рятують/);
  assert.match(byId('myth-backfeed')?.truth || '', /рубильник чи АВР/);
  assert.match(byId('myth-alcohol')?.truth || '', /тепловіддачу/);
  assert.match(byId('myth-two-walls')?.truth || '', /не гарантують/);
  assert.match(byId('myth-lift')?.truth || '', /ліфтом не користуються/);
  // Міф ніколи не потрапляє в рекомендації, але показаний як «не робіть» на екрані потреби
  const r = recommend('heat', ctx(), 'long');
  assert.ok(!r.items.some((i) => 'myth' in i.sol), 'міф у рекомендаціях');
  for (const id of ['myth-alcohol', 'myth-co-smell', 'myth-heater-night', 'myth-burner-heat']) assert.ok(r.blocked.some((b) => b.sol.id === id), `${id} не серед «не рекомендовано»`);
});

test('2.13.0: числа — ті, що в джерелах', () => {
  assert.match(byId('myth-co-smell')?.fact || '', /понад 400.*понад 100 тисяч/);
  assert.match(byId('myth-generator')?.why || '', /6 м.*20 футів/);
  assert.match(byId('myth-open-window')?.how.join(' ') || '', /6 м/);
  assert.match(byId('myth-heater-night')?.why || '', /3 фути — близько 1 м/);
  assert.match(byId('myth-heater-night')?.fact || '', /2017–2019.*3 %.*41 %/);
  assert.match(byId('myth-diy-heater')?.fact || '', /2021.*32 200.*190/);
  assert.match(byId('myth-candle-heater')?.why || '', /100 Вт/);
  assert.match(byId('myth-candle-heater')?.fact || '', /дві з п’яти/);
  assert.match(byId('myth-candle-light')?.fact || '', /грудні.*третина/);
  assert.match(byId('myth-filter')?.why || '', /1 мкм/);
  assert.match(byId('myth-filter')?.fact || '', /0,3 мкм/);
  assert.match(byId('myth-smell-food')?.why || '', /2 години.*\+4 °C/);
  assert.match(byId('myth-smell-food')?.fact || '', /\+4 до \+60 °C.*20 хвилин/);
  assert.match(byId('myth-formula-water')?.why || '', /5 хвилин.*\+70 °C/);
  assert.match(byId('myth-oil-water')?.why || '', /\+100 °C/);
  assert.match(byId('myth-mix')?.why || '', /4 чайних ложок.*кварту/);
  assert.match(byId('myth-mold-paint')?.why || '', /≈1 м²/);
  assert.match(byId('myth-gel')?.why || '', /60 %/);
  assert.match(byId('myth-wait-blast')?.fact || '', /1000 м\/с/);
  assert.match(byId('myth-lift')?.fact || '', /30–40 хвилин/);
  assert.match(byId('myth-film-ppo')?.why || '', /2023.*8 років/);
  assert.match(byId('myth-allclear')?.truth || '', /10–15 хвилин/);
  assert.match(byId('myth-tape')?.why || '', /115–300 мкм/);
  assert.match(byId('myth-two-walls')?.fact || '', /3 мм/);
});

test('2.13.0: пошук міфів — зокрема за «Цікаво знати», джерелом і з прямим апострофом — і перехід із бібліотеки', async () => {
  const { searchTips } = await import('./tipsui.js');
  const L = TIPS_MYTHS;
  assert.equal(searchTips('', L).length, 40);
  assert.ok(searchTips('чадний', L).some((t) => t.id === 'myth-co-smell'));
  assert.ok(searchTips('НАШАТИР', L).some((t) => t.id === 'myth-mix'), 'регістр не важить');
  assert.ok(searchTips('діоксинів', L).some((t) => t.id === 'myth-burn-trash'), 'слово лише з «Цікаво знати»');
  assert.ok(searchTips('USFA', L).some((t) => t.id === 'myth-heater-night'), 'пошук за джерелом');
  assert.ok(searchTips("під'їзд", L).some((t) => t.id === 'myth-generator'), 'прямий апостроф знаходить ’');
  assert.deepEqual(searchTips('такого-слова-немає', L), []);
  for (const q of ['міф', 'лайфхак', 'чи правда', 'чи можна']) assert.ok(sectionsFor(q).some((s) => s.href === '#/tips/myths'), q);
  const sec = SECTIONS.find((s) => s.href === '#/tips/myths');
  assert.ok(sec?.title.includes(`${T.length} розвінчань`), 'кількість у бібліотеці збігається');
  // Пошук рішень знаходить і нові міфи з потребою
  assert.ok(searchLibrary({ q: 'чарка' }, ctx()).some((s) => s.id === 'myth-alcohol'));
  assert.ok(searchLibrary({ q: 'нашатир' }, ctx()).some((s) => s.id === 'myth-mix'));
  assert.ok(searchLibrary({ q: 'газова плита' }, ctx()).some((s) => s.id === 'myth-gas-stove'));
});

test('2.13.0: екран добірки — заголовок із правильною множиною, «Насправді», підписи міфу, чипи й переходи', async () => {
  const { tipsScreens } = await import('./tipsui.js');
  const v = tipsScreens.myths(new URLSearchParams());
  assert.equal(v.title, 'Небезпечні міфи: 40 розвінчань');
  assert.equal(v.tab, 'home');
  assert.ok(v.html.includes('href="#/safety"'), 'назад — на екран «Безпека»');
  assert.equal((v.html.match(/class="chip"/g) || []).length, 10, 'чипи: головні, усі й 8 тем');
  assert.equal((v.html.match(/<li class="tip myth/g) || []).length, 40);
  assert.equal((v.html.match(/<b class="tip-dl">Насправді:<\/b>/g) || []).length, 40);
  assert.equal((v.html.match(/<summary><span>Чому небезпечно й що робити<\/span><\/summary>/g) || []).length, 40);
  assert.equal((v.html.match(/<h3 class="tip-h">Що робити замість<\/h3>/g) || []).length, 40);
  assert.equal((v.html.match(/<aside class="tip-fact">/g) || []).length, T.filter((m) => m.fact).length);
  assert.ok(v.html.includes('<span class="sr-only">Міф 1. </span>'));
  assert.ok(v.html.includes('aria-label="Пошук міфів"') && v.html.includes('aria-label="Добірка міфів"'));
  for (const href of new Set(T.map((m) => m.go).filter(Boolean))) assert.ok(v.html.includes(`href="${href}"`), href);
  for (const id of new Set(T.map((m) => m.instead[0]).filter(Boolean))) assert.ok(v.html.includes(`href="#/s/${id}"`), id);
  const top = tipsScreens.myths(new URLSearchParams('g=top'));
  assert.equal((top.html.match(/<li class="tip myth top"/g) || []).length, 8);
  assert.equal((top.html.match(/<details class="tip-x" open>/g) || []).length, 8, 'головні — розгорнуті');
  const sirens = tipsScreens.myths(new URLSearchParams('g=sirens'));
  assert.equal((sirens.html.match(/<li class="tip/g) || []).length, 8);
  const odd = tipsScreens.myths(new URLSearchParams('g=boil'));
  assert.equal((odd.html.match(/<li class="tip/g) || []).length, 40, 'тема з іншої добірки — показуємо все');
  // Підписи інших добірок не змінилися
  const h = tipsScreens.hygiene(new URLSearchParams());
  assert.equal(h.title, 'Побут і гігієна: 58 порад');
  assert.ok(h.html.includes('<span class="sr-only">Порада 1. </span>') && h.html.includes('Чому й як зробити') && !h.html.includes('tip-dl'));
  assert.equal(tipsScreens.water(new URLSearchParams()).title, 'Вода без водогону: 63 поради');
  // Офлайн: модуль у кеші Service Worker, версія не нижча за 2.13.0
  const sw = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'./myths.js'"), 'myths.js у CORE');
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  assert.match(pkg.version, /^2\.(1[3-9]|[2-9]\d)\.\d+$/);
});
