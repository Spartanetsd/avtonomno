// Тести 2.14.0: «Що маю — те використовую» — 82 рецепти в 11 проблемах. Запуск: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS, PROBLEMS, PROB_ORDER, RECIPES, evaluate, paramDefaults, parseParams, itemsFor, cleanHave, mergeItems, haveToReserveKeys } from './have.js';
import { SOURCES, RESERVE_CATALOG } from './data.js';
import { BY_ID } from './solutions.js';
import { MYTH_LIST } from './myths.js';

const MIX = /[Ѐ-ӿ][A-Za-z]|[A-Za-z][Ѐ-ӿ]/;
const NEW = ['cook', 'fridge', 'charge', 'wash', 'safe'];
const inp = (prob, items = {}, params = {}, extra = {}) => ({ items, params: { ...paramDefaults(prob, { adults: 2 }), ...params }, time: '30', budget: 0, limits: [], ...extra });
const ids = (r) => r.variants.map((v) => v.id);
const all = (r) => [...r.variants, ...r.rest];
const find = (r, id) => all(r).find((v) => v.id === id);

/** Характеристики речей, які людина могла б увести. */
const PAR = { lamp: { h: '8' }, headlamp: { h: '8' }, usbLamp: { w: '3' }, powerbank: { mah: '20000', pct: '80' }, bleach: { pct: '6' }, bags: { l: '60' }, station: { wh: '500' } };
/** Усе позначено «Є» — з кількостями й характеристиками. */
const YES = Object.fromEntries(Object.entries(ITEMS).map(([k, it]) => [k, { s: 'y', ...(it.unit ? { q: '100' } : {}), ...(PAR[k] ? { p: PAR[k] } : {}) }]));
/** Усе позначено «Немає». */
const NO = Object.fromEntries(Object.keys(ITEMS).map((k) => [k, { s: 'n' }]));

/** Усі варіанти параметрів проблеми: «так», «ні», «не знаю» й типові числа. */
function paramSets(prob) {
  const defs = PROBLEMS[prob].params;
  const sets = [{}];
  for (const v of ['y', 'n', 'u']) sets.push(Object.fromEntries(defs.filter((d) => d.kind === 'tri' || d.kind === 'bool').map((d) => [d.k, v])));
  for (const d of defs.filter((x) => x.kind === 'sel')) for (const o of d.opts || []) sets.push({ [d.k]: o.v });
  sets.push(Object.fromEntries(defs.filter((d) => !d.kind).map((d) => [d.k, String(d.max)])));
  sets.push(Object.fromEntries(defs.filter((d) => !d.kind).map((d) => [d.k, String(d.min)])));
  sets.push(Object.fromEntries(defs.filter((d) => !d.kind).map((d) => [d.k, ''])));
  return sets;
}

test('2.14.0: 11 проблем і 80–100 рецептів; у кожній проблемі щонайменше 6; id унікальні', () => {
  assert.deepEqual(PROB_ORDER, ['insulate', 'keepwarm', 'light', 'water', 'sanitation', 'repair', ...NEW]);
  assert.deepEqual(Object.keys(PROBLEMS).sort(), [...PROB_ORDER].sort());
  assert.ok(RECIPES.length >= 80 && RECIPES.length <= 100, String(RECIPES.length));
  assert.equal(RECIPES.length, 82);
  for (const p of PROB_ORDER) assert.ok(RECIPES.filter((r) => r.prob === p).length >= 6, p);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length, 'id рецептів унікальні');
  for (const r of RECIPES) {
    assert.ok(r.prob in PROBLEMS, r.id);
    assert.ok(Number.isInteger(r.effect) && r.effect >= 1 && r.effect <= 5, r.id);
  }
});

