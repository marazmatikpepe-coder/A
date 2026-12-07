# AKUR — памятка для продолжения работы

## Что это
Онлайн-кинотеатр (статический сайт + Firebase Realtime Database + TMDB). Файлы:
`index.html` (сайт), `login.html` (вход, Google, стена постеров, топ-10 сервиса), `admin.html` (админка),
`firebase-config.js` (ключи, экспорты Firebase, TMDB_KEY, PROXY_URL), `tvnav.js` (пульт/стрелки),
`ui.js` (SVG-иконки, рожицы), `search.js` (умный поиск), `tmdb-proxy-worker.js` + `PROXY-README.txt` (прокси TMDB),
`FIREBASE-RULES.md`, `_dev/` (автотесты Playwright, удалить можно).

## Данные (Realtime Database)
- `titles/{id}` — type movie|series, title, altTitle, year, poster/backdrop (URL TMDB), genres[], actorIds[], studioId, forKids, age (0/6/12/16/18), tmdbId, tmdbType, trailer, videoUrl, duration, subtitles[{label,url,lang}]
- `seasons/{id}` {seriesId, seasonNumber, seasonType: "timeline"|"episodes", videoUrl}; `episodes/{id}` {seasonId, episodeNumber, title, startTime/endTime (timeline) | videoUrl (episodes), introStart, introEnd, creditsStart, duration}
- `users/{uid}`: isAdmin, profilesMeta/{pid}, profiles/{pid}/{ratings,watchlist,notInterested,history} (профиль «main» хранит данные прямо в users/{uid}), settings/pin {h,s,on}, devices/{deviceId}
- `stats/ratings/{id}` {sum,count}, `stats/views/{id}`, `public/top10`, `public/counts`

## Как устроено
- Главная: шапка (hero) + история-кадры + ряды `buildRowDefs()` (бесконечные: ленивая подгрузка карточек и рядов).
- Рекомендации: `tasteProfile()`, `recScore()`, `similarity()`. Топ-10 и «популярное» — `popScore()` (просмотры, оценки).
- Плеер: `plOpen()`; три режима — VK (iframe + официальный JS API, интерфейс VK скрыт), файл mp4/webm/m3u8 (свой <video>, скорость, субтитры), прочее (родной iframe).
- Позиция просмотра: трекер `startTracker/locate` (для сезона одним видео серия определяется по таймкоду).
- Пин-код 18+: `ensureAdultAccess()`; профили/устройства: блок «ПРОФИЛИ, УСТРОЙСТВА, ДЕТСКИЙ РЕЖИМ».
- Пульт: `tvnav.js` + хуки `TVNAV.scope/back/arrow/longPress/more/moreRows/noBack`.

## Известные ограничения
- Субтитры и скорость есть только у прямых файлов (в API VK их нет). Рекламу VK заблокировать нельзя.
- Лимиты 15 устройств / 5 профилей проверяются в браузере.
- YouTube-трейлеры не открываются там, где заблокирован YouTube.

## ЭТАП 2 (не сделано, решения уже приняты)
1. Поддержка: флажок «Сообщить о проблеме» внизу окна фильма (только текст) → `support/threads/{uid}`, `support/messages/{uid}/{msgId}` {from: user|admin|system, text, img, ts, titleId?}; чат в «Настройки → Поддержка» (текст + фото через ImgBB); в админке вкладка «Сообщения» как мессенджер.
2. Воркер Cloudflare (расширить `tmdb-proxy-worker.js`): `/ai/age` (OpenRouter, ключ только в секрете воркера, доступ по секретному заголовку админа) — возраст, если TMDB не знает; кэш картинок.
3. Программа для компьютера админа (Python + ffmpeg + yt-dlp): проверка ссылок VK (ошибки пишет в чат поддержки от имени «система»), поиск границ серий в больших видео (blackdetect/silencedetect + длительности из TMDB), запись таймкодов в Firebase. ИИ не умеет «смотреть» видео VK.
4. QR-вход для ТВ: ТВ показывает QR с кодом → телефон (залогинен) подтверждает → воркер проверяет ID-токен Firebase и выдаёт custom token (нужен сервисный аккаунт в секретах воркера) → ТВ делает signInWithCustomToken.
5. Приложение Android TV: WebView-обёртка + GitHub Actions для сборки APK (в песочнице собрать APK нельзя).
6. Ускорение постеров: service worker с кэшем картинок.
