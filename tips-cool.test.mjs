// Тести 2.15.0: «Охолодитися» — 84 перевірені поради про спеку з розширеним поясненням і «Цікаво знати». Запуск: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TIPS, TIPS_LABEL, TIP_SETS, ALL_TIP_GROUPS, TIP_GROUPS, TIP_GO, tipNo } from './tips.js';
import { TIPS_ENERGY, ENERGY_GROUPS } from './tips-energy.js';
import { TIPS_SHELTER, SHELTER_GROUPS } from './tips-shelter.js';
import { TIPS_FOOD, FOOD_GROUPS } from './tips-food.js';
import { TIPS_WATER, WATER_GROUPS } from './tips-water.js';
import { TIPS_HYGIENE, HYGIENE_GROUPS } from './tips-hygiene.js';
import { TIPS_COOL, COOL_GROUPS, COOL_GROUP_ORDER } from './tips-cool.js';
import { MYTH_GROUPS } from './myths.js';
import { SOURCES } from './data.js';
import { findAny } from './solutions.js';
import { LESSON_BY_ID } from './master.js';
import { sectionsFor, SECTIONS } from './shelter.js';

const T = TIPS_COOL;
const byId = (id) => T.find((t) => t.id === id);
const all = (t) => [t.t, t.d || '', t.why, t.fact || '', ...t.how, ...(t.warn || [])].filter(Boolean);
const text = (t) => all(t).join(' ');
const MIX = /[Ѐ-ӿ][A-Za-z]|[A-Za-z][Ѐ-ӿ]/;

test('2.15.0: 84 поради, 11 головних — по одній на групу, 11 груп по порядку, id не перетинаються з іншими добірками', () => {
  assert.equal(T.length, 84);
  assert.equal(new Set(T.map((t) => t.id)).size, 84, 'повтор id');
  assert.equal(new Set(T.map((t) => t.t)).size, 84, 'повтор тексту поради');
  assert.equal(T.filter((t) => t.top).length, 11);
  assert.deepEqual([...COOL_GROUP_ORDER].sort(), Object.keys(COOL_GROUPS).sort());
  assert.equal(COOL_GROUP_ORDER.length, 11);
  for (const g of COOL_GROUP_ORDER) {
    assert.ok(T.filter((t) => t.g === g).length >= 5, `замало порад у групі ${g}`);
    assert.equal(T.filter((t) => t.g === g && t.top).length, 1, `у групі ${g} — рівно одна головна`);
  }
  const order = T.map((t) => COOL_GROUP_ORDER.indexOf(t.g));
  assert.ok(order.every((v) => v >= 0), 'порада з невідомою групою');
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  T.forEach((t, i) => assert.equal(tipNo(t), i + 1));
  const other = new Set([...TIPS.heat || [], ...TIPS_ENERGY, ...TIPS_SHELTER, ...TIPS_FOOD, ...TIPS_WATER, ...TIPS_HYGIENE].map((t) => t.id));
  assert.ok(T.every((t) => !other.has(t.id) && !t.id.startsWith('myth-')), 'id перетинається з іншою добіркою');
  for (const g of Object.keys(COOL_GROUPS)) {
    for (const G of [TIP_GROUPS, ENERGY_GROUPS, SHELTER_GROUPS, FOOD_GROUPS, WATER_GROUPS, HYGIENE_GROUPS, MYTH_GROUPS]) assert.ok(!(g in G), `група ${g} перетинається`);
    assert.equal(ALL_TIP_GROUPS[g], COOL_GROUPS[g]);
  }
  // «Охолодитися» — потреба головного екрана: посилання «Зробіть зараз» веде на добірку
  assert.equal(TIPS.cool, T);
  assert.equal(TIPS_LABEL.cool, 'як пережити спеку й не перегрітися');
  assert.equal(TIP_SETS.cool.list, T);
  assert.equal(TIP_SETS.cool.back, '#/need/cool');
  assert.match(TIP_SETS.cool.topHint, /одинадцяти/, 'підказка про головні — з правильним числом');
  // Решта добірок не змінилася
  assert.equal(TIPS.heat?.length, 100);
  assert.equal(TIPS.energy?.length, 100);
  assert.equal(TIPS_SHELTER.length, 70);
  assert.equal(TIPS.food?.length, 66);
  assert.equal(TIPS.water?.length, 63);
  assert.equal(TIPS.hygiene?.length, 58);
});

