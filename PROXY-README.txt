ПОСТЕРЫ И TMDB В РОССИИ

Сайт сам определяет, что картинки TMDB не грузятся (или грузятся дольше 3 секунд),
и переключается на публичный сервис wsrv.nl (он же сжимает картинки). Это работает без настройки.

Если этого мало — поднимите свой бесплатный прокси (5 минут):
1. dash.cloudflare.com -> Workers & Pages -> Create -> Hello World -> Deploy.
2. Edit code -> вставьте содержимое файла tmdb-proxy-worker.js -> Deploy.
3. Скопируйте адрес воркера (https://что-то.workers.dev).
4. В файле firebase-config.js впишите его: export const PROXY_URL = "https://что-то.workers.dev";
   После этого через прокси пойдут и картинки, и запросы к API TMDB (актёры, трейлеры, админка).

Важно: я не мог проверить, как адрес workers.dev и wsrv.nl открываются именно из РФ.
Если *.workers.dev у вас тоже тормозит, привяжите к воркеру свой домен (Workers -> Triggers -> Custom Domains).


ВХОД НА ТВ ПО QR-КОДУ (нужен тот же воркер)

Что делает: ТВ показывает QR-код, вы сканируете его телефоном (где уже вошли в AKUR), нажимаете «Войти на телевизоре» —
и ТВ сразу входит в ваш аккаунт. Для этого воркеру нужен «ключ сервисного аккаунта» Firebase (он выдаёт ТВ пропуск).

1. Firebase Console -> значок шестерёнки -> Project settings -> Service accounts -> Generate new private key.
   Скачается файл .json. Никому его не показывайте и не кладите в сайт или GitHub.
2. Cloudflare -> ваш воркер -> Settings -> Variables and Secrets -> Add:
     FIREBASE_API_KEY      (тип Text)   = apiKey из firebase-config.js
     DATABASE_URL          (тип Text)   = databaseURL из firebase-config.js (https://...firebaseio.com)
     SERVICE_ACCOUNT_JSON  (тип Secret) = ВЕСЬ текст из скачанного .json
3. Вставьте в воркер новое содержимое tmdb-proxy-worker.js и нажмите Deploy.
4. В firebase-config.js должен быть указан PROXY_URL (адрес воркера) — страница link.html отправляет подтверждение туда.
5. Добавьте в правила Realtime Database ветку "qr" (см. FIREBASE-RULES.md).
6. Проверка: откройте на компьютере  ВАШ_САЙТ/login.html?tv=1  — появится QR-код. Отсканируйте телефоном.
   Вернуть обычный вид: ВАШ_САЙТ/login.html?tv=0

