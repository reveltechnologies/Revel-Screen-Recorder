# Revel Screen Recorder

A portrait-locked Android screen recorder built with React Native (Expo + TypeScript) and native Kotlin modules, packaged as a signed Android App Bundle (`.aab`) for Google Play.

## Features

- **Screen & Audio Capture**: Record the entire screen or a single app (Android 14+), with optional microphone audio and configurable countdown (`Off`, `3s`, `5s`).
- **Floating Control Ball**: Draggable translucent side button hidden from recordings (`FLAG_SECURE`) that snaps to screen edges and expands into `Pause` / `Resume`, `Stop`, and `App` bubbles.
- **Live Notification**: Ongoing foreground notification showing elapsed time and minutes with `Pause` / `Resume` and `Stop` actions.
- **Recordings Library**: Play, share, or delete saved MP4 recordings (`Movies/RevelScreenRecorder`).
- **Customizable Output & UI**: Resolution (`Original`, `1080p`, `720p`, `480p`), FPS (`60`, `30`, `24`), bitrate (`Auto`, `16M`–`4M`), custom filename prefix/suffix, 5 themes, and English / Turkish (`Türkçe`) support.
- **Google Play Update Notifier**: Checks Google Play In-App Updates API on launch and foreground resume.

## Quick Start

### 1. Install JavaScript dependencies
```powershell
cd src
npm install
```

### 2. Preview on PC (Standalone Portrait Window)
```powershell
python run_app.py
```
Starts the Expo web bundle inside a standalone `412x880` PyQt6 desktop window with simulated recording, floating ball, and notification bar. Pass `--mode android` to run on a connected Android device/emulator.

### 3. Build Signed Google Play `.aab`
```powershell
python build_aab.py
```
Automatically loads `keystore.properties` and the `.keystore` file from the repository root (or generates a new 4096-bit RSA PKCS12 keystore on first run), builds `bundleRelease`, verifies the signature, and outputs `revel-screen-recorder.aab` to the root.

## Project Structure

- `src/` — Expo / React Native TypeScript app and native Android Kotlin modules (`ScreenRecorderService`, `FloatingBallOverlay`, `RevelScreenRecorderModule`, `PlayUpdateModule`)
- `build_aab.py` — Builds and signs `revel-screen-recorder.aab` to the root
- `run_app.py` — Launches the app in a standalone PC window (or Android via `--mode android`)
- `docs/` — Documentation mirrored to the GitHub Wiki

## License

[GNU General Public License v3.0](LICENSE)
