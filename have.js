// @ts-check
// «Що маю — те використовую». Людина обирає проблему й позначає, що є під рукою;
// застосунок перевіряє обов’язкові умови й кількості та пропонує до трьох безпечних варіантів.
// Правила: невідоме («не знаю») ніколи не вважається наявним; кількості рахуються лише з
// введених розмірів; небезпечні способи не пропонуються — вони окремо, з причиною й джерелом.
// 2.14.0: 11 проблем і 82 рецепти; кожен крок спирається на перевірені поради застосунку та їхні джерела.

import { num, fmt, daysText } from './calc.js';
import { DRINK_PER_DAY } from './safety.js';
import { MYTH_LIST } from './myths.js';

/** @typedef {'y'|'n'|'u'} Tri */
/** @typedef {{s: Tri, q?: string, p?: Record<string, string>}} HaveItem */
/** @typedef {'now'|'30'|'long'} HaveTime */
/** @typedef {{items: Record<string, HaveItem>, params: Record<string, string>, time: HaveTime, budget: number, limits: string[]}} HaveInput */

/* ───────────── Речі ───────────── */

/**
 * Каталог речей. unit — одиниця кількості (порожня — лише «є / немає»);
 * band — орієнтовна ціна, якщо доведеться купити: 0 — зазвичай є вдома, 1 — до 500 грн, 2 — до 2 000, 3 — до 5 000;
 * res — ключ «Мого резерву» (звідти підтягуємо стан, а кількість — лише за однакових одиниць);
 * params — технічні характеристики, без яких розрахунок неточний.
 * @type {Record<string, {label:string, unit:string, band:0|1|2|3, res?:string, tool?:boolean, hint?:string, params?: Record<string, {label:string, unit:string, min:number, max:number}>}>}
 */
export const ITEMS = {
  film: { label: 'Прозора плівка (поліетилен)', unit: 'м²', band: 1, hint: 'Площа, яку можна вкрити' },
  tape2: { label: 'Двосторонній скотч', unit: 'м', band: 1 },
  paintTape: { label: 'Малярний скотч', unit: 'м', band: 1 },
  foamStrip: { label: 'Самоклейний ущільнювач', unit: 'м', band: 1, res: 'sealTape' },
  towels: { label: 'Рушники або тканинний валик', unit: 'шт', band: 0 },
  curtains: { label: 'Щільні штори', unit: 'вікон', band: 2, hint: 'Скільки вікон ними можна закрити' },
  blankets: { label: 'Ковдри й пледи', unit: 'шт', band: 2, res: 'blankets' },
  clips: { label: 'Прищіпки, кнопки чи шнур', unit: '', band: 0 },
  scissors: { label: 'Ножиці або канцелярський ніж', unit: '', band: 0, tool: true },
  warmClothes: { label: 'Теплий одяг: шапка, шкарпетки, светр', unit: '', band: 0 },
  tent: { label: 'Туристичний намет', unit: 'шт', band: 3, res: 'tent' },
  mat: { label: 'Каремат або матрац', unit: 'шт', band: 2, res: 'mat' },
  sleepingBag: { label: 'Спальник', unit: 'шт', band: 3, res: 'sleepingBag' },
  hotBottle: { label: 'Гумова грілка', unit: 'шт', band: 1, res: 'hotBottle' },
  lamp: { label: 'Акумуляторна LED-лампа', unit: 'шт', band: 2, res: 'lamp', params: { h: { label: 'Світить на одному заряді', unit: 'год', min: 0.1, max: 1000 } } },
  headlamp: { label: 'Налобний ліхтар', unit: 'шт', band: 2, res: 'headlamp', params: { h: { label: 'Світить на одному заряді', unit: 'год', min: 0.1, max: 1000 } } },
  usbLamp: { label: 'USB-лампа або LED-стрічка на 5 В', unit: 'шт', band: 1, params: { w: { label: 'Потужність', unit: 'Вт', min: 0.1, max: 60 } } },
  powerbank: { label: 'Павербанк', unit: 'шт', band: 2, res: 'powerbank', params: { mah: { label: 'Ємність (на корпусі)', unit: 'мА·год', min: 500, max: 100000 }, pct: { label: 'Заряд зараз', unit: '%', min: 0, max: 100 } } },
  spareBatt: { label: 'Запасні батарейки до ліхтаря чи радіо', unit: '', band: 1, res: 'aaBatteries' },
  drinkWater: { label: 'Питна вода в запасі', unit: 'л', band: 1, res: 'drinkWater' },
  canister: { label: 'Харчові ємності з кришками', unit: 'л', band: 1, res: 'canister', hint: 'Загальний об’єм порожніх ємностей' },
  bleach: { label: 'Хлорний відбілювач без ароматизаторів', unit: '', band: 1, res: 'bleach', params: { pct: { label: 'Гіпохлорит натрію (на етикетці)', unit: '%', min: 0.1, max: 20 } } },
  dropper: { label: 'Піпетка', unit: '', band: 1 },
  marker: { label: 'Маркер або наліпки', unit: '', band: 0 },
  bucket: { label: 'Відро з щільною кришкою', unit: 'шт', band: 1, res: 'bucket' },
  toiletBowl: { label: 'Унітаз (чаша, навіть без змиву)', unit: '', band: 0 },
  bags: { label: 'Міцні пакети для сміття', unit: 'шт', band: 1, res: 'bags', params: { l: { label: 'Об’єм одного пакета', unit: 'л', min: 5, max: 300 } } },
  filler: { label: 'Наповнювач: котячий, тирса чи папір', unit: '', band: 1 },
  gloves: { label: 'Рукавички', unit: '', band: 1 },
  soap: { label: 'Мило або антисептик від 60 % спирту', unit: '', band: 1, res: 'antiseptic' },
  bottle: { label: 'Пластикова пляшка з кришкою', unit: '', band: 0 },
  battens: { label: 'Дерев’яні рейки', unit: 'м', band: 2 },
  nails: { label: 'Цвяхи 5 см або шурупи', unit: 'шт', band: 1 },
  hammer: { label: 'Молоток', unit: '', band: 1, tool: true },
  driver: { label: 'Шуруповерт або викрутка', unit: '', band: 2, tool: true },
  saw: { label: 'Ножівка', unit: '', band: 1, tool: true },
  osb: { label: 'Лист OSB чи фанери', unit: 'м²', band: 2 },
  goggles: { label: 'Захисні окуляри', unit: '', band: 1 },
  mask: { label: 'Респіратор FFP2 або N95', unit: '', band: 1 },
  detergent: { label: 'Мийний засіб', unit: '', band: 0 },
  rags: { label: 'Ганчірки, які не шкода викинути', unit: '', band: 0 },
  hygrometer: { label: 'Термометр-гігрометр', unit: '', band: 1, res: 'hygrometer' },
  // 2.14.0
  paper: { label: 'Папір і ручка', unit: '', band: 0 },
  cardboard: { label: 'Картон чи листи фанери', unit: '', band: 0 },
  thermos: { label: 'Термос', unit: '', band: 1, res: 'thermos' },
  nightLight: { label: 'Нічник на батарейках', unit: '', band: 1 },
  station: { label: 'Портативна зарядна станція', unit: '', band: 3, res: 'station', params: { wh: { label: 'Ємність (на корпусі)', unit: 'Вт·год', min: 50, max: 10000 } } },
  boiler: { label: 'Бойлер (водонагрівач) з водою', unit: '', band: 0 },
  toiletTank: { label: 'Бачок унітаза з водою', unit: '', band: 0 },
  waterTabs: { label: 'Таблетки для знезараження води', unit: '', band: 1, res: 'waterTabs' },
  basin: { label: 'Тазик', unit: '', band: 1 },
  techWater: { label: 'Технічна вода', unit: 'л', band: 0, res: 'techWater' },
  hardJar: { label: 'Тверда пластикова пляшка з кришкою', unit: '', band: 0 },
  cannedFood: { label: 'Консерви', unit: '', band: 1, res: 'cannedFood' },
  opener: { label: 'Механічна відкривачка', unit: '', band: 1 },
  snacks: { label: 'Хлібці, горіхи, сухофрукти', unit: '', band: 1, res: 'readyFood' },
  grains: { label: 'Пластівці, швидкі каші чи кускус', unit: '', band: 1, res: 'grains' },
  pot: { label: 'Каструля чи миска з кришкою', unit: '', band: 0 },
  matches: { label: 'Сірники чи довга запальничка', unit: '', band: 0 },
  burner: { label: 'Сертифікований туристичний пальник', unit: '', band: 2, res: 'burner' },
  cartridge: { label: 'Оригінальний картридж до пальника', unit: '', band: 1, res: 'cartridges' },
  extinguisher: { label: 'Вогнегасник', unit: '', band: 2, res: 'extinguisher' },
  coAlarm: { label: 'Датчик чадного газу на батарейках', unit: '', band: 2, res: 'coAlarm' },
  babyRtf: { label: 'Рідка готова суміш для немовляти', unit: '', band: 1 },
  babyBottle: { label: 'Чиста пляшечка із соскою', unit: '', band: 1 },
  cups: { label: 'Одноразові тарілки й стаканчики', unit: '', band: 1 },
  cooler: { label: 'Термосумка', unit: '', band: 2, res: 'cooler' },
  ice: { label: 'Лід, заморожені пляшки чи акумулятори холоду', unit: '', band: 1 },
  fridgeThermo: { label: 'Термометр для холодильника', unit: '', band: 1 },
  cables: { label: 'Кабелі під ваші пристрої', unit: '', band: 1, res: 'cables' },
  carCharger: { label: 'USB-адаптер у гніздо авто 12 В', unit: '', band: 1, res: 'carCharger' },
  radio: { label: 'Радіо на батарейках', unit: '', band: 2, res: 'radio' },
  wipes: { label: 'Вологі серветки', unit: '', band: 1, res: 'wipes' },
  plunger: { label: 'Чистий вантуз — лише для прання', unit: '', band: 1 },
  line: { label: 'Мотузка чи сушарка для білизни', unit: '', band: 1 },
  bowls: { label: 'Миски чи тазики', unit: 'шт', band: 0 },
  grabBag: { label: 'Тривожна валізка', unit: '', band: 2 },
  docsBag: { label: 'Герметичний пакет із застібкою', unit: '', band: 1 },
  firstAid: { label: 'Аптечка', unit: '', band: 2, res: 'firstAid' },
};

/** Верхня межа ціни для кожної категорії, грн (лише для порівняння з бюджетом). */
export const BAND_MAX = [0, 500, 2000, 5000];

/* ───────────── Проблеми та їхні параметри ───────────── */

/**
 * @typedef {{k:string, label:string, unit?:string, int?:boolean, min?:number, max?:number, hint?:string, kind?:'num'|'tri'|'sel'|'bool', opts?:{v:string, label:string}[]}} ProbParam
 */

/** @type {Record<string, {label:string, sub:string, icon:string, params:ProbParam[], banned:({myth:string}|{title:string, why:string, src:string[]})[]}>} */
export const PROBLEMS = {
  insulate: {
    label: 'Утеплити приміщення', sub: 'вікна, двері, щілини', icon: 'i-home',
    params: [
      { k: 'windows', label: 'Вікон у кімнаті', unit: 'шт', int: true, min: 0, max: 20 },
      { k: 'winW', label: 'Ширина вікна (по рамі)', unit: 'м', min: 0.2, max: 6 },
      { k: 'winH', label: 'Висота вікна (по рамі)', unit: 'м', min: 0.2, max: 4 },
      { k: 'doors', label: 'Дверей, крізь які дме', unit: 'шт', int: true, min: 0, max: 10 },
      { k: 'doorP', label: 'Периметр дверей', unit: 'м', min: 1, max: 20, hint: '(ширина + висота) × 2; для дверей 0,9 × 2 м — 5,8 м' },
    ],
    banned: [{ myth: 'myth-seal-vents' }, { myth: 'myth-diy-heater' }],
  },
  keepwarm: {
    label: 'Зберегти тепло', sub: 'люди, ліжко, ніч', icon: 'i-heart',
    params: [
      { k: 'people', label: 'Людей', unit: 'осіб', int: true, min: 1, max: 30 },
      { k: 'infant', label: 'Є дитина до 1 року', kind: 'bool' },
      { k: 'hotWater', label: 'Чи є чим нагріти воду (світло, газ, станція)?', kind: 'tri' },
    ],
    banned: [
      { myth: 'myth-gas-stove' },
      { title: 'Газовий балон з пальником чи «насадкою-обігрівачем» у житлі', why: 'Балон і пальник у закритому приміщенні — ризик отруєння чадним газом, пожежі й вибуху. Для обігріву житла їх не використовують.', src: ['kmdaBurner', 'cdcCO'] },
      { myth: 'myth-candle-heater' }, { myth: 'myth-grill' }, { myth: 'myth-generator' }, { myth: 'myth-car-garage' }, { myth: 'myth-diy-heater' },
    ],
  },
  light: {
    label: 'Автономне світло', sub: 'лампи, ліхтарі, павербанк', icon: 'i-sun',
    params: [
      { k: 'hours', label: 'Скільки годин світла потрібно щодоби', unit: 'год', min: 0.5, max: 24 },
      { k: 'days', label: 'На скільки діб', unit: 'діб', min: 0.5, max: 30 },
    ],
    banned: [
      { title: 'Свічка як основне світло', why: 'Свічки — часта причина пожеж. Під час відключень радять ліхтарі й LED-лампи. Якщо свічка — крайній засіб: стійка підставка, 30 см від усього, що горить, і ніколи без нагляду.', src: ['nfpaCandle', 'cdcStorm'] },
      { title: 'Гасова лампа чи каганець у житлі', why: 'Відкрите полум’я й продукти горіння: ризик пожежі й отруєння чадним газом.', src: ['cdcCO'] },
    ],
  },
  water: {
    label: 'Водний запас', sub: 'скільки треба, де тримати, як знезаразити', icon: 'i-drop',
    params: [
      { k: 'people', label: 'Людей', unit: 'осіб', int: true, min: 1, max: 30 },
      { k: 'days', label: 'На скільки діб', unit: 'діб', min: 1, max: 30 },
      { k: 'tap', label: 'Вода з крана є зараз?', kind: 'tri' },
      { k: 'heat', label: 'Чи є чим кип’ятити воду?', kind: 'tri' },
    ],
    banned: [
      { myth: 'myth-boil-chem' },
      { title: 'Пити дощову воду без знезараження', why: 'Дощова вода може містити мікроби й хімічні речовини з дахів і ринв. Без очищення — лише технічна.', src: ['cdcRain'] },
      { title: 'Саморобні фільтри з піску, вугілля чи тканини для питної води', why: 'Немає підтвердження, що вони знешкоджують бактерії й віруси. Для пиття — кип’ятіння або знезараження за інструкцією CDC.', src: ['cdcWater'] },
    ],
  },
  sanitation: {
    label: 'Санітарія без води', sub: 'туалет, руки, сміття', icon: 'i-shield',
    params: [
      { k: 'people', label: 'Людей', unit: 'осіб', int: true, min: 1, max: 30 },
      { k: 'days', label: 'На скільки діб', unit: 'діб', min: 1, max: 30 },
      { k: 'sharps', label: 'Є використані голки чи шприци', kind: 'bool' },
      { k: 'rodents', label: 'Помітили послід гризунів', kind: 'bool' },
    ],
    banned: [
      { title: 'Змивати в пошкоджену каналізацію', why: 'Стоки можуть повернутися у вашу чи сусідню квартиру. Коли каналізація пошкоджена — лише пакети.', src: ['toiletKC'] },
      { title: 'Спалювати сміття вдома чи на балконі', why: 'Дим токсичний, вогонь небезпечний.', src: ['toiletOSU'] },
    ],
  },
  repair: {
    label: 'Простий ремонт', sub: 'розбите вікно, пліснява', icon: 'i-box',
    params: [
      { k: 'what', label: 'Що сталося', kind: 'sel', opts: [{ v: 'window', label: 'Розбите вікно' }, { v: 'mold', label: 'Пліснява' }] },
      { k: 'openW', label: 'Ширина отвору', unit: 'м', min: 0.1, max: 6 },
      { k: 'openH', label: 'Висота отвору', unit: 'м', min: 0.1, max: 4 },
      { k: 'moldM2', label: 'Площа плісняви', unit: 'м²', min: 0, max: 500 },
    ],
    banned: [
      { title: 'Ремонт електропроводки, розеток чи щитка', why: 'Ризик ураження струмом і пожежі. Застосунок не дає схем електроживлення — це робота для електрика.', src: [] },
      { title: 'Ремонт газових приладів і труб', why: 'Лише аварійна газова служба: 104.', src: [] },
      { title: 'Різати чи ламати шифер і старі плити', why: 'Вони можуть містити азбест. Не ріжте, не ламайте й не використовуйте повторно.', src: ['shelterIec'] },
    ],
  },
  cook: {
    label: 'Поїсти без світла', sub: 'без плити, на газі, у термосі', icon: 'i-pot',
    params: [
      { k: 'people', label: 'Людей', unit: 'осіб', int: true, min: 1, max: 30 },
      { k: 'gas', label: 'Газова плита працює?', kind: 'tri' },
      { k: 'hotWater', label: 'Чи є чим нагріти воду без газу (світло, станція)?', kind: 'tri' },
      { k: 'infant', label: 'Немовля на суміші', kind: 'bool' },
    ],
    banned: [{ myth: 'myth-gas-stove' }, { myth: 'myth-burner-heat' }, { myth: 'myth-grill' }, { myth: 'myth-bulging-can' }, { myth: 'myth-oil-water' }],
  },
  fridge: {
    label: 'Зберегти продукти', sub: 'холодильник без світла', icon: 'i-snow',
    params: [
      { k: 'hours', label: 'Скільки годин уже немає світла', unit: 'год', min: 0, max: 240, hint: 'Світло ще є — залиште порожнім.' },
      { k: 'frost', label: 'Надворі стабільний мороз?', kind: 'tri' },
    ],
    banned: [
      { myth: 'myth-smell-food' },
      { title: 'Тримати продукти просто в снігу чи на сонячному балконі', why: 'Сонце може нагріти продукти навіть у мороз, а до них можуть дістатися тварини. Надійніше наморозити надворі лід і покласти його в холодильник чи термосумку.', src: ['usdaSnow', 'mohFoodOut'] },
    ],
  },
  charge: {
    label: 'Заряд і зв’язок', sub: 'телефон, павербанк, радіо', icon: 'i-battery',
    params: [
      { k: 'phones', label: 'Телефонів у родині', unit: 'шт', int: true, min: 1, max: 20 },
      { k: 'car', label: 'Є авто, яке можна завести надворі?', kind: 'tri' },
    ],
    banned: [{ myth: 'myth-pillow' }, { myth: 'myth-swollen' }, { myth: 'myth-car-garage' }, { myth: 'myth-backfeed' }],
  },
  wash: {
    label: 'Помитися й випрати', sub: 'тіло, зуби, білизна, посуд', icon: 'i-wave',
    params: [
      { k: 'hotWater', label: 'Чи є чим нагріти воду (світло, газ, станція)?', kind: 'tri' },
      { k: 'infant', label: 'Є дитина до 1 року', kind: 'bool' },
    ],
    banned: [
      { myth: 'myth-mix' },
      { title: 'Сушити білизну над плитою, на печі чи обігрівачі', why: 'Тканина над вогнем чи гарячою поверхнею може зайнятися. Сушіть на сушарці чи мотузці в провітрюваній кімнаті.', src: ['gasVin', 'dsnsPich'] },
    ],
  },
  safe: {
    label: 'Безпечне місце вдома', sub: 'тривога, вікна, валізка', icon: 'i-shelter',
    params: [
      { k: 'corridor', label: 'Є коридор чи передпокій без вікон?', kind: 'tri' },
      { k: 'kids', label: 'Є діти', kind: 'bool' },
    ],
    banned: [{ myth: 'myth-two-walls' }, { myth: 'myth-window' }, { myth: 'myth-tape' }, { myth: 'myth-lift' }],
  },
};