test('2.14.0: джерела, рішення бібліотеки, міфи, речі й ключі резерву — існують', () => {
  const resKeys = new Set(RESERVE_CATALOG.map((x) => x.key));
  for (const [k, it] of Object.entries(ITEMS)) {
    if (it.res) assert.ok(resKeys.has(it.res), `${k}: ключ резерву ${it.res}`);
    assert.ok([0, 1, 2, 3].includes(it.band), k);
  }
  for (const r of RECIPES) {
    assert.ok(r.src.length, r.id);
    for (const k of r.src) assert.ok(SOURCES[k], `${r.id}: джерело ${k}`);
    if (r.solId) assert.ok(BY_ID.has(r.solId), `${r.id}: рішення ${r.solId}`);
    assert.ok(r.safe.length > 20 && r.result.length > 10, r.id);
    // Усі речі з умов і кроків — у каталозі, за будь-яких параметрів
    for (const ps of paramSets(r.prob)) {
      const p = parseParams(r.prob, { ...paramDefaults(r.prob, { adults: 2 }), ...ps }).p;
      for (const st of [() => ({ s: 'u' }), (k) => YES[k]]) {
        for (const a of r.alts(p, st)) for (const n of a.needs) for (const k of n.any || [n.k]) assert.ok(ITEMS[k], `${r.id}: річ ${k}`);
        for (const s of r.steps(p, st)) for (const k of [...(s.uses || []), ...(s.all || [])]) assert.ok(ITEMS[k], `${r.id}: крок ${k}`);
      }
    }
  }
  const myths = new Set(MYTH_LIST.map((m) => m.id));
  for (const [k, P] of Object.entries(PROBLEMS)) {
    assert.ok(P.banned.length >= 2, `${k}: щонайменше два небезпечні способи`);
    for (const b of P.banned) {
      if ('myth' in b) assert.ok(myths.has(b.myth), b.myth);
      else for (const s of b.src) assert.ok(SOURCES[s], s);
    }
  }
  // Кожна річ каталогу потрібна хоча б одній проблемі
  const used = new Set(PROB_ORDER.flatMap((p) => itemsFor(p)));
  for (const k of Object.keys(ITEMS)) assert.ok(used.has(k), `річ ${k} не використовується`);
});

test('2.14.0: текст охайний — без латинської «зет», змішаних слів, прямого апострофа, подвійних пробілів і дефіса в діапазонах', () => {
  /** @type {string[]} */ const texts = [];
  for (const it of Object.values(ITEMS)) { texts.push(it.label, it.hint || ''); for (const d of Object.values(it.params || {})) texts.push(d.label, d.unit); }
  for (const P of Object.values(PROBLEMS)) {
    texts.push(P.label, P.sub);
    for (const d of P.params) texts.push(d.label, d.hint || '', ...(d.opts || []).map((o) => o.label));
    for (const b of P.banned) if (!('myth' in b)) texts.push(b.title, b.why);
  }
  for (const r of RECIPES) texts.push(r.title, r.result, r.safe, ...r.limits);
  // Кроки й примітки — такі, як їх побачить людина
  for (const p of PROB_ORDER) for (const ps of paramSets(p)) for (const items of [{}, YES, NO]) {
    const out = evaluate(p, inp(p, items, ps, { time: 'long' }));
    for (const v of all(out)) texts.push(...v.steps, ...v.notes, ...v.lack, ...v.check, ...v.have, ...v.now);
    for (const u of out.unsuitable) texts.push(u.why);
    for (const b of out.banned) texts.push(b.title, b.why);
  }
  for (const s of texts.filter(Boolean)) {
    assert.ok(!/[Zz]/.test(s), `латинська «зет»: ${s}`);
    assert.ok(!MIX.test(s), `змішане слово: ${s}`);
    assert.ok(!s.includes("'"), `прямий апостроф: ${s}`);
    assert.ok(!/ {2}/.test(s) && s === s.trim(), `зайві пробіли: ${s}`);
    assert.ok(!/\d-\d/.test(s), `дефіс у діапазоні: ${s}`);
    assert.ok(!/NaN|undefined|Infinity|null/.test(s), `технічне слово: ${s}`);
  }
  for (const r of RECIPES) {
    assert.ok(!/[.!?]$/.test(r.title), `назва без крапки: ${r.title}`);
    for (const s of [r.result, r.safe, ...r.limits]) assert.ok(/[.!?»)]$/.test(s), `${r.id}: речення без крапки: ${s}`);
  }
  const src = readFileSync(new URL('./have.js', import.meta.url), 'utf8');
  assert.ok(!/[Zz]/.test(src), 'have.js: латинська «зет»');
});

