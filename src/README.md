# Source Directory

Expo + React Native (TypeScript) application and native Android Kotlin modules for Revel Screen Recorder.

## Scripts

```powershell
npm run typecheck   # Run TypeScript compiler check (tsc --noEmit)
npm run start       # Start Expo dev server
npm run android     # Build and run on connected Android device/emulator
npm run web         # Start Expo web server
```

## Key Directories

- `components/` — UI components (`AnimatedButton`, `SegmentedControl`, `Switch`, `StartRecordingModal`, `UpdatePrompt`, `SettingsPanel`, `RecordingsPanel`, `FloatingBallPreview`, `Toast`, `Icons`)
- `lib/` — Settings, recordings history, i18n, themes, swipe gesture math, native recorder bridge, and Google Play update check
- `locales/` — `en_us.json` and `tr_tr.json`
- `android/app/src/main/java/com/revel/screenrecorder/` — Native Android `MediaProjection` foreground service, `FloatingBallOverlay`, and `PlayUpdateModule`
