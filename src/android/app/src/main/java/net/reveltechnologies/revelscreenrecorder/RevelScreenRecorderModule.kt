package net.reveltechnologies.revelscreenrecorder

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File

class RevelScreenRecorderModule(
  private val reactCtx: ReactApplicationContext
) : ReactContextBaseJavaModule(reactCtx) {

  companion object {
    private const val REQUEST_MEDIA_PROJECTION = 9101
    private const val REQUEST_PERMISSIONS = 9102

    @Volatile
    private var activeContext: ReactApplicationContext? = null

    fun emitState(
      state: String,
      elapsedSec: Int,
      fileName: String? = null,
      filePath: String? = null,
      sizeBytes: Long? = null
    ) {
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      val map = Arguments.createMap().apply {
        putString("state", state)
        putInt("elapsedSec", elapsedSec)
        if (fileName != null) putString("fileName", fileName)
        if (filePath != null) putString("filePath", filePath)
        if (sizeBytes != null) putDouble("sizeBytes", sizeBytes.toDouble())
      }
      ctx
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("RevelRecorderState", map)
    }
  }

  private var pendingStartPromise: Promise? = null
  private var pendingConfig: ReadableMap? = null

  private val activityEventListener: ActivityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQUEST_MEDIA_PROJECTION) return
      val promise = pendingStartPromise
      val config = pendingConfig
      pendingStartPromise = null
      pendingConfig = null

      if (resultCode != Activity.RESULT_OK || data == null || config == null) {
        promise?.resolve(false)
        return
      }

      val labels = config.getMap("labels")
      val serviceIntent = Intent(reactCtx, ScreenRecorderService::class.java).apply {
        action = ScreenRecorderService.ACTION_START
        putExtra(ScreenRecorderService.EXTRA_RESULT_CODE, resultCode)
        putExtra(ScreenRecorderService.EXTRA_RESULT_DATA, data)
        putExtra(ScreenRecorderService.EXTRA_RECORD_MIC, config.getBoolean("recordMic"))
        putExtra(ScreenRecorderService.EXTRA_RESOLUTION, config.getString("resolution") ?: "1080")
        putExtra(ScreenRecorderService.EXTRA_FPS, config.getInt("fps"))
        putExtra(ScreenRecorderService.EXTRA_BITRATE_MBPS, config.getInt("bitrateMbps"))
        putExtra(ScreenRecorderService.EXTRA_SHOW_BALL, config.getBoolean("showFloatingBall"))
        putExtra(ScreenRecorderService.EXTRA_HIDE_BALL, config.getBoolean("hideBallInRecording"))
        putExtra(ScreenRecorderService.EXTRA_BALL_OPACITY, config.getInt("ballOpacity"))
        putExtra(ScreenRecorderService.EXTRA_SHOW_NOTIF, config.getBoolean("showNotifications"))
        putExtra(ScreenRecorderService.EXTRA_FILE_NAME, config.getString("fileName") ?: "revel.mp4")
        if (labels != null) {
          putExtra(ScreenRecorderService.EXTRA_TITLE_REC, labels.getString("recordingTitle"))
          putExtra(ScreenRecorderService.EXTRA_TITLE_PAUSED, labels.getString("pausedTitle"))
          putExtra(ScreenRecorderService.EXTRA_LABEL_PAUSE, labels.getString("pause"))
          putExtra(ScreenRecorderService.EXTRA_LABEL_RESUME, labels.getString("resume"))
          putExtra(ScreenRecorderService.EXTRA_LABEL_STOP, labels.getString("stop"))
          putExtra(ScreenRecorderService.EXTRA_LABEL_OPEN_APP, labels.getString("openApp"))
          putExtra(ScreenRecorderService.EXTRA_MIN_UNIT, labels.getString("minUnit"))
        }
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        reactCtx.startForegroundService(serviceIntent)
      } else {
        reactCtx.startService(serviceIntent)
      }
      promise?.resolve(true)
    }
  }

  init {
    activeContext = reactCtx
    reactCtx.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = "RevelScreenRecorder"

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun startRecording(config: ReadableMap, promise: Promise) {
    val activity = reactCtx.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Current activity is unavailable.")
      return
    }

    val recordMic = config.getBoolean("recordMic")
    val showBall = config.getBoolean("showFloatingBall")
    val scope = config.getString("scope") ?: "whole"

    val permsToRequest = mutableListOf<String>()
    if (recordMic && ContextCompat.checkSelfPermission(reactCtx, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
      permsToRequest.add(Manifest.permission.RECORD_AUDIO)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ContextCompat.checkSelfPermission(reactCtx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      permsToRequest.add(Manifest.permission.POST_NOTIFICATIONS)
    }
    if (permsToRequest.isNotEmpty()) {
      ActivityCompat.requestPermissions(activity, permsToRequest.toTypedArray(), REQUEST_PERMISSIONS)
    }

    if (showBall && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(reactCtx)) {
      val overlayIntent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${reactCtx.packageName}")
      ).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK }
      reactCtx.startActivity(overlayIntent)
    }

    pendingStartPromise = promise
    pendingConfig = config

    val projectionManager =
      reactCtx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
    val captureIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val cfg = if (scope == "single") {
        MediaProjectionConfig.createConfigForUserChoice()
      } else {
        MediaProjectionConfig.createConfigForDefaultDisplay()
      }
      projectionManager.createScreenCaptureIntent(cfg)
    } else {
      projectionManager.createScreenCaptureIntent()
    }

    activity.startActivityForResult(captureIntent, REQUEST_MEDIA_PROJECTION)
  }

  @ReactMethod
  fun pauseRecording(promise: Promise) {
    val intent = Intent(reactCtx, ScreenRecorderService::class.java).apply {
      action = ScreenRecorderService.ACTION_PAUSE
    }
    reactCtx.startService(intent)
    promise.resolve(null)
  }

  @ReactMethod
  fun resumeRecording(promise: Promise) {
    val intent = Intent(reactCtx, ScreenRecorderService::class.java).apply {
      action = ScreenRecorderService.ACTION_RESUME
    }
    reactCtx.startService(intent)
    promise.resolve(null)
  }

  @ReactMethod
  fun stopRecording(promise: Promise) {
    val intent = Intent(reactCtx, ScreenRecorderService::class.java).apply {
      action = ScreenRecorderService.ACTION_STOP
    }
    reactCtx.startService(intent)
    promise.resolve(null)
  }

  @ReactMethod
  fun getStatus(promise: Promise) {
    val map = Arguments.createMap().apply {
      putString("state", ScreenRecorderService.currentState)
      putInt("elapsedSec", ScreenRecorderService.currentElapsedSec)
    }
    promise.resolve(map)
  }

  @ReactMethod
  fun openRecordingFile(filePath: String, promise: Promise) {
    try {
      val uri = if (filePath.startsWith("content://")) Uri.parse(filePath) else Uri.fromFile(File(filePath))
      val intent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, "video/mp4")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      reactCtx.startActivity(intent)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("OPEN_FAILED", e.message, e)
    }
  }

  @ReactMethod
  fun shareRecordingFile(filePath: String, promise: Promise) {
    try {
      val uri = if (filePath.startsWith("content://")) Uri.parse(filePath) else Uri.fromFile(File(filePath))
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "video/mp4"
        putExtra(Intent.EXTRA_STREAM, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(intent, "Share recording").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactCtx.startActivity(chooser)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SHARE_FAILED", e.message, e)
    }
  }

  @ReactMethod
  fun deleteRecordingFile(filePath: String, promise: Promise) {
    try {
      val deleted = if (filePath.startsWith("content://")) {
        reactCtx.contentResolver.delete(Uri.parse(filePath), null, null) > 0
      } else {
        File(filePath).delete()
      }
      promise.resolve(deleted)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }
}