export const PROB_ORDER = ['insulate', 'keepwarm', 'light', 'water', 'sanitation', 'repair', 'cook', 'fridge', 'charge', 'wash', 'safe'];

/** Скільки часу є. */
export const HAVE_TIMES = [
  { v: /** @type {HaveTime} */ ('now'), label: 'До 10 хв', max: 10 },
  { v: /** @type {HaveTime} */ ('30'), label: 'До 30 хв', max: 30 },
  { v: /** @type {HaveTime} */ ('long'), label: 'Кілька годин', max: 600 },
];

/** Обмеження модуля. */
export const HAVE_LIMITS = {
  noDamage: 'Орендоване житло: без пошкоджень',
  noOutside: 'Не можна виходити: купити чи набрати',
};

/* ───────────── Константи з джерел ───────────── */

/** Запас плівки на кожен бік рами, м. */
const FILM_MARGIN = 0.05;
/** Відходи з аварійного туалету: ≈19 л (5 галонів) на людину на тиждень — Oregon OEM. */
export const WASTE_L_DAY = 19 / 7;
/** Пакет заповнюють не більше ніж наполовину — Multnomah County. */
const BAG_FILL = 0.5;
/** Крок кріплення плівки через рейки — 30 см (Shelter Cluster). */
const NAIL_STEP = 0.3;
/** Ємність павербанків указують за напругою елементів ≈3,7 В; до 5 В доходить ≈70 % (калькулятор «Розрахунки»). */
const PB_V = 3.7, PB_K = 0.7;
/** EPA: самостійно прибирають пліснявину приблизно до 10 кв. футів (≈0,93 м²). */
export const MOLD_DIY_M2 = 0.93;

/* ───────────── Рецепти ───────────── */

/**
 * @typedef {{k?:string, any?:string[], q?:number|null, opt?:boolean, par?:string[], why?:string}} Need
 * @typedef {{t:string, uses?:string[], all?:string[], now?:boolean}} Step
 * @typedef {{label:string, needs:Need[]}} Alt
 * @typedef {Record<string, number|string|null>} P
 * @typedef {{
 *   id:string, prob:string, title:string, effect:number, result:string,
 *   min:(p:P) => number,
 *   when?:(p:P) => boolean,
 *   req?:{k:string, why:string}[],
 *   alts:(p:P, st:(k:string) => HaveItem) => Alt[],
 *   bad?:(p:P, st:(k:string) => HaveItem) => string|null,
 *   ask?:(p:P, st:(k:string) => HaveItem) => {p:string, text:string}[],
 *   steps:(p:P, st:(k:string) => HaveItem) => Step[],
 *   safe:string, limits:string[], src:string[], solId?:string
 * }} Recipe
 */

