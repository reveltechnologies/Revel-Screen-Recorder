# Revel Screen Recorder

Revel Screen Recorder is a portrait-locked Android screen recorder built with React Native (Expo + TypeScript) and native Kotlin modules.

## Pages

- [Home](Home) — Overview, quick start, and release workflow

## Quick Commands

| Task | Command |
| --- | --- |
| Preview on PC | `python run_app.py` |
| Run on Android | `python run_app.py --mode android` |
| Build signed `.aab` | `python build_aab.py` |
| Typecheck | `cd src && npm run typecheck` |

## Release Versioning

Releases are driven by `CHANGELOG.md` using Semantic Versioning (`0.1.0-alpha.1` for the initial pre-alpha release). Pre-release tags (`-alpha.X`, `-beta.X`, `-rc.X`) are automatically marked as Pre-releases on GitHub.
