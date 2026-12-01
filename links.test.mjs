// Тести 2.16.0: зв’язки між даними — поради саме для вас, поради до етапів плану, зворотні посилання, пошук по всьому. Запуск: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIP_SETS, ALL_TIP_GROUPS } from './tips.js';
import { MYTH_LIST } from './myths.js';
import { LESSONS } from './master.js';
import { PROBLEMS, RECIPES } from './have.js';
import { SEASON_ORDER } from './data.js';
import { findAny } from './solutions.js';
import {
  SET_ORDER, SET_LABEL, TIP_BY_ID, SET_OF_TIP, tipHref, groupHref, GROUP_TAGS, TAGS, situation, scoreTip, pickTips, sitReasons, audience, audScore, PEOPLE_GROUPS,
  STAGE_RULES, condOk, isPrep, stageTipPlan, tipsForSol, tipsForLesson, mythsForNeed, searchAll, TOPIC_TIPS, topicGroups,
} from './links.js';

const MIX = /[Ѐ-ӿ][A-Za-z]|[A-Za-z][Ѐ-ӿ]/;
const SC = {
  power: { power: false, water: true, heat: true },
  water: { power: true, water: false, heat: true },
  heat: { power: true, water: true, heat: false },
  all: { power: false, water: false, heat: false },
};
const FLAGS = [{}, { hot: true }, { kids: true, infant: true, elderly: true, vuln: true, pets: true }, { hot: true, kids: true }];
const winter = { season: 'winter' };
const base = (state = {}, extra = {}) => ({ state: { power: null, gas: null, tap: null, roomC: null, kids: 0, elderly: 0, ...state }, profile: {}, sim: {}, have: { params: {} }, ...extra });
const groupOf = (id) => TIP_BY_ID.get(id)?.g;
const total = (plan) => plan.flat().reduce((a, g) => a + g.tips.length, 0);

test('2.16.0: кожна група кожної добірки має теги, теги відомі, назви груп не повторюються між добірками', () => {
  const seen = new Map();
  for (const k of SET_ORDER) {
    for (const g of TIP_SETS[k].order) {
      assert.ok(!seen.has(g), `група ${g} є і в «${seen.get(g)}», і в «${k}»`);
      seen.set(g, k);
      assert.ok(Array.isArray(GROUP_TAGS[g]), `немає тегів групи ${k}/${g}`);
      for (const tag of GROUP_TAGS[g]) assert.ok(TAGS.includes(tag), `невідомий тег ${tag} у групі ${g}`);
      assert.ok(ALL_TIP_GROUPS[g], `групи ${g} немає в загальному переліку`);
    }
  }
  assert.deepEqual(Object.keys(GROUP_TAGS).sort(), [...seen.keys()].sort(), 'теги для групи, якої немає');
});

test('2.16.0: кожна порада й міф знаходяться за id, посилання ведуть у свою добірку', () => {
  const n = SET_ORDER.reduce((a, k) => a + TIP_SETS[k].list.length, 0);
  assert.equal(TIP_BY_ID.size, n, 'повтор id між добірками');
  assert.equal(SET_OF_TIP.size, n);
  for (const k of SET_ORDER) {
    for (const t of TIP_SETS[k].list) {
      assert.equal(SET_OF_TIP.get(t.id), k);
      assert.equal(tipHref(t.id), `#/tips/${k}?tip=${encodeURIComponent(t.id)}`);
    }
  }
  assert.equal(groupHref('cool', 'auto'), '#/tips/cool?g=auto');
  assert.deepEqual(Object.keys(SET_LABEL), SET_ORDER);
  for (const v of Object.values(SET_LABEL)) assert.ok(!/[Zz]/.test(v) && !MIX.test(v), v);
});