test('2.14.0: за будь-яких умов кожен рецепт дає щонайменше два кроки й не більше трьох варіантів', () => {
  for (const p of PROB_ORDER) for (const ps of paramSets(p)) for (const items of [{}, YES, NO]) for (const time of ['now', '30', 'long']) {
    const r = evaluate(p, inp(p, items, ps, { time }));
    assert.ok(r.variants.length <= 3, p);
    for (const v of all(r)) {
      assert.ok(v.steps.length >= 2, `${p}/${v.id}`);
      for (const s of v.steps) assert.ok(/[.!?»)]$/.test(s), `${p}/${v.id}: ${s}`);
      assert.ok(v.now.length <= 3, `${p}/${v.id}: «просто зараз» — до трьох кроків`);
    }
    assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(r)), `${p} ${JSON.stringify(ps)}`);
  }
});

test('2.14.0: невідомий предмет не вважається наявним у нових проблемах', () => {
  for (const p of NEW) {
    const r = evaluate(p, inp(p));
    for (const v of all(r)) {
      assert.deepEqual(v.have, [], `${p}/${v.id}: нічого не підтверджено`);
      const rec = RECIPES.find((x) => x.id === v.id);
      const needsSomething = rec.alts(r.params, () => ({ s: 'u' })).every((a) => a.needs.some((n) => !n.opt));
      if (needsSomething) {
        assert.notEqual(v.status, 'ready', `${p}/${v.id}: без позначок не «Усе є»`);
        assert.ok(v.ask.length >= 1, `${p}/${v.id}: речі можна позначити просто в картці`);
      }
      // «Просто зараз» — лише кроки, яким не потрібні непідтверджені речі
      for (const t of v.now) {
        const s = rec.steps(r.params, () => ({ s: 'u' })).find((x) => x.t === t);
        assert.ok(s && !s.uses && !s.all, `${p}/${v.id}: «${t}» без підтверджених речей`);
      }
    }
  }
  // Річ із резерву без позначки «є» в одиницях рецепта — не «вистачає»
  const flush = find(evaluate('sanitation', inp('sanitation', { toiletBowl: { s: 'y' }, bucket: { s: 'y', q: '1' }, techWater: { s: 'y' } })), 'bucket-flush');
  assert.equal(flush.status, 'check');
  assert.ok(flush.check.some((t) => t.startsWith('Технічна вода: скільки є?')), flush.check.join('|'));
});