const n0 = (/** @type {unknown} */ v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Українська множина: 1 — one, 2–4 — few, інше — many; дробові — few. @param {number} n @param {string} one @param {string} few @param {string} many */
export function pl(n, one, few, many) {
  if (!Number.isInteger(n)) return few;
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}

/** Одиниця після числа: «1 вікно», «2 вікна», «5 вікон»; решта одиниць — як є. @param {number} q @param {string} u */
export function unitFor(q, u) {
  return u === 'вікон' ? pl(q, 'вікно', 'вікна', 'вікон') : u;
}
const round1 = (/** @type {number} */ x) => Math.ceil(x * 10 - 1e-9) / 10;

/** «Поїсти без світла»: чи є чим гріти — газ у плиті або інше джерело (світло, станція). @param {P} p @returns {'y'|'n'|'u'} */
const heatOf = (p) => (p.gas === 'y' || p.hotWater === 'y' ? 'y' : p.gas === 'n' && p.hotWater === 'n' ? 'n' : 'u');
/** Одне питання про те, чим гріти: спершу про газ, потім про інше джерело. @param {P} p */
const askHeat = (p) => (heatOf(p) !== 'u' ? [] : p.gas === 'u' ? [{ p: 'gas', text: 'Чи працює газова плита: не позначено' }] : [{ p: 'hotWater', text: 'Чи є чим нагріти воду без газу: не позначено' }]);

/** @type {Recipe[]} */
export const RECIPES = [
  /* — Утеплення — */
  {
    id: 'towel-gap', prob: 'insulate', title: 'Валик під двері', effect: 3,
    result: 'Менше протягу по підлозі — у кімнаті тепліше за кілька хвилин.',
    min: () => 3,
    alts: (p) => [{ label: '', needs: [{ any: ['towels', 'blankets'], q: Math.max(1, n0(p.doors, 1)) }] }],
    steps: (p) => [
      { t: `Згорніть рушник чи плед у щільний валик (${Math.max(1, n0(p.doors, 1))} шт — по одному на двері) і покладіть під двері з боку теплої кімнати.`, uses: ['towels'], now: true },
      { t: 'Зачиніть двері в кімнати, які не обігріваєте.', now: true },
      { t: 'Вентиляційні решітки й витяжки не закривайте.' },
    ],
    safe: 'Без вогню, електрики й інструментів. Вентиляцію не перекриває — повітря в кімнаті оновлюється.',
    limits: ['Щілина під дверима — лише частина втрат; вікна вночі теж закрийте.'],
    src: ['readyWinter', 'cdcStorm'], solId: 'heat-drafts',
  },
  {
    id: 'night-cover', prob: 'insulate', title: 'Вікна вночі під шторами чи ковдрами', effect: 3,
    result: 'Від вікна менше тягне холодом; вдень сонце знову гріє кімнату.',
    min: (p) => 5 + 3 * Math.max(1, n0(p.windows, 1)),
    alts: (p) => {
      const w = Math.max(1, n0(p.windows, 1));
      return [
        { label: 'Щільні штори', needs: [{ k: 'curtains', q: w }] },
        { label: 'Ковдри на прищіпках чи шнурі', needs: [{ k: 'blankets', q: w }, { k: 'clips' }] },
      ];
    },
    steps: (p) => [
      { t: `Увечері закрийте ${Math.max(1, n0(p.windows, 1)) > 1 ? 'всі вікна кімнати' : 'вікно'} щільною шторою чи ковдрою — щоб закривала раму повністю.`, uses: ['curtains', 'blankets', 'clips'], now: true },
      { t: 'Вдень відкривайте вікна, куди світить сонце, а на ніч знову закривайте (DOE).', now: true },
      { t: 'Не притискайте тканину до батареї чи обігрівача.' },
    ],
    safe: 'Без вогню й електрики; нічого не кріпиться назавжди.',
    limits: ['Тканина не повинна торкатися нагрівальних приладів і свічок.'],
    src: ['cdcStorm', 'doeTips', 'doeWindows'], solId: 'heat-windows',
  },
  {
    id: 'film-frame', prob: 'insulate', title: 'Прозора плівка на раму зсередини', effect: 4,
    result: 'Між плівкою і склом — шар нерухомого повітря: від вікна менше холоду й протягів, світло проходить.',
    min: (p) => 30 * Math.max(1, n0(p.windows, 1)),
    req: [{ k: 'winW', why: 'ширину вікна' }, { k: 'winH', why: 'висоту вікна' }],
    alts: (p) => {
      const n = Math.max(1, n0(p.windows, 1));
      const ok = typeof p.winW === 'number' && typeof p.winH === 'number';
      const area = ok ? round1(n * (n0(p.winW) + 2 * FILM_MARGIN) * (n0(p.winH) + 2 * FILM_MARGIN)) : null;
      const per = ok ? round1(n * 2 * (n0(p.winW) + n0(p.winH))) : null;
      return [
        { label: 'На двосторонній скотч', needs: [{ k: 'film', q: area }, { k: 'tape2', q: per }, { k: 'scissors' }] },
        { label: 'На малярний скотч', needs: [{ k: 'film', q: area }, { k: 'paintTape', q: per }, { k: 'scissors' }] },
      ];
    },
    steps: (p) => {
      const n = Math.max(1, n0(p.windows, 1));
      const ok = typeof p.winW === 'number' && typeof p.winH === 'number';
      const w = n0(p.winW), h = n0(p.winH);
      return [
        { t: 'Протріть раму насухо: на вологу й брудну поверхню скотч не тримається.', now: true },
        { t: ok ? `Відріжте ${n} ${pl(n, 'шматок', 'шматки', 'шматків')} плівки ${fmt(w + 2 * FILM_MARGIN)} × ${fmt(h + 2 * FILM_MARGIN)} м — із запасом 5 см на кожен бік.` : 'Відріжте плівку на розмір рами із запасом 5 см на кожен бік.', uses: ['film', 'scissors'] },
        { t: ok ? `Наклейте скотч по периметру рами — ${fmt(2 * (w + h))} м на кожне вікно.` : 'Наклейте скотч по периметру рами.', uses: ['tape2', 'paintTape'] },
        { t: 'Притисніть плівку до скотчу зверху вниз, натягуючи без складок, щоб вона щільно прилягала (DOE).', uses: ['film'] },
        { t: 'Батареї під вікном не закривайте: тепле повітря має підніматися вздовж плівки.' },
      ];
    },
    safe: 'Без вогню й інструментів, окрім ножиць; вентиляції кімнати не перекриває. Якщо житло найняте — під двосторонній скотч наклейте малярний, щоб не зняти фарбу.',
    limits: ['Відчиняти таке вікно для провітрювання незручно — провітрюйте через інше вікно чи двері.', 'Плівка тонка: від осколків чи вибухової хвилі не захищає.'],
    src: ['doeTips'],
  },
  {
    id: 'strip-door', prob: 'insulate', title: 'Самоклейний ущільнювач на двері', effect: 4,
    result: 'Двері прилягають щільно — протяг по периметру зникає.',
    min: (p) => 20 * Math.max(1, n0(p.doors, 1)),
    req: [{ k: 'doorP', why: 'периметр дверей' }],
    alts: (p) => {
      const d = Math.max(1, n0(p.doors, 1));
      const len = typeof p.doorP === 'number' ? round1(d * n0(p.doorP)) : null;
      return [{ label: '', needs: [{ k: 'foamStrip', q: len }, { k: 'scissors' }] }];
    },
    steps: (p) => [
      { t: 'Знайдіть, де дме: підносьте до щілини смужку тонкого паперу — вона затріпоче.', now: true },
      { t: 'Вимийте й висушіть місце наклеювання: ущільнювач клеять лише на чисту суху поверхню (DOE).', now: true },
      { t: typeof p.doorP === 'number' ? `Відміряйте ${fmt(n0(p.doorP))} м ущільнювача на кожні двері: двічі поміряйте, один раз відріжте.` : 'Поміряйте периметр дверей і відріжте ущільнювач.', uses: ['foamStrip', 'scissors'] },
      { t: 'Клейте на дверну коробку так, щоб зачинені двері злегка стискали ущільнювач (DOE).', uses: ['foamStrip'] },
    ],
    safe: 'Без вогню й електрики. Решітки вентиляції, двері до кімнати з газовою колонкою чи котлом не ущільнюйте наглухо — приладам потрібне повітря.',
    limits: ['На морозі клей тримає гірше — краще клеїти в теплому приміщенні.', 'Пінний ущільнювач із часом зношується — перевірте його навесні.'],
    src: ['doeWeather', 'cdcCO'],
  },
  {
    id: 'door-curtain', prob: 'insulate', title: 'Ковдра на дверний проріз', effect: 3,
    result: 'Тепло не тікає в холодний коридор чи кімнату без опалення.',
    min: (p) => 5 * Math.max(1, n0(p.doors, 1)),
    alts: (p) => [{ label: '', needs: [{ k: 'blankets', q: Math.max(1, n0(p.doors, 1)) }, { k: 'clips' }] }],
    steps: (p) => [
      { t: `Завісьте ${Math.max(1, n0(p.doors, 1)) > 1 ? 'дверні прорізи' : 'дверний проріз'} ковдрою, щільною шторою чи шторкою для душу й закріпіть прищіпками, кнопками чи на шнурі.`, uses: ['blankets', 'clips'], now: true },
      { t: 'Уночі так само завісьте й вікна.' },
      { t: 'Двері до кімнати з газовим котлом чи колонкою наглухо не завішуйте: приладам потрібне повітря.' },
    ],
    safe: 'Без вогню й електрики; ковдру легко зняти, а вентиляція кімнати лишається відкритою.',
    limits: ['Тримайте ковдру щонайменше за 1 м від обігрівача й подалі від свічок і плити (USFA).'],
    src: ['umaineWarm', 'ugaWarm', 'usfaHeater', 'cdcCO'], solId: 'heat-room',
  },
  {
    id: 'cardboard-wall', prob: 'insulate', title: 'Перегородка з картону для теплого кутка', effect: 3,
    result: 'Тепла зона менша — тепло людей і приладів тримається в ній довше.',
    min: () => 30,
    alts: () => [{ label: '', needs: [{ k: 'cardboard' }, { any: ['paintTape', 'tape2', 'blankets'] }] }],
    steps: () => [
      { t: 'Відгородіть частину великої кімнати листами картону чи фанери — там, де будете вдень і вночі.', uses: ['cardboard'] },
      { t: 'Щілини між листами закрийте скотчем чи тканиною.', uses: ['paintTape', 'tape2', 'blankets'] },
      { t: 'Вентиляційні решітки не закривайте.' },
    ],
    safe: 'Без вогню й електрики; перегородку легко розібрати.',
    limits: ['Картон легко займається: перегородка — щонайменше за 1 м від обігрівача й подалі від свічок і плити (USFA).'],
    src: ['umaineWarm', 'usfaHeater', 'govFireWinter', 'cdcCO'], solId: 'heat-room',
  },
  {
    id: 'paper-test', prob: 'insulate', title: 'Знайти, де дме: аркуш паперу й волога долоня', effect: 2,
    result: 'Ви знаєте, де саме щілини, — ущільнювач і валики підуть туди, де справді дме.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'paper' }] }],
    steps: () => [
      { t: 'Зачиніть вікно чи двері на смужці паперу й потягніть: виходить легко — тут потрібен ущільнювач (DOE).', uses: ['paper'], now: true },
      { t: 'Перевірте так кілька місць по периметру рами й дверей.', uses: ['paper'] },
      { t: 'Без паперу: змочіть долоню й повільно ведіть уздовж рам, дверей, підвіконь і плінтусів — де дме, відчуєте холод.', now: true },
      { t: 'Уночі посвітіть ліхтариком з одного боку: крізь великі щілини світло видно з іншого.' },
    ],
    safe: 'Лише огляд: нічого не ріжеться, не клеїться й не горить.',
    limits: ['Розетки й вимикачі не розбирайте: досить провести долонею поруч.'],
    src: ['doeLeaks'], solId: 'heat-drafts',
  },

  /* — Тепло людям — */
  {
    id: 'one-room', prob: 'keepwarm', title: 'Одна тепла кімната для всіх', effect: 5,
    result: 'Тепло людей і приладів не розходиться по всьому житлу.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ any: ['towels', 'blankets'], q: 1, opt: true }] }],
    steps: (p) => [
      { t: `Оберіть найменшу кімнату з найменшою кількістю вікон і зберіть там усіх${n0(p.people) > 1 ? ` (${n0(p.people)} ${pl(n0(p.people), 'особа', 'особи', 'осіб')})` : ''}.`, now: true },
      { t: 'Зачиніть двері в інші кімнати; під двері покладіть згорнутий рушник (Ready.gov).', uses: ['towels'], now: true },
      { t: 'На ніч закрийте вікна шторами чи ковдрами (CDC).' },
      { t: 'Коротко провітрюйте кілька разів на день; вентиляцію не закривайте.' },
    ],
    safe: 'Нічого не горить і не нагрівається — лише утримуємо тепло, яке вже є.',
    limits: ['Якщо в кімнаті +12 °C і нижче, а людям холодно попри одяг, плануйте перехід у тепле місце (PHE).'],
    src: ['cdcStorm', 'readyWinter', 'phe'], solId: 'heat-room',
  },
  {
    id: 'layers', prob: 'keepwarm', title: 'Одяг шарами й шапка', effect: 4,
    result: 'Кілька тонких шарів тримають тепло краще за одну товсту річ.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'warmClothes' }] }],
    steps: () => [
      { t: 'Вдягніть кілька вільних шарів, шапку, теплі шкарпетки й рукавиці (CDC).', uses: ['warmClothes'], now: true },
      { t: 'Вологий одяг одразу замініть сухим.', now: true },
      { t: 'Їжте регулярно й пийте теплі напої; алкоголь не зігріває (CDC).' },
    ],
    safe: 'Найбезпечніший спосіб: без вогню, електрики й витрат.',
    limits: ['Діти й літні люди мерзнуть швидше — перевіряйте, чи їм тепло.'],
    src: ['cdcStorm', 'cdcWinter'], solId: 'heat-layers',
  },
  {
    id: 'bed-canopy', prob: 'keepwarm', title: 'Тепле ліжко під навісом', effect: 4,
    result: 'Під навісом повітря прогрівається диханням і тілом — спати тепліше.',
    min: () => 15,
    alts: () => [
      { label: 'Намет на ліжку', needs: [{ k: 'tent' }, { any: ['mat', 'blankets'], q: 1 }] },
      { label: 'Ковдри над ліжком', needs: [{ k: 'blankets', q: 2 }, { k: 'clips' }] },
    ],
    steps: (p) => [
      { t: 'Поставте намет на ліжко або натягніть ковдри над ліжком між меблями, на шнурі чи прищіпках.', uses: ['tent', 'blankets', 'clips'] },
      { t: 'Знизу обов’язково утеплення: каремат, матрац чи складена ковдра.', uses: ['mat'] },
      { t: 'Залиште щілину для повітря: простір не повинен бути герметичним.', now: true },
      ...(p.infant === 'y' ? [{ t: 'Немовляті — окреме спальне місце без подушок, ковдр і навісів, у теплому комбінезоні (CDC).', now: true }] : []),
    ],
    safe: 'Жодного вогню й обігрівачів під навісом. Щілина для повітря обов’язкова.',
    limits: ['Свічки, пальники й обігрівачі під навісом чи в наметі — ризик пожежі й отруєння чадним газом (CDC).', 'Дітям до 1 року не можна спати під ковдрами чи в закритих конструкціях (CDC).'],
    src: ['cdcStorm', 'cdcCO', 'cdcWinter'], solId: 'heat-canopy',
  },
  {
    id: 'hot-bottle', prob: 'keepwarm', title: 'Грілка в ліжко', effect: 3,
    result: 'Ліжко прогріте до того, як ви ляжете.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'hotBottle' }, { any: ['towels', 'blankets'], q: 1 }] }],
    bad: (p) => (p.hotWater === 'n' ? 'Немає чим нагріти воду — грілка не допоможе.' : null),
    ask: (p) => (p.hotWater === 'u' ? [{ p: 'hotWater', text: 'Чи є чим нагріти воду: не позначено' }] : []),
    steps: () => [
      { t: 'Огляньте грілку: тріщини, липкість, потоншення — викиньте її (ACCC).', uses: ['hotBottle'], now: true },
      { t: 'Налийте гарячу, але не окріп, воду приблизно на дві третини, випустіть повітря, щільно закрийте (ACCC).', uses: ['hotBottle'] },
      { t: 'Загорніть у рушник і покладіть у ліжко за 10–15 хвилин до сну; не лягайте на неї.', uses: ['towels', 'blankets'] },
    ],
    safe: 'Без вогню в ліжку; температура води нижча за окріп, а чохол захищає шкіру.',
    limits: ['Опіки можливі навіть від «просто гарячої» грілки при тривалому контакті — обережно з дітьми й літніми людьми (ACCC).'],
    src: ['hotBottle'], solId: 'heat-bottle',
  },
  {
    id: 'sleep-bag', prob: 'keepwarm', title: 'Спальник на кожного', effect: 4,
    result: 'Кожен спить у власному теплому «коконі», не залежно від температури кімнати.',
    min: () => 5,
    alts: (p) => [{ label: '', needs: [{ k: 'sleepingBag', q: Math.max(1, n0(p.people, 1)) }, { any: ['mat', 'blankets'], q: Math.max(1, n0(p.people, 1)) }] }],
    steps: (p) => [
      { t: `Розкладіть спальники (потрібно ${Math.max(1, n0(p.people, 1))}) на каремат чи матрац — знизу холод іде найсильніше.`, uses: ['sleepingBag', 'mat'], now: true },
      { t: 'Лягайте в сухому одязі й шапці; мокре — сушіть окремо.', now: true },
      ...(p.infant === 'y' ? [{ t: 'Немовляті — не дорослий спальник, а окреме безпечне місце й спальний мішечок за віком (CDC).', now: true }] : []),
    ],
    safe: 'Не потребує тепла чи енергії.',
    limits: ['Дорослий спальник не підходить немовлятам.'],
    src: ['cdcStorm', 'cdcWinter'],
  },
  {
    id: 'hot-drink', prob: 'keepwarm', title: 'Гаряче питво в термосі біля ліжка', effect: 2,
    result: 'Прокинулися від холоду — є чим зігрітися, не встаючи й не вмикаючи плиту.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'thermos' }] }],
    bad: (p) => (p.hotWater === 'n' ? 'Немає чим нагріти воду — наповнити термос нічим.' : null),
    ask: (p) => (p.hotWater === 'u' ? [{ p: 'hotWater', text: 'Чи є чим нагріти воду: не позначено' }] : []),
    steps: () => [
      { t: 'Поки є світло чи газ, прогрійте термос окропом кілька хвилин, вилийте й наповніть гарячим чаєм чи водою (ДСНС).', uses: ['thermos'] },
      { t: 'Наповнюйте термос, поставивши його на стіл, а не тримаючи в руках.', uses: ['thermos'] },
      { t: 'Уночі тримайте термос поруч: прокинулися від холоду — випийте теплого.', uses: ['thermos'] },
      { t: 'Протягом дня теж пийте гаряче — чай, бульйон, какао; алкоголь не зігріває (CDC).' },
    ],
    safe: 'Гаряче — лише в термосі із щільною кришкою; плита й пальник уночі не горять.',
    limits: ['Страву на ніч у термосі не лишайте — лише напої: остигаючи нижче +60 °C, їжа потрапляє в «небезпечну зону» (USDA).'],
    src: ['mdcSleep', 'ivinsWarm', 'dsnsHotDrink', 'cdcWinter', 'usdaDanger'], solId: 'heat-body',
  },
  {
    id: 'cap-socks', prob: 'keepwarm', title: 'Шапка й сухі шкарпетки на ніч', effect: 2,
    result: 'Голова й ноги не мерзнуть уночі — спати тепліше без жодних витрат.',
    min: () => 3,
    alts: () => [{ label: '', needs: [{ k: 'warmClothes' }] }],
    steps: (p) => [
      { t: 'Перед сном вдягніть сухі вовняні шкарпетки — не ті, у яких ходили вдень.', uses: ['warmClothes'], now: true },
      { t: 'На ніч — тонка шапка, що закриває вуха.', uses: ['warmClothes'], now: true },
      { t: 'Перевдягніться в сухий комплект: піжама чи термобілизна з вовни чи синтетики.', uses: ['warmClothes'] },
      ...(p.infant === 'y' ? [{ t: 'Немовляті шапочку на сон не вдягайте: холодно — дитячий спальний мішок і ще шар одягу (NHS).', now: true }] : []),
    ],
    safe: 'Лише одяг: без вогню, електрики й витрат.',
    limits: ['Шкарпетки чи одяг промокли — одразу змініть на сухі.'],
    src: ['mdcSleep', 'ivinsWarm', 'hlbcCold', 'nhsBaby'], solId: 'heat-layers',
  },
  {
    id: 'mat-under', prob: 'keepwarm', title: 'Утеплити постіль знизу', effect: 2,
    result: 'Холод від підлоги чи розкладачки не забирає тепло тіла вночі.',
    min: () => 5,
    alts: () => [
      { label: 'Каремат чи пінка', needs: [{ k: 'mat' }] },
      { label: 'Складені ковдри', needs: [{ k: 'blankets', q: 2 }] },
    ],
    steps: () => [
      { t: 'Спите на підлозі, розкладачці чи в укритті — спершу каремат або пінка, зверху матрац чи ковдри.', uses: ['mat', 'blankets'], now: true },
      { t: 'Є і пінка, і надувний матрац — пінку вниз, матрац зверху.', uses: ['mat'] },
      { t: 'Удень не сидіть на холодній підлозі: підкладіть каремат чи складену ковдру (МОЗ).', uses: ['mat', 'blankets'] },
    ],
    safe: 'Без вогню й електрики — лише шар між тілом і холодом.',
    limits: ['Каремат гріє знизу, а зверху все одно потрібні ковдра чи спальник.'],
    src: ['mdcSleep', 'mdwfpCamp', 'mohHypo'], solId: 'heat-floor',
  },

  /* — Світло — */
  {
    id: 'lamp-led', prob: 'light', title: 'Акумуляторна LED-лампа', effect: 5,
    result: 'Рівне світло на кімнату без вогню; LED витрачає щонайменше на 75 % менше енергії, ніж лампа розжарювання (DOE).',
    min: () => 2,
    req: [{ k: 'hours', why: 'скільки годин світла потрібно' }],
    alts: () => [{ label: '', needs: [{ k: 'lamp', q: 1, par: ['h'] }] }],
    steps: (p, st) => {
      const h = num(st('lamp').p?.h ?? '');
      const need = typeof p.hours === 'number' ? p.hours : null;
      /** @type {Step[]} */ const out = [{ t: 'Поставте лампу вище й спрямуйте на білу стелю чи стіну — світло розійдеться рівніше.', uses: ['lamp'], now: true }];
      if (h > 0 && need) {
        const days = h / need;
        out.push({ t: days >= 1 ? `Одного заряду вистачить приблизно на ${daysText(days, true)} по ${fmt(need)} год (${fmt(h)} год ÷ ${fmt(need)} год).` : `Одного заряду вистачить на ${fmt(h)} год — менше, ніж потрібно на добу (${fmt(need)} год). Потрібна підзарядка чи друга лампа.` });
      }
      if (h > 0 && need && typeof p.days === 'number') {
        const c = Math.ceil((need * p.days) / h - 1e-9);
        out.push({ t: `На ${daysText(p.days, true)} потрібно ${fmt(need * p.days)} год світла — це ${c} ${pl(c, 'повний заряд', 'повні заряди', 'повних зарядів')} лампи.` });
      }
      out.push({ t: 'Заряджайте лампу, щойно з’являється світло.' });
      return out;
    },
    safe: 'Без вогню й продуктів горіння; лампа не нагрівається до небезпечної температури.',
    limits: ['Час роботи з інструкції — для нової лампи й повного заряду; на холоді він коротший.'],
    src: ['doeLed', 'cdcOutage'], solId: 'energy-light',
  },
  {
    id: 'headlamp', prob: 'light', title: 'Налобний ліхтар для справ', effect: 4,
    result: 'Світло туди, куди дивитеся, а руки вільні.',
    min: () => 1,
    alts: () => [{ label: '', needs: [{ k: 'headlamp', q: 1, par: ['h'] }, { k: 'spareBatt', opt: true }] }],
    steps: (p, st) => {
      const h = num(st('headlamp').p?.h ?? '');
      /** @type {Step[]} */ const out = [{ t: 'Тримайте ліхтар біля ліжка: він знадобиться першим, коли згасне світло.', uses: ['headlamp'], now: true }];
      if (h > 0 && typeof p.hours === 'number') out.push({ t: `Якщо світити лише ним, одного заряду чи комплекту батарейок вистачить на ≈${daysText(h / p.hours, true)} по ${fmt(p.hours)} год.` });
      out.push({ t: 'Для кімнати краще лампа: налобний ліхтар — для справ і переходів.' });
      return out;
    },
    safe: 'Без вогню. Батарейки тримайте окремо від металевих предметів.',
    limits: ['Яскраве світло в очі іншим людям засліплює — опускайте промінь.'],
    src: ['cdcOutage'],
  },
  {
    id: 'usb-lamp', prob: 'light', title: 'USB-лампа від павербанка', effect: 4,
    result: 'Павербанк стає джерелом світла на кілька вечорів.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'usbLamp', q: 1, par: ['w'] }, { k: 'powerbank', q: 1, par: ['mah', 'pct'] }] }],
    steps: (p, st) => {
      const w = num(st('usbLamp').p?.w ?? ''), mah = num(st('powerbank').p?.mah ?? ''), pct = num(st('powerbank').p?.pct ?? '');
      /** @type {Step[]} */ const out = [{ t: 'Під’єднайте лампу коротким кабелем і спрямуйте на світлу стелю.', uses: ['usbLamp', 'powerbank'], now: true }];
      if (w > 0 && mah > 0 && pct >= 0) {
        const wh = (mah * PB_V) / 1000;
        const use = wh * (pct / 100) * PB_K;
        const hrs = use / w;
        out.push({ t: `Запас павербанка: ${fmt(mah)} мА·год × ${fmt(PB_V)} В ÷ 1000 = ${fmt(wh)} Вт·год; із зарядом ${fmt(pct)} % і втратами перетворення (×${fmt(PB_K)}) — ≈${fmt(use)} Вт·год.` });
        out.push({ t: `Лампа ${fmt(w)} Вт світитиме ≈${fmt(hrs, 1)} год (${fmt(use)} Вт·год ÷ ${fmt(w)} Вт)${typeof p.hours === 'number' ? ` — це ≈${daysText(hrs / p.hours, true)} по ${fmt(p.hours)} год` : ''}.` });
      }
      out.push({ t: 'Залиште частину заряду на телефон: зв’язок важливіший за світло.' });
      return out;
    },
    safe: 'Низька напруга 5 В і без вогню. Кабель і павербанк не накривайте — вони мають остигати.',
    limits: ['Ємність на корпусі павербанка вказують за напругою елементів (≈3,7 В), а не 5 В — тому реальний запас менший, ніж здається.'],
    src: ['doeLed'],
  },
  {
    id: 'daylight', prob: 'light', title: 'Денне світло на максимум', effect: 3,
    result: 'Удень справи без витрат заряду.',
    min: () => 5,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'Перенесіть справи, що потребують світла, на день і ближче до вікна: денне світло корисне приблизно на глибину 1,5–2 висоти вікна (NREL).', now: true },
      { t: 'Звільніть підвіконня, відсуньте штори й тюль на день (LRC).', now: true },
      { t: 'Світлі стіни, скатертина чи простирадло відбивають світло вглиб кімнати (LRC).' },
    ],
    safe: 'Нічого не горить і не витрачає заряд.',
    limits: ['Працює лише вдень; на вечір підготуйте лампу заздалегідь.', 'Під час тривоги тримайтеся подалі від вікон.'],
    src: ['nrelDaylight', 'lrcDaylight'], solId: 'energy-daylight',
  },
  {
    id: 'night-path', prob: 'light', title: 'Нічник на шляху до туалету', effect: 3,
    result: 'Уночі видно дорогу — менше ризику впасти в темряві.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'nightLight' }] }],
    steps: () => [
      { t: 'Поставте нічник на батарейках чи з датчиком руху в коридорі, на шляху до туалету (CDC).', uses: ['nightLight'], now: true },
      { t: 'Приберіть із проходу дроти, взуття й килимки, що ковзають.', now: true },
      { t: 'Ліхтарик тримайте біля ліжка, щоб дістати, не встаючи.' },
    ],
    safe: 'Без вогню й без розетки: нічник працює від батарейок.',
    limits: ['Свічка замість нічника — ризик пожежі (NFPA).'],
    src: ['cdcFalls', 'osuToilet', 'nfpaCandle'], solId: 'energy-light',
  },
  {
    id: 'station-led', prob: 'light', title: 'LED-лампа від зарядної станції', effect: 4,
    result: 'Рівне світло від станції — і орієнтир, на скільки годин його вистачить.',
    min: () => 3,
    alts: () => [{ label: '', needs: [{ k: 'station', par: ['wh'] }, { k: 'usbLamp', par: ['w'] }] }],
    steps: (p, st) => {
      const wh = num(st('station').p?.wh ?? ''), w = num(st('usbLamp').p?.w ?? '');
      /** @type {Step[]} */ const out = [{ t: 'Увімкніть лампу просто в USB-роз’єм чи розетку станції.', uses: ['station', 'usbLamp'], now: true }];
      if (wh > 0 && w > 0) {
        const hrs = wh / w;
        out.push({ t: `Розрахунок: ${fmt(wh)} Вт·год ÷ ${fmt(w)} Вт ≈ ${fmt(hrs, 1)} год світла${typeof p.hours === 'number' ? ` — це ≈${daysText(hrs / p.hours, true)} по ${fmt(p.hours)} год` : ''}. Це орієнтир — перевірте на практиці.` });
      }
      out.push({ t: 'Ставте станцію на тверду поверхню з вільними вентиляційними отворами, подалі від обігрівача й прямого сонця.' });
      out.push({ t: 'Залиште заряд на зв’язок і найважливіші прилади: світло не має забрати всю станцію.' });
      return out;
    },
    safe: 'Без вогню; лампа вмикається прямо в роз’єм станції, без саморобних з’єднань.',
    limits: ['Ніколи не підключайте станцію до розетки квартири кабелем «вилка-вилка» (ДСНС).'],
    src: ['vtWatt', 'doeEst', 'kyivpostDsns', 'nfpaLion', 'usfaBatt', 'readyOutage'], solId: 'energy-station',
  },
  {
    id: 'charge-lights', prob: 'light', title: 'Ліхтарі на заряджання, щойно дали світло', effect: 2,
    result: 'Коли світло знову вимкнуть, лампи й ліхтарі вже заряджені.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ any: ['lamp', 'headlamp'] }] }],
    steps: () => [
      { t: 'Щойно дали світло, ставте на заряджання телефони й павербанки, далі — лампи й ліхтарі.', uses: ['lamp', 'headlamp'] },
      { t: 'Заряджайте, коли ви вдома й не спите; зарядилося — витягніть кабель із розетки.' },
      { t: 'Плануйте заряджання за графіком відключень свого обленерго; графіки звіряйте лише з офіційними джерелами.' },
      { t: 'Ліхтарі тримайте на постійних місцях: біля ліжка й біля дверей.', uses: ['lamp', 'headlamp'], now: true },
    ],
    safe: 'Заряджання — коли ви вдома й не спите: так радять пожежні служби для акумуляторів.',
    limits: ['Не заряджайте лампи й павербанки на ліжку чи під подушкою (ДСНС).'],
    src: ['fccTips', 'readyOutage', 'kyivBlackout', 'nfpaLion', 'kyivpostDsns', 'readyKit', 'gpPrep'], solId: 'energy-budget',
  },

  /* — Вода — */
  {
    id: 'store-drink', prob: 'water', title: 'Запас питної води на потрібні доби', effect: 5,
    result: 'Ви точно знаєте, скільки води треба, скільки вже є і що набрати.',
    min: () => 15,
    alts: (p, st) => {
      const need = n0(p.people, 1) * DRINK_PER_DAY * n0(p.days, 3);
      const have = st('drinkWater').s === 'y' ? num(st('drinkWater').q ?? '') : 0;
      const gap = Math.max(0, need - (have >= 0 ? have : 0));
      return [
        { label: 'Уже є в запасі', needs: [{ k: 'drinkWater', q: need }] },
        { label: 'Набрати в ємності', needs: [{ k: 'canister', q: round1(gap) }, { k: 'marker', opt: true }] },
      ];
    },
    ask: (p, st) => {
      const need = n0(p.people, 1) * DRINK_PER_DAY * n0(p.days, 3);
      const have = st('drinkWater').s === 'y' ? num(st('drinkWater').q ?? '') : 0;
      return p.tap === 'u' && !(have >= need) ? [{ p: 'tap', text: 'Чи є вода з крана, щоб набрати: не позначено' }] : [];
    },
    bad: (p, st) => {
      const need = n0(p.people, 1) * DRINK_PER_DAY * n0(p.days, 3);
      const have = st('drinkWater').s === 'y' ? num(st('drinkWater').q ?? '') : 0;
      if (p.tap === 'n' && !(have >= need)) return 'Води з крана немає, а запасу не вистачає — набрати нема звідки. Шукайте бутильовану воду чи пункт видачі, коли вихід безпечний.';
      return null;
    },
    steps: (p, st) => {
      const people = n0(p.people, 1), days = n0(p.days, 3);
      const need = people * DRINK_PER_DAY * days;
      const haveRaw = st('drinkWater').s === 'y' ? num(st('drinkWater').q ?? '') : NaN;
      const have = haveRaw >= 0 ? haveRaw : 0;
      const gap = Math.max(0, need - have);
      const cap = st('canister').s === 'y' ? num(st('canister').q ?? '') : NaN;
      /** @type {Step[]} */ const out = [{ t: `Потрібно лише на пиття: ${people} × ${DRINK_PER_DAY} л × ${fmt(days)} = ${fmt(need)} л (Sphere). На гігієну й їжу — окремо.` }];
      if (haveRaw >= 0) out.push({ t: gap > 0 ? `Є ${fmt(have)} л — бракує ${fmt(gap)} л.` : `Є ${fmt(have)} л — на ${daysText(days, true)} пиття вистачає.` });
      if (gap > 0 && cap >= 0) out.push({ t: cap >= gap ? `Ваших ємностей (${fmt(cap)} л) вистачить: наберіть ${fmt(gap)} л.` : `Ваших ємностей (${fmt(cap)} л) замало: потрібно ще ${fmt(gap - cap)} л об’єму.`, uses: ['canister'] });
      if (gap > 0) {
        out.push({ t: 'Ємності, що не нові, вимийте з милом і продезінфікуйте: ≈1 чайна ложка відбілювача без ароматизаторів на 1 л води (Ready.gov).', uses: ['canister'] });
        out.push({ t: 'Наповніть водою з крана, щільно закрийте, підпишіть «ПИТНА» й дату.', uses: ['canister'], now: p.tap === 'y' });
      }
      out.push({ t: 'Тримайте в прохолодному темному місці, подалі від пального й хімії; самостійно набрану воду міняйте кожні 6 місяців (CDC).' });
      return out;
    },
    safe: 'Вода з крана в чистих харчових ємностях — перевірений спосіб запасу (CDC, Ready.gov).',
    limits: ['Тару з-під молока й соку не радять: її важко відмити.', 'У спеку, під час хвороби чи годування груддю пити потрібно більше.'],
    src: ['sphere', 'readyWater', 'cdcWaterSupply'], solId: 'water-store',
  },
  {
    id: 'separate', prob: 'water', title: 'Питна — окремо від технічної', effect: 3,
    result: 'Питна вода не витрачається на миття й змив.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'marker' }] }],
    steps: () => [
      { t: 'Підпишіть ємності: «ПИТНА» і «НЕ ПИТИ».', uses: ['marker'], now: true },
      { t: 'Питну тримайте окремо й закритою; технічну — для змиву, прибирання, прання.', now: true },
      { t: 'Воду після миття рук і посуду збирайте для змиву унітаза.' },
    ],
    safe: 'Нічого не змінює у воді — лише прибирає плутанину.',
    limits: ['Технічну воду не пийте й не використовуйте для приготування без знезараження.'],
    src: ['cdcWaterSupply', 'readyWater'], solId: 'water-separate',
  },
  {
    id: 'bleach-treat', prob: 'water', title: 'Знезараження відбілювачем', effect: 4,
    result: 'Прозора вода стає безпечнішою від бактерій і вірусів за 30 хвилин.',
    min: () => 35,
    alts: () => [{ label: '', needs: [{ k: 'bleach', par: ['pct'] }, { k: 'dropper' }] }],
    bad: (_p, st) => {
      const b = st('bleach');
      if (b.s !== 'y') return null;
      const pct = num(b.p?.pct ?? '');
      if (Number.isNaN(pct)) return null;
      if ((pct >= 5 && pct <= 9) || (pct >= 0.9 && pct <= 1.1)) return null;
      return `Концентрація ${fmt(pct)} % — для неї немає перевіреного дозування. Не використовуйте: кип’ятіть або беріть бутильовану воду.`;
    },
    steps: (_p, st) => {
      const pct = num(st('bleach').p?.pct ?? '');
      const one = pct >= 0.9 && pct <= 1.1;
      return [
        { t: 'Перевірте етикетку: гіпохлорит натрію, без ароматизаторів і «кольорозахисних» добавок (CDC).', uses: ['bleach'], now: true },
        { t: one ? 'Відбілювач 1 %: 10 крапель на 1 л води (CDC).' : 'Прозора вода: 2 краплі на 1 л; каламутна чи дуже холодна — 4 краплі на 1 л (CDC). Для 5 л — 10 крапель, для 10 л — 20.', uses: ['bleach', 'dropper'] },
        { t: 'Перемішайте й залиште щонайменше на 30 хвилин (CDC).' },
        { t: 'Вода має ледь пахнути хлором. Немає запаху — повторіть дозу й зачекайте ще 15 хвилин; запаху й тоді немає — не пийте (Ready.gov).' },
      ];
    },
    safe: 'Дозування — за CDC; хлор не змішують з іншими засобами, працюють при відчиненому вікні.',
    limits: ['Хлор слабко діє на деяких паразитів (криптоспоридії) — кип’ятіння надійніше (CDC).', 'Не допомагає від хімії, пального й радіоактивного забруднення.'],
    src: ['cdcWater', 'readyWater'], solId: 'water-chlorine',
  },
  {
    id: 'boil', prob: 'water', title: 'Кип’ятіння', effect: 5,
    result: 'Найнадійніше знищує мікроби у воді.',
    min: () => 15,
    alts: () => [{ label: '', needs: [] }],
    bad: (p) => (p.heat === 'n' ? 'Немає чим кип’ятити воду.' : null),
    ask: (p) => (p.heat === 'u' ? [{ p: 'heat', text: 'Чи є чим кип’ятити воду: не позначено' }] : []),
    steps: () => [
      { t: 'Каламутну воду процідіть крізь чисту тканину чи кавовий фільтр або дайте відстоятися (CDC).', now: true },
      { t: 'Доведіть до інтенсивного кипіння й кип’ятіть 1 хвилину (вище 2000 м — 3 хвилини) (CDC).' },
      { t: 'Остудіть під кришкою й зберігайте в чистій закритій ємності.' },
    ],
    safe: 'Перевірений спосіб CDC. Не гріти воду пальником у приміщенні без провітрювання й детектора CO.',
    limits: ['Кип’ятіння не прибирає хімію, пальне й важкі метали (Ready.gov).'],
    src: ['cdcWater', 'readyWater'], solId: 'water-boil',
  },
  {
    id: 'tabs', prob: 'water', title: 'Таблетки для знезараження', effect: 4,
    result: 'Сумнівна вода стає безпечнішою від мікробів — без вогню й газу.',
    min: () => 35,
    alts: () => [{ label: '', needs: [{ k: 'waterTabs' }] }],
    steps: () => [
      { t: 'Прочитайте на упаковці, на скільки літрів розрахована одна таблетка.', uses: ['waterTabs'], now: true },
      { t: 'Каламутну воду спершу відстійте чи процідіть.' },
      { t: 'Додайте таблетки за інструкцією й перемішайте.', uses: ['waterTabs'] },
      { t: 'Зачекайте повний час з інструкції — не менше 30 хвилин.' },
    ],
    safe: 'Дозування й час — лише з інструкції виробника; нічого не гріється й не горить.',
    limits: ['Таблетки не прибирають хімічних забруднень: воду із запахом пального чи хімії не використовуйте.'],
    src: ['unicefWater', 'mohDisinfect2', 'cdcHikeWater'], solId: 'water-chlorine',
  },
  {
    id: 'boiler-drain', prob: 'water', title: 'Вода з бойлера', effect: 3,
    result: 'Десятки літрів із бака — запас для гігієни, а після знезараження — і для пиття.',
    min: () => 20,
    alts: () => [{ label: '', needs: [{ k: 'boiler' }, { any: ['canister', 'bucket'] }] }],
    steps: () => [
      { t: 'Вимкніть бойлер автоматом чи з розетки; газовий — перекрийте газ.', uses: ['boiler'] },
      { t: 'Перекрийте подачу холодної води в бак і відкрийте кран гарячої води.', uses: ['boiler'] },
      { t: 'Набирайте через зливний кран унизу в ємність, що стоїть нижче за бак. Вода може бути гарячою — не підставляйте руки під злив.', uses: ['canister', 'bucket'] },
      { t: 'Перед питтям знезаразьте чи прокип’ятіть.' },
      { t: 'Не вмикайте бойлер, доки знову не заповните його: з крана гарячої потекла рівна вода без повітря — лише тоді живлення.' },
    ],
    safe: 'Живлення й газ вимкнені до початку; вода сама стікає в ємність нижче бака.',
    limits: ['Газовий водонагрівач після перекриття газу вмикає фахівець.', 'Порожній бойлер не вмикайте — спершу заповніть водою.'],
    src: ['femaReady', 'readyManage13', 'pnnlHeater', 'abHeater'], solId: 'water-hidden',
  },
  {
    id: 'pipes-drain', prob: 'water', title: 'Вода з труб квартири', effect: 2,
    result: 'Вода, що лишилася в трубах після відключення, — теж запас.',
    when: (p) => p.tap !== 'y',
    min: () => 15,
    alts: () => [{ label: '', needs: [{ any: ['canister', 'bucket'] }] }],
    steps: () => [
      { t: 'Закрийте кран на вводі в квартиру чи будинок.', now: true },
      { t: 'Відкрийте найвищий кран, щоб впустити повітря.', now: true },
      { t: 'Підставте ємність під найнижчий кран і наберіть воду.', uses: ['canister', 'bucket'] },
    ],
    safe: 'Лише крани й ємність — без інструментів.',
    limits: ['Зливайте лише труби своєї квартири: системи будинку — справа обслуговуючої компанії.', 'Воду з батарей і системи опалення не пийте й не беріть для їжі (CDC).'],
    src: ['femaReady', 'kyivpostWater', 'regionPipes', 'cdcFindWater'], solId: 'water-hidden',
  },
  {
    id: 'tank-flush', prob: 'water', title: 'Бачок унітаза — запас для прибирання', effect: 2,
    result: 'Технічна вода, яка вже є вдома.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'toiletTank' }] }],
    steps: () => [
      { t: 'Зніміть кришку бачка й перевірте: вода прозора й без засобів для чищення.', uses: ['toiletTank'], now: true },
      { t: 'Використовуйте її для прибирання чи змиву.', uses: ['toiletTank'] },
      { t: 'Воду з чаші унітаза не беріть ніколи.' },
    ],
    safe: 'Лише технічна вода: для пиття й їжі її не беруть.',
    limits: ['Є в бачку таблетки чи засоби для чищення — таку воду лишіть тільки для змиву.'],
    src: ['cdcFindWater'], solId: 'water-hidden',
  },
  {
    id: 'grey-reuse', prob: 'water', title: 'Вода двічі: після миття — на змив', effect: 2,
    result: 'Питна й чиста вода не йде на змив і прибирання.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'basin' }] }],
    steps: () => [
      { t: 'Під час миття рук і посуду підставляйте тазик і збирайте воду.', uses: ['basin'], now: true },
      { t: 'Цю воду використовуйте для змиву й прибирання.', uses: ['basin'] },
      { t: 'Воду після миття овочів — на полив.' },
      { t: 'Тазик із водою накривайте й ставте туди, куди не дістанеться малюк.', uses: ['basin'] },
    ],
    safe: 'Повторно — лише для змиву й прибирання; тазик накритий і недоступний малим дітям.',
    limits: ['Воду після миття не пийте й не беріть для їжі.'],
    src: ['unicefWater', 'orB2wr', 'cpscBucket'], solId: 'water-save',
  },

  /* — Санітарія — */
  {
    id: 'bag-toilet', prob: 'sanitation', title: 'Туалет у подвійному пакеті', effect: 5,
    result: 'Гігієнічний туалет без води, коли змивати не можна.',
    min: () => 10,
    alts: (p, st) => {
      const bags = bagsNeeded(p, num(st('bags').p?.l ?? ''));
      return [
        { label: 'У чаші унітаза', needs: [{ k: 'toiletBowl' }, { k: 'bags', q: bags, par: ['l'] }, { k: 'filler' }, { k: 'gloves', opt: true }] },
        { label: 'У відрі з кришкою', needs: [{ k: 'bucket', q: 1 }, { k: 'bags', q: bags, par: ['l'] }, { k: 'filler' }, { k: 'gloves', opt: true }] },
      ];
    },
    steps: (p, st) => {
      const l = num(st('bags').p?.l ?? '');
      const total = n0(p.people, 1) * n0(p.days, 3) * WASTE_L_DAY;
      /** @type {Step[]} */ const out = [
        { t: 'Застеліть чашу унітаза чи відро двома міцними пакетами (King County).', uses: ['bags'], now: true },
        { t: 'Після кожного використання присипайте наповнювачем — котячим, тирсою чи подрібненим папером (King County).', uses: ['filler'] },
      ];
      if (l > 0) {
        const b = bagsNeeded(p, l);
        out.push({ t: `Розрахунок: ≈${fmt(total)} л відходів за ${daysText(n0(p.days, 3), true)} (≈19 л на людину на тиждень — Oregon OEM). Пакет ${fmt(l)} л заповнюйте лише наполовину — потрібно ${b} ${pl(Number(b), 'пакет', 'пакети', 'пакетів')} (по два на заміну).` });
      }
      out.push({ t: 'Заповнений наполовину пакет зав’яжіть разом із другим і тримайте в закритій ємності подалі від їжі та води (Multnomah County).' });
      out.push({ t: 'Після кожного використання — мило з водою або антисептик.' });
      return out;
    },
    safe: 'Відходи ізольовані двома шарами пакета й наповнювачем; туалет — подалі від їжі.',
    limits: ['Не виносьте пакети, коли перебування надворі небезпечне.', 'Облаштовуйте туалет подалі від місця приготування їжі (King County).'],
    src: ['toiletKC', 'multcoToilet', 'oemToilet'], solId: 'hyg-toilet',
  },
  {
    id: 'two-bucket', prob: 'sanitation', title: 'Два відра: рідина окремо', effect: 4,
    result: 'Менше об’єму й запаху — пакети міняти рідше.',
    min: () => 15,
    alts: (p, st) => [{ label: '', needs: [{ k: 'bucket', q: 2 }, { k: 'bags', q: bagsNeeded(p, num(st('bags').p?.l ?? '')), par: ['l'] }, { k: 'filler' }] }],
    steps: () => [
      { t: 'Відро для твердих відходів застеліть міцним пакетом; відро для рідини — без пакета (Oregon State University).', uses: ['bucket', 'bags'] },
      { t: 'Тверде після кожного використання присипайте наповнювачем.', uses: ['filler'] },
      { t: 'Рідину виливайте в унітаз чи каналізацію, якщо вона справна; тримайте відро закритим.' },
    ],
    safe: 'Відходи закриті кришками; рідина й тверде не змішуються — менше запаху й бактерій.',
    limits: ['Якщо каналізацію пошкоджено, рідину не виливайте в неї — збирайте в закриті ємності.'],
    src: ['toiletOSU', 'multcoToilet'],
  },
  {
    id: 'hands', prob: 'sanitation', title: 'Миття рук без крана', effect: 4,
    result: 'Чисті руки при мінімумі води.',
    min: () => 3,
    alts: () => [{ label: '', needs: [{ k: 'soap' }, { k: 'bottle', opt: true }] }],
    steps: () => [
      { t: 'Зробіть «краник»: 2–3 дірочки в кришці пляшки з водою.', uses: ['bottle'], now: true },
      { t: 'Намилюйте щонайменше 20 секунд, змивайте тонким струменем над тазиком (CDC).', uses: ['soap'], now: true },
      { t: 'Руки чисті на вигляд — підійде антисептик зі спиртом від 60 % (CDC).' },
    ],
    safe: 'Звичайне мило й антисептик за рекомендаціями CDC.',
    limits: ['На брудних чи жирних руках антисептик діє погано — потрібне мило (CDC).'],
    src: ['cdcHands'], solId: 'hyg-hands',
  },
  {
    id: 'waste', prob: 'sanitation', title: 'Сміття без вивезення', effect: 3,
    result: 'Без запаху й шкідників, поки сміття не можна винести.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'bags', q: 2 }, { k: 'bucket', q: 1, opt: true }] }],
    steps: () => [
      { t: 'Харчові відходи — окремо, у щільно зав’язаних пакетах; сухе сміття стисніть.', uses: ['bags'], now: true },
      { t: 'Тримайте пакети в закритій ємності в прохолодному місці, подалі від житлових кімнат.', uses: ['bucket'] },
      { t: 'Не спалюйте сміття; виносьте, коли вихід безпечний (Oregon State University).' },
    ],
    safe: 'Нічого не горить; відходи закриті.',
    limits: ['Влітку харчові рештки виносьте першими.'],
    src: ['toiletOSU'], solId: 'hyg-waste',
  },
  {
    id: 'bucket-flush', prob: 'sanitation', title: 'Змив відром технічної води', effect: 3,
    result: 'Унітаз працює й без води в бачку — коли каналізація справна.',
    min: () => 3,
    alts: () => [{ label: '', needs: [{ k: 'toiletBowl' }, { k: 'bucket', q: 1 }, { k: 'techWater', q: 8 }] }],
    steps: () => [
      { t: 'Наберіть відро технічної води — до 8 л, стільки, скільки безпечно підняти.', uses: ['bucket', 'techWater'], now: true },
      { t: 'Лийте в чашу спершу рівномірно, а потім швидше.', uses: ['toiletBowl'] },
      { t: 'Вода піднімається й не стікає — зупиніться.' },
      { t: 'Каналізацію пошкоджено — не змивайте взагалі, а облаштуйте туалет у пакетах.' },
    ],
    safe: 'Лише технічна вода; змивають тільки тоді, коли каналізація справна.',
    limits: ['Питну воду на змив не витрачайте.'],
    src: ['npsFlush', 'toiletKC'], solId: 'hyg-toilet',
  },
  {
    id: 'sharps-jar', prob: 'sanitation', title: 'Голки й шприци — у тверду пляшку', effect: 4,
    result: 'Використані голки не проколять пакет і нікого не поранять.',
    when: (p) => p.sharps === 'y',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'hardJar' }, { k: 'marker', opt: true }] }],
    steps: () => [
      { t: 'Візьміть міцну пластикову пляшку з кришкою, наприклад з-під засобу для прання.', uses: ['hardJar'], now: true },
      { t: 'Підпишіть її й кладіть голки одразу після використання.', uses: ['hardJar', 'marker'] },
      { t: 'Тримайте подалі від дітей і тварин.' },
    ],
    safe: 'Тверді стінки не проколюються, кришка закрита — голка не потрапить до рук.',
    limits: ['Голки не кладіть просто в пакет чи відро зі сміттям (FDA).'],
    src: ['fdaSharps', 'fdaSharpsBox'], solId: 'hyg-waste',
  },
  {
    id: 'rodent-clean', prob: 'sanitation', title: 'Послід гризунів: змочити, а не замітати', effect: 4,
    result: 'Послід прибраний без пилу, який можна вдихнути.',
    when: (p) => p.rodents === 'y',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'gloves' }, { k: 'bleach' }] }],
    steps: () => [
      { t: 'Не замітайте й не пилососьте послід.', now: true },
      { t: 'Одягніть гумові чи пластикові рукавички.', uses: ['gloves'] },
      { t: 'Змочіть послід розчином: 1 частина відбілювача на 9 частин води.', uses: ['bleach'] },
      { t: 'Зачекайте 5 хвилин і зберіть паперовим рушником; сміття тримайте в ємностях із кришкою.' },
    ],
    safe: 'Пил не піднімається, руки в рукавичках, відбілювач розведений водою.',
    limits: ['Не змішуйте відбілювач з іншими засобами — утворюються небезпечні випари (CDC).'],
    src: ['cdcRodent', 'cdcBleach'], solId: 'hyg-waste',
  },

  /* — Ремонт — */
  {
    id: 'film-battens', prob: 'repair', title: 'Плівка на рейках у віконному отворі', effect: 4,
    result: 'Отвір закритий від вітру й дощу, а світло проходить.',
    when: (p) => p.what !== 'mold',
    min: () => 60,
    req: [{ k: 'openW', why: 'ширину отвору' }, { k: 'openH', why: 'висоту отвору' }],
    alts: (p) => {
      const ok = typeof p.openW === 'number' && typeof p.openH === 'number';
      const w = n0(p.openW), h = n0(p.openH);
      const film = ok ? round1((w + 0.2) * (h + 0.2)) : null;
      const per = ok ? round1(2 * (w + h)) : null;
      const nails = ok ? Math.ceil((2 * (w + h)) / NAIL_STEP) + 4 : null;
      return [{ label: '', needs: [{ k: 'film', q: film }, { k: 'battens', q: per }, { k: 'nails', q: nails }, { k: 'hammer' }, { k: 'scissors' }, { k: 'gloves' }, { k: 'goggles' }] }];
    },
    steps: (p) => {
      const ok = typeof p.openW === 'number' && typeof p.openH === 'number';
      const w = n0(p.openW), h = n0(p.openH);
      return [
        { t: 'У рукавичках і окулярах приберіть уламки скла, що тримаються слабко; працюйте лише зсередини, не висувайтеся з вікна.', all: ['gloves', 'goggles'], now: true },
        { t: ok ? `Відріжте плівку ${fmt(w + 0.2)} × ${fmt(h + 0.2)} м — із запасом 10 см на кожен бік.` : 'Відріжте плівку на розмір отвору із запасом 10 см на кожен бік.', uses: ['film', 'scissors'] },
        { t: ok ? `Притисніть край плівки рейками до рами по периметру (${fmt(2 * (w + h))} м рейок).` : 'Притисніть край плівки рейками до рами по периметру.', uses: ['battens'] },
        { t: ok ? `Прибийте рейки цвяхами 5 см через кожні 30 см — ≈${Math.ceil((2 * (w + h)) / NAIL_STEP) + 4} цвяхів; плівку натягуйте, але не перегинайте рейки (Shelter Cluster).` : 'Прибийте рейки цвяхами 5 см через кожні 30 см; плівку натягуйте рівно (Shelter Cluster).', uses: ['nails', 'hammer'] },
      ];
    },
    safe: 'Захист рук і очей від скла; робота лише зсередини. Плівка тимчасова — це не утеплення на зиму (Shelter Cluster).',
    limits: ['Пошкоджена рама, тріщини в стіні чи загроза обвалу — не ремонтуйте самі, повідомте ДСНС чи керуючу компанію.', 'Найкраще підходить плівка 0,15 мм зі стабілізацією від ультрафіолету (Shelter Cluster).'],
    src: ['shelterEsk', 'shelterIec'],
  },
  {
    id: 'osb-board', prob: 'repair', title: 'Щит з OSB чи фанери', effect: 4,
    result: 'Міцно закритий отвір — тепліше й тихіше, але без світла.',
    when: (p) => p.what !== 'mold',
    min: () => 90,
    req: [{ k: 'openW', why: 'ширину отвору' }, { k: 'openH', why: 'висоту отвору' }],
    alts: (p) => {
      const ok = typeof p.openW === 'number' && typeof p.openH === 'number';
      const w = n0(p.openW), h = n0(p.openH);
      const area = ok ? round1((w + 0.1) * (h + 0.1)) : null;
      const screws = ok ? Math.ceil((2 * (w + h)) / NAIL_STEP) : null;
      return [{ label: '', needs: [{ k: 'osb', q: area }, { k: 'nails', q: screws }, { k: 'driver' }, { k: 'saw' }, { k: 'gloves' }, { k: 'goggles' }] }];
    },
    steps: (p) => {
      const ok = typeof p.openW === 'number' && typeof p.openH === 'number';
      const w = n0(p.openW), h = n0(p.openH);
      return [
        { t: 'У рукавичках і окулярах приберіть уламки скла з рами; працюйте лише зсередини.', all: ['gloves', 'goggles'], now: true },
        { t: ok ? `Відпиляйте щит ${fmt(w + 0.1)} × ${fmt(h + 0.1)} м — на 5 см більший за отвір з кожного боку.` : 'Відпиляйте щит на 5 см більший за отвір з кожного боку.', uses: ['osb', 'saw'] },
        { t: ok ? `Прикрутіть до рами шурупами через кожні 30 см (≈${Math.ceil((2 * (w + h)) / NAIL_STEP)} шт).` : 'Прикрутіть до рами шурупами через кожні 30 см.', uses: ['nails', 'driver'] },
      ];
    },
    safe: 'Захист рук і очей; кріплення до рами зсередини.',
    limits: ['Щит не пропускає світла — залиште хоча б одне вікно в кімнаті прозорим.', 'Пошкоджені стіни й рами — лише фахівці.'],
    src: ['shelterEsk', 'shelterIec'],
  },
  {
    id: 'mold-clean', prob: 'repair', title: 'Прибрати невелику пліснявину', effect: 4,
    result: 'Пліснява прибрана, а вологе місце висушене — вона не повертається.',
    when: (p) => p.what === 'mold',
    min: () => 60,
    req: [{ k: 'moldM2', why: 'площу плісняви' }],
    alts: () => [{ label: '', needs: [{ k: 'gloves' }, { k: 'mask' }, { k: 'goggles' }, { k: 'detergent' }, { k: 'rags' }] }],
    bad: (p) => (typeof p.moldM2 === 'number' && p.moldM2 > MOLD_DIY_M2 ? `Площа ${fmt(p.moldM2)} м² — більше ніж ≈1 м² (10 кв. футів). EPA радить звернутися до фахівців.` : null),
    steps: () => [
      { t: 'Спершу знайдіть і усуньте джерело вологи: протікання, конденсат (EPA).', now: true },
      { t: 'У рукавичках, респіраторі й окулярах змийте пліснявину водою з мийним засобом (EPA).', all: ['gloves', 'mask', 'goggles', 'detergent', 'rags'] },
      { t: 'Висушіть поверхню повністю; вологі речі — протягом 24–48 годин (EPA).' },
      { t: 'Не змішуйте відбілювач з аміаком чи іншими засобами — утворюються отруйні гази (EPA).' },
    ],
    safe: 'Засоби захисту дихання, очей і рук — за порадами EPA; без сильної хімії.',
    limits: ['Астма, алергія чи ослаблений імунітет — не прибирайте пліснявину самі (EPA).', 'Пористі речі з пліснявою (килим, гіпсокартон) часто доводиться викинути.'],
    src: ['epaMold', 'epaMoldGuide'], solId: 'hyg-damp',
  },
  {
    id: 'mold-dry', prob: 'repair', title: 'Висушити й провітрити', effect: 3,
    result: 'Менше вологи — пліснява не росте.',
    when: (p) => p.what === 'mold',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'hygrometer', opt: true }, { k: 'rags', opt: true }] }],
    steps: () => [
      { t: 'Провітрюйте коротко й інтенсивно кілька разів на день.', now: true },
      { t: 'Витирайте конденсат з вікон і стін щодня.', uses: ['rags'], now: true },
      { t: 'Тримайте вологість у межах 30–50 %, якщо є гігрометр (EPA).', uses: ['hygrometer'] },
    ],
    safe: 'Лише провітрювання й прибирання вологи.',
    limits: ['Без усунення протікання пліснява повернеться.'],
    src: ['epaMoldGuide'], solId: 'hyg-damp',
  },
  {
    id: 'humidity-check', prob: 'repair', title: 'Гігрометр: коли провітрити', effect: 3,
    result: 'Ви бачите, коли повітря завологе, і провітрюєте вчасно.',
    when: (p) => p.what === 'mold',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'hygrometer' }] }],
    steps: () => [
      { t: 'Поставте гігрометр у кімнаті, де спите.', uses: ['hygrometer'], now: true },
      { t: 'Понад 50 % — провітріть і знайдіть джерело вологи: білизна, каструлі без кришок, сушіння взуття.' },
      { t: 'Узимку тримайте вологість ближче до нижньої межі — 30–40 % (Health Canada).' },
      { t: 'Щоранку витирайте конденсат з вікон і підвіконь.' },
    ],
    safe: 'Лише вимірювання й провітрювання — без хімії.',
    limits: ['Пліснява вже є — спершу приберіть її й усуньте протікання.'],
    src: ['epaMoist', 'hcMouldGuide', 'hcHumid', 'epaMoldGuide'], solId: 'hyg-damp',
  },
  {
    id: 'furniture-away', prob: 'repair', title: 'Відсунути меблі від холодної стіни', effect: 2,
    result: 'За меблями рухається повітря — у холодному куті не збирається волога.',
    when: (p) => p.what === 'mold',
    min: () => 15,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'Відсуньте шафи й диван від зовнішніх стін на кілька сантиметрів.', now: true },
      { t: 'Не захаращуйте кути, де холодно.', now: true },
      { t: 'Раз на тиждень зазирайте за меблі.' },
    ],
    safe: 'Лише перестановка: без хімії й інструментів.',
    limits: ['Пляма понад ≈1 м² чи після протікання каналізації — до фахівців (EPA).'],
    src: ['hcMould', 'epaMoldGuide'], solId: 'hyg-damp',
  },

  /* — Поїсти без світла — */
  {
    id: 'gas-match', prob: 'cook', title: 'Газова плита без електропідпалу', effect: 5,
    result: 'Гаряча їжа на газі, навіть коли електропідпал і витяжка не працюють.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'matches' }, { any: ['headlamp', 'lamp'], opt: true }] }],
    bad: (p) => (p.gas === 'n' ? 'Газу в плиті немає.' : null),
    ask: (p) => (p.gas === 'u' ? [{ p: 'gas', text: 'Чи працює газова плита: не позначено' }] : []),
    steps: () => [
      { t: 'Відчиніть кватирку чи вікно на провітрювання: витяжка без світла не працює.', now: true },
      { t: 'Запаліть сірник чи довгу запальничку, піднесіть до конфорки й лише тоді поверніть і натисніть ручку подачі газу.', uses: ['matches'] },
      { t: 'Плита з газ-контролем — потримайте ручку натиснутою кілька секунд.' },
      { t: 'Не загорілося чи згасло — перекрийте газ і спробуйте знову через 1 хвилину.' },
      { t: 'Освітіть кухню ліхтарем і не відходьте від плити, поки щось вариться; зварили — одразу вимикайте.', uses: ['headlamp', 'lamp'] },
    ],
    safe: 'Вогонь з’являється раніше за газ — газ не накопичується; кватирка відчинена, а конфорка горить лише для їжі.',
    limits: ['Запах газу — не запалюйте вогню й не вмикайте світла: перекрийте кран, відчиніть вікна, вийдіть надвір і вже звідти телефонуйте 104 чи 112.', 'Плитою не обігрівають житло (CDC).'],
    src: ['gasVin', 'ventolux', 'cdcCO', 'cpscCook', 'podilGas'],
  },
  {
    id: 'no-cook', prob: 'cook', title: 'Їжа без приготування', effect: 4,
    result: 'Ситно без плити: консерви й готові продукти їдять холодними.',
    min: () => 5,
    alts: () => [
      { label: 'Консерви', needs: [{ k: 'cannedFood' }, { k: 'opener', opt: true }] },
      { label: 'Хлібці, горіхи, сухофрукти', needs: [{ k: 'snacks' }] },
    ],
    steps: () => [
      { t: 'Спершу з’їжте те, що в холодильнику, потім із морозилки, і лише тоді — запаси.', now: true },
      { t: 'Консерви можна їсти холодними просто з банки; перед відкриванням протріть кришку.', uses: ['cannedFood'] },
      { t: 'Банка здута, протікає чи бризкає під час відкривання — не їжте й не куштуйте.', uses: ['cannedFood'] },
      { t: 'Хочете гаряче — відкрийте банку, зніміть етикетку й лише тоді грійте. Закриту банку не грійте ніколи.', uses: ['cannedFood', 'opener'] },
      { t: 'Відкриту консерву без холоду з’їжте за 2 години, а в спеку — за годину.' },
    ],
    safe: 'Холодна їжа не потребує ні вогню, ні газу, а консерви вже готові до їди.',
    limits: ['Суху квасолю без варіння не їжте — беріть консервовану (FDA).'],
    src: ['readyFood', 'fsisShelf', 'fsisTemps', 'mohFoodOut', 'fdaBeans'], solId: 'food-nocook',
  },
  {
    id: 'thermos-food', prob: 'cook', title: 'Окріп у термосі: каша й чай без плити', effect: 4,
    result: 'Гаряча каша чи чай, коли плита вже не працює.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'thermos' }, { k: 'grains', opt: true }] }],
    bad: (p) => (heatOf(p) === 'n' ? 'Немає чим закип’ятити воду — наповнити термос нічим.' : null),
    ask: (p) => askHeat(p),
    steps: () => [
      { t: 'Поки є світло чи газ, прогрійте термос окропом кілька хвилин, вилийте й лише тоді наповніть.', uses: ['thermos'] },
      { t: 'Наповнюйте термос, поставивши його на стіл, а не тримаючи в руках.', uses: ['thermos'] },
      { t: 'Для їжі — окремий термос із широким горлом: залийте окропом пластівці, кускус чи швидку кашу.', uses: ['thermos', 'grains'] },
      { t: 'Залишок окропу з чайника одразу переливайте в термос.' },
    ],
    safe: 'Окріп готують, поки є світло чи газ, — потім жодного вогню.',
    limits: ['Страву в термосі не лишайте на ніч: остигаючи нижче +60 °C, вона потрапляє в «небезпечну зону» (USDA).', 'Суху квасолю в термосі не доварюйте (FDA).'],
    src: ['dsnsHotDrink', 'usdaDanger', 'mohFoodOut', 'fdaBeans'], solId: 'food-thermos',
  },
  {
    id: 'soak-oats', prob: 'cook', title: 'Каша без плити: пластівці з водою чи кефіром', effect: 3,
    result: 'Готова каша без вогню й електрики.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'grains' }, { k: 'pot' }] }],
    steps: () => [
      { t: 'Змішайте вівсяні пластівці з водою, кефіром чи молоком приблизно 1 : 2 і накрийте кришкою.', uses: ['grains', 'pot'], now: true },
      { t: 'Дайте настоятися; на ніч ставте в холод — у термосумку з льодом чи туди, де не тепліше +4 °C.' },
      { t: 'Додайте сухофрукти чи горіхи й з’їжте того ж дня.' },
    ],
    safe: 'Без вогню; молочне — лише в холоді й того ж дня.',
    limits: ['Без холоду заливайте водою: молочне, що понад 2 години простояло в теплі, викиньте (USDA).'],
    src: ['usdaDanger', 'fsisTemps'], solId: 'food-soak',
  },
  {
    id: 'blanket-cook', prob: 'cook', title: 'Доварити в ковдрі', effect: 3,
    result: 'Страва доходить сама — газ чи станція потрібні лише на кілька хвилин.',
    min: () => 15,
    alts: () => [{ label: '', needs: [{ k: 'pot' }, { any: ['towels', 'blankets'] }] }],
    bad: (p) => (heatOf(p) === 'n' ? 'Немає чим довести страву до кипіння.' : null),
    ask: (p) => askHeat(p),
    steps: () => [
      { t: 'Доведіть страву до кипіння й проваріть кілька хвилин.', uses: ['pot'] },
      { t: 'Зніміть каструлю з вогню й, не відкриваючи кришки, щільно загорніть у ковдри чи поставте в коробку з рушниками.', uses: ['towels', 'blankets'] },
      { t: 'Залиште на 1–2 години, поки крупи дійдуть.' },
      { t: 'Охолола нижче +60 °C — знову доведіть до кипіння.' },
    ],
    safe: 'Вогонь горить лише кілька хвилин; каструлю загортають, знявши з вогню, — тканина далеко від полум’я.',
    limits: ['Не лишайте загорнуту страву на ніч: вона остигає в «небезпечну зону» 4–60 °C (USDA).', 'Суху квасолю так не доварюйте: спершу кип’ятіть інтенсивно щонайменше 10 хвилин (FDA).'],
    src: ['nalFireless', 'usdaDanger', 'fdaBeans'], solId: 'food-retained',
  },
  {
    id: 'lid-save', prob: 'cook', title: 'Варити під кришкою й рівно стільки, скільки з’їсте', effect: 2,
    result: 'Менше газу чи заряду станції — і жодних залишків без холодильника.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'pot' }] }],
    bad: (p) => (heatOf(p) === 'n' ? 'Немає на чому варити.' : null),
    ask: (p) => askHeat(p),
    steps: (p) => [
      { t: 'Накривайте посуд кришкою від початку й до кінця.', uses: ['pot'], now: true },
      { t: 'Добирайте посуд за розміром конфорки, щоб полум’я не виходило за дно.', uses: ['pot'] },
      { t: 'Після закипання зменшуйте вогонь до малого; наливайте рівно стільки води, скільки потрібно.' },
      { t: `Готуйте стільки, щоб з’їсти за один раз${n0(p.people) > 1 ? ` на ${n0(p.people)} ${pl(n0(p.people), 'особу', 'особи', 'осіб')}` : ''}: зварене з’їжте протягом 2 годин.` },
    ],
    safe: 'Полум’я не виходить за дно посуду, а конфорка горить коротше.',
    limits: ['Залишки без холоду, що простояли понад 2 години, викиньте (Держпродспоживслужба).'],
    src: ['ventolux', 'dpssOutage', 'fsisTemps'], solId: 'food-efficient',
  },
  {
    id: 'burner-outside', prob: 'cook', title: 'Туристичний пальник — за суворих умов', effect: 4,
    result: 'Гаряча їжа, коли немає ні газу, ні світла.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'burner' }, { k: 'cartridge' }, { k: 'coAlarm', opt: true }, { k: 'extinguisher', opt: true }] }],
    steps: () => [
      { t: 'Лише сертифікована плитка й оригінальні картриджі; з’єднання перевірте мильним розчином — бульбашки означають витік, тоді не користуйтеся.', uses: ['burner', 'cartridge'] },
      { t: 'Найбезпечніше — надворі. У житлі — лише на кухні з відчиненим вікном і недовго.' },
      { t: 'Ставте на рівну негорючу поверхню, подалі від штор, паперу й пластику; посуд — невеликий, щоб не нависав над картриджем.', uses: ['burner'] },
      { t: 'Поки пальник горить, дорослий поруч, діти й тварини — на відстані; поруч вогнегасник.', uses: ['extinguisher'] },
      { t: 'Зварили — вимкніть. Картридж міняйте, коли пальник охолоне, подалі від вогню.', uses: ['cartridge'] },
    ],
    safe: 'Сертифікований прилад, відчинене вікно, короткий час і нагляд — умови ДСНС; для обігріву пальник не використовують.',
    limits: ['Ніколи — в укритті, підвалі, машині, наметі й там, де хтось спить (CDC).', 'Датчик чадного газу на батарейках — біля місця, де спите; сигнал — усі надвір і телефонуйте 103.'],
    src: ['cdcCO', 'armyBurner', 'kmdaBurner', 'mohCO'], solId: 'food-burner',
  },
  {
    id: 'baby-rtf', prob: 'cook', title: 'Рідка готова суміш для немовляти', effect: 5,
    result: 'Немовля нагодоване без води й кип’ятіння.',
    when: (p) => p.infant === 'y',
    min: () => 5,
    alts: () => [
      { label: 'З чистої пляшечки', needs: [{ k: 'babyRtf' }, { k: 'babyBottle' }] },
      { label: 'З одноразового стаканчика', needs: [{ k: 'babyRtf' }, { k: 'cups' }] },
    ],
    steps: () => [
      { t: 'Відкривайте одну невелику пляшечку готової суміші на одне годування; перевірте термін придатності.', uses: ['babyRtf'], now: true },
      { t: 'Почали годувати — завершіть протягом години; залишок після годування викиньте.', uses: ['babyRtf'] },
      { t: 'Нема чим вимити пляшечку — годуйте з маленького одноразового стаканчика: дитина вертикально, стаканчик біля нижньої губи, вона п’є сама, не вливайте.', uses: ['cups'] },
      { t: 'Запас тримайте в прохолодному сухому місці.' },
    ],
    safe: 'Готова рідка суміш не потребує води, тож немає ризику розвести її небезпечною водою (CDC).',
    limits: ['Суху суміш розводьте лише безпечною водою: прокип’ятіть і зачекайте не довше 5 хвилин (CDC).', 'Навчитися годувати зі стаканчика допоможе консультант з грудного вигодовування.'],
    src: ['cdcFormulaEm', 'cdcFormula', 'cdcCup'],
  },

  /* — Зберегти продукти — */
  {
    id: 'keep-shut', prob: 'fridge', title: 'Не відчиняти холодильник і морозилку', effect: 5,
    result: 'Закритий холодильник тримає безпечну температуру до 4 годин, повна морозилка — до 48, наполовину заповнена — до 24.',
    min: () => 1,
    alts: () => [{ label: '', needs: [] }],
    steps: (p) => {
      const h = typeof p.hours === 'number' ? p.hours : null;
      /** @type {Step[]} */ const out = [
        { t: 'Наперед вирішіть, що дістанете, і відчиняйте дверцята рідко й ненадовго.', now: true },
        { t: 'Запишіть час, коли зникло світло: так знатимете, скільки продукти були без холоду.', now: true },
      ];
      if (h != null && h < 4) out.push({ t: `Через ≈${fmt(4 - h)} год, коли мине 4 години без світла, перекладіть швидкопсувне в термосумку з льодом.` });
      else if (h != null) out.push({ t: `Світла немає вже ${fmt(h)} год — понад 4 години: перекладіть швидкопсувне в термосумку з льодом.` });
      else out.push({ t: 'Світла немає понад 4 години — перекладіть швидкопсувне в термосумку з льодом.' });
      out.push({ t: 'Поки світла немає, нічого не докладайте в холодильник і морозилку.', now: true });
      return out;
    },
    safe: 'Нічого не вмикається й не горить — холод просто не випускаємо.',
    limits: ['4, 24 і 48 годин — орієнтир, а не гарантія для кожного продукту: термометр точніший (Держпродспоживслужба).'],
    src: ['mohFoodOut', 'dpssOutage', 'dpssSchool', 'faoQuake'], solId: 'food-storage',
  },
  {
    id: 'pack-tight', prob: 'fridge', title: 'Продукти в морозилці — щільно разом', effect: 3,
    result: 'Заморожені продукти холодять одне одного й довше лишаються замороженими.',
    min: () => 3,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'Відчиніть морозилку один раз і швидко складіть продукти щільно, разом.', now: true },
      { t: 'Сире м’ясо, птицю й рибу покладіть на піддон чи в закриту миску внизу.', now: true },
      { t: 'Пляшки з льодом покладіть поруч із найціннішим.' },
      { t: 'Зачиніть і більше не відчиняйте без потреби.' },
    ],
    safe: 'Сире м’ясо внизу й закрите — його сік не потрапить на інші продукти.',
    limits: ['Морозилку відчиняйте якомога рідше: кожне відчинення впускає тепло.'],
    src: ['dpssOutage', 'usdaEmerg'], solId: 'food-storage',
  },
  {
    id: 'ice-bottles', prob: 'fridge', title: 'Пляшки з льодом у морозилці', effect: 4,
    result: 'Повна морозилка тримає холод удвічі довше за напівпорожню, а лід потім холодить холодильник і термосумку.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'bottle' }] }],
    steps: () => [
      { t: 'Поки світло є, наповніть пластикові пляшки водою, лишивши місце для розширення, і заморозьте.', uses: ['bottle'] },
      { t: 'Заповніть ними порожні місця в морозилці.', uses: ['bottle'] },
      { t: 'Під час відключення перекладайте пляшки з льодом у холодильник чи термосумку.' },
      { t: 'Лід, яким охолоджували продукти, не їжте й не кладіть у напої.' },
    ],
    safe: 'Лише вода й холод; у морозилку — тільки пластик: скляні пляшки з водою лопаються.',
    limits: ['Наморозити лід можна лише тоді, коли є світло, — готуйте пляшки заздалегідь.'],
    src: ['mohFoodOut', 'usdaEmerg', 'fdaOutage'], solId: 'food-storage',
  },
  {
    id: 'cooler-bag', prob: 'fridge', title: 'Термосумка з льодом для найціннішого', effect: 4,
    result: 'М’ясо, молочне й готові страви лишаються в холоді, навіть коли холодильник уже теплий.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'cooler' }, { k: 'ice' }, { k: 'fridgeThermo', opt: true }] }],
    steps: (p) => [
      { t: typeof p.hours === 'number' && p.hours >= 4 ? 'Перекладіть м’ясо, молочне й готові страви в термосумку.' : 'Через 4 години без світла перекладіть м’ясо, молочне й готові страви в термосумку.', uses: ['cooler'] },
      { t: 'Обкладіть продукти льодом, замороженими пляшками чи акумуляторами холоду.', uses: ['ice'] },
      { t: 'Покладіть усередину термометр: має бути +4 °C або нижче.', uses: ['fridgeThermo'] },
      { t: 'Тримайте сумку в найпрохолоднішому місці, не на сонці, і відчиняйте рідко.' },
    ],
    safe: 'Без електрики й вогню: продукти тримає холод льоду, а термометр показує, чи його досить.',
    limits: ['Лід, яким охолоджували продукти, не їжте й не кладіть у напої.'],
    src: ['mohFoodOut', 'usdaEmerg', 'usdaDanger', 'faoQuake'], solId: 'food-storage',
  },
  {
    id: 'thermo-check', prob: 'fridge', title: 'Термометр у холодильнику й морозилці', effect: 3,
    result: 'Ви знаєте точну температуру, а не вгадуєте за запахом.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'fridgeThermo' }] }],
    steps: () => [
      { t: 'Покладіть по термометру в холодильник і морозилку, поки світло є.', uses: ['fridgeThermo'], now: true },
      { t: 'Коли світло повернеться, спершу подивіться на термометр, а вже потім на продукти.' },
      { t: 'Швидкопсувне, що понад 2 години було вище +4 °C, викиньте.' },
      { t: 'Упаковки з морозилки оцінюйте кожну окремо.' },
    ],
    safe: 'Рішення — за температурою й часом: запах не показує, чи є в продукті збудники отруєнь.',
    limits: ['Не куштуйте продукти, щоб перевірити (Держпродспоживслужба).'],
    src: ['dpssSchool', 'usdaFaq', 'usdaDanger'], solId: 'food-storage',
  },
  {
    id: 'frost-ice', prob: 'fridge', title: 'Наморозити лід надворі', effect: 3,
    result: 'Мороз за ніч робить лід для холодильника й термосумки без жодної електрики.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ any: ['bottle', 'bucket'] }] }],
    bad: (p) => (p.frost === 'n' ? 'Надворі немає стабільного морозу — лід не замерзне.' : null),
    ask: (p) => (p.frost === 'u' ? [{ p: 'frost', text: 'Чи стабільний мороз надворі: не позначено' }] : []),
    steps: () => [
      { t: 'Наповніть відра, ємності чи пластикові пляшки водою й виставте надвір на ніч.', uses: ['bottle', 'bucket'] },
      { t: 'Готовий лід перекладіть у холодильник, морозилку чи термосумку.' },
      { t: 'Тримаєте продукти на балконі — лише в мороз, у затінку й із термометром; відлига чи сонце — переносьте в термосумку з льодом.' },
      { t: 'Під час тривоги на балкон не виходьте.' },
    ],
    safe: 'Лід наморожує сам мороз — без електрики й вогню.',
    limits: ['Продукти просто в снігу не тримайте: сонце може нагріти їх навіть у мороз (USDA).'],
    src: ['mohFoodOut', 'usdaSnow', 'usdaEmerg', 'dovidkaTop5'], solId: 'food-storage',
  },
  {
    id: 'after-check', prob: 'fridge', title: 'Понад 4 години без холоду: що залишити, а що викинути', effect: 4,
    result: 'Ви викидаєте лише те, що справді небезпечне, і нічого не куштуєте «на пробу».',
    when: (p) => typeof p.hours === 'number' && p.hours >= 4,
    min: () => 10,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'Подивіться на термометр і згадайте, скільки годин не було світла.', now: true },
      { t: 'М’ясо, рибу, молочне, яйця й готові страви, що понад 4 години були без холоду, викиньте.', now: true },
      { t: 'Хліб, тверді сири, масло, цілі овочі й фрукти, соління можна залишити.' },
      { t: 'Упаковки з морозилки оглядайте кожну окремо: є кристали льоду чи не вище +4 °C — можна заморозити знову.' },
      { t: 'Не куштуйте, щоб перевірити; сумніваєтеся — викиньте.' },
    ],
    safe: 'Рішення — за часом і температурою, а не за запахом чи смаком.',
    limits: ['Сумніваєтеся щодо їжі для дитини, вагітної чи літньої людини — викиньте (Держпродспоживслужба).'],
    src: ['dpssSchool', 'dpssOutage', 'mohFoodOut', 'usdaFaq', 'fsChart', 'usdaEmerg'], solId: 'food-storage',
  },

  /* — Заряд і зв’язок — */
  {
    id: 'save-mode', prob: 'charge', title: 'Режим енергозбереження на телефоні', effect: 4,
    result: 'Телефон протримається довше без підзарядки.',
    min: () => 3,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'iPhone: увімкніть режим енергозбереження в Параметрах → Акумулятор або торкніться значка батареї в Пункті керування.', now: true },
      { t: 'Android: у Налаштуваннях відкрийте розділ батареї й увімкніть енергозбереження.', now: true },
      { t: 'Притлумте екран і ввімкніть автояскравість.', now: true },
      { t: 'Вимкніть фонове оновлення й геолокацію для непотрібних застосунків; геолокацію залиште картам і застосункам безпеки.' },
      { t: 'Є Wi-Fi — користуйтеся ним замість мобільного інтернету.' },
    ],
    safe: 'Лише налаштування телефона: нічого не нагрівається й не заряджається.',
    limits: ['Режим польоту вмикайте лише там, де немає сигналу: у ньому не приходять дзвінки, SMS і сповіщення про тривогу.'],
    src: ['appleLow', 'googleBatt', 'pixelSaver', 'appleMax', 'fccTips'], solId: 'energy-phone',
  },
  {
    id: 'app112', prob: 'charge', title: 'Застосунок «112 Ukraine»', effect: 3,
    result: 'Виклик 112 через інтернет — допомагає в укритті з Wi-Fi і там, де слабкий мобільний зв’язок.',
    min: () => 5,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'Завантажте «112 Ukraine» з App Store чи Google Play.', now: true },
      { t: 'Пройдіть авторизацію одразу, не відкладайте.', now: true },
      { t: 'Запам’ятайте, де кнопка виклику: оператор 112 сам спрямує потрібні служби.' },
    ],
    safe: 'Офіційний застосунок МВС з офіційного магазину застосунків.',
    limits: ['Інтернету немає — телефонуйте 112 звичайним дзвінком.'],
    src: ['kmu112', 'hsc112'], solId: 'energy-comms',
  },
  {
    id: 'one-phone', prob: 'charge', title: 'Один телефон на зв’язку, решту — вимкнути', effect: 2,
    result: 'Заряд решти телефонів лишається на потім, а родина не губить зв’язку.',
    when: (p) => p.phones == null || n0(p.phones) > 1,
    min: () => 3,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'Для зв’язку залиште ввімкненим один телефон у родині.', now: true },
      { t: 'Не потрібен телефон кілька годин — вимкніть його.', now: true },
      { t: 'Домовтеся з рідними, о котрій увімкнете телефон, щоб перевірити повідомлення.' },
    ],
    safe: 'Сповіщення про тривогу чує той, у кого телефон увімкнений.',
    limits: ['Вимкнений телефон не отримає сповіщень про тривогу — подбайте, щоб їх чув хтось інший.'],
    src: ['fccTips', 'appleMax'], solId: 'energy-phone',
  },
  {
    id: 'family-plan', prob: 'charge', title: 'План зв’язку з рідними на папері', effect: 4,
    result: 'Усі знають, кому писати й де зустрітися, навіть коли телефон розряджений.',
    min: () => 15,
    alts: () => [{ label: '', needs: [{ k: 'paper' }] }],
    steps: () => [
      { t: 'Виберіть людину для зв’язку — родича в іншому місті.', now: true },
      { t: 'Узгодьте місце зустрічі біля дому й ще одне — подалі.', now: true },
      { t: 'Запишіть план і номери рідних, сусідів, лікаря на папері для кожного, зокрема для дітей; додайте 112, 101, 102, 103 і 104.', uses: ['paper'] },
      { t: 'Мережа перевантажена — пишіть повідомлення замість дзвінків, а дзвінки робіть короткими.' },
      { t: 'Після небезпечної події одразу напишіть рідним, що ви в безпеці.' },
    ],
    safe: 'Папір не розряджається: номери під рукою навіть із вимкненим телефоном.',
    limits: ['Аркуш тримайте в гаманці, а копію — у наборі на відключення.'],
    src: ['readyKidsPlan', 'readyPlan', 'femaComm', 'fccTips', 'fccPdf', 'moh112'], solId: 'energy-comms',
  },
  {
    id: 'pb-safe', prob: 'charge', title: 'Павербанк: заряджати безпечно', effect: 4,
    result: 'Павербанк заряджається безпечно й не псується від морозу чи спеки.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'powerbank' }] }],
    steps: () => [
      { t: 'Ставте павербанк на стіл, підлогу чи полицю — не на ковдру чи диван і не під подушку.', uses: ['powerbank'], now: true },
      { t: 'Заряджайте лише в теплі, від 0 до 40 °C: з морозу спершу зігрійте до кімнатної температури.', uses: ['powerbank'] },
      { t: 'Ставте на заряджання, коли ви вдома й не спите; зарядився — від’єднайте від мережі.', uses: ['powerbank'] },
      { t: 'Запах, нагрів, здуття, тріск — від’єднайте й, якщо це безпечно, відсуньте від усього, що горить. Дим чи вогонь — виходьте й телефонуйте 101.' },
    ],
    safe: 'Тверда поверхня, тепло й нагляд під час заряджання — так радять ДСНС і пожежні служби.',
    limits: ['Здутий акумулятор не заряджайте, не проколюйте й не ремонтуйте (ДСНС).'],
    src: ['kyivpostDsns', 'nfpaLion', 'usfaBatt', 'appleTemp'],
  },
  {
    id: 'car-charge', prob: 'charge', title: 'Заряджання від авто — лише надворі', effect: 4,
    result: 'Телефон і павербанк заряджені від машини, а вихлоп не потрапляє в приміщення.',
    min: () => 30,
    alts: () => [{ label: '', needs: [{ k: 'carCharger' }, { k: 'cables' }] }],
    bad: (p) => (p.car === 'n' ? 'Немає авто, яке можна завести надворі.' : null),
    ask: (p) => (p.car === 'u' ? [{ p: 'car', text: 'Чи є авто, яке можна завести надворі: не позначено' }] : []),
    steps: () => [
      { t: 'Заряджайте на відкритому місці, а не в закритому гаражі чи боксі.', now: true },
      { t: 'Узимку спершу розчистіть сніг біля вихлопної труби; сидите в машині довго — перевіряйте трубу знову.' },
      { t: 'Увімкніть USB-адаптер у гніздо 12 В і під’єднайте телефон чи павербанк кабелем.', uses: ['carCharger', 'cables'] },
      { t: 'Виходячи з машини, заберіть телефон і павербанк: у холодному чи розпеченому авто акумулятор псується.' },
    ],
    safe: 'Двигун працює лише надворі, вихлопна труба вільна — чадний газ не накопичується.',
    limits: ['Не прогрівайте авто й не заряджайтеся від нього в гаражі, навіть із відчиненими воротами (CDC).'],
    src: ['fccNode', 'cdcCO', 'massCar', 'appleTemp', 'usfaBatt'], solId: 'energy-car',
  },
  {
    id: 'radio-news', prob: 'charge', title: 'Радіо на батарейках', effect: 3,
    result: 'Новини й офіційні повідомлення, навіть коли немає мобільного інтернету.',
    min: () => 10,
    alts: () => [{ label: '', needs: [{ k: 'radio' }, { k: 'spareBatt', opt: true }] }],
    steps: () => [
      { t: 'Перевірте, які FM-станції ловить радіо у вашій місцевості, поки все працює.', uses: ['radio'] },
      { t: 'Запишіть частоти місцевих і загальнонаціональних станцій.', uses: ['radio'] },
      { t: 'Тримайте поруч запасні батарейки.', uses: ['spareBatt'] },
      { t: 'Почули сигнал «Увага всім!» — увімкніть радіо й дослухайте повідомлення.' },
    ],
    safe: 'Працює від батарейок: без розеток, вогню й мобільної мережі.',
    limits: ['Графіки й новини звіряйте лише з офіційними джерелами.'],
    src: ['readyKit', 'fccTips', 'bdpuShelter', 'gpPrep'], solId: 'energy-comms',
  },
  {
    id: 'router-pb', prob: 'charge', title: 'Інтернет без світла: роутер і ONU від павербанка', effect: 3,
    result: 'Домашній інтернет працює й без світла, якщо мережа провайдера має резервне живлення.',
    min: () => 15,
    alts: () => [{ label: '', needs: [{ k: 'powerbank' }, { k: 'cables' }] }],
    steps: () => [
      { t: 'Перегляньте на блоках живлення роутера й оптичного термінала ONU, яка напруга їм потрібна.', now: true },
      { t: 'Під’єднайте обидва до павербанка кабелями під цю напругу й перевірте схему, поки є світло.', uses: ['powerbank', 'cables'] },
      { t: 'Немає оптики xPON — запитайте провайдера, чи працює його мережа без світла.' },
      { t: 'Скільки годин тримається інтернет провайдера без світла, видно на мапі в Дії чи на сайті ЛУН.' },
    ],
    safe: 'Лише готові кабелі під напругу приладу — жодних саморобних з’єднань.',
    limits: ['Напругу звіряйте з написом на блоці живлення: не та напруга може зіпсувати прилад.'],
    src: ['kmuXpon', 'kmuXpon5', 'kmuNetMap'], solId: 'energy-usb',
  },

  /* — Помитися й випрати — */
  {
    id: 'wash-parts', prob: 'wash', title: 'Помитися частинами з тазиком', effect: 4,
    result: 'Чисте тіло з кількома літрами води й без переохолодження.',
    min: () => 15,
    alts: () => [{ label: '', needs: [{ k: 'basin' }, { k: 'towels' }, { k: 'soap', opt: true }] }],
    steps: (p) => [
      { t: p.hotWater === 'y' ? 'Нагрійте кілька літрів води й налийте в тазик.' : 'Налийте в тазик кілька літрів води — теплої, якщо є чим нагріти.', uses: ['basin'], now: true },
      { t: 'Мийте частинами: обличчя, руки, пахви, ступні, інтимні місця.', uses: ['basin', 'soap'] },
      { t: 'Одразу витирайтеся власним рушником і вдягайте чисту білизну.', uses: ['towels'] },
      { t: 'Холодно — мийтеся в найтеплішій кімнаті, решту тіла тримайте вкритою.' },
      ...(p.infant === 'y' ? [{ t: 'Немовляті щоденне купання не обов’язкове: між купаннями — дитячі серветки, купати — у воді близько 37 °C без мила (МОЗ).' }] : []),
    ],
    safe: 'Мало води й без переохолодження: решта тіла вкрита, кімната найтепліша.',
    limits: ['Доливаючи окріп у тазик, перемішуйте воду й перевіряйте її, перш ніж садити дитину.'],
    src: ['mohKidsWater', 'cdcWinter', 'redcrossHypo', 'cpscScald'], solId: 'hyg-wash',
  },
  {
    id: 'wipes-last', prob: 'wash', title: 'Серветки й антисептик, коли води немає зовсім', effect: 3,
    result: 'Крайній варіант без води: серветка знімає бруд, антисептик — мікроби.',
    min: () => 2,
    alts: () => [{ label: '', needs: [{ k: 'wipes' }, { k: 'soap' }] }],
    steps: () => [
      { t: 'Серветкою зніміть видимий бруд з рук.', uses: ['wipes'], now: true },
      { t: 'Потім нанесіть антисептик щонайменше з 60 % спирту й втирайте до висихання.', uses: ['soap'], now: true },
      { t: 'При першій змозі помийте руки з милом.' },
      { t: 'Покладіть у тривожну валізку серветки, антисептик і сухий шампунь.' },
    ],
    safe: 'Лише готові засоби; антисептик — щонайменше 60 % спирту.',
    limits: ['Серветки не замінюють мила: на брудних і жирних руках антисептик діє гірше (CDC).'],
    src: ['mohShelterInf', 'mohHandGel', 'oemToiletUa', 'cdcHands'], solId: 'hyg-hands',
  },
  {
    id: 'dishes-three', prob: 'wash', title: 'Посуд у трьох мисках', effect: 3,
    result: 'Чистий і знезаражений посуд з мінімумом води.',
    min: () => 20,
    alts: () => [{ label: '', needs: [{ k: 'bowls', q: 3 }, { k: 'detergent' }, { k: 'bleach' }] }],
    steps: () => [
      { t: 'Спершу зішкребіть залишки їжі в сміття, а жирне витріть паперовою серветкою.', now: true },
      { t: 'Миска 1 — тепла вода з мийним засобом; миска 2 — чиста вода для ополіскування.', uses: ['bowls', 'detergent'] },
      { t: 'Миска 3 — 1 чайна ложка відбілювача на ≈4 л води: тримайте в ній посуд щонайменше хвилину.', uses: ['bowls', 'bleach'] },
      { t: 'Мийте від найчистішого до найбруднішого: склянки — першими, сковорідки — останніми.' },
      { t: 'Сушіть на повітрі, не витирайте рушником.' },
    ],
    safe: 'Відбілювач розведений водою й ні з чим не змішаний; посуд сохне на повітрі.',
    limits: ['Не змішуйте відбілювач з іншими засобами — утворюються небезпечні випари.'],
    src: ['ufDishes', 'cdcAdvisory', 'utahClean'], solId: 'hyg-dishes',
  },
  {
    id: 'dishes-paper', prob: 'wash', title: 'Одноразовий посуд на кілька днів', effect: 2,
    result: 'Вода не йде на миття посуду, а брудний посуд не стоїть.',
    min: () => 1,
    alts: () => [{ label: '', needs: [{ k: 'cups' }] }],
    steps: () => [
      { t: 'На кілька днів відключення беріть одноразові тарілки й склянки.', uses: ['cups'], now: true },
      { t: 'Для дитини — окремий чи одноразовий посуд.', uses: ['cups'] },
      { t: 'Відключення затягується — мийте посуд у трьох мисках: одноразовий посуд не на тижні.' },
    ],
    safe: 'Не потрібні ні вода, ні засоби для миття.',
    limits: ['Використаний посуд — у щільно зав’язаний пакет, подалі від житлових кімнат.'],
    src: ['utahClean', 'cdcAdvisory', 'mohKidsWater', 'toiletOSU'], solId: 'hyg-dishes',
  },
  {
    id: 'teeth-glass', prob: 'wash', title: 'Зуби — зі склянки чистої води', effect: 2,
    result: 'Зуби чисті, а на це йде лише склянка води.',
    min: () => 3,
    alts: () => [{ label: '', needs: [{ k: 'drinkWater' }] }],
    steps: () => [
      { t: 'Наливайте чисту воду в склянку.', uses: ['drinkWater'], now: true },
      { t: 'Змочіть щітку, почистіть зуби й ополосніть рот із склянки.', uses: ['drinkWater'], now: true },
      { t: 'Чистіть зуби двічі на день, як завжди.' },
    ],
    safe: 'Для зубів — лише питна вода: ризику ковтнути непридатну немає.',
    limits: ['Водоканал попередив, що вода з крана непридатна для пиття, — і зуби нею не чистіть.'],
    src: ['cdcHygieneEm', 'oemToiletUa', 'mohKidsWater'], solId: 'hyg-wash',
  },
  {
    id: 'laundry-dry', prob: 'wash', title: 'Сушити білизну в провітрюваному місці', effect: 2,
    result: 'Білизна висихає без вогню, а в кімнаті не збирається сирість.',
    min: () => 5,
    alts: () => [{ label: '', needs: [{ k: 'line' }] }],
    steps: () => [
      { t: 'Сушіть на балконі, сушарці чи мотузці в провітрюваній кімнаті.', uses: ['line'], now: true },
      { t: 'Вішайте речі розправленими, щоб висихали рівномірно.', uses: ['line'] },
      { t: 'Не вішайте речі над плитою, на обігрівачі чи біля печі.' },
      { t: 'Провітрюйте кімнату, де сохне білизна.' },
    ],
    safe: 'Тканина далеко від вогню й гарячого, а волога виходить через провітрювання.',
    limits: ['На вікнах з’явився конденсат — витріть і провітріть, щоб не завелася пліснява.'],
    src: ['gasVin', 'dsnsPich', 'epaMoldGuide', 'hcMouldGuide'], solId: 'hyg-laundry',
  },
  {
    id: 'laundry-plunger', prob: 'wash', title: 'Прання у відрі вантузом', effect: 3,
    result: 'Чиста білизна без пральної машини.',
    min: () => 30,
    alts: () => [{ label: '', needs: [{ k: 'bucket', q: 1 }, { k: 'plunger' }, { k: 'detergent' }] }],
    steps: () => [
      { t: 'Замочіть речі у відрі з мильною водою.', uses: ['bucket', 'detergent'] },
      { t: 'Натисніть вантузом на одяг один-два десятки разів.', uses: ['plunger'] },
      { t: 'Віджміть, ополосніть у чистій воді так само й знову віджміть якнайсильніше; великі речі скручуйте вдвох у різні боки.' },
      { t: 'Брудну воду пустіть на змив.' },
    ],
    safe: 'Без електрики й без сильної хімії — лише звичайний мийний засіб.',
    limits: ['Білизну з блювотою чи діареєю періть окремо, у рукавичках і не струшуючи (CDC).'],
    src: ['utahClean', 'oemToiletUa', 'epaMoldGuide', 'cdcNoro'], solId: 'hyg-laundry',
  },
  {
    id: 'baby-bottle', prob: 'wash', title: 'Пляшечки й соски: мити окремо й кип’ятити', effect: 4,
    result: 'Дитячий посуд чистий навіть без гарячої води з крана.',
    when: (p) => p.infant === 'y',
    min: () => 15,
    alts: () => [{ label: '', needs: [{ k: 'babyBottle' }, { k: 'pot' }] }],
    bad: (p) => (p.hotWater === 'n' ? 'Немає чим закип’ятити воду — годуйте з одноразового стаканчика.' : null),
    ask: (p) => (p.hotWater === 'u' ? [{ p: 'hotWater', text: 'Чи є чим нагріти воду: не позначено' }] : []),
    steps: () => [
      { t: 'Мийте пляшечки й соски в окремій мисці окремою щіткою.', uses: ['babyBottle'] },
      { t: 'Кип’ятіть розібрані частини 5 хвилин.', uses: ['pot'] },
      { t: 'Не ополіскуйте; сушіть на чистому паперовому рушнику.' },
      { t: 'Нема чим вимити пляшечку — годуйте з маленького одноразового стаканчика.' },
    ],
    safe: 'Окрема миска й щітка та кип’ятіння — так радить CDC для дитячого посуду.',
    limits: ['Каструлю з окропом ставте подалі від дітей.'],
    src: ['cdcFeedClean', 'cdcFeedHome', 'mohKidsWater', 'cdcCup', 'cpscScald'], solId: 'hyg-dishes',
  },

  /* — Безпечне місце вдома — */
  {
    id: 'alert-app', prob: 'safe', title: 'Застосунок «Повітряна тривога» з критичними сповіщеннями', effect: 4,
    result: 'Сигнал тривоги звучить навіть у беззвучному режимі й уночі.',
    min: () => 5,
    alts: () => [{ label: '', needs: [] }],
    steps: () => [
      { t: 'Встановіть «Повітряна тривога» з офіційного магазину застосунків і оберіть свою область.', now: true },
      { t: 'Дозвольте критичні сповіщення, щоб сигнал звучав і в беззвучному режимі.', now: true },
      { t: 'Не вимикайте сповіщення на ніч.' },
    ],
    safe: 'Офіційний застосунок з офіційного магазину застосунків.',
    limits: ['У режимі польоту й на вимкненому телефоні сповіщення не приходять.'],
    src: ['kmuAlertApp', 'fccTips', 'appleMax'],
  },
  {
    id: 'beds-away', prob: 'safe', title: 'Ліжка — подалі від вікон', effect: 4,
    result: 'Уночі ніхто не спить під склом, яке може вибити вибуховою хвилею.',
    min: () => 15,
    alts: () => [{ label: '', needs: [] }],
    steps: (p) => [
      { t: p.kids === 'y' ? 'Відсуньте ліжка від вікон — дитячі першими.' : 'Відсуньте ліжка від вікон.', now: true },
      { t: 'Скляні міжкімнатні двері за можливості зніміть і завісьте цупкою ковдрою.' },
      { t: 'Під час тривоги не стійте біля вікон, не визирайте надвір і не виходьте на балкон.' },
    ],
    safe: 'Лише перестановка: уламки скла летять усередину кімнати, а ліжко — поза їхнім шляхом.',
    limits: ['Ударостійка плівка зменшує кількість уламків, але не захищає від вибухової хвилі.'],
    src: ['dovidkaTop5', 'bdpuShelter', 'npShelling', 'mvsWindows'],
  },
  {
    id: 'two-walls-spot', prob: 'safe', title: 'Місце за двома стінами — на крайній випадок', effect: 4,
    result: 'Ви заздалегідь знаєте, куди сховатися, якщо до укриття не встигнути.',
    min: () => 5,
    alts: () => [{ label: '', needs: [] }],
    ask: (p) => (p.corridor === 'u' ? [{ p: 'corridor', text: 'Чи є коридор чи передпокій без вікон: не позначено' }] : []),
    steps: (p) => [
      { t: p.corridor === 'n' ? 'Коридору без вікон немає — оберіть ванну кімнату без газового котла чи майданчик між поверхами, подалі від вікна.' : 'Оберіть коридор, тамбур чи передпокій без вікон; ванна кімната підходить, якщо в ній немає газового котла.', now: true },
      { t: 'Під час тривоги ляжте чи сядьте на підлогу біля несучої стіни й прикрийте голову подушкою.' },
      { t: 'Тримайтеся подалі від вікон і скляних дверей.' },
      { t: 'Щойно можна безпечно дістатися укриття — йдіть туди.' },
    ],
    safe: 'Подалі від вікон, біля несучої стіни — так радить ДСНС, коли до укриття не встигнути.',
    limits: ['Дві стіни — лише крайній захід, а не укриття: безпеки вони не гарантують.', 'Ліфтом під час тривоги не користуйтеся.'],
    src: ['tsnWalls', 'upWalls', 'bdpuShelter', 'npShelling', 'dsnsAlarm'],
  },
  {
    id: 'bag-door', prob: 'safe', title: 'Тривожна валізка біля дверей', effect: 4,
    result: 'Під час тривоги не треба збиратися: усе потрібне в одному місці біля виходу.',
    min: () => 30,
    alts: () => [{ label: '', needs: [{ k: 'grabBag' }, { k: 'docsBag', opt: true }, { k: 'firstAid', opt: true }] }],
    steps: () => [
      { t: 'Складіть речі за чек-листом «Тривожна валізка» в цьому застосунку.', uses: ['grabBag'] },
      { t: 'Документи — у герметичний пакет із застібкою; зробіть паперові копії й сфотографуйте кожен документ.', uses: ['docsBag'] },
      { t: 'Покладіть постійні ліки щонайменше на тиждень і їхній список.', uses: ['firstAid'] },
      { t: 'Поставте валізку біля дверей, а не в шафі, і покажіть домашнім, де вона.', uses: ['grabBag'], now: true },
      { t: 'Регулярно перевіряйте терміни придатності води, їжі й ліків і заряд павербанка.' },
    ],
    safe: 'Нічого не треба шукати в темряві чи поспіху.',
    limits: ['Не беріть в укриття легкозаймисті речовини, речовини з різким запахом і громіздкі речі.'],
    src: ['monBag', 'dsnsBlocked', 'bdpuShelter', 'dovidkaTop5'],
  },
  {
    id: 'night-kit', prob: 'safe', title: 'Речі біля ліжка на нічну тривогу', effect: 3,
    result: 'Почули тривогу вночі — ліхтар, телефон і одяг уже під рукою.',
    min: () => 3,
    alts: () => [{ label: '', needs: [{ any: ['headlamp', 'lamp'] }] }],
    steps: () => [
      { t: 'Перед сном покладіть біля ліжка телефон, ліхтар і одяг.', uses: ['headlamp', 'lamp'], now: true },
      { t: 'Тривожну валізку тримайте біля дверей.' },
      { t: 'Почули тривогу — одягайтеся й ідіть в укриття, не визираючи у вікно.' },
    ],
    safe: 'Не доведеться шукати речі в темряві й підходити до вікна.',
    limits: ['Не вимикайте сповіщення про тривогу на ніч.'],
    src: ['dovidkaTop5', 'bdpuShelter', 'dsnsBlocked', 'kmuAlertApp'],
  },
  {
    id: 'shelter-kit', prob: 'safe', title: 'Тепло й світло для укриття', effect: 3,
    result: 'В укритті тепло й видно — без свічок і обігрівачів.',
    min: () => 15,
    alts: () => [{ label: '', needs: [{ any: ['cardboard', 'mat', 'blankets'] }, { k: 'warmClothes' }, { k: 'headlamp' }, { k: 'spareBatt', opt: true }] }],
    steps: () => [
      { t: 'Покладіть у валізку каремат чи складаний килимок; немає — візьміть картон чи складену ковдру, щоб не сидіти на холодному бетоні.', uses: ['mat', 'cardboard', 'blankets'] },
      { t: 'Додайте теплий одяг, шапку й змінні шкарпетки.', uses: ['warmClothes'] },
      { t: 'Налобний ліхтар і запасні батарейки до нього — замість свічок.', uses: ['headlamp', 'spareBatt'] },
      { t: 'В укритті сідайте біля несучої стіни, подалі від дверей, і не займайте проходів.' },
    ],
    safe: 'Тепло дають одяг і підстилка, світло — ліхтар: в укритті нічого не горить.',
    limits: ['Жодних свічок, пальників і обігрівачів на паливі в укритті: ризик чадного газу й пожежі.', 'Мокрий одяг і шкарпетки одразу змініть на сухі.'],
    src: ['monBag', 'podilShelter', 'dsnsBlocked', 'bdpuShelter', 'cdcCO', 'cdcWinter'], solId: 'heat-shelter',
  },
  {
    id: 'kids-map', prob: 'safe', title: 'Карта укриття разом із дитиною', effect: 4,
    result: 'Під час сирени дитина вже знає, куди й як іти.',
    when: (p) => p.kids === 'y',
    min: () => 30,
    alts: () => [{ label: '', needs: [{ k: 'paper' }] }],
    steps: () => [
      { t: 'Пройдіть маршрут до укриття разом удень, без поспіху.' },
      { t: 'Намалюйте карту: вхід, вихід, ваше місце, туалет.', uses: ['paper'] },
      { t: 'Поясніть по кроках, що робите, коли лунає сирена, і повторіть план кілька разів.' },
      { t: 'Покладіть дитині в кишеню записку з її іменем, іменами батьків, адресою й 2–3 номерами телефонів.', uses: ['paper'] },
    ],
    safe: 'Маршрут пройдено вдень і без поспіху — під час тривоги нічого не доводиться пояснювати вперше.',
    limits: ['Поясніть дитині, що записку можна показати рятувальнику, поліцейському чи вчителю.'],
    src: ['monUnicef', 'unicefShelter', 'dsnsBlocked', 'monBag'],
  },
];