test('2.16.0: ситуація — лише з того, що людина вказала; невідоме лишається невідомим', () => {
  const x = situation(base(), winter);
  assert.equal(x.power, null);
  assert.equal(x.tap, null);
  assert.equal(x.gas, null);
  assert.equal(x.roomC, null);
  assert.equal(x.tempKnown, false);
  assert.equal(x.cold, true, 'зима без виміру — холодно за календарем');
  assert.equal(x.hot, false);
  assert.equal(x.place, '', 'місце не вказано — не вгадуємо');
  assert.equal(x.placeSet, false);
  assert.equal(x.infant, false);
  assert.equal(x.vuln, false);
  assert.equal(x.pets, false);
  assert.deepEqual(sitReasons(x), ['зима']);
  // Виміряна температура важливіша за календар
  const hot = situation(base({ roomC: 29 }), winter);
  assert.equal(hot.cold, false);
  assert.equal(hot.hot, true);
  assert.equal(situation(base({ roomC: 20 }), { season: 'summer' }).hot, false);
  // Немовля — з плану або з «Що маю»
  assert.equal(situation(base({}, { sim: { infant: true } }), winter).infant, true);
  assert.equal(situation(base({}, { have: { params: { cook: { infant: true } } } }), winter).infant, true);
  assert.equal(situation(base({}, { have: { params: { wash: { infant: true } } } }), winter).vuln, true);
  // Тварини — з обмежень профілю або ваги улюбленця
  assert.equal(situation(base({}, { profile: { limits: ['animals'] } }), winter).pets, true);
  assert.equal(situation(base({}, { sim: { petKg: '4,5' } }), winter).pets, true);
  // Місце — лише після налаштування профілю або під час тривоги
  assert.equal(situation(base({}, { profile: { place: 'house' } }), winter).place, '');
  assert.equal(situation(base({}, { profile: { place: 'house', setupDone: true } }), winter).place, 'house');
  const sh = situation(base(), { season: 'winter', alarm: true });
  assert.equal(sh.shelter, true);
  assert.equal(sh.place, 'shelter');
  // Ніч
  assert.equal(situation(base(), { season: 'winter', hour: 23 }).night, true);
  assert.equal(situation(base(), { season: 'winter', hour: 5 }).night, true);
  assert.equal(situation(base(), { season: 'winter', hour: 14 }).night, false);
});

test('2.16.0: «Враховано» — коротко, у порядку важливості, мінус — справжній знак', () => {
  const x = situation(base({ power: false, tap: false, gas: false, roomC: -3, kids: 2, elderly: 1 }, { sim: { infant: true }, profile: { limits: ['animals'], place: 'house', setupDone: true } }), { season: 'winter', mode: 'long' });
  assert.deepEqual(sitReasons(x), ['немає світла', 'немає води з крана', 'немає газу', 'у кімнаті −3 °C', 'є немовля', 'є літні', 'є тварини', 'приватний будинок', 'готуєтеся наперед']);
  assert.deepEqual(sitReasons(situation(base({ kids: 1 }), { season: 'summer', alarm: true, mode: '5' })), ['ви в укритті', 'літо', 'є діти', 'є 5 хвилин']);
  for (const r of sitReasons(x)) assert.ok(!MIX.test(r) && !/[Zz]/.test(r) && !r.includes('  '), r);
});

test('2.16.0: поради саме для вас — п’ять, не більше двох з однієї групи, без повторів показаних рішень', () => {
  const sits = [
    situation(base(), winter),
    situation(base({ power: false, roomC: 12, kids: 1 }), winter),
    situation(base({ tap: false }), { season: 'summer' }),
    situation(base({ roomC: 31, elderly: 1 }, { profile: { place: 'car', setupDone: true } }), { season: 'summer' }),
    situation(base(), { season: 'winter', alarm: true }),
  ];
  for (const k of SET_ORDER) {
    for (const sit of sits) {
      const p = pickTips(k, sit);
      assert.equal(p.length, 5, `${k}: не п’ять`);
      assert.equal(new Set(p.map((t) => t.id)).size, 5, `${k}: повтор`);
      const per = {};
      for (const t of p) per[t.g] = (per[t.g] || 0) + 1;
      assert.ok(Object.values(per).every((v) => v <= 2), `${k}: понад дві з групи`);
      assert.ok(p.every((t) => SET_OF_TIP.get(t.id) === k), `${k}: порада з чужої добірки`);
      assert.deepEqual(pickTips(k, sit).map((t) => t.id), p.map((t) => t.id), 'добір має бути сталим');
    }
  }
  // Виключення: поради, що ведуть до вже показаного рішення, і самі поради
  const sit = sits[1];
  const first = pickTips('heat', sit);
  const solIds = new Set(first.filter((t) => t.sol).map((t) => t.sol));
  const ex = new Set([...solIds, first[0].id]);
  const again = pickTips('heat', sit, 5, ex);
  assert.ok(again.every((t) => !ex.has(t.id) && !(t.sol && ex.has(t.sol))));
  assert.equal(pickTips('heat', sit, 3).length, 3);
});

