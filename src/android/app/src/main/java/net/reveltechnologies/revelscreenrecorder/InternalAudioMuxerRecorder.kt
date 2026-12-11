package net.reveltechnologies.revelscreenrecorder

import android.annotation.SuppressLint
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.os.Build
import android.os.Bundle
import android.view.Surface
import androidx.annotation.RequiresApi
import java.io.FileDescriptor
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicBoolean

@RequiresApi(Build.VERSION_CODES.Q)
class InternalAudioMuxerRecorder(
  private val projection: MediaProjection,
  private val width: Int,
  private val height: Int,
  private val densityDpi: Int,
  private val fps: Int,
  private val videoBitrate: Int,
  private val includeMic: Boolean,
  private val outputFd: FileDescriptor
) {
  companion object {
    private const val SAMPLE_RATE = 44_100
    private const val CHANNEL_COUNT = 1
    private const val AUDIO_BITRATE = 128_000
    private const val TIMEOUT_US = 10_000L
  }

  private val running = AtomicBoolean(false)
  private val paused = AtomicBoolean(false)
  private val muxerLock = Any()

  private var videoCodec: MediaCodec? = null
  private var audioCodec: MediaCodec? = null
  private var inputSurface: Surface? = null
  private var virtualDisplay: VirtualDisplay? = null
  private var appAudioRecord: AudioRecord? = null
  private var micAudioRecord: AudioRecord? = null
  private var muxer: MediaMuxer? = null

  private var videoTrackIndex = -1
  private var audioTrackIndex = -1
  private var muxerStarted = false

  private var videoThread: Thread? = null
  private var audioThread: Thread? = null

  @SuppressLint("MissingPermission")
  fun start() {
    val vFormat = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
      setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
      setInteger(MediaFormat.KEY_BIT_RATE, videoBitrate)
      setInteger(MediaFormat.KEY_FRAME_RATE, fps)
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
    }
    val vCodec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    vCodec.configure(vFormat, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    val surface = vCodec.createInputSurface()
    vCodec.start()
    videoCodec = vCodec
    inputSurface = surface

    val aFormat = MediaFormat.createAudioFormat(
      MediaFormat.MIMETYPE_AUDIO_AAC,
      SAMPLE_RATE,
      CHANNEL_COUNT
    ).apply {
      setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
      setInteger(MediaFormat.KEY_BIT_RATE, AUDIO_BITRATE)
      setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16_384)
    }
    val aCodec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
    aCodec.configure(aFormat, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    aCodec.start()
    audioCodec = aCodec

    val minBuf = AudioRecord.getMinBufferSize(
      SAMPLE_RATE,
      AudioFormat.CHANNEL_IN_MONO,
      AudioFormat.ENCODING_PCM_16BIT
    ).coerceAtLeast(4096)

    val captureCfg = AudioPlaybackCaptureConfiguration.Builder(projection)
      .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
      .addMatchingUsage(AudioAttributes.USAGE_GAME)
      .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
      .build()

    val audioFmt = AudioFormat.Builder()
      .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
      .setSampleRate(SAMPLE_RATE)
      .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
      .build()

    val appRec = AudioRecord.Builder()
      .setAudioFormat(audioFmt)
      .setBufferSizeInBytes(minBuf * 2)
      .setAudioPlaybackCaptureConfig(captureCfg)
      .build()
    appAudioRecord = appRec

    val micRec = if (includeMic) {
      AudioRecord(
        MediaRecorder.AudioSource.MIC,
        SAMPLE_RATE,
        AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT,
        minBuf * 2
      )
    } else {
      null
    }
    micAudioRecord = micRec

    muxer = MediaMuxer(outputFd, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)

    virtualDisplay = projection.createVirtualDisplay(
      "RevelScreenRecorder",
      width,
      height,
      densityDpi,
      DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
      surface,
      null,
      null
    )

    running.set(true)
    appRec.startRecording()
    micRec?.startRecording()

    videoThread = Thread({ drainVideoLoop(vCodec) }, "RevelVideoEncoder").apply { start() }
    audioThread = Thread({ encodeAudioLoop(aCodec, appRec, micRec, minBuf) }, "RevelAudioEncoder").apply { start() }
  }

  @Volatile
  private var needSyncFrameAfterResume = false

  fun pause() {
    paused.set(true)
  }

  fun resume() {
    if (paused.compareAndSet(true, false)) {
      needSyncFrameAfterResume = true
      try {
        val params = Bundle().apply {
          putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0)
        }
        videoCodec?.setParameters(params)
      } catch (_: Exception) {
      }
    }
  }

  private fun tryStartMuxerLocked() {
    if (!muxerStarted && videoTrackIndex >= 0 && audioTrackIndex >= 0) {
      muxer?.start()
      muxerStarted = true
    }
  }

  private fun drainVideoLoop(codec: MediaCodec) {
    val info = MediaCodec.BufferInfo()
    val frameIntervalUs = (1_000_000L / fps.coerceAtLeast(1))
    var firstVideoPtsUs = -1L
    var lastPtsUs = -1L
    var videoPauseOffsetUs = 0L
    var wasPaused = false

    while (running.get()) {
      val idx = try {
        codec.dequeueOutputBuffer(info, TIMEOUT_US)
      } catch (_: Exception) {
        break
      }
      if (idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
        synchronized(muxerLock) {
          if (videoTrackIndex < 0) {
            videoTrackIndex = muxer?.addTrack(codec.outputFormat) ?: -1
            tryStartMuxerLocked()
          }
        }
      } else if (idx >= 0) {
        val buf = codec.getOutputBuffer(idx)
        val isConfig = (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0
        if (paused.get()) {
          wasPaused = true
        } else if (buf != null && info.size > 0 && !isConfig) {
          val isKeyFrame = (info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0
          if (needSyncFrameAfterResume && !isKeyFrame) {
            // Wait for fresh I-frame after resume so decoder doesn't freeze on orphaned P-frames
            try {
              val params = Bundle().apply {
                putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0)
              }
              codec.setParameters(params)
            } catch (_: Exception) {
            }
          } else {
            needSyncFrameAfterResume = false
            if (firstVideoPtsUs < 0L) {
              firstVideoPtsUs = info.presentationTimeUs
            }
            if (wasPaused && lastPtsUs >= 0L) {
              val rawNormalized = info.presentationTimeUs - firstVideoPtsUs - videoPauseOffsetUs
              val pauseGap = rawNormalized - lastPtsUs - frameIntervalUs
              if (pauseGap > 0L) {
                videoPauseOffsetUs += pauseGap
              }
              wasPaused = false
            } else {
              wasPaused = false
            }

            val normalized = info.presentationTimeUs - firstVideoPtsUs - videoPauseOffsetUs
            val adjPts = if (lastPtsUs < 0L) 0L else normalized.coerceAtLeast(lastPtsUs + 1L)
            lastPtsUs = adjPts
            info.presentationTimeUs = adjPts

            synchronized(muxerLock) {
              if (muxerStarted) {
                buf.position(info.offset)
                buf.limit(info.offset + info.size)
                try {
                  muxer?.writeSampleData(videoTrackIndex, buf, info)
                } catch (_: Exception) {
                }
              }
            }
          }
        }
        try {
          codec.releaseOutputBuffer(idx, false)
        } catch (_: Exception) {
          break
        }
      }
    }
  }

  private fun encodeAudioLoop(
    codec: MediaCodec,
    appRec: AudioRecord,
    micRec: AudioRecord?,
    bufSize: Int
  ) {
    val chunkBytes = bufSize.coerceAtMost(4096)
    val appBuf = ByteArray(chunkBytes)
    val micBuf = if (micRec != null) ByteArray(chunkBytes) else null
    val info = MediaCodec.BufferInfo()
    var totalSamplesWritten = 0L

    while (running.get()) {
      val appRead = appRec.read(appBuf, 0, chunkBytes)
      val micRead = if (micRec != null && micBuf != null) micRec.read(micBuf, 0, chunkBytes) else 0
      val bytesToEncode = if (appRead > 0) appRead else 0

      if (!paused.get() && bytesToEncode > 0) {
        if (micBuf != null && micRead > 0) {
          val mixLen = minOf(bytesToEncode, micRead) and 0x7FFFFFFE
          var i = 0
          while (i < mixLen) {
            val a = ((appBuf[i + 1].toInt() shl 8) or (appBuf[i].toInt() and 0xFF)).toShort().toInt()
            val m = ((micBuf[i + 1].toInt() shl 8) or (micBuf[i].toInt() and 0xFF)).toShort().toInt()
            val mixed = (a + m).coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
            appBuf[i] = (mixed and 0xFF).toByte()
            appBuf[i + 1] = ((mixed shr 8) and 0xFF).toByte()
            i += 2
          }
        }

        val inIdx = try {
          codec.dequeueInputBuffer(TIMEOUT_US)
        } catch (_: Exception) {
          -1
        }
        if (inIdx >= 0) {
          val inBuf: ByteBuffer? = codec.getInputBuffer(inIdx)
          if (inBuf != null) {
            inBuf.clear()
            inBuf.put(appBuf, 0, bytesToEncode)
            val ptsUs = (totalSamplesWritten * 1_000_000L) / SAMPLE_RATE
            totalSamplesWritten += (bytesToEncode / 2).toLong()
            try {
              codec.queueInputBuffer(inIdx, 0, bytesToEncode, ptsUs, 0)
            } catch (_: Exception) {
            }
          }
        }
      }

      while (true) {
        val outIdx = try {
          codec.dequeueOutputBuffer(info, 0L)
        } catch (_: Exception) {
          -1
        }
        if (outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          synchronized(muxerLock) {
            if (audioTrackIndex < 0) {
              audioTrackIndex = muxer?.addTrack(codec.outputFormat) ?: -1
              tryStartMuxerLocked()
            }
          }
        } else if (outIdx >= 0) {
          val outBuf = codec.getOutputBuffer(outIdx)
          if (outBuf != null && info.size > 0 && (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
            synchronized(muxerLock) {
              if (muxerStarted) {
                outBuf.position(info.offset)
                outBuf.limit(info.offset + info.size)
                try {
                  muxer?.writeSampleData(audioTrackIndex, outBuf, info)
                } catch (_: Exception) {
                }
              }
            }
          }
          try {
            codec.releaseOutputBuffer(outIdx, false)
          } catch (_: Exception) {
            break
          }
        } else {
          break
        }
      }
    }
  }

  fun stop() {
    running.set(false)
    try {
      videoThread?.join(1500L)
    } catch (_: Exception) {
    }
    try {
      audioThread?.join(1500L)
    } catch (_: Exception) {
    }
    videoThread = null
    audioThread = null

    try { appAudioRecord?.stop(); appAudioRecord?.release() } catch (_: Exception) {}
    try { micAudioRecord?.stop(); micAudioRecord?.release() } catch (_: Exception) {}
    appAudioRecord = null
    micAudioRecord = null

    try { virtualDisplay?.release() } catch (_: Exception) {}
    virtualDisplay = null

    try { videoCodec?.stop(); videoCodec?.release() } catch (_: Exception) {}
    try { audioCodec?.stop(); audioCodec?.release() } catch (_: Exception) {}
    videoCodec = null
    audioCodec = null

    try { inputSurface?.release() } catch (_: Exception) {}
    inputSurface = null

    synchronized(muxerLock) {
      if (muxerStarted) {
        try { muxer?.stop() } catch (_: Exception) {}
      }
      try { muxer?.release() } catch (_: Exception) {}
      muxer = null
      muxerStarted = false
    }
  }
}
