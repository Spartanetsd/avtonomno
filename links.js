// @ts-check
// Зв’язки між даними (2.16.0): щоб кожен розділ працював з усім обсягом перевірених порад,
// але показував спершу головне. Без DOM.
// • «Поради саме для вас» на екрані потреби — добір із усієї добірки за станом людини.
// • Поради до етапів «Плану відключення» — за тим, що зникло (світло, вода, тепло), без повторів між етапами.
// • Зворотні посилання: поради до рішення й до уроку, міфи теми.
// • Загальний пошук — по всіх порадах і міфах, уроках «Майстра предків» і рецептах «Що маю».

import { TIP_SETS, ALL_TIP_GROUPS } from './tips.js';
import { MYTH_LIST } from './myths.js';
import { LESSONS } from './master.js';
import { RECIPES, PROBLEMS } from './have.js';

/** @typedef {import('./tips.js').Tip} Tip */
/** @typedef {'heat'|'energy'|'shelter'|'food'|'water'|'hygiene'|'cool'|'myths'} SetKey */

/** Порядок добірок — як у застосунку. */
export const SET_ORDER = /** @type {SetKey[]} */ (['heat', 'energy', 'shelter', 'food', 'water', 'hygiene', 'cool', 'myths']);

/** Коротка назва добірки — для підписів у списках. */
export const SET_LABEL = /** @type {Record<SetKey, string>} */ ({
  heat: 'Зігрітися', energy: 'Енергія', shelter: 'Укриття', food: 'Їжа', water: 'Вода', hygiene: 'Гігієна', cool: 'Спека', myths: 'Міфи',
});

/** Порада чи міф за id і добірка, до якої він належить. */
export const TIP_BY_ID = new Map(SET_ORDER.flatMap((k) => TIP_SETS[k].list.map((t) => /** @type {[string, Tip]} */ ([t.id, t]))));
export const SET_OF_TIP = new Map(SET_ORDER.flatMap((k) => TIP_SETS[k].list.map((t) => /** @type {[string, SetKey]} */ ([t.id, k]))));

/** Посилання прямо на пораду: відкривається її група, а сама порада — розгорнута. @param {string} id */
export const tipHref = (id) => `#/tips/${SET_OF_TIP.get(id) || 'heat'}?tip=${encodeURIComponent(id)}`;
/** Посилання на групу добірки. @param {SetKey} key @param {string} g */
export const groupHref = (key, g) => `#/tips/${key}?g=${encodeURIComponent(g)}`;

/* ───────────── Поради саме для вас ───────────── */

/**
 * Коли група доречна. P0 — немає світла, W0 — немає води з крана, G0/G1 — газу немає / є,
 * COLD/HOT — холодно / спекотно, VULN — є вразливі люди, SHEL — укриття,
 * HOUSE, FLAT, CAR — місце, LONG — підготовка наперед, NOW — швидка дія, SAFE — безпека, NIGHT — ніч.
 * Для кого саме порада (немовля, діти, літні, тварини) — визначає вже сама порада, див. audience().
 * @type {Record<string, string[]>}
 */