test('2.16.0: поради для вас справді залежать від ситуації', () => {
  const groups = (k, sit) => new Set(pickTips(k, sit).map((t) => t.g));
  // Немає світла — поради про світло й зарядку
  const e = groups('energy', situation(base({ power: false }), winter));
  assert.ok(e.has('light'), 'немає світла — поради про світло');
  // Немовля в холоді — догляд за немовлям; літні — тепліше для літніх; лише старші діти — порад про немовля немає
  const inf = pickTips('heat', situation(base({ roomC: 13 }, { sim: { infant: true } }), winter)).map((t) => t.id);
  assert.ok(inf.includes('k-layer'), inf.join());
  const old = pickTips('heat', situation(base({ roomC: 13, elderly: 1 }), winter)).map((t) => t.id);
  assert.ok(old.includes('k-elder') && !old.some((id) => audience(TIP_BY_ID.get(id)).includes('INF')), old.join());
  // Є діти, але в добірці про тепло порад саме про дітей немає — тоді одна порада про вразливих
  const kidsHeat = pickTips('heat', situation(base({ power: false, roomC: 12, kids: 1 }), winter)).map((t) => t.id);
  assert.ok(kidsHeat.includes('k-risk') && !kidsHeat.includes('k-elder'), kidsHeat.join());
  // Немає води й є діти — серед п’яти є порада саме про дітей
  assert.ok(pickTips('hygiene', situation(base({ tap: false, kids: 1 }), winter)).some((t) => audience(t).includes('KIDS')));
  for (const k of SET_ORDER) {
    const p = pickTips(k, situation(base({ power: false, tap: false, roomC: 13, kids: 2 }), winter));
    assert.ok(!p.some((t) => audience(t).includes('INF') && PEOPLE_GROUPS.has(t.g)), `${k}: порада про немовля без немовляти`);
  }
  // Діти в укритті — поради, як підтримати дитину
  assert.ok(groups('shelter', situation(base({ kids: 1 }), { season: 'winter', alarm: true })).has('kids'));
  assert.ok(!groups('shelter', situation(base(), { season: 'winter', alarm: true })).has('kids'));
  // Спека в авто — група «Авто»; у холодній кімнаті поради про спеку не нав’язуємо
  const car = situation(base({ roomC: 30 }, { profile: { place: 'car', setupDone: true } }), { season: 'summer' });
  assert.ok(groups('cool', car).has('auto'));
  const coldSit = situation(base({ roomC: 12 }), winter);
  const hotSit = situation(base({ roomC: 30 }), { season: 'summer' });
  const shade = TIP_SETS.cool.list.find((t) => t.g === 'shade' && t.top);
  assert.ok(scoreTip(shade, coldSit) < scoreTip(shade, hotSit));
  // Газ є — плита в пріоритеті; газу немає — порад про газову плиту не радимо першими
  const gas0 = pickTips('food', situation(base({ power: false, gas: false }), winter)).map((t) => t.g);
  assert.ok(!gas0.includes('stove'), 'газу немає — не радимо плиту');
  const gas1 = pickTips('food', situation(base({ power: false, gas: true }), winter)).map((t) => t.g);
  assert.ok(gas1.includes('stove'));
  // Немає води — вода й гігієна без крана
  assert.ok(groups('hygiene', situation(base({ tap: false }), winter)).size >= 2);
  // Укриття — група про поведінку в укритті
  assert.ok(groups('shelter', situation(base(), { season: 'winter', alarm: true })).has('inside'));
  // Немовля — поради про харчування малюка
  assert.ok(groups('food', situation(base({ power: false }, { sim: { infant: true } }), winter)).has('baby'));
});

