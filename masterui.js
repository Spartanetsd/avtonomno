// @ts-check
// Екрани «Майстер предків»: сім напрямів, уроки зі схемою, кроками й джерелами.

import { DIRS, DIR_ORDER, LESSONS, LESSON_BY_ID, lessonsOf } from './master.js';
import { relTips } from './tipsui.js';
import { tipsForLesson } from './links.js';
import { BY_ID } from './solutions.js';
import { esc, icon, note, pageHead, sourcesList, empty } from './ui.js';

/** @typedef {{title:string, html:string, tab:string, after?:() => void}} View */

/** Скільки уроків показувати в режимі «Усі», доки людина не відкриє напрям. */
const PREVIEW = 4;
/** Пошуковий запит зберігається між переходами в межах сесії. */
const ms = { q: '' };

/** @param {import('./master.js').Lesson} l */
function lessonRow(l) {
  return `<a class="row two" href="#/master/${l.id}">${icon(DIRS[l.dir].icon)}<span><b>${esc(l.title)}</b><span class="muted">${esc(l.goal)}</span></span>${icon('i-chev', 'end')}</a>`;
}

/** Текст уроку для пошуку — назва, мета, сучасний спосіб, кроки, матеріали. @param {import('./master.js').Lesson} l */
function hay(l) {
  return [l.title, l.goal, l.modern, l.history, ...l.steps, ...l.materials, ...l.scheme.map((n) => `${n.t} ${n.d}`)].join(' ').toLowerCase();
}

