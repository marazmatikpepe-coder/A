# Что нужно в правилах Realtime Database

Добавьте эти ветки к вашим существующим правилам (не заменяйте их целиком):

```json
"stats": {
  "ratings": { ".read": "auth != null", "$id": { ".write": "auth != null", ".validate": "newData.hasChildren(\\\\\\\\\\\\\\\['sum','count'])" } },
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