test('2.14.0: умови вмикають, вимикають і пояснюють рецепти', () => {
  // Поїсти без світла
  const noGas = evaluate('cook', inp('cook', {}, { gas: 'n' }));
  assert.ok(noGas.unsuitable.some((u) => u.id === 'gas-match' && u.why === 'Газу в плиті немає.'));
  const noHeat = evaluate('cook', inp('cook', {}, { gas: 'n', hotWater: 'n' }));
  for (const id of ['gas-match', 'thermos-food', 'blanket-cook', 'lid-save']) assert.ok(noHeat.unsuitable.some((u) => u.id === id), id);
  assert.deepEqual(ids(noHeat).sort(), ['burner-outside', 'no-cook', 'soak-oats'], 'без газу й світла — їжа без плити й пальник за суворих умов');
  const gasOnly = evaluate('cook', inp('cook', {}, { gas: 'y', hotWater: 'n' }));
  assert.ok(!gasOnly.unsuitable.length && find(gasOnly, 'thermos-food').askP.length === 0, 'газ є — окріп для термоса є');
  assert.ok(!all(evaluate('cook', inp('cook'))).some((v) => v.id === 'baby-rtf'));
  assert.ok(ids(evaluate('cook', inp('cook', {}, { infant: 'y' }))).includes('baby-rtf'), 'немовля на суміші — готова суміш у трійці');
  const lid = find(evaluate('cook', inp('cook', {}, { people: '3' })), 'lid-save');
  assert.ok(lid.steps.some((t) => t.includes('на 3 особи')));
  // Зберегти продукти
  const h1 = find(evaluate('fridge', inp('fridge', {}, { hours: '1,5' })), 'keep-shut');
  assert.ok(h1.steps.some((t) => t.includes('Через ≈2,5 год')), h1.steps.join('|'));
  const h6 = evaluate('fridge', inp('fridge', {}, { hours: '6' }));
  assert.ok(ids(h6).includes('after-check'), 'понад 4 години — що викинути');
  assert.ok(find(h6, 'keep-shut').steps.some((t) => t.includes('вже 6 год')));
  assert.ok(!all(evaluate('fridge', inp('fridge'))).some((v) => v.id === 'after-check'), 'світло ще є — не лякаємо');
  assert.ok(evaluate('fridge', inp('fridge', {}, { frost: 'n' })).unsuitable.some((u) => u.id === 'frost-ice'));
  assert.ok(evaluate('fridge', inp('fridge', {}, { hours: '999' })).errors.length === 1);
  // Заряд і зв’язок
  assert.ok(!all(evaluate('charge', inp('charge', {}, { phones: '1' }))).some((v) => v.id === 'one-phone'), 'один телефон — нема чого вимикати');
  assert.ok(evaluate('charge', inp('charge', {}, { car: 'n' })).unsuitable.some((u) => u.id === 'car-charge'));
  assert.equal(paramDefaults('charge', { adults: 2, kids: 1 }).phones, '3');
  // Помитися й випрати
  assert.ok(evaluate('wash', inp('wash', {}, { infant: 'y', hotWater: 'n' })).unsuitable.some((u) => u.id === 'baby-bottle'));
  assert.ok(find(evaluate('wash', inp('wash', {}, { infant: 'y' })), 'wash-parts').steps.some((t) => t.includes('37 °C')));
  // Безпечне місце вдома
  const noCorr = find(evaluate('safe', inp('safe', {}, { corridor: 'n' })), 'two-walls-spot');
  assert.ok(noCorr.steps[0].includes('ванну кімнату без газового котла'));
  assert.equal(noCorr.status, 'ready');
  assert.ok(ids(evaluate('safe', inp('safe', {}, { kids: 'y' }))).length === 3);
  assert.ok(all(evaluate('safe', inp('safe', {}, { kids: 'y' }))).some((v) => v.id === 'kids-map'));
  // Нові умови в давніх проблемах
  assert.ok(!all(evaluate('sanitation', inp('sanitation'))).some((v) => v.id === 'sharps-jar' || v.id === 'rodent-clean'));
  assert.ok(ids(evaluate('sanitation', inp('sanitation', {}, { sharps: 'y' }))).includes('sharps-jar'));
  assert.ok(all(evaluate('sanitation', inp('sanitation', {}, { rodents: 'y' }))).some((v) => v.id === 'rodent-clean'));
  assert.ok(!all(evaluate('water', inp('water', {}, { tap: 'y' }))).some((v) => v.id === 'pipes-drain'), 'вода з крана є — труби не зливаємо');
  const mold = evaluate('repair', inp('repair', {}, { what: 'mold' }));
  assert.ok(all(mold).some((v) => v.id === 'humidity-check') && all(mold).some((v) => v.id === 'furniture-away'));
  assert.ok(!all(evaluate('repair', inp('repair'))).some((v) => v.id === 'humidity-check'));
});

