'use strict';
/* FRACTION CHESS — адрес сервера рейтинговой игры (Supabase).
   url — Project URL, key — ключ «anon public» (Project Settings → API). Ключ anon публичный: он и должен быть в коде сайта,
   права игроков ограничены правилами базы (supabase/schema.sql). Пока поля пустые, рейтинговая игра выключена. */
(typeof window !== 'undefined' ? window : globalThis).FC.SUPA = {
  url: '',
  key: ''
};
