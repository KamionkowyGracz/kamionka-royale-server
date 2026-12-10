# Serwer multiplayer – Kamionka Royale

Serwer to jeden plik `server.js` (Node.js 18+, bez instalowania pakietów).
Dzięki niemu gracze z całego świata łączą się przez Twój serwer (pokoje po kodzie + znajomi/ekipa).

## Najprostsze wdrożenie (Render.com – darmowe)
1. Załóż konto na GitHub i utwórz repozytorium z plikami `server.js` i `package.json` (z folderu `server`).
2. Wejdź na render.com → New → **Web Service** → wybierz to repozytorium.
3. Runtime: **Node**, Build command: puste (lub `npm install`), Start command: `node server.js`, plan: Free.
4. Po wdrożeniu dostaniesz adres, np. `https://kamionka.onrender.com`.
5. Adres gry to ten sam, ale z `wss://` na początku: `wss://kamionka.onrender.com`.
6. Wpisz go w pliku `server.txt` (w paczce z grą) i wrzuć grę ponownie na itch.io.

Uwaga: darmowy plan Render usypia serwer po ~15 min bez ruchu – pierwsze połączenie potrwa wtedy do minuty.
Bez usypiania: Railway / Fly.io / tani VPS (ok. 20 zł/mies.). Na VPS uruchom `node server.js` i daj przed nim
Caddy lub nginx z certyfikatem (itch.io jest po HTTPS, więc potrzebny jest `wss://`, nie `ws://`).

## Test
Otwórz w przeglądarce `https://TWOJ-ADRES/health` – powinno być `ok`.
Strona główna pokazuje liczbę pokoi i graczy.

## Jak to działa
- Pokój = kod z lobby (np. `AB12C`), do 16 graczy. Znajomi/ekipa korzystają z osobnego pokoju `socialhub9x` (do 400 osób).
- Serwer tylko przekazuje wiadomości (pozycje, strzały, zaproszenia) – nie przechowuje żadnych danych.
- Limity: 150 wiadomości/s na gracza, maks. 6 KB na wiadomość, rozłączanie nieaktywnych po 90 s.