export const GROUP_TAGS = {
  // «Зігрітися»
  cloth: ['COLD'], parts: ['COLD'], sleep: ['COLD', 'NIGHT'], room: ['COLD'], drafts: ['COLD', 'LONG'], heat: ['COLD'], body: ['COLD'], care: ['COLD', 'VULN'], safe: ['SAFE'], help: ['COLD', 'VULN', 'SAFE'], out: ['COLD', 'CAR'],
  // «Енергія»
  prep: ['LONG'], light: ['P0', 'NOW', 'NIGHT'], phone: ['P0'], bank: ['P0'], station: ['P0'], net: ['P0'], home: ['P0', 'FLAT'], gen: ['HOUSE', 'SAFE'], car: ['CAR'], fire: ['SAFE'],
  // «Укриття й тривога»
  alarm: ['SHEL', 'SAFE'], find: ['LONG'], bag: ['LONG'], house: ['SAFE'], street: [], inside: ['SHEL'], kids: ['SHEL'], calm: ['SHEL'], after: ['SAFE'], chem: [],
  // «Їжа»
  fridge: ['P0'], cold: ['P0', 'COLD'], toss: ['P0'], stock: ['LONG'], nocook: ['P0', 'G0', 'NOW'], hot: ['P0'], stove: ['P0', 'G1'], flame: ['HOUSE', 'G0'], baby: [], clean: ['W0'],
  // «Вода»
  amount: ['NOW'], tanks: ['LONG'], tower: ['FLAT', 'W0'], hidden: ['W0', 'NOW'], sources: ['W0'], boil: ['W0'], treat: ['W0'], grey: ['W0'], restore: ['LONG'], pipes: ['COLD', 'HOUSE'],
  // «Побут і гігієна»
  hand: ['W0', 'NOW'], toilet: ['W0'], wash: ['W0'], laundry: ['W0'], dishes: ['W0'], waste: [], child: [], crowd: ['SHEL'], disinf: [], damp: ['COLD'],
  // «Охолодитися»
  plan: ['HOT', 'LONG'], shade: ['HOT'], outage: ['P0', 'HOT'], chill: ['HOT', 'NOW'], fluid: ['HOT'], sun: ['HOT'], work: ['HOT'], risk: ['HOT', 'VULN'], auto: ['HOT', 'CAR'], swim: ['HOT'], signs: ['HOT', 'SAFE', 'VULN'],
  // «Небезпечні міфи»
  smoke: ['SAFE'], warmth: ['COLD'], power: ['P0'], charge: ['P0'], drink: ['W0'], meal: [], chores: [], sirens: ['SHEL'],
};

/**
 * Ситуація людини — з того, що вона сама вказала. Невідоме лишається невідомим (null).
 * @typedef {{power:boolean|null, gas:boolean|null, tap:boolean|null, roomC:number|null, season:string,
 *   cold:boolean, hot:boolean, tempKnown:boolean, kids:boolean, infant:boolean, elderly:boolean, vuln:boolean, pets:boolean,
 *   shelter:boolean, place:string, placeSet:boolean, mode:'5'|'30'|'long', night:boolean}} Sit
 */

/** @param {unknown} v */
const b3 = (v) => (v === true ? true : v === false ? false : null);

/**
 * @param {any} d дані застосунку (profile, state, sim, have)
 * @param {{season:string, alarm?:boolean, mode?:'5'|'30'|'long', hour?:number}} o
 * @returns {Sit}
 */
export function situation(d, o) {
  const s = (d && d.state) || {};
  const p = (d && d.profile) || {};
  const sim = (d && d.sim) || {};
  const hp = (d && d.have && d.have.params) || {};
  const limits = new Set(Array.isArray(p.limits) ? p.limits : []);
  const roomC = typeof s.roomC === 'number' && Number.isFinite(s.roomC) ? s.roomC : null;
  const kids = Number(s.kids) > 0;
  const elderly = Number(s.elderly) > 0;
  const infant = sim.infant === true || (hp.cook && hp.cook.infant === true) || (hp.wash && hp.wash.infant === true) || (hp.keepwarm && hp.keepwarm.infant === true);
  const alarm = o.alarm === true;
  const placeSet = alarm || p.setupDone === true;
  const place = alarm ? 'shelter' : placeSet ? String(p.place || 'apartment') : '';
  const pet = Number(String(sim.petKg ?? '').replace(',', '.'));
  const hour = o.hour ?? 12;
  return {
    power: b3(s.power), gas: b3(s.gas), tap: b3(s.tap), roomC, season: o.season,
    cold: roomC != null ? roomC < 18 : o.season === 'winter',
    hot: roomC != null ? roomC >= 27 : o.season === 'summer',
    tempKnown: roomC != null,
    kids, infant: !!infant, elderly,
    vuln: kids || elderly || !!infant || limits.has('vulnerable'),
    pets: limits.has('animals') || pet > 0,
    shelter: alarm || place === 'shelter',
    place, placeSet,
    mode: o.mode || '30',
    night: hour >= 21 || hour < 6,
  };
}