/**
 * Скільки пакетів потрібно: відходи ≈19 л на людину на тиждень (Oregon OEM),
 * пакет — лише наполовину (Multnomah County), по два пакети на заміну (King County).
 * Без об’єму пакета точну кількість не рахуємо.
 * @param {P} p @param {number} l
 */
export function bagsNeeded(p, l) {
  if (!(l > 0)) return null;
  const total = n0(p.people, 1) * n0(p.days, 3) * WASTE_L_DAY;
  return 2 * Math.max(1, Math.ceil(total / (l * BAG_FILL)));
}

/* ───────────── Перевірка ───────────── */

/** Порядок станів: що краще. */
const RANK = { ok: 0, unknown: 1, short: 2, missing: 3 };

/**
 * Стан однієї потреби; для «або» — найкращий з варіантів.
 * @param {Need} need
 * @param {(k:string) => HaveItem} st
 * @returns {{st:'ok'|'unknown'|'short'|'missing', k:string, text:string, opt:boolean, lackQ:number|null, ask?:string, mark?:boolean}}
 */
function needState(need, st) {
  const keys = need.any || [need.k || ''];
  /** @type {any} */ let best = null;
  for (const k of keys) {
    const r = oneState(k, need, st(k));
    if (!best || RANK[r.st] < RANK[best.st]) best = r;
  }
  return best;
}

