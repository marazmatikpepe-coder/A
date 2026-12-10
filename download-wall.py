#!/usr/bin/env python3
"""Скачивает постеры для стены на странице входа в папку wall/ (запустить один раз на своём ПК).
Запуск:  python download-wall.py
Потом загрузите папку wall/ на GitHub рядом с login.html."""
import os, re, sys, urllib.request, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
login = open(os.path.join(HERE, "login.html"), encoding="utf-8").read()
cfg = open(os.path.join(HERE, "firebase-config.js"), encoding="utf-8").read()
files = re.findall(r'"([^"]+\.jpg)"', re.search(r"const WALL = \[(.*?)\];", login, re.S).group(1))
m = re.search(r'PROXY_URL = \("([^"]+)"', cfg)
proxy = m.group(1).strip().rstrip("/") if m else ""
out = os.path.join(HERE, "wall"); os.makedirs(out, exist_ok=True)

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()

ok = 0
for f in files:
    dst = os.path.join(out, f)
    if os.path.exists(dst) and os.path.getsize(dst) > 1000:
        ok += 1; continue
    urls = ["https://image.tmdb.org/t/p/w342/" + f,
            "https://wsrv.nl/?url=" + urllib.parse.quote("image.tmdb.org/t/p/w342/" + f) + "&output=jpg&q=80"]
    if proxy: urls.append(proxy + "/t/p/w342/" + f)
    for u in urls:
        try:
            data = get(u)
            if len(data) > 1000:
                open(dst, "wb").write(data); ok += 1; print("ok ", f); break
        except Exception as e:
            continue
    else:
        print("НЕ УДАЛОСЬ:", f)
print(f"Готово: {ok}/{len(files)} в папке wall/")