test('2.16.0: для кого порада — з її назви; немовля точніше за «дітей», «літній» про літо не плутаємо', () => {
  const a = (id) => audience(TIP_BY_ID.get(id));
  assert.deepEqual(a('k-layer'), ['INF']);
  assert.deepEqual(a('fb-honey'), ['INF']);
  assert.deepEqual(a('la-never'), ['KIDS', 'OLD', 'PETS']);
  assert.deepEqual(a('k-elder'), ['OLD', 'VULN']);
  assert.deepEqual(a('k-call'), [], 'навідувати літніх сусідів — порада для всіх');
  assert.deepEqual(a('lr-check'), []);
  assert.ok(audScore(TIP_BY_ID.get('k-elder'), { kids: true, vuln: true }) < 0, '«Літнім і хворим» — не про родину з дитиною');
  assert.ok(audScore(TIP_BY_ID.get('k-risk'), { kids: true, vuln: true }) > 0);
  assert.deepEqual(a('uk-feel'), ['KIDS']);
  assert.deepEqual(a('o-pets'), ['PETS']);
  assert.deepEqual(a('o-layers'), []);
  assert.deepEqual(audience({ id: 'test-summer', g: 'shade', t: 'Літній душ і літні місяці — не про літніх людей' }), ['OLD']);
  assert.deepEqual(audience({ id: 'test-summer2', g: 'shade', t: 'Літній душ у літні місяці' }), []);
  assert.deepEqual(audience({ id: 'test-credit', g: 'bank', t: 'Кредитка й готівка' }), []);
  // Групи про людей: «не про вашу родину» — нижче; в інших групах лише підсилюємо
  assert.ok(audScore(TIP_BY_ID.get('k-layer'), {}) < 0);
  assert.ok(audScore(TIP_BY_ID.get('k-layer'), { infant: true }) > 0);
  assert.equal(audScore(TIP_BY_ID.get('wb-advisory'), {}), 0, 'загальна порада, що згадує суміш і тварин, не відходить назад');
  assert.ok(audScore(TIP_BY_ID.get('wa-pets'), { pets: true }) > 0);
  assert.ok(audScore(TIP_BY_ID.get('gk-teach'), { infant: true }) > 0, 'немовля — теж дитина');
  for (const g of PEOPLE_GROUPS) assert.ok(SET_ORDER.some((k) => TIP_SETS[k].order.includes(g)), g);
});

test('2.16.0: умови етапів плану — світло, вода, тепло й ваші дані', () => {
  const f = { kids: true };
  assert.equal(condOk('p', SC.power, {}), true);
  assert.equal(condOk('p', SC.water, {}), false);
  assert.equal(condOk('w', SC.water, {}), true);
  assert.equal(condOk('h', SC.heat, {}), true);
  assert.equal(condOk('h', SC.power, {}), false);
  assert.equal(condOk('any', SC.heat, {}), true);
  assert.equal(condOk('p+hot', SC.power, {}), false);
  assert.equal(condOk('p+hot', SC.power, { hot: true }), true);
  assert.equal(condOk('w|hot', SC.power, { hot: true }), true);
  assert.equal(condOk('w|hot', SC.power, {}), false);
  assert.equal(condOk('w+kids|w+infant', SC.water, f), true);
  assert.equal(condOk('w+kids|w+infant', SC.water, { infant: true }), true);
  assert.equal(condOk('w+kids|w+infant', SC.water, {}), false);
  assert.equal(condOk('w+kids|w+infant', SC.power, f), false);
  assert.equal(STAGE_RULES.length, 11);
  for (const st of STAGE_RULES) {
    for (const [k, g, c] of st) {
      assert.ok(TIP_SETS[k].order.includes(g), `${k}/${g} — немає такої групи`);
      assert.match(c, /^[a-z]+([+|][a-z]+)*$/);
      for (const tok of c.split(/[+|]/)) assert.ok(['p', 'w', 'h', 'any', 'hot', 'kids', 'infant', 'elderly', 'pets', 'vuln'].includes(tok), tok);
    }
  }
});