test('2.14.0: розрахунки — станція, кількість мисок і води, ціна лише за те, що купують', () => {
  const st = find(evaluate('light', inp('light', { station: { s: 'y', p: { wh: '500' } }, usbLamp: { s: 'y', p: { w: '5' } } }, { hours: '4' })), 'station-led');
  assert.equal(st.status, 'ready');
  assert.ok(st.steps.some((t) => t.includes('500 Вт·год ÷ 5 Вт ≈ 100 год') && t.includes('≈25 діб по 4 год')), st.steps.join('|'));
  const noWh = find(evaluate('light', inp('light', { station: { s: 'y' }, usbLamp: { s: 'y', p: { w: '5' } } })), 'station-led');
  assert.equal(noWh.status, 'check');
  assert.ok(noWh.check.some((t) => t.includes('ємність')) && !noWh.steps.some((t) => t.includes('Розрахунок')), 'без ємності не обіцяємо годин');
  const bowls = find(evaluate('wash', inp('wash', { bowls: { s: 'y', q: '2' }, detergent: { s: 'y' }, bleach: { s: 'y' } })), 'dishes-three');
  assert.equal(bowls.status, 'partial');
  assert.ok(bowls.lack.some((t) => t.includes('є 2 шт, бракує 1 шт')));
  const water = find(evaluate('sanitation', inp('sanitation', { toiletBowl: { s: 'y' }, bucket: { s: 'y', q: '1' }, techWater: { s: 'y', q: '5' } })), 'bucket-flush');
  assert.ok(water.lack.some((t) => t.includes('Технічна вода: є 5 л, бракує 3 л')), water.lack.join('|'));
  // Бойлер не купують — ціни немає
  const boiler = find(evaluate('water', inp('water', { boiler: { s: 'n' }, canister: { s: 'y' } })), 'boiler-drain');
  assert.equal(boiler.status, 'partial');
  assert.ok(!boiler.notes.some((n) => n.includes('грн')), boiler.notes.join('|'));
  // Те, що купують, — з ціною
  const tabs = find(evaluate('water', inp('water', { waterTabs: { s: 'n' } })), 'tabs');
  assert.ok(tabs.notes.some((n) => n.includes('до 500 грн')));
});

test('2.14.0: частково наявне не губиться серед невідомого', () => {
  // Унітаз і наповнювач є, пакетів 2 із 4 — туалет у пакетах лишається серед трьох варіантів
  const r = evaluate('sanitation', inp('sanitation', { toiletBowl: { s: 'y' }, filler: { s: 'y' }, bags: { s: 'y', q: '2', p: { l: '30' } } }, { people: '3', days: '3' }));
  const v = r.variants.find((x) => x.id === 'bag-toilet');
  assert.ok(v, ids(r).join(','));
  assert.equal(v.status, 'partial');
  // У «Не можна виходити» — так само, з чесною приміткою
  const sh = evaluate('sanitation', inp('sanitation', { toiletBowl: { s: 'y' }, filler: { s: 'y' }, bags: { s: 'y', q: '1', p: { l: '30' } } }, { people: '3', days: '3' }, { limits: ['noOutside'] }));
  const v2 = sh.variants.find((x) => x.id === 'bag-toilet');
  assert.ok(v2 && v2.notes.some((n) => n.includes('коли вихід стане безпечним')), ids(sh).join(','));
  // Нуль пакетів — це «немає», а не «замало»
  const zero = evaluate('sanitation', inp('sanitation', { toiletBowl: { s: 'y' }, filler: { s: 'y' }, bags: { s: 'y', q: '0', p: { l: '30' } } }, { people: '3', days: '3' }));
  assert.ok(find(zero, 'bag-toilet').score < v.score);
});

test('2.14.0: типові трійки давніх проблем не змінилися, нові — перевірені', () => {
  const tops = Object.fromEntries(PROB_ORDER.map((p) => [p, ids(evaluate(p, inp(p)))]));
  assert.deepEqual(tops.insulate, ['towel-gap', 'strip-door', 'night-cover']);
  assert.deepEqual(tops.keepwarm, ['one-room', 'layers', 'sleep-bag']);
  assert.deepEqual(tops.light, ['daylight', 'lamp-led', 'headlamp']);
  assert.deepEqual(tops.water, ['boil', 'store-drink', 'separate']);
  assert.deepEqual(tops.sanitation, ['hands', 'bag-toilet', 'waste']);
  assert.deepEqual(tops.repair, ['film-battens', 'osb-board']);
  assert.deepEqual(tops.cook, ['gas-match', 'no-cook', 'thermos-food']);
  assert.deepEqual(tops.fridge, ['keep-shut', 'pack-tight', 'ice-bottles']);
  assert.deepEqual(tops.charge, ['save-mode', 'app112', 'one-phone']);
  assert.deepEqual(tops.wash, ['wash-parts', 'wipes-last', 'dishes-three']);
  assert.deepEqual(tops.safe, ['alert-app', 'beds-away', 'two-walls-spot']);
});

