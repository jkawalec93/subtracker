# SubTrack

Niezależny, lokalny system do zarządzania, monitorowania i optymalizacji stałych kosztów cyklicznych (subskrypcje), usług on-demand oraz metod płatności (wraz z alertami wygasania kart i checklistami migracji).

## Wymagania

* **Node.js** 24+ (wraz z `npm`)
* Brak zewnętrznych zależności sieciowych w czasie działania — aplikacja działa lokalnie z bazą SQLite.

## Szybki start (produkcja lokalna)

1. Zainstaluj zależności:
   ```bash
   npm install
   ```
2. Zbuduj frontend i sprawdź typy:
   ```bash
   npm run build
   ```
3. Uruchom serwer (automatycznie utworzy bazę z migracji Drizzle, uruchomi scheduler oraz dzienny backup):
   ```bash
   npm start
   ```
4. Otwórz w przeglądarce: `http://127.0.0.1:3000`.

## Tryb deweloperski

Uruchom serwer API i serwer developerski Vite w dwóch terminalach:

```bash
npm run dev:server
```
```bash
npm run dev:web
```

Frontend dev działa domyślnie pod `http://127.0.0.1:5173` z proxy `/api` → `http://127.0.0.1:3000`.

## Konfiguracja (zmienne środowiskowe)

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `HOST` | `127.0.0.1` | Adres nasłuchu. Przy wartości innej niż loopback (`127.0.0.1`, `localhost`, `::1`) wymagane jest `APP_PASSWORD` — inaczej serwer odmówi startu. |
| `PORT` | `3000` | Port serwera HTTP. |
| `APP_PASSWORD` | *(brak)* | Hasło dostępu do UI i API (cookie `HttpOnly` + `Authorization: Bearer`). Wymagane przy wystawianiu w sieci lokalnej. |
| `DB_PATH` | `./subtrack.db` | Ścieżka do pliku bazy SQLite. |
| `BACKUPS_DIR` | `./backups` | Katalog automatycznych i ręcznych kopii zapasowych SQLite. |
| `STATIC_DIR` | `./dist/web` | Katalog ze zbudowanym frontendem serwowanym przez Hono. |

## Migracje bazy danych

Baza zawsze powstaje wyłącznie z migracji SQL z katalogu `drizzle/`:

* Aplikowanie migracji ręcznie (serwer wykonuje je też automatycznie przy starcie):
  ```bash
  npm run db:migrate
  ```
* Wygenerowanie nowej migracji po zmianie `src/db/schema.ts`:
  ```bash
  npm run db:generate
  ```

## Backup i odtwarzanie z kopii

* **Automatyczne kopie SQLite:** codziennie po `06:00` (oraz przy starcie, jeśli nie istnieje jeszcze kopia na dzisiejszy dzień) serwer tworzy spójną kopię `backup-YYYY-MM-DD.db` przez `VACUUM INTO` w katalogu `BACKUPS_DIR`, zachowując domyślnie 14 ostatnich plików.
* **Eksport / import JSON:** dostępny w zakładce **Ustawienia** w UI (`GET /api/backup/export` i `POST /api/backup/import`). Przed nadpisaniem bazy importem JSON automatycznie zapisywana jest dodatkowa kopia bezpieczeństwa w `backups/`.
* **Odtworzenie z pliku `.db`:** zatrzymaj serwer, zastąp plik `subtrack.db` (usuwając ewentualne pliki `subtrack.db-wal` i `subtrack.db-shm`) wybranym plikiem z `backups/` i uruchom serwer ponownie.

## Weryfikacja jakości i testy

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run audit:prod
```