/**
 * @param {string} k @param {Need} need @param {HaveItem} it
 * @returns {{st:'ok'|'unknown'|'short'|'missing', k:string, text:string, opt:boolean, lackQ:number|null, ask?:string, mark?:boolean}}
 */
function oneState(k, need, it) {
  const item = ITEMS[k];
  const u = item ? item.unit : '';
  const label = item ? item.label : k;
  const opt = need.opt === true;
  const qtxt = need.q != null && need.q > 0 ? ` — потрібно ${fmt(need.q)} ${unitFor(need.q, u)}`.trimEnd() : '';
  if (it.s === 'n') return { st: 'missing', k, text: `${label}${qtxt}`, opt, lackQ: need.q ?? null };
  if (it.s !== 'y') return { st: 'unknown', k, text: `${label}: не позначено${qtxt}`, opt, lackQ: null, ask: `${label}${qtxt}`, mark: true };
  // Є: спершу характеристики (усі, яких бракує, — одразу), потім кількість
  const noPar = (need.par || []).filter((pk) => {
    const def = item?.params?.[pk];
    const v = num(it.p?.[pk] ?? '');
    return Number.isNaN(v) || (def && (v < def.min || v > def.max));
  }).map((pk) => `«${item?.params?.[pk] ? item.params[pk].label.toLowerCase() : pk}»`);
  if (noPar.length) return { st: 'unknown', k, text: `${label}: вкажіть ${noPar.join(' і ')}`, opt, lackQ: null };
  if (need.q != null && need.q > 0 && u) {
    const have = num(it.q ?? '');
    if (Number.isNaN(have)) return { st: 'unknown', k, text: `${label}: скільки є?${qtxt}`, opt, lackQ: null };
    if (have < need.q) return { st: 'short', k, text: `${label}: є ${fmt(have)} ${unitFor(have, u)}, бракує ${fmt(need.q - have)} ${unitFor(need.q - have, u)}`, opt, lackQ: (need.q - have) / need.q };
  } else if (need.q === null && u) {
    // Кількість залежить від розмірів, яких ще немає
    return { st: 'unknown', k, text: `${label}: є, а скільки потрібно — порахую після розмірів`, opt, lackQ: null };
  }
  return { st: 'ok', k, text: label, opt, lackQ: null };
}

