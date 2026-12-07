# Что нужно в правилах Realtime Database

Добавьте эти ветки к вашим существующим правилам (не заменяйте их целиком):

```json
"stats": {
  "ratings": { ".read": "auth != null", "$id": { ".write": "auth != null", ".validate": "newData.hasChildren(['sum','count'])" } },
  "views":   { ".read": "auth != null", "$id": { ".write": "auth != null" } }
},
"public": {
  ".read": true,
  ".write": "root.child('users').child(auth.uid).child('isAdmin').val() === true"
}
```

* `stats/ratings`, `stats/views` — общие оценки и просмотры (средняя оценка, топ-10 сервиса).
* `public` — витрина для страницы входа (топ-10 и счётчики), её заполняет аккаунт-админ.
* Внутри `users/<uid>/...` должны быть разрешены запись и чтение владельцу:
  `profilesMeta`, `profiles`, `devices`, `settings`, `history`, `ratings`, `watchlist`, `notInterested`.
  Поле `isAdmin` пользователь не должен мочь менять сам.

## Поддержка (этап 2) — добавьте ещё одну ветку в правила

```json
"support": {
  "threads": {
    "$uid": {
      ".read": "auth != null && (auth.uid === $uid || root.child('users').child(auth.uid).child('isAdmin').val() === true)",
      ".write": "auth != null && (auth.uid === $uid || root.child('users').child(auth.uid).child('isAdmin').val() === true)"
    },
    ".read": "root.child('users').child(auth.uid).child('isAdmin').val() === true"
  },
  "messages": {
    "$uid": {
      ".read": "auth != null && (auth.uid === $uid || root.child('users').child(auth.uid).child('isAdmin').val() === true)",
      "$msgId": {
        ".write": "auth != null && (root.child('users').child(auth.uid).child('isAdmin').val() === true || (auth.uid === $uid && !data.exists() && newData.child('from').val() === 'user'))",
        ".validate": "newData.hasChildren(['from','ts']) && (newData.child('text').val() === null || newData.child('text').val().length <= 2000)"
      }
    }
  }
}
```

* Пользователь видит и пишет только свою переписку и только от имени `user`; ответы `admin` и служебные `system` пишет аккаунт-админ.
* Ветка `support/threads/_system` — служебные сообщения программы проверки ссылок (будет на следующем шаге).
* Пользователь не может править и удалять уже отправленные сообщения, удалять диалог может только админ.

## Вход по QR-коду (для ТВ) — ещё одна ветка правил

```json
"qr": {
  "$code": {
    ".read": "auth != null",
    ".write": "auth != null && (!data.exists() || !newData.exists())",
    ".validate": "newData.hasChildren(['created']) && newData.child('created').isNumber()"
  }
}
```

* Сессию входа создаёт ТВ (гостем): `qr/<код>` = `{created}`. Подтверждает вход воркер: он дописывает `token` и `uid` (воркер пишет с правами сервисного аккаунта, правила ему не мешают).
* Код — 10 случайных символов, живёт 5 минут, использовать можно один раз; ТВ удаляет запись сразу после входа.
* В Firebase Console → Authentication → Sign-in method должен быть включён «Anonymous» (он уже нужен для гостевого входа).