/** Вага тегу для ситуації: плюс — доречно, мінус — навпаки. @type {Record<string, (x: Sit) => number>} */
const W = {
  P0: (x) => (x.power === false ? 25 : x.power === true ? -5 : 0),
  W0: (x) => (x.tap === false ? 25 : x.tap === true ? -5 : 0),
  G0: (x) => (x.gas === false ? 12 : 0),
  G1: (x) => (x.gas === true ? 15 : x.gas === false ? -40 : 0),
  // Виміряна температура важить більше, ніж сезон за календарем
  COLD: (x) => (x.cold ? (x.tempKnown ? 15 : 6) : x.hot ? (x.tempKnown ? -40 : -10) : 0),
  HOT: (x) => (x.hot ? (x.tempKnown ? 15 : 6) : x.cold ? (x.tempKnown ? -40 : -10) : 0),
  VULN: (x) => (x.vuln ? 12 : 0),
  SHEL: (x) => (x.shelter ? 40 : -5),
  HOUSE: (x) => (x.place === 'house' ? 15 : x.place === 'apartment' ? -5 : 0),
  FLAT: (x) => (x.place === 'apartment' ? 6 : 0),
  CAR: (x) => (x.place === 'car' ? 30 : 0),
  LONG: (x) => (x.mode === 'long' ? 20 : x.mode === '5' ? -10 : 0),
  NOW: (x) => (x.mode === '5' ? 10 : 0),
  SAFE: () => 6,
  NIGHT: (x) => (x.night ? 12 : 0),
};
export const TAGS = Object.keys(W);

/**
 * Для кого порада — з її назви. Немовля точніше за «дітей», тож «дітям до року» — про немовля.
 * «Літнім», «літніх» — люди; «літній» (про літо) не плутаємо. Допомога літнім сусідам і рідним — для всіх.
 * @type {Record<string, RegExp>}
 */
const AUD_RE = {
  INF: /немовл|малюк|суміш|пляшеч|підгуз|коляск|до року|грудьми/u,
  KIDS: /(?:^|[^\p{L}])(?:дит|діт)/u,
  OLD: /(?:^|[^\p{L}])літні[мх]|похил|за 65/u,
  PETS: /тварин|собак|цуцен|кошен|котів|кішк/u,
  VULN: /вагітн|(?:^|[^\p{L}])хвор|вразлив/u,
};
/** @type {Map<string, string[]>} */
const AUD = new Map();
/** @param {Tip} t @returns {string[]} */
export function audience(t) {
  let a = AUD.get(t.id);
  if (!a) {
    const s = t.t.toLowerCase();
    a = Object.keys(AUD_RE).filter((k) => AUD_RE[k].test(s));
    if (a.includes('INF')) a = a.filter((k) => k !== 'KIDS');
    if (/сусід|рідн/u.test(s)) a = a.filter((k) => k !== 'OLD');
    AUD.set(t.id, a);
  }
  return a;
}

/** Групи саме про окремих людей: тут порада «не про вашу родину» відходить назад. */
export const PEOPLE_GROUPS = new Set(['care', 'help', 'risk', 'auto', 'child', 'kids', 'baby', 'signs']);

/** Вага «для кого»: є такі люди — вище, немає — нижче (лише в групах про людей). @type {Record<string, (x: Who) => number>} */
const AUD_W = {
  INF: (x) => (x.infant ? 35 : -30),
  KIDS: (x) => (x.kids || x.infant ? 30 : -20),
  OLD: (x) => (x.elderly ? 30 : -20),
  PETS: (x) => (x.pets ? 25 : -20),
  VULN: (x) => (x.vuln ? 15 : 0),
};
/** @typedef {{infant?:boolean, kids?:boolean, elderly?:boolean, pets?:boolean, vuln?:boolean}} Who */

/**
 * Наскільки порада про вашу родину: найкраще з того, для кого вона.
 * Названо конкретних людей (немовля, діти, літні, тварини) — важать лише вони, а не загальне «вразливі».
 * @param {Tip} t @param {Who} x
 */
export function audScore(t, x) {
  const a = audience(t);
  if (!a.length) return 0;
  const spec = a.filter((k) => k !== 'VULN');
  const people = PEOPLE_GROUPS.has(t.g);
  return Math.max(...(spec.length ? spec : a).map((k) => { const w = AUD_W[k](x); return w < 0 && !people ? 0 : w; }));
}