/**
 * Розбирає параметри проблеми: числа — з перевіркою меж, решта — як є.
 * @param {string} prob @param {Record<string, string>} raw
 * @returns {{p: P, errors: {k:string, text:string}[]}}
 */
export function parseParams(prob, raw) {
  /** @type {P} */ const p = {};
  /** @type {{k:string, text:string}[]} */ const errors = [];
  for (const d of PROBLEMS[prob]?.params || []) {
    const v = raw?.[d.k];
    if (d.kind === 'tri') { p[d.k] = v === 'y' || v === 'n' ? v : 'u'; continue; }
    if (d.kind === 'bool') { p[d.k] = v === 'y' ? 'y' : 'n'; continue; }
    if (d.kind === 'sel') { p[d.k] = d.opts?.some((o) => o.v === v) ? v : d.opts?.[0].v ?? null; continue; }
    if (v == null || String(v).trim() === '') { p[d.k] = null; continue; }
    const n = num(v);
    if (Number.isNaN(n) || (d.int && !Number.isInteger(n)) || (d.min != null && n < d.min) || (d.max != null && n > d.max)) {
      errors.push({ k: d.k, text: `${d.label}: ${d.int ? 'ціле число' : 'число'}${d.min != null ? ` від ${fmt(d.min)}` : ''}${d.max != null ? ` до ${fmt(d.max)}` : ''}${d.unit ? ` ${d.unit}` : ''}` });
      p[d.k] = null;
      continue;
    }
    p[d.k] = n;
  }
  return { p, errors };
}