test('2.14.0: небезпечне — окремо; міфи з короткою правдою й посиланням на розвінчання', () => {
  for (const p of PROB_ORDER) {
    const r = evaluate(p, inp(p));
    for (const b of r.banned) {
      assert.ok(/^[А-ЯҐЄІЇ«]/.test(b.title), b.title);
      assert.ok(/^[А-ЯҐЄІЇA-Z«0-9]/.test(b.why) && /[.!?]$/.test(b.why), `${p}: ${b.why}`);
      if (b.solId) assert.ok(MYTH_LIST.some((m) => m.id === b.solId), b.solId);
    }
  }
  const cook = evaluate('cook', inp('cook'));
  assert.ok(cook.banned.some((b) => b.solId === 'myth-gas-stove' && b.why.startsWith('Плита й духовка не мають димоходу')));
  const safe = evaluate('safe', inp('safe'));
  for (const id of ['myth-two-walls', 'myth-window', 'myth-tape', 'myth-lift']) assert.ok(safe.banned.some((b) => b.solId === id), id);
  assert.ok(evaluate('fridge', inp('fridge')).banned.some((b) => b.title.includes('в снігу')));
  assert.ok(evaluate('wash', inp('wash')).banned.some((b) => b.title.includes('над плитою')));
  // Жоден небезпечний спосіб не підсовується як рецепт
  const bannedTitles = new Set(PROB_ORDER.flatMap((p) => evaluate(p, inp(p)).banned.map((b) => b.title)));
  for (const r of RECIPES) assert.ok(!bannedTitles.has(r.title), r.id);
});

test('2.14.0: стан — нові параметри й речі зберігаються, зайве відкидається; резерв і головний підбір', () => {
  const c = cleanHave({ prob: 'fridge', items: { thermos: { s: 'y' }, techWater: { s: 'y', q: '20' }, station: { s: 'y', p: { wh: '1000', evil: 'x' } }, hack: { s: 'y' } }, params: { fridge: { hours: '6', frost: 'y', x: '1' }, charge: { phones: '3' }, safe: { kids: 'y' } } });
  assert.equal(c.prob, 'fridge');
  assert.deepEqual(Object.keys(c.items).sort(), ['station', 'techWater', 'thermos']);
  assert.deepEqual(c.items.station.p, { wh: '1000' });
  assert.deepEqual(c.params, { fridge: { hours: '6', frost: 'y' }, charge: { phones: '3' }, safe: { kids: 'y' } });
  const reserve = [
    { key: 'thermos', name: 'Термос', cat: 'thermos', qty: 1, unit: 'шт', ok: true },
    { key: 'techWater', name: 'Технічна', cat: 'water', qty: 20, unit: 'л', ok: true },
    { key: 'radio', name: 'Радіо', cat: 'comms', qty: 1, unit: 'шт', ok: false },
  ];
  const m = mergeItems({}, reserve, ['burner']);
  assert.deepEqual(m.items.thermos, { s: 'y' }, 'річ без кількості — лише «є»');
  assert.deepEqual(m.items.techWater, { s: 'y', q: '20' }, 'літри — з резерву');
  assert.deepEqual(m.items.radio, { s: 'n' });
  assert.deepEqual(m.items.burner, { s: 'y' }, 'пальник із налаштувань');
  const keys = haveToReserveKeys({ snacks: { s: 'y' }, cartridge: { s: 'n' }, babyRtf: { s: 'y' } });
  assert.deepEqual(keys.yes, ['readyFood']);
  assert.deepEqual(keys.no, ['cartridges']);
});