test('2.16.0: поради до етапів — без повторів, не більше 16 на етап, у перші години — без порад «купіть заздалегідь»', () => {
  for (const [name, sc] of Object.entries(SC)) {
    for (const f of FLAGS) {
      const plan = stageTipPlan(sc, f);
      assert.equal(plan.length, 11);
      const ids = plan.flat().flatMap((g) => g.tips.map((t) => t.id));
      assert.equal(new Set(ids).size, ids.length, `${name}: порада на двох етапах`);
      plan.forEach((st, i) => {
        const n = st.reduce((a, g) => a + g.tips.length, 0);
        assert.ok(n <= 16, `${name}, етап ${i}: ${n}`);
        for (const g of st) {
          assert.ok(g.tips.length >= 1);
          assert.equal(g.all, TIP_SETS[g.key].list.filter((t) => t.g === g.g).length);
          for (const t of g.tips) {
            assert.equal(t.g, g.g);
            assert.equal(SET_OF_TIP.get(t.id), g.key);
            if (i < 7) assert.ok(!isPrep(t), `${name}, етап ${i}: порада підготовки «${t.t}»`);
          }
        }
      });
      // Перші етапи — поради саме за тим, що зникло
      const early = plan.slice(0, 9).flat().map((g) => g.key);
      if (sc.power) assert.ok(!early.includes('energy'), `${name}: поради про світло, хоча світло є`);
      if (sc.heat) assert.ok(!early.includes('heat'), `${name}: поради про тепло, хоча опалення є`);
      if (!f.hot) assert.ok(!early.includes('cool'), `${name}: поради про спеку без спеки`);
      // 10 і 14 діб — наступні поради з уже доречних груп
      assert.ok(plan[9].length >= 1 && plan[10].length >= 1, `${name}: порожні 10 чи 14 діб`);
    }
  }
  // Повне відключення дає найбільше порад
  const full = total(stageTipPlan(SC.all, {}));
  assert.ok(full >= 120, `повне відключення: лише ${full}`);
  for (const k of ['power', 'water', 'heat']) assert.ok(total(stageTipPlan(SC[k], {})) < full);
  // Спека додає поради «Охолодитися», діти й немовля — догляд і харчування малюка
  assert.ok(stageTipPlan(SC.power, { hot: true }).flat().some((g) => g.key === 'cool'));
  assert.ok(stageTipPlan(SC.power, { infant: true })[4].some((g) => g.key === 'food' && g.g === 'baby'));
  assert.ok(stageTipPlan(SC.water, { kids: true })[4].some((g) => g.key === 'hygiene' && g.g === 'child'));
  assert.ok(stageTipPlan(SC.heat, { vuln: true })[4].some((g) => g.g === 'care'));
  assert.ok(!stageTipPlan(SC.heat, {})[4].some((g) => g.g === 'care'));
  // У групах про людей — поради саме для вашої родини
  const careOf = (f) => stageTipPlan(SC.heat, f)[4].find((g) => g.g === 'care')?.tips.map((t) => t.id) || [];
  const old = careOf({ elderly: true, vuln: true });
  assert.ok(old.includes('k-elder') && !old.some((id) => audience(TIP_BY_ID.get(id)).includes('INF')), old.join());
  const kidsOnly = careOf({ kids: true, vuln: true });
  assert.ok(kidsOnly.length >= 1 && !kidsOnly.includes('k-elder') && !kidsOnly.some((id) => audience(TIP_BY_ID.get(id)).includes('INF')), kidsOnly.join());
  assert.ok(careOf({ infant: true, vuln: true }).includes('k-layer'));
  const child = stageTipPlan(SC.water, { kids: true, vuln: true })[4].find((g) => g.g === 'child')?.tips || [];
  assert.ok(child.length >= 1 && child.every((t) => audience(t).includes('KIDS')), child.map((t) => t.id).join());
  const baby = stageTipPlan(SC.water, { infant: true, vuln: true })[4].find((g) => g.g === 'child')?.tips || [];
  assert.ok(baby.some((t) => audience(t).includes('INF')));
});

test('2.16.0: підготовка наперед розпізнається, а дії зараз — ні', () => {
  assert.equal(isPrep({ t: 'Купіть павербанк заздалегідь' }), true);
  assert.equal(isPrep({ t: 'Заздалегідь заповніть ємності' }), true);
  assert.equal(isPrep({ t: 'Поки світло є, зарядіть усе' }), true);
  assert.equal(isPrep({ t: 'Вимкніть зайві прилади' }), false);
  const n = SET_ORDER.reduce((a, k) => a + TIP_SETS[k].list.filter(isPrep).length, 0);
  assert.ok(n > 0 && n < 60, `підготовчих порад: ${n}`);
});

test('2.16.0: зворотні посилання — поради до рішень і уроків ведуть на справжні рішення й уроки', () => {
  const lessonIds = new Set(LESSONS.map((l) => l.id));
  let sols = 0;
  let ls = 0;
  for (const k of SET_ORDER.filter((x) => x !== 'myths')) {
    for (const t of TIP_SETS[k].list) {
      if (t.sol) {
        assert.ok(findAny(t.sol), `${t.id}: рішення ${t.sol} не існує`);
        assert.ok(tipsForSol(t.sol).includes(t));
        sols++;
      }
      if (t.ls) {
        assert.ok(lessonIds.has(t.ls), `${t.id}: уроку ${t.ls} не існує`);
        assert.ok(tipsForLesson(t.ls).includes(t));
        ls++;
      }
    }
  }
  assert.ok(sols > 0 && ls > 0);
  assert.ok(tipsForSol('heat-layers').length >= 1);
  assert.ok(tipsForLesson('co-alarm').length >= 1);
  assert.deepEqual(tipsForSol('немає-такого'), []);
  // Міфи не підмішуються до порад рішення
  assert.ok(tipsForSol('myth-alcohol').every((t) => SET_OF_TIP.get(t.id) !== 'myths'));
});

