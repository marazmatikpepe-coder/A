Автотесты в настоящем браузере (Playwright) с подставным Firebase. Папку можно удалить — для сайта она не нужна.
  npm i playwright && npx playwright install chromium
  node t17.js        # пин-код, профили, час
  node t18.js        # плеер (VK API, mp4, реклама, пропуск заставки)
  node t20.js        # поиск, оценки, топ-10, «О нас»
  node t21.js        # верхнее меню, бесконечные ряды, пульт
  node t24.js        # быстрое добавление сериала в админке
harness.js поднимает страницы с подменой firebase-config.js (stub-config.js + seed.js) и заглушками TMDB/VK/YouTube.