/** Наскільки порада доречна зараз. Головна порада групи — найвагоміша. @param {Tip} t @param {Sit} sit */
export function scoreTip(t, sit) {
  let s = t.top ? 30 : 0;
  for (const tag of GROUP_TAGS[t.g] || []) s += W[tag](sit);
  return s + audScore(t, sit);
}

/**
 * Добір порад із добірки: найдоречніші, не більше двох з однієї групи, без тих, що повторюють показані рішення.
 * Є діти, літні чи тварини — щонайменше одна порада саме про них, якщо така в добірці є.
 * @param {SetKey} key @param {Sit} sit @param {number} [n] @param {Set<string>} [exclude] id порад чи рішень
 * @returns {Tip[]}
 */
export function pickTips(key, sit, n = 5, exclude = new Set()) {
  const scored = TIP_SETS[key].list
    .map((t, i) => ({ t, i, s: scoreTip(t, sit) }))
    .filter((x) => !exclude.has(x.t.id) && !(x.t.sol && exclude.has(x.t.sol)));
  scored.sort((a, b) => b.s - a.s || a.i - b.i);
  /** @type {Map<string, number>} */ const per = new Map();
  /** @type {Tip[]} */ const out = [];
  for (const x of scored) {
    const k = per.get(x.t.g) || 0;
    if (k >= 2) continue;
    per.set(x.t.g, k + 1);
    out.push(x.t);
    if (out.length >= n) break;
  }
  if ((sit.kids || sit.infant || sit.elderly || sit.pets) && out.length && !out.some((t) => audScore(t, sit) > 0)) {
    const best = scored.find((x) => audScore(x.t, sit) > 0 && (per.get(x.t.g) || 0) < 2);
    if (best) {
      if (out.length >= n) out.pop();
      out.push(best.t);
    }
  }
  return out;
}

/** Що з ситуації враховано — коротко, щоб людина бачила, чому саме ці поради. @param {Sit} x @returns {string[]} */
export function sitReasons(x) {
  /** @type {string[]} */ const r = [];
  if (x.shelter) r.push('ви в укритті');
  if (x.power === false) r.push('немає світла');
  if (x.tap === false) r.push('немає води з крана');
  if (x.gas === false) r.push('немає газу');
  if (x.roomC != null) r.push(`у кімнаті ${String(Math.round(x.roomC)).replace('-', '−')} °C`);
  else if (x.season === 'winter') r.push('зима');
  else if (x.season === 'summer') r.push('літо');
  if (x.infant) r.push('є немовля');
  else if (x.kids) r.push('є діти');
  if (x.elderly) r.push('є літні');
  if (x.pets) r.push('є тварини');
  if (!x.shelter && x.place === 'house') r.push('приватний будинок');
  if (!x.shelter && x.place === 'car') r.push('ви в авто');
  if (x.mode === 'long') r.push('готуєтеся наперед');
  if (x.mode === '5') r.push('є 5 хвилин');
  return r;
}

/* ───────────── Поради до етапів «Плану відключення» ───────────── */

/**
 * Що потрібно, щоб група стосувалася етапу: p — світло зникло, w — вода, h — опалення;
 * hot, kids, infant, elderly, pets, vuln — з ваших даних; «+» — усе разом, «|» — щось одне.
 * Етапи: 15 хв, 1 год, 6 год, 12 год, 24 год, 48 год, 72 год, 5 діб, 7 діб, 10 діб, 14 діб.
 * @type {[SetKey, string, string][][]}
 */
