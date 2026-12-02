'use strict';
/* FRACTION CHESS — языки интерфейса.
   Игра внутри (движок, правила, журнал, сеть) всегда работает по-русски: так у обоих игроков сетевой партии одинаковые
   подписи действий. Перевод делается только при показе: FC.tr(текст) и наблюдатель за страницей, который переводит
   каждый появившийся текст. Реплики персонажей (окно .talk) не переводятся.
   Словари: js/i18n/en-*.js — FC.addTr('en', { names, exact, re }).
     names — названия (фигуры, фракции, цвета): заменяются внутри любого текста;
     exact — точное совпадение строки (без пробелов по краям);
     re    — [регулярное выражение, замена] для строк с подстановками; замена — строка ($1…) или функция
             (срабатывает первое подходящее, на всю строку);
     inl   — [регулярное выражение с флагом g, замена] — замены внутри любой строки, после exact/re;
     abbr  — сокращения фигур на доске по типу фигуры.
   Язык хранится в localStorage (fc.lang), переключается в настройках (раздел «Экран») без перезагрузки. */
(function (root) {
  const FC = root.FC = root.FC || {};
  const LS = (() => { try { return root.localStorage; } catch (e) { return null; } })();
  const CYR = /[А-Яа-яЁё]/;
  const D = {};
  FC.I18N_MISS = new Set();
  FC.LANGS = { ru: 'Русский', en: 'English' };
  FC.LANG = (LS && LS.getItem('fc.lang')) || 'ru';
  if (!FC.LANGS[FC.LANG]) FC.LANG = 'ru';

  FC.addTr = (lang, part) => {
    const L = D[lang] = D[lang] || { names: {}, exact: {}, re: [], inl: [], abbr: {}, nameList: null };
    Object.assign(L.names, part.names || {});
    Object.assign(L.abbr, part.abbr || {});
    Object.assign(L.exact, part.exact || {});
    if (part.re) L.re.push(...part.re);
    if (part.inl) L.inl.push(...part.inl);
    L.nameList = null;
  };

  // заменить известные названия внутри строки (длинные — первыми, чтобы «Король демонов» не стал «King демонов»)
  // (только целыми словами: «Ангел» не трогает «Ангелы» и «Ангела»)
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function names(L, s) {
    if (!L.nameList) {
      const keys = Object.keys(L.names).sort((a, b) => b.length - a.length);
      L.nameList = keys.length ? new RegExp('(?<![А-Яа-яЁёA-Za-z])(' + keys.map(esc).join('|') + ')(?![А-Яа-яЁёA-Za-z])', 'g') : null;
    }
    return L.nameList ? s.replace(L.nameList, k => L.names[k]) : s;
  }
  // сокращение фигуры на доске (у разных фигур одинаковые русские сокращения — поэтому по типу фигуры)
  FC.ab = d => (FC.LANG !== 'ru' && D[FC.LANG] && D[FC.LANG].abbr && D[FC.LANG].abbr[d.type]) || d.abbr;
  const cache = new Map();
  function tr(s, lang) {
    lang = lang || FC.LANG;
    if (lang === 'ru' || s == null) return s;
    s = String(s);
    if (!CYR.test(s)) return s;
    const L = D[lang]; if (!L) return s;
    const key = lang + '\u0001' + s;
    if (cache.has(key)) return cache.get(key);
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2];
    let out = null;
    if (Object.prototype.hasOwnProperty.call(L.exact, core)) out = L.exact[core];
    else {
      for (const [re, rep] of L.re) {
        re.lastIndex = 0;
        if (re.test(core)) { re.lastIndex = 0; out = core.replace(re, rep); break; }
      }
      if (out == null) out = core;
    }
    // замены внутри строки (все вхождения): «Ладья» белых → White «Rook» и т. п.
    for (const [re, rp] of L.inl) out = out.replace(re, rp);
    out = names(L, out);
    const res = m[1] + out + m[3];
    if (CYR.test(out)) FC.I18N_MISS.add(core);      // для проверки: что осталось непереведённым
    if (cache.size > 5000) cache.clear();
    cache.set(key, res);
    return res;
  }
  FC.tr = tr;
  // для отладки словарей: какое правило сработает на строке
  FC.trWhich = (s, lang) => {
    const L = D[lang || 'en']; if (!L) return null; s = String(s).trim();
    if (Object.prototype.hasOwnProperty.call(L.exact, s)) return 'exact';
    for (const [re] of L.re) { re.lastIndex = 0; if (re.test(s)) return String(re); }
    return 'none';
  };

  /* ---------- перевод страницы: текст и подсказки всех элементов, кроме окна реплик ---------- */
  // реплики персонажей и объяснения бота-учителя (говорит персонаж) — не переводятся; имя говорящего — переводится
  const SKIP = '.talk-text, .talk-bubble, .tmsg, script, style, textarea, [data-noi18n]';
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  function skip(el) { return !el || (el.closest && el.closest(SKIP)); }
  function trNode(n) {
    if (n.nodeType === 3) {
      if (skip(n.parentElement)) return;
      const v = n.nodeValue;
      if (FC.LANG === 'ru') { if (n.__ru != null && v === n.__tr) n.nodeValue = n.__ru; return; }
      if (!CYR.test(v)) return;
      const t = tr(v);
      if (t !== v) { n.__ru = v; n.__tr = t; n.nodeValue = t; }
    } else if (n.nodeType === 1) {
      if (skip(n)) return;
      for (const a of ATTRS) {
        const v = n.getAttribute(a); if (v == null) continue;
        const k = '__ru_' + a;
        if (FC.LANG === 'ru') { if (n[k] != null) { n.setAttribute(a, n[k]); n[k] = null; } continue; }
        if (!CYR.test(v)) continue;
        const t = tr(v); if (t !== v) { n[k] = v; n.setAttribute(a, t); }
      }
      if (n.tagName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && n.value && CYR.test(n.value)) n.value = tr(n.value);
      for (const c of n.childNodes) trNode(c);
    }
  }
  FC.trTree = el => trNode(el || document.documentElement);
  let obs = null;
  function watch() {
    if (obs || typeof MutationObserver === 'undefined' || !root.document) return;
    obs = new MutationObserver(list => {
      if (FC.LANG === 'ru') return;
      for (const r of list) {
        if (r.type === 'characterData') trNode(r.target);
        else if (r.type === 'attributes') trNode(r.target);
        else for (const n of r.addedNodes) trNode(n);
      }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  FC.setLang = lang => {
    if (!FC.LANGS[lang]) return;
    FC.LANG = lang;
    cache.clear();                                  // вложенные переводы зависят от текущего языка
    try { LS && LS.setItem('fc.lang', lang); } catch (e) { }
    if (root.document) {
      document.documentElement.lang = lang;
      if (document.title) { document.__ruTitle = document.__ruTitle || document.title; document.title = lang === 'ru' ? document.__ruTitle : tr(document.__ruTitle); }
      FC.trTree();
    }
    if (FC.onLang) try { FC.onLang(lang); } catch (e) { }
  };
  if (root.document) {
    const start = () => { watch(); if (FC.LANG !== 'ru') FC.setLang(FC.LANG); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
