package net.reveltechnologies.revelscreenrecorder

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import androidx.core.app.NotificationCompat
import java.io.File

class ScreenRecorderService : Service() {

  companion object {
    const val CHANNEL_ID = "revel_screen_recorder_channel"
    const val NOTIFICATION_ID = 4102

    const val ACTION_START = "net.reveltechnologies.revelscreenrecorder.ACTION_START"
    const val ACTION_PAUSE = "net.reveltechnologies.revelscreenrecorder.ACTION_PAUSE"
    const val ACTION_RESUME = "net.reveltechnologies.revelscreenrecorder.ACTION_RESUME"
    const val ACTION_STOP = "net.reveltechnologies.revelscreenrecorder.ACTION_STOP"

    const val EXTRA_RESULT_CODE = "resultCode"
    const val EXTRA_RESULT_DATA = "resultData"
    const val EXTRA_AUDIO_SOURCE = "audioSource"
    const val EXTRA_COUNTDOWN_SEC = "countdownSec"
    const val EXTRA_RESOLUTION = "resolution"
    const val EXTRA_FPS = "fps"
    const val EXTRA_BITRATE_MBPS = "bitrateMbps"
    const val EXTRA_SHOW_BALL = "showBall"
    const val EXTRA_HIDE_BALL = "hideBall"
    const val EXTRA_SCOPE = "scope"
    const val EXTRA_BALL_OPACITY = "ballOpacity"
    const val EXTRA_SHOW_NOTIF = "showNotif"
    const val EXTRA_FILE_NAME = "fileName"
    const val EXTRA_TITLE_REC = "titleRec"
    const val EXTRA_TITLE_PAUSED = "titlePaused"
    const val EXTRA_LABEL_PAUSE = "labelPause"
    const val EXTRA_LABEL_RESUME = "labelResume"
    const val EXTRA_LABEL_STOP = "labelStop"
    const val EXTRA_LABEL_OPEN_APP = "labelOpenApp"
    const val EXTRA_MIN_UNIT = "minUnit"

    @Volatile
    var currentState: String = "idle"
    @Volatile
    var currentElapsedSec: Int = 0
  }

  private val handler = Handler(Looper.getMainLooper())
  private var mediaProjection: MediaProjection? = null
  private var virtualDisplay: VirtualDisplay? = null
  private var mediaRecorder: MediaRecorder? = null
  private var internalRecorder: InternalAudioMuxerRecorder? = null
  private var outputPfd: ParcelFileDescriptor? = null
  private var outputUri: Uri? = null
  private var outputFilePath: String = ""
  private var outputFileName: String = ""
  private var floatingBall: FloatingBallOverlay? = null
  private var countdownOverlayView: android.widget.TextView? = null
  private var countdownRunnable: Runnable? = null
  private var isStopping: Boolean = false

  private var titleRec = "Recording screen"
  private var titlePaused = "Recording paused"
  private var labelPause = "Pause"
  private var labelResume = "Continue"
  private var labelStop = "Stop"
  private var labelOpenApp = "Open App"
  private var minUnit = "min"
  private var showNotif = true