export const STAGE_RULES = [
  /* 15 хв */ [['energy', 'light', 'p'], ['food', 'fridge', 'p'], ['heat', 'room', 'h'], ['heat', 'cloth', 'h'], ['water', 'hidden', 'w'], ['cool', 'outage', 'p+hot']],
  /* 1 год */ [['energy', 'phone', 'p'], ['energy', 'home', 'p'], ['heat', 'drafts', 'h'], ['heat', 'parts', 'h'], ['water', 'amount', 'w|hot'], ['hygiene', 'hand', 'w'], ['cool', 'shade', 'hot'], ['cool', 'fluid', 'hot']],
  /* 6 год */ [['food', 'nocook', 'p'], ['food', 'hot', 'p'], ['energy', 'bank', 'p'], ['heat', 'body', 'h'], ['water', 'tower', 'w'], ['hygiene', 'toilet', 'w'], ['cool', 'chill', 'hot']],
  /* 12 год */ [['heat', 'sleep', 'h'], ['energy', 'net', 'p'], ['food', 'cold', 'p'], ['food', 'stove', 'p'], ['hygiene', 'wash', 'w'], ['water', 'grey', 'w'], ['cool', 'risk', 'hot']],
  /* 24 год */ [['food', 'toss', 'p'], ['energy', 'station', 'p'], ['water', 'sources', 'w'], ['water', 'boil', 'w'], ['heat', 'safe', 'h'], ['heat', 'care', 'h+vuln'], ['food', 'baby', 'infant'], ['hygiene', 'child', 'w+kids|w+infant'], ['cool', 'signs', 'hot']],
  /* 48 год */ [['water', 'treat', 'w'], ['hygiene', 'dishes', 'w'], ['hygiene', 'waste', 'p|w'], ['food', 'clean', 'w'], ['energy', 'fire', 'p'], ['heat', 'help', 'h'], ['cool', 'work', 'hot']],
  /* 72 год */ [['food', 'stock', 'p'], ['energy', 'gen', 'p'], ['hygiene', 'laundry', 'w'], ['water', 'tanks', 'w'], ['heat', 'heat', 'h'], ['shelter', 'calm', 'any'], ['cool', 'auto', 'hot']],
  /* 5 діб */ [['energy', 'prep', 'p'], ['energy', 'car', 'p'], ['food', 'flame', 'p'], ['hygiene', 'disinf', 'w'], ['hygiene', 'damp', 'h'], ['water', 'restore', 'w'], ['heat', 'out', 'h'], ['cool', 'plan', 'hot']],
  /* 7 діб */ [['water', 'pipes', 'h'], ['hygiene', 'crowd', 'any'], ['cool', 'sun', 'hot'], ['cool', 'swim', 'hot']],
  /* 10 діб */ [],
  /* 14 діб */ [],
];

/**
 * @param {string} cond
 * @param {{power:boolean, water:boolean, heat:boolean}} sc сценарій: true — є
 * @param {Record<string, boolean>} f ознаки з ваших даних
 */
export function condOk(cond, sc, f) {
  /** @param {string} tok */
  const one = (tok) => {
    if (tok === 'any') return true;
    if (tok === 'p') return !sc.power;
    if (tok === 'w') return !sc.water;
    if (tok === 'h') return !sc.heat;
    return f[tok] === true;
  };
  return cond.split('|').some((alt) => alt.split('+').every(one));
}

/** Підготовка наперед (купити, записати, «поки світло є») — у перші етапи відключення не ставимо. */
const PREP_RE = /^(Поки (світло є|є світло|ще прохолодно)|Заздалегідь|Купіть|Майте |Запишіть|Тримайте вдома|Обирайте світлодіодні)/;
/** @param {Tip} t */
export const isPrep = (t) => PREP_RE.test(t.t);

/**
 * Порядок усередині групи: спершу про вашу родину, далі головна, далі як у добірці;
 * поради не про вашу родину (немовля, коли його немає) — не ставимо.
 * @param {Tip[]} list @param {Who} who
 */
const forWho = (list, who) => list
  .map((t) => ({ t, a: audScore(t, who) }))
  .filter((x) => x.a >= 0)
  .sort((x, y) => y.a - x.a || Number(!!y.t.top) - Number(!!x.t.top))
  .map((x) => x.t);

/**
 * Поради на кожен етап: по кілька з кожної доречної групи; кожна порада — лише на одному етапі.
 * На 10 і 14 добу — наступні поради з тих самих груп: довге відключення вимагає більшого.
 * @param {{power:boolean, water:boolean, heat:boolean}} sc @param {Record<string, boolean>} f
 * @param {number} [n] скільки етапів @param {number} [perGroup] з групи, коли груп не більше п’яти @param {number} [cap] найбільше на етап
 * @returns {{key:SetKey, g:string, all:number, tips:Tip[]}[][]}
 */