test('2.15.0: джерела, рішення, уроки й розділи існують; головні — з переходом далі', () => {
  for (const t of T) {
    assert.ok(t.src.length >= 1, `${t.id}: без джерела`);
    assert.equal(new Set(t.src).size, t.src.length, `${t.id}: повтор джерела`);
    for (const k of t.src) {
      const s = SOURCES[k];
      assert.ok(s, `${t.id}: немає джерела ${k}`);
      assert.match(s.url, /^https:\/\//, `${k}: посилання не https`);
      assert.ok(s.org.trim() && s.title.trim(), `${k}: порожня назва`);
      assert.ok(!/[Zz]/.test(k + s.org + s.title) && !MIX.test(s.title), `${k}: ${s.org} — ${s.title}`);
    }
    if (t.sol) assert.ok(findAny(t.sol), `${t.id}: немає рішення ${t.sol}`);
    if (t.ls) assert.ok(LESSON_BY_ID.get(t.ls), `${t.id}: немає уроку ${t.ls}`);
    if (t.go) assert.ok(TIP_GO[t.go], `${t.id}: невідомий розділ ${t.go}`);
    assert.equal(t.tool, undefined, `${t.id}: інструментів у «Спеці» немає`);
  }
  for (const t of T.filter((x) => x.top)) assert.ok(t.sol || t.ls || t.go, `${t.id}: головна порада без переходу`);
  assert.ok(new Set(T.flatMap((t) => t.src)).size >= 45, 'джерел замало');
  // Переходи з добірки: калькулятори води й батарей, «Їжа», павербанки, тривога, перша допомога
  const go = new Set(T.map((t) => t.go).filter(Boolean));
  for (const href of ['#/calc/water', '#/calc/battery', '#/tips/food?g=toss', '#/tips/energy?g=bank', '#/tips/shelter?g=alarm', '#/aid']) assert.ok(go.has(href), href);
  // Кожне рішення потреби «Охолодитися» має свою пораду
  const sol = { 'ls-blinds': 'cool-shade', 'ls-night': 'cool-night', 'lc-shower': 'cool-body', 'ls-fan': 'cool-fan', 'lf-sip': 'cool-water', 'ld-stroke': 'cool-alert', 'lo-shelter': 'cool-shelter' };
  for (const [id, s] of Object.entries(sol)) assert.equal(byId(id)?.sol, s, id);
  // Уроки про спеку
  for (const ls of ['heat-wave', 'window-night', 'sun-uv', 'dehydration', 'heat-illness']) assert.ok(T.some((t) => t.ls === ls), ls);
  // Українські джерела — основа: МОЗ, ЦГЗ, ДСНС, Держпродспоживслужба, Омбудсман; UKHSA — українською
  for (const k of ['mohSummer', 'mohCoolDown', 'mohHeat2023', 'mohHeatStroke', 'mohKidsHeat', 'mohKidsSun', 'mohWater2024', 'upMohHeat', 'phcHeat30', 'phcSunHeat', 'phcHeart', 'phcUv', 'phcPregnant', 'dsnsFireStart', 'dpssPetsHeat', 'ombudsWater', 'tsnBeach', 'ukhsaHeatUa']) {
    assert.ok(T.some((t) => t.src.includes(k)), `не використано ${k}`);
  }
  // Українською мовою — щонайменше половина посилань у добірці
  const keys = T.flatMap((t) => t.src);
  const ua = keys.filter((k) => /МОЗ|ЦГЗ|Центр громадського|ДСНС|Держпродспоживслужба|Уповноважений|українською/.test(SOURCES[k].org + SOURCES[k].title));
  assert.ok(ua.length * 2 >= keys.length, `українських посилань ${ua.length} із ${keys.length}`);
});

test('2.15.0: текст охайний — без латинської «зет», змішаних слів, прямого апострофа й зайвих пробілів', () => {
  for (const t of T) {
    assert.ok(t.t.length >= 12 && t.t.length <= 110, `${t.id}: довжина поради ${t.t.length}`);
    assert.ok(!/[.!?]$/.test(t.t), `${t.id}: порада без крапки в кінці`);
    assert.ok(t.d && t.d.length <= 230, `${t.id}: опис ${t.d?.length}`);
    assert.match(t.d, /[.!]$/, `${t.id}: опис закінчується крапкою`);
    for (const s of all(t)) {
      assert.ok(!/[Zz]/.test(s), `${t.id}: латинська «зет»`);
      assert.ok(!MIX.test(s), `${t.id}: змішані літери — ${s}`);
      assert.ok(!s.includes("'"), `${t.id}: апостроф має бути ’`);
      assert.ok(!/\s{2,}|^\s|\s$/.test(s), `${t.id}: зайві пробіли`);
      assert.ok(!/\d-\d/.test(s), `${t.id}: діапазон пишемо через «–»`);
      assert.ok(!/(^|\s)-\d/.test(s), `${t.id}: мінус пишемо знаком «−»`);
      assert.ok(!/\d°|\d%/.test(s), `${t.id}: пробіл перед «°C» і «%»`);
      assert.ok(!/(^|\s)(а|і|й|та|що|не)\s\2(\s|$)/i.test(s), `${t.id}: подвоєне слово — ${s}`);
    }
  }
  for (const g of Object.values(COOL_GROUPS)) for (const s of [g.label, g.sub]) assert.ok(!/[Zz]/.test(s) && !MIX.test(s), s);
  for (const v of Object.values(TIP_GO)) assert.ok(!/[Zz]/.test(v.t) && !MIX.test(v.t), v.t);
  const src = readFileSync(new URL('./tips-cool.js', import.meta.url), 'utf8').replace(/https?:\/\/\S+/g, '');
  assert.ok(!/[Zz]/.test(src), 'tips-cool.js: латинська «зет»');
});

test('2.15.0: більше тексту — довге «чому», 2–6 кроків і «Цікаво знати» в більшості порад', () => {
  let why = 0;
  let steps = 0;
  for (const t of T) {
    assert.ok(t.why && t.why.length >= 250 && t.why.length <= 520, `${t.id}: «чому» ${t.why?.length}`);
    assert.match(t.why, /[.!]$/, `${t.id}: «чому» закінчується крапкою`);
    why += t.why.length;
    assert.ok(Array.isArray(t.how) && t.how.length >= 2 && t.how.length <= 6, `${t.id}: кроків ${t.how?.length}`);
    steps += t.how.length;
    assert.ok(!t.warn || (t.warn.length >= 1 && t.warn.length <= 2), `${t.id}: застережень ${t.warn?.length}`);
    for (const s of [...t.how, ...(t.warn || [])]) {
      assert.ok(s.length >= 6 && s.length <= 170, `${t.id}: довжина «${s}»`);
      assert.match(s, /[.!]$/, `${t.id}: крапка в кінці — «${s}»`);
    }
    if (t.fact) {
      assert.ok(t.fact.length >= 40 && t.fact.length <= 300, `${t.id}: «цікаво знати» ${t.fact.length}`);
      assert.match(t.fact, /[.!]$/, `${t.id}: «цікаво знати» закінчується крапкою`);
      assert.ok(!t.why.includes(t.fact) && t.fact !== t.d, `${t.id}: факт повторює пояснення`);
    }
    assert.notEqual(t.why, t.d, `${t.id}: «чому» не повторює короткий опис`);
  }
  assert.ok(why / T.length >= 380, `«чому» в середньому коротке: ${Math.round(why / T.length)}`);
  assert.ok(T.filter((t) => t.fact).length >= 50, '«Цікаво знати» — у більшості порад');
  assert.ok(steps >= 250, `кроків замало: ${steps}`);
  const facts = T.map((t) => t.fact).filter(Boolean);
  assert.equal(new Set(facts).size, facts.length, 'один факт у двох порадах');
});

test('2.15.0: безпека змісту — без доз і медичних процедур; перша допомога — лише 103 і розділ МОЗ', () => {
  for (const t of T) {
    const s = text(t);
    // Жодних доз ліків, жарознижувальних, саморобних розчинів і процедур
    assert.ok(!/\d\s?мг\b|таблет|парацетамол|аспірин|ібупрофен|жарознижувальн|регідрон|сольов\S* розчин|промийте шлунок|викличте блювання|саморобн/i.test(s), `${t.id}: медична чи саморобна інструкція`);
    // Реанімацію не розписуємо: лише посилання на розділ «Перша допомога»
    assert.ok(!/натискан|компресі\S* грудн|вдих\S* рот|штучн\S* дихан/i.test(s), `${t.id}: техніка реанімації`);
    // Вогонь і спалювання — лише як заборона
    for (const x of all(t)) if (/спалю|паліть|палити|багатт|вогнищ/i.test(x)) assert.match(x, /[Нн]е |заборон/, `${t.id}: вогонь не як заборона — ${x}`);
    // Алкоголь — лише як застереження
    for (const x of all(t)) if (/алкогол|напідпитку/i.test(x)) assert.match(x, /[Нн]е |[Мм]енше|[Вв]ідмов|уникати|обмежу|погіршує|чергувати|шкодить|призводять|сприяють|без /, `${t.id}: алкоголь не як застереження — ${x}`);
  }
  // Ознаки перегрівання: кожна порада групи називає 103
  for (const t of T.filter((x) => x.g === 'signs')) assert.match(text(t), /103/, `${t.id}: без номера 103`);
  const stroke = byId('ld-stroke');
  assert.equal(stroke?.go, '#/aid', 'тепловий удар — перехід у «Першу допомогу»');
  assert.ok(stroke?.how.some((s) => /103 чи 112/.test(s)));
  assert.ok(stroke?.how.some((s) => /Перша допомога/.test(s)));
  assert.ok(!/дайте (пити|воду)|напоїть|лід\S* у пах/i.test(text(/** @type {any} */ (stroke))), 'при ударі — без розбіжних інструкцій, лише 103 і тінь');
  // Ключові заборони й межі — у самих порадах
  assert.match(byId('la-never')?.t || '', /навіть на хвилину/);
  assert.match(byId('ls-fan')?.t || '', /не направляйте потік прямо на тіло/);
  assert.match(byId('ls-fan')?.why || '', /32 °C.*35 °C/);
  assert.match(byId('lf-noice')?.t || '', /Не пийте крижаного/);
  assert.match(byId('lv-official')?.why || '', /вибухонебезпечних предметах/);
  assert.match(byId('lv-official')?.t || '', /офіційно визначених/);
  assert.match(byId('lv-sober')?.t || '', /напідпитку/);
  assert.match(byId('lw-drink')?.t || '', /не більше ≈1,4 л на годину/);
  assert.match(byId('lr-meds')?.t || '', /Не кидайте приймати ліки/);
  assert.match(byId('lu-baby')?.t || '', /а не сонцезахисний крем/);
  assert.match(byId('lw-fire')?.t || '', /не паліть/);
  assert.ok(byId('lp-forecast')?.how.some((s) => /див\. пораду \d+/.test(s)), 'план — з посиланням на ознаки удару');
});

test('2.15.0: числа — ті, що в джерелах', () => {
  assert.match(byId('lp-forecast')?.fact || '', /175 000/);
  assert.match(byId('lp-day')?.t || '', /з 11:00 до 16:00/);
  assert.match(byId('lp-day')?.why || '', /з 10:00 до 16:00.*з 11:00 до 15:00/);
  assert.match(byId('lp-day')?.fact || '', /з 10:00 до 18:00/);
  assert.match(byId('lp-coolspot')?.d || '', /2–3 години/);
  assert.match(byId('lp-coolspot')?.fact || '', /2023/);
  assert.match(byId('lp-kit')?.fact || '', /37 °C/);
  assert.match(byId('lp-water')?.why || '', /3,8 л.*подвоїтися/);
  assert.match(byId('lp-film')?.d || '', /65 %.*77 %/);
  assert.match(byId('ls-blinds')?.fact || '', /третину/);
  assert.match(byId('ls-fan')?.t || '', /32–35 °C/);
  assert.match(byId('ls-fan')?.why || '', /30 °C/);
  assert.match(byId('ls-ac')?.t || '', /5–6 °C/);
  assert.match(byId('ls-ac')?.fact || '', /7 °C/);
  assert.match(byId('ls-thermo')?.d || '', /08:00 і 10:00, о 13:00 і після 22:00.*32 °C.*24 °C/);
  assert.match(byId('lo-acsave')?.fact || '', /2 °C/);
  assert.match(byId('lo-fridge')?.why || '', /2 години.*32 °C.*1 годину/);
  assert.match(byId('lo-meds')?.d || '', /25 °C/);
  assert.match(byId('lo-gadgets')?.d || '', /0–35 °C/);
  assert.match(byId('lo-gadgets')?.fact || '', /−20 до 45 °C/);
  assert.match(byId('lf-sip')?.t || '', /15–20 хвилин/);
  assert.match(byId('lu-spf')?.t || '', /SPF 30/);
  assert.match(byId('lu-spf')?.d || '', /15–30 хвилин.*30–35 мл/);
  assert.match(byId('lu-again')?.t || '', /2 години/);
  assert.match(byId('lu-again')?.fact || '', /40 або 80 хвилин/);
  assert.match(byId('lu-uvi')?.t || '', /від 3.*від 8.*11:00–16:00/);
  assert.match(byId('lu-uvi')?.fact || '', /від 6/);
  assert.match(byId('lu-cloud')?.fact || '', /12 годин/);
  assert.match(byId('lu-glasses')?.d || '', /99–100 %/);
  assert.match(byId('lu-cloth')?.fact || '', /UPF нижче 15/);
  assert.match(byId('lu-tan')?.d || '', /SPF 2–4/);
  assert.match(byId('lu-tan')?.why || '', /48–72 години/);
  assert.match(byId('lu-baby')?.t || '', /6 місяців/);
  assert.match(byId('lw-cycles')?.t || '', /\+28 °C.*15–20 хвилин.*10 хвилин/);
  assert.match(byId('lw-cycles')?.d || '', /4–5 годин/);
  assert.match(byId('lw-drink')?.d || '', /≈240 мл.*0,5 л/);
  assert.match(byId('lw-drink')?.why || '', /≈0,7–0,95 л/);
  assert.match(byId('lw-37')?.t || '', /\+37 °C/);
  assert.match(byId('lw-adapt')?.t || '', /20 %/);
  assert.match(byId('lw-adapt')?.fact || '', /половина.*70 %/);
  assert.match(byId('lw-fire')?.fact || '', /4 870.*4 716 га/);
  assert.match(byId('lr-check')?.d || '', /раз на день.*двічі на день/);
  assert.match(byId('lr-who')?.d || '', /до 2 років.*понад 65/);
  assert.match(byId('lr-heart')?.t || '', /\+32 °C/);
  assert.match(byId('lr-pregnant')?.fact || '', /50–75 %/);
  assert.match(byId('la-never')?.fact || '', /31 дитина.*понад 1000/);
  assert.match(byId('la-fast')?.t || '', /\+30 °C.*10 хвилин 40 °C/);
  assert.match(byId('la-fast')?.d || '', /53 °C/);
  assert.match(byId('la-fast')?.fact || '', /3–5 разів/);
  assert.match(byId('la-cool')?.t || '', /\+16 °C/);
  assert.match(byId('la-cool')?.why || '', /43 °C/);
  assert.match(byId('la-lock')?.d || '', /3 з 10/);
  assert.match(byId('la-see')?.t || '', /102 чи 101/);
  assert.match(byId('la-see')?.fact || '', /49 °C.*66 °C/);
  assert.match(byId('la-pets')?.fact || '', /20 метрів.*10 метрів/);
  assert.match(byId('la-breed')?.why || '', /\+20 °C/);
  assert.match(byId('la-breed')?.fact || '', /3 °C/);
  assert.match(byId('lv-official')?.fact || '', /294.*19/);
  assert.match(byId('ld-stroke')?.fact || '', /≈40 °C.*≈41,7 °C/);
  assert.match(byId('ld-exhaust')?.d || '', /30 хвилин/);
  assert.match(byId('ld-kids')?.t || '', /3 години/);
});

test('2.15.0: «див. пораду N» ведуть туди, куди задумано', () => {
  const want = { 3: 'lp-coolspot', 7: 'ls-blinds', 19: 'lo-fridge', 37: 'lu-again', 42: 'lu-cloth', 56: 'lr-baby', 79: 'ld-stroke' };
  const refs = new Set();
  for (const t of T) {
    for (const s of all(t)) {
      assert.ok(!s.includes('[['), `${t.id}: нерозкрите посилання — ${s}`);
      for (const m of s.matchAll(/порад[уаи]\s+(\d+)/g)) refs.add(Number(m[1]));
    }
  }
  for (const n of refs) assert.equal(T[n - 1]?.id, want[n], `порада ${n} — не та`);
  assert.deepEqual([...refs].sort((a, b) => a - b), Object.keys(want).map(Number));
});

test('2.15.0: пошук порад — зокрема за «Цікаво знати» й джерелом — і перехід із пошуку бібліотеки', async () => {
  const { searchTips } = await import('./tipsui.js');
  assert.equal(searchTips('', T).length, 84);
  assert.ok(searchTips('вентилятор', T).some((t) => t.id === 'ls-fan'));
  assert.ok(searchTips('ПАНАМК', T).some((t) => t.id === 'lu-hat'), 'регістр не важить');
  assert.ok(searchTips('хлоазма', T).some((t) => t.id === 'lr-pregnant'), 'слово лише з «Цікаво знати»');
  assert.ok(searchTips('пташник', T).some((t) => t.id === 'la-breed'), 'слово лише з «Цікаво знати»');
  assert.ok(searchTips("зап'яст", T).some((t) => t.id === 'lc-compress'), 'прямий апостроф знаходить ’');
  assert.ok(searchTips('OSHA', T).some((t) => t.id === 'lw-adapt'), 'пошук за джерелом');
  assert.ok(searchTips('Держпродспоживслужба', T).some((t) => t.id === 'la-walk'));
  assert.ok(searchTips('тепловий удар', T).some((t) => t.id === 'ld-stroke'));
  assert.ok(searchTips('буї', T).some((t) => t.id === 'lv-jump'));
  assert.deepEqual(searchTips('такого-слова-немає', T), []);
  for (const q of ['спека', 'перегрівання', 'тепловий удар', 'сонячний опік', 'кондиціонер', 'вентилятор', 'пляж', 'засмага', 'ультрафіолет', 'прохолода']) {
    assert.ok(sectionsFor(q).some((s) => s.href === '#/tips/cool'), q);
  }
  const sec = SECTIONS.find((s) => s.href === '#/tips/cool');
  assert.ok(sec?.title.includes(`${T.length} перевірені поради`), 'кількість у бібліотеці збігається');
  // Інші добірки з пошуку бібліотеки не зникли
  assert.ok(sectionsFor('антисептик').some((s) => s.href === '#/tips/hygiene'));
  assert.ok(sectionsFor('бювет').some((s) => s.href === '#/tips/water'));
  assert.ok(sectionsFor('холодильник').some((s) => s.href === '#/tips/food'));
});

test('2.15.0: екран добірки — заголовок із правильною множиною, чипи, головні, «Цікаво знати» й переходи', async () => {
  const { tipsScreens } = await import('./tipsui.js');
  const v = tipsScreens.cool(new URLSearchParams());
  assert.equal(v.title, 'Як пережити спеку: 84 поради');
  assert.equal(v.tab, 'home');
  assert.ok(v.html.includes('href="#/need/cool"'), 'назад — на екран «Охолодитися»');
  assert.equal((v.html.match(/class="chip"/g) || []).length, 13, 'чипи: головні, усі й 11 груп');
  assert.equal((v.html.match(/<li class="tip/g) || []).length, 84);
  assert.equal((v.html.match(/<aside class="tip-fact">/g) || []).length, T.filter((t) => t.fact).length);
  assert.ok(!v.html.includes('data-act="tool"'), 'інструментів тут немає');
  for (const href of new Set(T.map((t) => t.go).filter(Boolean))) assert.ok(v.html.includes(`href="${href}"`), href);
  for (const id of ['cool-shade', 'cool-night', 'cool-body', 'cool-fan', 'cool-water', 'cool-alert', 'cool-shelter']) assert.ok(v.html.includes(`href="#/s/${id}"`), id);
  const top = tipsScreens.cool(new URLSearchParams('g=top'));
  assert.equal((top.html.match(/<li class="tip top"/g) || []).length, 11);
  assert.equal((top.html.match(/<details class="tip-x" open>/g) || []).length, 11, 'головні — розгорнуті');
  const swim = tipsScreens.cool(new URLSearchParams('g=swim'));
  assert.equal((swim.html.match(/<li class="tip/g) || []).length, 9);
  const odd = tipsScreens.cool(new URLSearchParams('g=boil'));
  assert.equal((odd.html.match(/<li class="tip/g) || []).length, 84, 'група з іншої добірки — показуємо все');
  // Множина в заголовках інших добірок не змінилася
  assert.equal(tipsScreens.hygiene(new URLSearchParams()).title, 'Побут і гігієна: 58 порад');
  assert.equal(tipsScreens.water(new URLSearchParams()).title, 'Вода без водогону: 63 поради');
  // Офлайн: модуль у кеші Service Worker, версія 2.15.0
  const sw = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'./tips-cool.js'"), 'tips-cool.js у CORE');
  assert.match(sw, /const VERSION = 'avtonomno-v2\.\d+\.\d+'/);
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  assert.match(pkg.version, /^2\.(1[5-9]|[2-9]\d)\.\d+$/, 'версія не нижча за 2.15.0');
});

test('2.15.0: рішення «Вентилятор» узгоджене з UKHSA і CDC', () => {
  const fan = findAny('cool-fan');
  assert.ok(fan);
  const s = [...fan.steps, ...fan.limits, ...fan.now].join(' ');
  assert.ok(!/вентилятор на себе|Спрямуйте вентилятор на себе/.test(s), 'не радимо дути прямо на тіло');
  assert.match(s, /32 °C/);
  assert.match(s, /зневоднення/);
  for (const k of ['cdcHeatAbout', 'ukhsaHeatUa']) assert.ok(fan.sources.includes(k), k);
});