  private val tickRunnable = object : Runnable {
    override fun run() {
      if (currentState == "recording") {
        currentElapsedSec += 1
        updateNotificationAndOverlay()
        RevelScreenRecorderModule.emitState(currentState, currentElapsedSec)
      }
      if (currentState != "idle") {
        handler.postDelayed(this, 1000L)
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    createNotificationChannel()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_START -> startCapture(intent)
      ACTION_PAUSE -> pauseCapture()
      ACTION_RESUME -> resumeCapture()
      ACTION_STOP -> stopCaptureAndSelf()
    }
    return START_NOT_STICKY
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Screen Recording",
        NotificationManager.IMPORTANCE_LOW
      ).apply {
        description = "Shows live screen recording duration and controls"
      }
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      nm.createNotificationChannel(channel)
    }
  }

  private fun startCapture(intent: Intent) {
    titleRec = intent.getStringExtra(EXTRA_TITLE_REC) ?: titleRec
    titlePaused = intent.getStringExtra(EXTRA_TITLE_PAUSED) ?: titlePaused
    labelPause = intent.getStringExtra(EXTRA_LABEL_PAUSE) ?: labelPause
    labelResume = intent.getStringExtra(EXTRA_LABEL_RESUME) ?: labelResume
    labelStop = intent.getStringExtra(EXTRA_LABEL_STOP) ?: labelStop
    labelOpenApp = intent.getStringExtra(EXTRA_LABEL_OPEN_APP) ?: labelOpenApp
    minUnit = intent.getStringExtra(EXTRA_MIN_UNIT) ?: minUnit
    showNotif = intent.getBooleanExtra(EXTRA_SHOW_NOTIF, true)

    val audioSource = intent.getStringExtra(EXTRA_AUDIO_SOURCE) ?: "none"
    val countdownSec = intent.getIntExtra(EXTRA_COUNTDOWN_SEC, 0).coerceAtLeast(0)
    val usesMic = audioSource == "mic" || audioSource == "both"
    val usesInternalAudio = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
      (audioSource == "app" || audioSource == "both")
    val resolution = intent.getStringExtra(EXTRA_RESOLUTION) ?: "1080"
    val fps = intent.getIntExtra(EXTRA_FPS, 60)
    val bitrateMbps = intent.getIntExtra(EXTRA_BITRATE_MBPS, 0)
    val showBall = intent.getBooleanExtra(EXTRA_SHOW_BALL, true)
    val hideBall = intent.getBooleanExtra(EXTRA_HIDE_BALL, true)
    val scope = intent.getStringExtra(EXTRA_SCOPE) ?: "whole"
    val ballOpacity = intent.getIntExtra(EXTRA_BALL_OPACITY, 55).coerceIn(25, 100) / 100f
    outputFileName = intent.getStringExtra(EXTRA_FILE_NAME) ?: "revel_${System.currentTimeMillis()}.mp4"

    currentState = if (countdownSec > 0) "countdown" else "recording"
    currentElapsedSec = countdownSec
    isStopping = false

    val notification = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val fgsType = if (usesMic && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION or
          ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
      } else {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
      }
      startForeground(NOTIFICATION_ID, notification, fgsType)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
    val resultData: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(EXTRA_RESULT_DATA)
    }

    if (resultCode != Activity.RESULT_OK || resultData == null) {
      stopCaptureAndSelf()
      return
    }

    val startActualRecording = {
      removeCountdownOverlay()
      if (!isStopping) {
        currentState = "recording"
        currentElapsedSec = 0
        updateNotificationAndOverlay()
        beginMediaProjectionCapture(
          resultCode = resultCode,
          resultData = resultData,
          usesMic = usesMic,
          usesInternalAudio = usesInternalAudio,
          resolution = resolution,
          fps = fps,
          bitrateMbps = bitrateMbps,
          showBall = showBall,
          ballOpacity = ballOpacity
        )
      }
    }

    if (countdownSec <= 0) {
      startActualRecording()
    } else {
      var remaining = countdownSec
      showOrUpdateCountdownOverlay(remaining)
      RevelScreenRecorderModule.emitState("countdown", remaining)
      updateNotificationAndOverlay()

      val step = object : Runnable {
        override fun run() {
          if (isStopping || currentState != "countdown") return
          remaining -= 1
          if (remaining <= 0) {
            countdownRunnable = null
            startActualRecording()
          } else {
            currentElapsedSec = remaining
            showOrUpdateCountdownOverlay(remaining)
            RevelScreenRecorderModule.emitState("countdown", remaining)
            updateNotificationAndOverlay()
            handler.postDelayed(this, 1000L)
          }
        }
      }
      countdownRunnable = step
      handler.postDelayed(step, 1000L)
    }
  }

  private fun showOrUpdateCountdownOverlay(value: Int) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !android.provider.Settings.canDrawOverlays(this)) {
      return
    }
    val wm = getSystemService(Context.WINDOW_SERVICE) as android.view.WindowManager
    val existing = countdownOverlayView
    if (existing != null) {
      existing.text = value.toString()
      return
    }
    val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      android.view.WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      android.view.WindowManager.LayoutParams.TYPE_PHONE
    }
    val sizePx = android.util.TypedValue.applyDimension(
      android.util.TypedValue.COMPLEX_UNIT_DIP, 84f, resources.displayMetrics
    ).toInt()
    val params = android.view.WindowManager.LayoutParams(
      sizePx,
      sizePx,
      overlayType,
      android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
        android.view.WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      android.graphics.PixelFormat.TRANSLUCENT
    ).apply {
      gravity = android.view.Gravity.CENTER
    }
    val tv = android.widget.TextView(this).apply {
      text = value.toString()
      setTextColor(android.graphics.Color.parseColor("#F2F3F5"))
      setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 38f)
      gravity = android.view.Gravity.CENTER
      background = android.graphics.drawable.GradientDrawable().apply {
        shape = android.graphics.drawable.GradientDrawable.OVAL
        setColor(android.graphics.Color.argb(195, 24, 25, 28))
        setStroke(
          android.util.TypedValue.applyDimension(
            android.util.TypedValue.COMPLEX_UNIT_DIP, 2f, resources.displayMetrics
          ).toInt(),
          android.graphics.Color.parseColor("#16A34A")
        )
      }
    }
    try {
      wm.addView(tv, params)
      countdownOverlayView = tv
    } catch (_: Exception) {
    }
  }

  private fun removeCountdownOverlay() {
    val tv = countdownOverlayView ?: return
    countdownOverlayView = null
    try {
      val wm = getSystemService(Context.WINDOW_SERVICE) as android.view.WindowManager
      wm.removeView(tv)
    } catch (_: Exception) {
    }
  }

  private fun beginMediaProjectionCapture(
    resultCode: Int,
    resultData: Intent,
    usesMic: Boolean,
    usesInternalAudio: Boolean,
    resolution: String,
    fps: Int,
    bitrateMbps: Int,
    showBall: Boolean,
    ballOpacity: Float
  ) {

    try {
      val projectionManager =
        getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
      val projection = projectionManager.getMediaProjection(resultCode, resultData)
      if (projection == null) {
        stopCaptureAndSelf()
        return
      }
      mediaProjection = projection
      projection.registerCallback(object : MediaProjection.Callback() {
        override fun onStop() {
          stopCaptureAndSelf()
        }
      }, handler)

      val metrics = resources.displayMetrics
      val (width, height) = computeDimensions(metrics.widthPixels, metrics.heightPixels, resolution)
      val density = metrics.densityDpi
      val bitrate = if (bitrateMbps > 0) bitrateMbps * 1_000_000 else computeAutoBitrate(width, height, fps)

      if (usesInternalAudio && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val fd = prepareOutputFileDescriptor()
        if (fd == null) {
          stopCaptureAndSelf()
          return
        }
        internalRecorder = InternalAudioMuxerRecorder(
          projection = projection,
          width = width,
          height = height,
          densityDpi = density,
          fps = fps,
          videoBitrate = bitrate,
          includeMic = usesMic,
          outputFd = fd
        ).also { it.start() }
      } else {
        val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          MediaRecorder(this)
        } else {
          @Suppress("DEPRECATION")
          MediaRecorder()
        }

        if (usesMic) {
          recorder.setAudioSource(MediaRecorder.AudioSource.MIC)
        }
        recorder.setVideoSource(MediaRecorder.VideoSource.SURFACE)
        recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
        recorder.setVideoEncoder(MediaRecorder.VideoEncoder.H264)
        if (usesMic) {
          recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
          recorder.setAudioEncodingBitRate(128_000)
          recorder.setAudioSamplingRate(44_100)
        }
        recorder.setVideoSize(width, height)
        recorder.setVideoFrameRate(fps)
        recorder.setVideoEncodingBitRate(bitrate)

        prepareOutputDestination(recorder)
        recorder.prepare()

        virtualDisplay = projection.createVirtualDisplay(
          "RevelScreenRecorder",
          width,
          height,
          density,
          DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
          recorder.surface,
          null,
          null
        )

        recorder.start()
        mediaRecorder = recorder
      }

      if (showBall) {
        floatingBall = FloatingBallOverlay(
          context = this,
          hideInRecording = false,
          ballAlpha = ballOpacity,
          pauseLabel = labelPause,
          resumeLabel = labelResume,
          stopLabel = labelStop,
          openAppLabel = labelOpenApp,
          onPauseOrResume = {
            if (currentState == "paused") resumeCapture() else pauseCapture()
          },
          onStop = { stopCaptureAndSelf() },
          onOpenApp = { openMainApp() }
        ).also { it.show() }
      }

      handler.removeCallbacks(tickRunnable)
      handler.postDelayed(tickRunnable, 1000L)
      RevelScreenRecorderModule.emitState(currentState, currentElapsedSec)
    } catch (_: Exception) {
      stopCaptureAndSelf()
    }
  }

  private fun computeDimensions(screenW: Int, screenH: Int, resolution: String): Pair<Int, Int> {
    val targetShort = when (resolution) {
      "1080" -> 1080
      "720" -> 720
      "480" -> 480
      else -> minOf(screenW, screenH)
    }
    val shortSide = minOf(screenW, screenH).coerceAtLeast(1)
    val scale = if (shortSide > targetShort) targetShort.toFloat() / shortSide else 1f
    val w = ((screenW * scale).toInt() / 2) * 2
    val h = ((screenH * scale).toInt() / 2) * 2
    return Pair(w.coerceAtLeast(320), h.coerceAtLeast(480))
  }

  private fun computeAutoBitrate(width: Int, height: Int, fps: Int): Int {
    val pixels = width * height
    val base = when {
      pixels >= 1080 * 1920 -> 12_000_000
      pixels >= 720 * 1280 -> 8_000_000
      else -> 4_000_000
    }
    return if (fps >= 60) (base * 1.35).toInt() else base
  }

  private fun prepareOutputFileDescriptor(): java.io.FileDescriptor? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val values = ContentValues().apply {
        put(MediaStore.Video.Media.DISPLAY_NAME, outputFileName)
        put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
        put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/RevelScreenRecorder")
      }
      val uri = contentResolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
      if (uri != null) {
        outputUri = uri
        outputFilePath = uri.toString()
        outputPfd = contentResolver.openFileDescriptor(uri, "w")
        return outputPfd?.fileDescriptor
      }
    }
    return null
  }

  private fun prepareOutputDestination(recorder: MediaRecorder) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val values = ContentValues().apply {
        put(MediaStore.Video.Media.DISPLAY_NAME, outputFileName)
        put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
        put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/RevelScreenRecorder")
      }
      val uri = contentResolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
      if (uri != null) {
        outputUri = uri
        outputFilePath = uri.toString()
        outputPfd = contentResolver.openFileDescriptor(uri, "w")
        outputPfd?.fileDescriptor?.let { recorder.setOutputFile(it) }
        return
      }
    }
    val dir = File(
      getExternalFilesDir(Environment.DIRECTORY_MOVIES),
      "RevelScreenRecorder"
    ).apply { mkdirs() }
    val outFile = File(dir, outputFileName)
    outputFilePath = outFile.absolutePath
    recorder.setOutputFile(outFile.absolutePath)
  }

  private fun pauseCapture() {
    if (currentState != "recording") return
    try {
      if (internalRecorder != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        internalRecorder?.pause()
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        mediaRecorder?.pause()
      }
      currentState = "paused"
      updateNotificationAndOverlay()
      RevelScreenRecorderModule.emitState(currentState, currentElapsedSec)
    } catch (_: Exception) {
    }
  }

  private fun resumeCapture() {
    if (currentState != "paused") return
    try {
      if (internalRecorder != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        internalRecorder?.resume()
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        mediaRecorder?.resume()
      }
      currentState = "recording"
      updateNotificationAndOverlay()
      RevelScreenRecorderModule.emitState(currentState, currentElapsedSec)
    } catch (_: Exception) {
    }
  }

  private fun stopCaptureAndSelf() {
    if (isStopping) return
    isStopping = true
    countdownRunnable?.let { handler.removeCallbacks(it) }
    countdownRunnable = null
    removeCountdownOverlay()
    handler.removeCallbacks(tickRunnable)
    val wasCountdown = currentState == "countdown"
    val duration = if (wasCountdown) 0 else currentElapsedSec
    val finalFileName = if (wasCountdown) "" else outputFileName
    val finalFilePath = if (wasCountdown) "" else outputFilePath

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        internalRecorder?.stop()
      }
    } catch (_: Exception) {
    }
    internalRecorder = null

    try {
      mediaRecorder?.stop()
    } catch (_: Exception) {
    }
    try {
      mediaRecorder?.reset()
      mediaRecorder?.release()
    } catch (_: Exception) {
    }
    mediaRecorder = null

    try {
      virtualDisplay?.release()
    } catch (_: Exception) {
    }
    virtualDisplay = null

    try {
      mediaProjection?.stop()
    } catch (_: Exception) {
    }
    mediaProjection = null

    try {
      outputPfd?.close()
    } catch (_: Exception) {
    }
    outputPfd = null

    floatingBall?.hide()
    floatingBall = null

    val sizeBytes = resolveOutputSize()
    outputFileName = ""
    outputFilePath = ""
    outputUri = null
    currentState = "idle"
    currentElapsedSec = 0

    if (finalFileName.isNotEmpty() && finalFilePath.isNotEmpty()) {
      RevelScreenRecorderModule.emitState(
        state = "idle",
        elapsedSec = duration,
        fileName = finalFileName,
        filePath = finalFilePath,
        sizeBytes = sizeBytes
      )
    } else {
      RevelScreenRecorderModule.emitState(state = "idle", elapsedSec = 0)
    }

    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun resolveOutputSize(): Long {
    outputUri?.let { uri ->
      try {
        contentResolver.openAssetFileDescriptor(uri, "r")?.use { afd ->
          return afd.length.coerceAtLeast(0L)
        }
      } catch (_: Exception) {
      }
    }
    if (outputFilePath.isNotEmpty()) {
      val f = File(outputFilePath)
      if (f.exists()) return f.length()
    }
    return 0L
  }

  private fun formatTime(sec: Int): String {
    val h = sec / 3600
    val m = (sec % 3600) / 60
    val s = sec % 60
    return if (h > 0) String.format("%02d:%02d:%02d", h, m, s)
    else String.format("%02d:%02d", m, s)
  }

  private fun updateNotificationAndOverlay() {
    val formatted = formatTime(currentElapsedSec)
    floatingBall?.updateState(formatted, currentState == "paused")
    if (showNotif) {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      nm.notify(NOTIFICATION_ID, buildNotification())
    }
  }

  private fun buildNotification(): Notification {
    val isCountdown = currentState == "countdown"
    val isPaused = currentState == "paused"
    val formatted = formatTime(currentElapsedSec)
    val mins = currentElapsedSec / 60

    val openIntent = Intent(this, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    }
    val openPending = PendingIntent.getActivity(
      this, 0, openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val stopIntent = Intent(this, ScreenRecorderService::class.java).apply { action = ACTION_STOP }
    val stopPending = PendingIntent.getService(
      this, 2, stopIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    if (isCountdown) {
      return NotificationCompat.Builder(this, CHANNEL_ID)
        .setSmallIcon(R.mipmap.ic_launcher)
        .setContentTitle(titleRec)
        .setContentText("${currentElapsedSec}s")
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setContentIntent(openPending)
        .addAction(0, labelStop, stopPending)
        .build()
    }

    val toggleAction = if (isPaused) ACTION_RESUME else ACTION_PAUSE
    val toggleIntent = Intent(this, ScreenRecorderService::class.java).apply { action = toggleAction }
    val togglePending = PendingIntent.getService(
      this, 1, toggleIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(if (isPaused) titlePaused else titleRec)
      .setContentText("$formatted ($mins $minUnit)")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(openPending)
      .addAction(0, if (isPaused) labelResume else labelPause, togglePending)
      .addAction(0, labelStop, stopPending)
      .build()
  }

  private fun openMainApp() {
    val intent = Intent(this, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    }
    startActivity(intent)
  }
}