/**
 * Типові параметри: кількість людей — зі «Стану сьогодні», доби — 3 (мінімальний запас за Ready.gov).
 * Розміри не підставляємо: їх треба поміряти.
 * @param {string} prob @param {{adults?:number, kids?:number, elderly?:number}} [state]
 * @returns {Record<string, string>}
 */
export function paramDefaults(prob, state) {
  const people = Math.max(1, (state?.adults || 0) + (state?.kids || 0) + (state?.elderly || 0));
  /** @type {Record<string, string>} */ const out = {};
  for (const d of PROBLEMS[prob]?.params || []) {
    if (d.k === 'people') out.people = String(people);
    else if (d.k === 'phones') out.phones = String(Math.min(20, people));
    else if (d.k === 'days') out.days = '3';
    else if (d.k === 'windows' || d.k === 'doors') out[d.k] = '1';
    else if (d.kind === 'tri') out[d.k] = 'u';
    else if (d.kind === 'bool') out[d.k] = 'n';
    else if (d.kind === 'sel') out[d.k] = d.opts?.[0].v || '';
    else out[d.k] = '';
  }
  return out;
}

/** Речі, які стосуються проблеми (для форми). @param {string} prob */
export function itemsFor(prob) {
  /** @type {Set<string>} */ const keys = new Set();
  const p = parseParams(prob, paramDefaults(prob)).p;
  const none = () => /** @type {HaveItem} */ ({ s: 'u' });
  for (const r of RECIPES.filter((x) => x.prob === prob)) {
    for (const a of r.alts(p, none)) for (const n of a.needs) for (const k of n.any || [n.k || '']) if (k) keys.add(k);
  }
  return [...keys];
}