export function stageTipPlan(sc, f, n = 11, perGroup = 3, cap = 16) {
  /** @type {Set<string>} */ const used = new Set();
  /** @type {{key:SetKey, g:string}[]} */ const seen = [];
  /** @type {{key:SetKey, g:string, all:number, tips:Tip[]}[][]} */ const out = [];
  for (let i = 0; i < n; i++) {
    const rules = (STAGE_RULES[i] || []).filter(([, , c]) => condOk(c, sc, f)).map(([key, g]) => ({ key, g }));
    // Довгі етапи: ще не показані поради з груп попередніх етапів
    const list = rules.length ? rules : i >= 9 ? seen.slice(i === 9 ? 0 : Math.ceil(seen.length / 2)) : [];
    // Багато доречних груп — по дві поради з кожної, щоб жодна тема (діти, безпека) не загубилася
    const per = rules.length ? (rules.length > 5 ? 2 : perGroup) : 2;
    const max = rules.length ? cap : 12;
    /** @type {{key:SetKey, g:string, all:number, tips:Tip[]}[]} */ const groups = [];
    let total = 0;
    for (const { key, g } of list) {
      if (total >= max) break;
      const inGroup = TIP_SETS[key].list.filter((t) => t.g === g);
      const take = forWho(inGroup.filter((t) => !used.has(t.id) && (i >= 7 || !isPrep(t))), f).slice(0, Math.min(per, max - total));
      if (!take.length) continue;
      take.forEach((t) => used.add(t.id));
      total += take.length;
      groups.push({ key, g, all: inGroup.length, tips: take });
      if (rules.length && !seen.some((x) => x.key === key && x.g === g)) seen.push({ key, g });
    }
    out.push(groups);
  }
  return out;
}

/* ───────────── Зворотні посилання ───────────── */

const ALL_TIPS = SET_ORDER.filter((k) => k !== 'myths').flatMap((k) => TIP_SETS[k].list);

/** Перевірені поради, що ведуть до рішення. @param {string} id */
export const tipsForSol = (id) => ALL_TIPS.filter((t) => t.sol === id);
/** Перевірені поради, що ведуть до уроку. @param {string} id */
export const tipsForLesson = (id) => ALL_TIPS.filter((t) => t.ls === id);
/** Небезпечні міфи теми. @param {string} need */
export const mythsForNeed = (need) => MYTH_LIST.filter((m) => m.need === need);

/* ───────────── Загальний пошук ───────────── */