test('2.16.0: міфи теми — окремою кнопкою на екрані потреби', () => {
  assert.equal(mythsForNeed('heat').length, 9);
  assert.equal(mythsForNeed('energy').length, 9);
  assert.equal(mythsForNeed('water').length, 4);
  assert.equal(mythsForNeed('food').length, 4);
  assert.equal(mythsForNeed('hygiene').length, 4);
  assert.equal(mythsForNeed('cool').length, 0);
  assert.equal(MYTH_LIST.length, 40);
  assert.ok(mythsForNeed('heat').some((m) => m.title.includes('Чарка зігріє')));
});

test('2.16.0: пошук по всьому — від трьох знаків, найперше там, де слово в самій пораді', () => {
  assert.equal(searchAll(''), null);
  assert.equal(searchAll('ко'), null);
  assert.equal(searchAll('   '), null);
  const r = searchAll('павербанк');
  assert.ok(r);
  assert.ok(r.tips.length >= 10);
  assert.equal(Object.values(r.counts).reduce((a, b) => a + b, 0), r.tips.length);
  assert.ok(r.tips[0].t.t.toLowerCase().includes('павербанк'));
  // Порядок: спершу всі, де слово в назві поради
  const inTitle = r.tips.map((x) => x.t.t.toLowerCase().includes('павербанк'));
  const firstMiss = inTitle.indexOf(false);
  assert.ok(firstMiss > 0 && inTitle.slice(firstMiss).every((v) => !v), 'порада зі словом у назві нижче за пораду без нього');
  assert.ok(r.tips.every((x) => SET_OF_TIP.get(x.t.id) === x.key));
  assert.ok(r.lessons.length >= 1 && r.recipes.length >= 1);
  for (const rc of r.recipes) assert.ok(PROBLEMS[rc.prob], `невідома проблема ${rc.prob}`);
  // Регістр і апостроф не важать; кілька слів — усі мають бути
  assert.deepEqual(searchAll("М'ЯСО")?.tips.map((x) => x.t.id), searchAll('м’ясо')?.tips.map((x) => x.t.id));
  const two = searchAll('вода діти');
  assert.ok(two && two.tips.length >= 1);
  assert.ok(two.tips.length <= (searchAll('вода')?.tips.length || 0));
  assert.deepEqual(searchAll('щосьтакогонемає'), { tips: [], counts: {}, lessons: [], recipes: [] });
  assert.ok(RECIPES.length > 0);
});

test('2.16.0: поради до розділів — калькулятори, «Що маю», сезони, перша допомога', () => {
  for (const [topic, list] of Object.entries(TOPIC_TIPS)) {
    const rows = topicGroups(topic);
    assert.equal(rows.length, list.length);
    for (const r of rows) {
      assert.ok(TIP_SETS[r.key].order.includes(r.g), `${topic}: немає групи ${r.key}/${r.g}`);
      assert.ok(r.n >= 3, `${topic}: замало порад у ${r.g}`);
      assert.equal(r.href, `#/tips/${r.key}?g=${r.g}`);
      assert.ok(r.label && !MIX.test(r.label) && !/[Zz]/.test(r.label), r.label);
    }
  }
  for (const p of Object.keys(PROBLEMS)) assert.ok(TOPIC_TIPS[`have:${p}`], `«Що маю» / ${p} без порад`);
  for (const s of SEASON_ORDER) assert.ok(TOPIC_TIPS[`season:${s}`], `сезон ${s} без порад`);
  for (const c of ['battery', 'heat', 'water', 'plan']) assert.ok(TOPIC_TIPS[`calc:${c}`]);
  assert.deepEqual(topicGroups('немає-такого'), []);
  assert.deepEqual(topicGroups('aid').map((r) => r.href), ['#/tips/heat?g=help', '#/tips/cool?g=signs']);
});