/** Повна ціна речей, яких бракує (верхня межа категорій). @param {string[]} keys */
function costOf(keys) {
  return [...new Set(keys)].reduce((s, k) => s + BAND_MAX[ITEMS[k]?.band ?? 1], 0);
}

/**
 * Головна функція: до трьох варіантів, решта, непридатне й небезпечне.
 * @param {string} prob
 * @param {HaveInput} inp
 */
export function evaluate(prob, inp) {
  const P = PROBLEMS[prob];
  if (!P) return null;
  const { p, errors } = parseParams(prob, inp.params || {});
  const st = (/** @type {string} */ k) => /** @type {HaveItem} */ (inp.items?.[k] || { s: 'u' });
  const tmax = (HAVE_TIMES.find((t) => t.v === inp.time) || HAVE_TIMES[1]).max;
  const budget = Number.isFinite(inp.budget) ? inp.budget : 0;
  const limits = new Set(inp.limits || []);
  /** @type {any[]} */ const ok = [];
  /** @type {{id:string, title:string, why:string, src:string[], solId?:string}[]} */ const unsuitable = [];

  for (const r of RECIPES.filter((x) => x.prob === prob && (!x.when || x.when(p)))) {
    const why = r.bad ? r.bad(p, st) : null;
    if (why) { unsuitable.push({ id: r.id, title: r.title, why, src: r.src, solId: r.solId }); continue; }
    // Найкращий з альтернативних наборів
    /** @type {any} */ let best = null;
    for (const a of r.alts(p, st)) {
      const states = a.needs.map((nd) => needState(nd, st));
      const req = states.filter((s) => !s.opt);
      const miss = req.filter((s) => s.st === 'missing' || s.st === 'short');
      const unk = req.filter((s) => s.st === 'unknown');
      const sc = miss.length * 10 + unk.length + miss.reduce((/** @type {number} */ t, /** @type {any} */ s) => t + (s.lackQ != null && s.st === 'short' ? s.lackQ : 1), 0) / 10;
      if (!best || sc < best.sc) best = { a, states, miss, unk, sc };
    }
    const reqMissing = (r.req || []).filter((q) => p[q.k] == null);
    const asks = r.ask ? r.ask(p, st) : [];
    const status = best.miss.length ? 'partial' : best.unk.length || reqMissing.length || asks.length ? 'check' : 'ready';
    const min = r.min(p);
    const slow = min > tmax;
    const buyKeys = best.states.filter((/** @type {any} */ s) => !s.opt && (s.st === 'missing' || s.st === 'short')).map((/** @type {any} */ s) => s.k);
    const costMax = costOf(buyKeys);
    const overBudget = costMax > budget;
    const steps = r.steps(p, st);
    const okKeys = new Set(best.states.filter((/** @type {any} */ s) => s.st === 'ok').map((/** @type {any} */ s) => s.k));
    // «Просто зараз»: короткі кроки, для яких усе потрібне вже підтверджено
    const now = steps.filter((s) => s.now && (!s.uses || s.uses.some((k) => okKeys.has(k))) && (!s.all || s.all.every((k) => okKeys.has(k)))).map((s) => s.t).slice(0, 3);
    /** @type {string[]} */ const notes = [];
    if (reqMissing.length) notes.push(`Вкажіть ${reqMissing.map((q) => q.why).join(' і ')} — тоді порахую кількість точно.`);
    if (slow) notes.push(`Потрібно ≈${min < 60 ? `${min} хв` : `${fmt(min / 60, 1)} год`} — більше, ніж у вас є зараз. Почніть із кроків «просто зараз».`);
    // Ціну пишемо лише для того, що купують (бойлер чи унітаз не купують заради рецепта)
    if (costMax > 0) notes.push(limits.has('noOutside') ? 'Купити бракуюче можна буде, коли вихід стане безпечним.' : `Бракуюче — орієнтовно до ${fmt(costMax)} грн${overBudget ? ' (понад ваш бюджет)' : ''}.`);
    if (limits.has('noDamage') && (r.id === 'film-frame' || r.id === 'strip-door' || r.id === 'film-battens' || r.id === 'osb-board')) notes.push('Житло найняте: клейте на малярний скотч, а кріплення до рами погодьте з власником.');
    // Не позначена річ важить більше, ніж невідома характеристика речі, яка точно є;
    // варіанти з підтвердженими речами — вище за ті, що лише «можуть» підійти
    const unkCost = best.unk.reduce((/** @type {number} */ t, /** @type {any} */ s) => t + (s.mark ? 4 + 3 * (ITEMS[s.k]?.band ?? 1) : 2), 0);
    const confirmed = best.states.filter((/** @type {any} */ s) => !s.opt && (s.st === 'ok' || (s.st === 'unknown' && !s.mark) || s.st === 'short')).length;
    // Річ є, але її замало (пакетів 2 з 4) — почати можна вже зараз: такий варіант вище за той, де бракує речі зовсім,
    // і не губиться серед варіантів, про які людина ще нічого не позначила
    const onlyShort = best.miss.length > 0 && best.miss.every((/** @type {any} */ s) => s.st === 'short' && s.lackQ != null && s.lackQ < 1);
    let score = { ready: 300, check: 200, partial: onlyShort ? 180 : 100 }[status] + r.effect * 10 - best.miss.length * 8 - unkCost + confirmed * 3 - reqMissing.length * 4 - asks.length * 4;
    if (slow) score -= 60;
    if (overBudget && !onlyShort) score -= 40;
    if (limits.has('noOutside') && costMax > 0) score -= 20;
    score -= min / 20;
    ok.push({
      id: r.id, title: r.title, result: r.result, alt: best.a.label, status, score, min, slow, costMax, overBudget,
      have: best.states.filter((/** @type {any} */ s) => s.st === 'ok').map((/** @type {any} */ s) => s.text),
      lack: best.states.filter((/** @type {any} */ s) => !s.opt && (s.st === 'missing' || s.st === 'short')).map((/** @type {any} */ s) => s.text),
      check: [...best.states.filter((/** @type {any} */ s) => !s.opt && s.st === 'unknown').map((/** @type {any} */ s) => s.text), ...asks.map((a) => a.text), ...reqMissing.map((q) => `Дані: ${q.why}`)],
      // Питання про умови (вода з крана, чим гріти), на які можна відповісти «Так / Ні» просто в картці
      askP: asks,
      // Що можна позначити одним дотиком просто в картці: «Є» чи «Немає»
      ask: best.states.filter((/** @type {any} */ s) => !s.opt && s.st === 'unknown' && s.ask).map((/** @type {any} */ s) => ({ k: s.k, text: s.ask, full: s.text })),
      optional: best.states.filter((/** @type {any} */ s) => s.opt && s.st !== 'ok').map((/** @type {any} */ s) => ITEMS[s.k]?.label || s.k),
      now, steps: steps.map((s) => s.t), notes, safe: r.safe, limits: r.limits, src: r.src, solId: r.solId,
    });
  }
  ok.sort((a, b) => b.score - a.score || a.min - b.min || a.id.localeCompare(b.id));
  // Міфи — з добірки «Небезпечні міфи»: коротка правда як причина, а повне розвінчання — за посиланням
  const banned = P.banned.map((b) => {
    if ('myth' in b) {
      const m = MYTH_LIST.find((x) => x.id === b.myth);
      return m ? { title: m.title, why: m.truth.charAt(0).toUpperCase() + m.truth.slice(1), src: m.sources, solId: m.id } : null;
    }
    return { title: b.title, why: b.why, src: b.src };
  }).filter(Boolean);
  return { prob, variants: ok.slice(0, 3), rest: ok.slice(3), unsuitable, banned, errors, params: p };
}

/** Текст стану варіанта. @param {'ready'|'check'|'partial'} s */
export function statusText(s) {
  return s === 'ready' ? 'Усе є — можна робити' : s === 'check' ? 'Перевірте, чи є потрібне' : 'Чогось бракує';
}

/* ───────────── Стан модуля: перевірка й заповнення з резерву ───────────── */

/** @returns {{prob:string|null, items:Record<string, HaveItem>, params:Record<string, Record<string, string>>, time:HaveTime, budget:number, limits:string[]}} */
export function haveDefaults() {
  return { prob: null, items: {}, params: {}, time: '30', budget: 0, limits: [] };
}

/** @param {unknown} v @param {number} max */
const short = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '');

/**
 * Перевіряє збережений стан модуля: невідоме відкидає, решту обрізає до розумних меж.
 * @param {any} raw
 */
export function cleanHave(raw) {
  const d = haveDefaults();
  if (!raw || typeof raw !== 'object') return d;
  d.prob = typeof raw.prob === 'string' && raw.prob in PROBLEMS ? raw.prob : null;
  if (raw.items && typeof raw.items === 'object') {
    for (const [k, v] of Object.entries(raw.items).slice(0, 200)) {
      if (!(k in ITEMS) || !v || typeof v !== 'object') continue;
      const it = /** @type {any} */ (v);
      if (it.s !== 'y' && it.s !== 'n' && it.s !== 'u') continue;
      /** @type {HaveItem} */ const out = { s: it.s };
      const q = short(it.q, 12);
      if (q) out.q = q;
      if (it.p && typeof it.p === 'object') {
        /** @type {Record<string, string>} */ const pp = {};
        for (const pk of Object.keys(ITEMS[k].params || {})) { const pv = short(it.p[pk], 12); if (pv) pp[pk] = pv; }
        if (Object.keys(pp).length) out.p = pp;
      }
      d.items[k] = out;
    }
  }
  if (raw.params && typeof raw.params === 'object') {
    for (const prob of Object.keys(PROBLEMS)) {
      const src = raw.params[prob];
      if (!src || typeof src !== 'object') continue;
      /** @type {Record<string, string>} */ const pp = {};
      for (const def of PROBLEMS[prob].params) { const v = short(src[def.k], 12); if (v) pp[def.k] = v; }
      d.params[prob] = pp;
    }
  }
  d.time = raw.time === 'now' || raw.time === 'long' ? raw.time : '30';
  const b = Number(raw.budget);
  d.budget = Number.isFinite(b) ? Math.min(1000000, Math.max(0, b)) : 0;
  d.limits = Array.isArray(raw.limits) ? [...new Set(raw.limits.filter((x) => typeof x === 'string' && x in HAVE_LIMITS))] : [];
  return d;
}

/**
 * Стан речей з урахуванням «Мого резерву» й налаштувань: явна позначка людини важливіша;
 * інакше — що є в резерві (кількість лише за однакових одиниць), інакше — «не знаю».
 * @param {Record<string, HaveItem>} own
 * @param {{key?:string, qty:number, unit:string, ok:boolean}[]} reserve
 * @param {string[]} [equip]
 * @returns {{items: Record<string, HaveItem>, fromReserve: Set<string>}}
 */
export function mergeItems(own, reserve, equip = []) {
  /** @type {Record<string, HaveItem>} */ const items = {};
  const fromReserve = new Set();
  for (const k of Object.keys(ITEMS)) {
    if (own && own[k]) { items[k] = own[k]; continue; }
    const res = ITEMS[k].res;
    if (!res) continue;
    const rows = (reserve || []).filter((r) => r.key === res);
    const good = rows.filter((r) => r.ok && r.qty > 0);
    if (good.length) {
      const sameUnit = good.every((r) => r.unit === ITEMS[k].unit);
      items[k] = sameUnit && ITEMS[k].unit ? { s: 'y', q: String(good.reduce((s, r) => s + r.qty, 0)) } : { s: 'y' };
      fromReserve.add(k);
    } else if (rows.length) {
      items[k] = { s: 'n' };
      fromReserve.add(k);
    } else if (equip.includes(res)) {
      items[k] = { s: 'y' };
      fromReserve.add(k);
    }
  }
  return { items, fromReserve };
}

/**
 * Ключі резерву, які людина підтвердила чи заперечила в «Що маю» — для головного підбору.
 * @param {Record<string, HaveItem>} own
 * @returns {{yes:string[], no:string[]}}
 */
export function haveToReserveKeys(own) {
  /** @type {string[]} */ const yes = [], no = [];
  for (const [k, it] of Object.entries(own || {})) {
    const res = ITEMS[k]?.res;
    if (!res) continue;
    if (it.s === 'y') {
      const q = num(it.q ?? '');
      if (Number.isNaN(q) || q > 0) yes.push(res); else no.push(res);
    } else if (it.s === 'n') no.push(res);
  }
  return { yes, no };
}