/** Малі літери й один вид апострофа. @param {string} s */
const norm = (s) => s.toLowerCase().replace(/['`ʼ]/g, '’');

/** @type {Map<string, string>} */
const HAY = new Map();
/** Увесь текст поради чи міфу для пошуку — разом із групою. @param {Tip} t */
function hayOf(t) {
  let h = HAY.get(t.id);
  if (h == null) {
    const g = ALL_TIP_GROUPS[t.g];
    h = norm([t.t, t.d || '', t.why || '', t.fact || '', ...(t.how || []), ...(t.warn || []), g ? `${g.label} ${g.sub}` : ''].join(' '));
    HAY.set(t.id, h);
  }
  return h;
}

/** @param {import('./master.js').Lesson} l */
const lessonHay = (l) => norm([l.title, l.goal, l.modern, ...l.steps, ...l.materials].join(' '));
/** @param {any} r */
const recipeHay = (r) => norm([r.title, r.result, r.safe || '', ...(r.limits || []), PROBLEMS[/** @type {keyof typeof PROBLEMS} */ (r.prob)]?.label || ''].join(' '));

/**
 * Пошук по всьому: поради й міфи, уроки, рецепти «Що маю». Запит від трьох знаків.
 * Порядок: спершу ті, де всі слова в самій пораді, потім — в описі, далі головні, далі за порядком добірок.
 * @param {string} q
 * @returns {null | {tips:{t:Tip, key:SetKey}[], counts:Partial<Record<SetKey, number>>, lessons:import('./master.js').Lesson[], recipes:{id:string, prob:string, title:string, result:string}[]}}
 */
export function searchAll(q) {
  const qn = norm(q).trim();
  const words = qn.split(/\s+/).filter(Boolean);
  if (qn.length < 3 || !words.length) return null;
  /** @type {{t:Tip, key:SetKey, rank:number, i:number, k:number}[]} */ const hits = [];
  /** @type {Partial<Record<SetKey, number>>} */ const counts = {};
  SET_ORDER.forEach((key, k) => TIP_SETS[key].list.forEach((t, i) => {
    if (!words.every((w) => hayOf(t).includes(w))) return;
    counts[key] = (counts[key] || 0) + 1;
    // Слова в самій пораді важать найбільше, далі — в короткому описі
    const rank = (words.every((w) => norm(t.t).includes(w)) ? 2 : 0) + (words.every((w) => norm(t.d || '').includes(w)) ? 1 : 0);
    hits.push({ t, key, rank, i, k });
  }));
  hits.sort((a, b) => b.rank - a.rank || Number(!!b.t.top) - Number(!!a.t.top) || a.k - b.k || a.i - b.i);
  const lessons = LESSONS.filter((l) => words.every((w) => lessonHay(l).includes(w)));
  const recipes = /** @type {any[]} */ (RECIPES).filter((r) => words.every((w) => recipeHay(r).includes(w))).map((r) => ({ id: String(r.id), prob: String(r.prob), title: String(r.title), result: String(r.result) }));
  return { tips: hits.map(({ t, key }) => ({ t, key })), counts, lessons, recipes };
}

/* ───────────── Поради до розділів ───────────── */

/**
 * Групи порад, близькі до розділу: калькулятора, проблеми «Що маю», сезону, першої допомоги, готовності й безпеки.
 * @type {Record<string, [SetKey, string][]>}
 */
export const TOPIC_TIPS = {
  'calc:battery': [['energy', 'bank'], ['energy', 'station'], ['energy', 'phone']],
  'calc:heat': [['food', 'hot'], ['water', 'boil']],
  'calc:water': [['water', 'amount'], ['water', 'tanks'], ['cool', 'fluid']],
  'calc:plan': [['energy', 'prep'], ['energy', 'station']],
  'have:insulate': [['heat', 'drafts']],
  'have:keepwarm': [['heat', 'room'], ['heat', 'sleep']],
  'have:light': [['energy', 'light']],
  'have:water': [['water', 'hidden'], ['water', 'tanks']],
  'have:sanitation': [['hygiene', 'toilet'], ['hygiene', 'waste']],
  'have:repair': [['shelter', 'after']],
  'have:cook': [['food', 'nocook'], ['food', 'stove']],
  'have:fridge': [['food', 'fridge'], ['food', 'cold']],
  'have:charge': [['energy', 'phone'], ['energy', 'bank']],
  'have:wash': [['hygiene', 'wash'], ['hygiene', 'laundry']],
  'have:safe': [['shelter', 'house'], ['shelter', 'alarm']],
  'season:winter': [['heat', 'cloth'], ['water', 'pipes'], ['energy', 'prep']],
  'season:spring': [['hygiene', 'damp'], ['water', 'restore'], ['energy', 'prep']],
  'season:summer': [['cool', 'shade'], ['food', 'fridge'], ['water', 'amount']],
  'season:autumn': [['heat', 'drafts'], ['energy', 'prep'], ['water', 'tanks']],
  'aid': [['heat', 'help'], ['cool', 'signs']],
  'res': [['energy', 'prep'], ['food', 'stock'], ['water', 'tanks'], ['shelter', 'bag']],
  'safety': [['heat', 'safe'], ['energy', 'fire'], ['energy', 'gen']],
};

/** Рядки «Поради: група» для розділу. @param {string} topic */
export function topicGroups(topic) {
  return (TOPIC_TIPS[topic] || []).map(([key, g]) => ({ key, g, href: groupHref(key, g), label: ALL_TIP_GROUPS[g]?.label || g, n: TIP_SETS[key].list.filter((t) => t.g === g).length }));
}
