# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1-alpha.3] - 2026-12-11

### Fixed
- Moved recording countdown into the native Android foreground service (`ScreenRecorderService`) with a floating on-screen countdown indicator and live notification updates so the countdown continues reliably even when switching to another app or launching a single-app recording.

## [0.1.1-alpha.2] - 2026-12-11

### Added
- `(i)` info toggle next to **Floating button** in Settings explaining that it appears in entire-screen videos and stays hidden in single-app recordings.

### Changed
- Set default recording audio source to **Both** (phone + microphone).
- Show the floating control button whenever enabled in Settings (without `FLAG_SECURE`, preventing black-square artifacts) and removed the redundant `Hide in video` toggle.

### Fixed
- Fixed floating button click bounce by isolating the main ball and circular sub-buttons into separate `WindowManager` overlays so the ball stays fixed on tap.
- Fixed 58-hour video duration bug in `InternalAudioMuxerRecorder` by normalizing video presentation timestamps to `0` from the first frame.
- Fixed video freezing after Pause → Resume by requesting a fresh keyframe (`PARAMETER_KEY_REQUEST_SYNC_FRAME`), waiting for the new I-frame, and subtracting the pause gap from subsequent timestamps.

## [0.1.1-alpha.1] - 2026-12-10

### Added
- Audio source selector (`Off`, `Mic`, `App`, `Both`) in both Settings and the Start Recording modal, backed by `InternalAudioMuxerRecorder` (`AudioPlaybackCaptureConfiguration` + `MediaCodec`/`MediaMuxer`) for internal app audio and mic mixing on Android 10+.
- Permission gate on the main `Record` screen that switches the button to **Give permission** until Microphone, Notifications, and Floating Overlay permissions are granted.
- Native `WindowInsetsCompat` padding in `MainActivity` for Android navigation bars, status bar, display cutouts, and keyboard, with theme-synced system bar colors and icons.

### Changed
- Request Android screen capture permission before the countdown starts, using the system picker directly instead of asking twice.
- Replaced the floating ball's bouncing text pills with steady `40dp` circular icon-only sub-buttons and removed `FLAG_SECURE` black-square artifacts when hiding the overlay during recording.
- Updated the app icon and launcher mipmaps to the zoomed-in 2-layer green circle with centered **R**.
- Replaced the share arrow with a 3-node share icon.

### Fixed
- Fixed duplicate `00:00` recording entries caused by `MediaProjection.Callback.onStop()` re-entering `stopCaptureAndSelf()`.

## [0.1.0-alpha.3] - 2026-12-08

### Changed
- Updated app launcher icons, Expo assets, and favicon to use the new Revel Screen Recorder logo.

## [0.1.0-alpha.2] - 2026-12-08

### Added
- `PRIVACY_POLICY.md` for Google Play store listing and in-app disclosure.

### Changed
- Updated Android package name to `net.reveltechnologies.revelscreenrecorder`.
- Anchored the floating side ball so expanding `Pause` / `Resume` / `Stop` / `App` bubbles appear above it without shifting the ball's position.

## [0.1.0-alpha.1] - 2026-12-07

### Added
- Initial pre-alpha release of **Revel Screen Recorder** built with Expo, React Native, TypeScript, and native Android Kotlin modules.
- Portrait-locked 3-scene UI (`Recordings`, `Record`, `Settings`) with horizontal swipe navigation and scrubbable bottom navigation bar.
- Pre-recording setup modal to choose **Microphone** on/off and **Entire screen** vs **Single app** capture.
- Native Android foreground recording service (`MediaProjection` + `MediaRecorder`) saving MP4 recordings to `Movies/RevelScreenRecorder`.
- Draggable translucent floating side ball overlay (`FLAG_SECURE` hidden from recordings) with edge snapping and expandable `Pause` / `Resume` / `Stop` / `App` bubbles.
- Ongoing recording notification showing elapsed duration/minutes with `Pause` / `Resume` and `Stop` actions.
- Recording settings for resolution (`Original`, `1080p`, `720p`, `480p`), frame rate (`60`, `30`, `24` fps), bitrate (`Auto`, `16M`, `12M`, `8M`, `4M`), countdown (`Off`, `3s`, `5s`), floating button opacity, and file naming prefix/suffix.
- English (`en_us`) and Turkish (`tr_tr`) localization plus 5 themes (`Dark`, `Dark Green`, `OLED Black`, `Light`, `Sage Light`).
- Google Play In-App Updates check (`com.google.android.play:app-update:2.1.0`) on app launch and foreground resume.
- Root helper scripts: `run_app.py` (standalone PyQt6 portrait PC preview) and `build_aab.py` (auto-generates/loads root 4096-bit RSA keystore and builds a signed `.aab`).