/** @param {string} q @param {(keyof typeof DIRS)|null} only */
function searchLessons(q, only) {
  const words = q.toLowerCase().replace(/[’'`]/g, '’').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return LESSONS.filter((l) => (!only || l.dir === only) && words.every((w) => hay(l).includes(w)));
}

/** @param {(keyof typeof DIRS)|null} only */
function listBody(only) {
  const q = ms.q.trim();
  if (q) {
    const res = searchLessons(q, only);
    if (!res.length) return empty('empty-search', 'Нічого не знайдено', 'Спробуйте інше слово або оберіть «Усі».');
    return `<p class="count">Знайдено уроків: ${res.length}</p><div class="rows">${res.map(lessonRow).join('')}</div>`;
  }
  const dirs = only ? [only] : DIR_ORDER;
  return dirs.map((d) => {
    const all = lessonsOf(d);
    const shown = only ? all : all.slice(0, PREVIEW);
    const more = all.length - shown.length;
    return `<section class="ms-dir" aria-labelledby="ms-${d}">
      <h2 class="h2" id="ms-${d}">${esc(DIRS[d].label)} <span class="muted">· ${esc(DIRS[d].sub)} · ${all.length}</span></h2>
      <div class="rows">${shown.map(lessonRow).join('')}${more > 0 ? `<a class="row ms-more" href="#/master?d=${d}">${icon('i-layers')}<span>Усі ${all.length} уроків напряму «${esc(DIRS[d].label)}»</span>${icon('i-chev', 'end')}</a>` : ''}</div>
    </section>`;
  }).join('');
}

/** @param {URLSearchParams} q @returns {View} */
function listView(q) {
  // 2.16.0: запит із загального пошуку
  if (q.has('q')) ms.q = (q.get('q') || '').slice(0, 80);
  const dir = q.get('d');
  const only = dir && dir in DIRS ? /** @type {keyof typeof DIRS} */ (dir) : null;
  return {
    title: 'Майстер предків',
    tab: 'home',
    html: `${pageHead('Майстер предків', '#/', `${LESSONS.length} уроків: як робили колись — і як безпечно зараз`)}
    <div class="chips ms-chips" role="group" aria-label="Напрям">
      <a class="chip" href="#/master" aria-current="${only ? 'false' : 'page'}">${only ? '' : icon('i-check')}<span>Усі</span></a>
      ${DIR_ORDER.map((d) => `<a class="chip" href="#/master?d=${d}" aria-current="${only === d ? 'page' : 'false'}">${only === d ? icon('i-check') : ''}<span>${esc(DIRS[d].label)}</span></a>`).join('')}
    </div>
    <div class="search">${icon('i-search')}<input id="ms-q" type="search" inputmode="search" autocomplete="off" placeholder="Наприклад: кліщ, бойлер, часник" aria-label="Пошук уроків${only ? ` у напрямі «${esc(DIRS[only].label)}»` : ''}" value="${esc(ms.q)}"></div>
    <p class="hint">${icon('i-info')} Історичне не означає безпечне: у кожному уроці — що змінилося, чому, і як зробити сьогодні без ризику. Кожна порада — з джерелом.</p>
    <div id="ms-out" aria-live="polite">${listBody(only)}</div>`,
    after() {
      const inp = /** @type {HTMLInputElement|null} */ (document.getElementById('ms-q'));
      const out = document.getElementById('ms-out');
      inp?.addEventListener('input', () => { ms.q = inp.value; if (out) out.innerHTML = listBody(only); });
    },
  };
}

/** @param {string} id @returns {View} */
function lessonView(id) {
  const l = LESSON_BY_ID.get(id);
  if (!l) return { title: 'Не знайдено', tab: '', html: `${pageHead('Урок не знайдено', '#/master')}${empty('il-lamp', 'Такого уроку немає', 'Можливо, посилання застаріло.', '<a class="btn primary" href="#/master">До всіх уроків</a>')}` };
  const list = lessonsOf(l.dir);
  const i = list.indexOf(l);
  const prev = list[i - 1], next = list[i + 1];
  const sol = l.solId ? BY_ID.get(l.solId) : null;
  return {
    title: l.title,
    tab: '',
    html: `<div class="ph">
      <a class="back" href="#/master?d=${l.dir}" aria-label="Назад до напряму">${icon('i-back')}<span>${esc(DIRS[l.dir].label)}</span></a>
      <h1 tabindex="-1">${esc(l.title)}</h1>
      <p class="sub">${esc(l.goal)}</p>
    </div>
    <section class="sec"><h2>Схема</h2>
      <ol class="ms-scheme" aria-label="Схема: ${esc(l.title)}">${l.scheme.map((n, k) => `<li><span class="ms-n" aria-hidden="true">${k + 1}</span><b>${esc(n.t)}</b><span>${esc(n.d)}</span></li>`).join('')}</ol>
    </section>
    <section class="sec ms-then"><h2>${icon('i-book')}Як робили колись</h2><p>${esc(l.history)}</p>
      ${note('caution', 'Що змінилося', l.histNote)}
    </section>
    <section class="sec"><h2>${icon('i-shield')}Як безпечно зараз</h2><p>${esc(l.modern)}</p></section>
    <section class="sec ms-two">
      <div><h2>Матеріали</h2><ul class="mat">${l.materials.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div>
      <div><h2>Інструменти</h2>${l.tools.length ? `<ul class="mat">${l.tools.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p class="muted">Не потрібні</p>'}</div>
    </section>
    <section class="sec"><h2>Кроки</h2>
      <ol class="steps">${l.steps.map((st, k) => `<li><button type="button" class="step" data-act="step" data-id="m-${l.id}" data-i="${k}" aria-pressed="false"><span class="box" aria-hidden="true">${icon('i-check')}</span><span class="num">${k + 1}</span><span class="txt">${esc(st)}</span></button></li>`).join('')}</ol>
      <p class="steps-st" id="steps-st" aria-live="polite">Торкніться кроку, щоб позначити виконаним.</p>
    </section>
    <section class="sec">${note('caution', 'Обмеження', '', `<ul>${l.limits.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`)}</section>
    <section class="sec"><h2>Типові помилки</h2><ul class="ms-err">${l.mistakes.map((x) => `<li>${icon('i-close')}<span>${esc(x)}</span></li>`).join('')}</ul></section>
    ${relTips(tipsForLesson(l.id), 'Перевірені поради до уроку')}
    ${sol ? `<section class="sec"><h2>У бібліотеці рішень</h2><a class="card mini" href="#/s/${sol.id}"><span class="mini-t">${esc(sol.title)}</span><span class="muted">${esc('result' in sol ? sol.result : '')}</span>${icon('i-chev', 'end')}</a></section>` : ''}
    <section class="sec"><h2>Джерела</h2>${sourcesList(l.src)}</section>
    ${prev || next ? `<nav class="rows ms-nav" aria-label="Інші уроки напряму">
      ${prev ? `<a class="row two" href="#/master/${prev.id}">${icon('i-back')}<span><span class="muted">Попередній урок</span><b>${esc(prev.title)}</b></span></a>` : ''}
      ${next ? `<a class="row two" href="#/master/${next.id}">${icon(DIRS[l.dir].icon)}<span><span class="muted">Наступний урок</span><b>${esc(next.title)}</b></span>${icon('i-chev', 'end')}</a>` : ''}
    </nav>` : ''}`,
  };
}


export const masterScreens = { list: listView, lesson: lessonView };
export { searchLessons };
