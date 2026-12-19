# Eksport gry **Transport GZM Manager** do pliku Windows `.exe` (Rust / Tauri v2)

Projekt jest już w pełni skonfigurowany pod **Tauri v2 (Rust)** w katalogu `src-tauri/`.

## Opcja 1: Automatycznie przez GitHub Actions (najprościej — bez instalacji Rusta)
1. Wypchnij projekt na GitHub (np. do nowego repozytorium).
2. Wejdź w zakładkę **Actions** → **Zbuduj Transport GZM Manager (.exe)** → **Run workflow**.
3. Po zakończeniu pobierz artefakt **Transport-GZM-Manager-Windows-EXE** (gotowy plik `transport-gzm-manager.exe` oraz instalator NSIS `.exe` i `.msi`).

## Opcja 2: Lokalnie na Windows
1. Zainstaluj:
   - **Node.js 20+**
   - **Rust** (`rustup-init.exe` ze strony https://rustup.rs)
   - **Visual Studio C++ Build Tools** (pakiet *Desktop development with C++*)
   - **WebView2** (w Windows 10/11 jest już zainstalowany domyślnie)
2. W folderze projektu uruchom:
   ```powershell
   npm install
   npm run tauri:build
   ```
3. Gotowe pliki znajdziesz w:
   - `src-tauri\target\release\transport-gzm-manager.exe` (plik wykonywalny)
   - `src-tauri\target\release\bundle\nsis\` (instalator Windows `.exe`)
   - `src-tauri\target\release\bundle\msi\` (instalator `.msi`)

## Tryb deweloperski (okno Windows z podglądem na żywo)
```powershell
npm run tauri:dev
```
