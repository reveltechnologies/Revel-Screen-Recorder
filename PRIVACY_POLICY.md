# Privacy Policy — Revel Screen Recorder

**Effective Date:** December 8, 2026

Revel Screen Recorder ("the App") is developed by Revel Technologies. This Privacy Policy explains how the App handles device permissions and user data.

## 1. Data Collection and Sharing

Revel Screen Recorder **does not collect, store on external servers, sell, or share** any personal data, screen recordings, audio recordings, usage analytics, or crash telemetry with Revel Technologies or any third party.

All screen and audio recording happens **100% locally on your device**.

## 2. Permissions and How They Are Used

The App requests only the permissions required to perform its core screen recording features:

- **Screen Capture (`MediaProjection`):** Used solely to record your screen (entire screen or a selected app) when you explicitly start a recording.
- **Microphone (`RECORD_AUDIO`):** Optional. Used only when you choose to record voice alongside your screen. Audio is muxed locally into your MP4 file and is never transmitted.
- **Display Over Other Apps (`SYSTEM_ALERT_WINDOW`):** Optional. Used to show the floating control ball while recording. The overlay uses `FLAG_SECURE` when enabled so it does not appear in your recorded videos.
- **Notifications (`POST_NOTIFICATIONS`):** Used to display the ongoing recording status notification with elapsed time and Pause/Stop controls.
- **Storage / MediaStore:** Used to save your recorded MP4 videos locally to `Movies/RevelScreenRecorder` on your device.

## 3. Local App Data

Your preferences (theme, language, video resolution, frame rate, bitrate, countdown, filename prefix/suffix) and your local recordings list are stored on your device using Android local storage (`AsyncStorage`). You can clear this data at any time from **Settings → Clear history** or by uninstalling the App.

## 4. Google Play Services

The App uses the **Google Play In-App Updates API** (`com.google.android.play:app-update`) to check whether a newer version of the App is available on Google Play. This check is handled by Google Play Services under [Google's Privacy Policy](https://policies.google.com/privacy).

## 5. Children's Privacy

The App does not knowingly collect any personal information from anyone, including children under the age of 13.

## 6. Changes to This Policy

If this Privacy Policy is updated, the revised version will be posted at this URL with an updated effective date.

## 7. Contact

If you have questions about this Privacy Policy, you can open an issue on the [Revel Screen Recorder GitHub repository](https://github.com/reveltechnologies/Revel-Screen-Recorder/issues).
