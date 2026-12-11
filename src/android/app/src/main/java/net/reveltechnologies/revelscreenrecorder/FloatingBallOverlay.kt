package net.reveltechnologies.revelscreenrecorder

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs

class FloatingBallOverlay(
  private val context: Context,
  private val hideInRecording: Boolean,
  private val ballAlpha: Float,
  private val pauseLabel: String,
  private val resumeLabel: String,
  private val stopLabel: String,
  private val openAppLabel: String,
  private val onPauseOrResume: () -> Unit,
  private val onStop: () -> Unit,
  private val onOpenApp: () -> Unit
) {
  private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private var ballView: LinearLayout? = null
  private var ballParams: WindowManager.LayoutParams? = null
  private var menuView: LinearLayout? = null
  private var menuParams: WindowManager.LayoutParams? = null
  private var menuAttached = false
  private var timerText: TextView? = null
  private var pauseIconView: BubbleIconView? = null
  private var snapAnimator: ValueAnimator? = null
  private var expanded = false
  private var isPaused = false

  private enum class IconKind { PAUSE, RESUME, STOP, HOME }

  private inner class BubbleIconView(
    ctx: Context,
    var kind: IconKind,
    var iconColor: Int
  ) : View(ctx) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val path = Path()
    private val rect = RectF()

    override fun onDraw(canvas: Canvas) {
      super.onDraw(canvas)
      val w = width.toFloat()
      val h = height.toFloat()
      val cx = w / 2f
      val cy = h / 2f

      paint.color = iconColor
      when (kind) {
        IconKind.PAUSE -> {
          paint.style = Paint.Style.FILL
          val barW = w * 0.13f
          val barH = h * 0.38f
          val gap = w * 0.10f
          val r = barW * 0.35f
          rect.set(cx - gap / 2f - barW, cy - barH / 2f, cx - gap / 2f, cy + barH / 2f)
          canvas.drawRoundRect(rect, r, r, paint)
          rect.set(cx + gap / 2f, cy - barH / 2f, cx + gap / 2f + barW, cy + barH / 2f)
          canvas.drawRoundRect(rect, r, r, paint)
        }
        IconKind.RESUME -> {
          paint.style = Paint.Style.FILL
          val s = w * 0.21f
          path.reset()
          path.moveTo(cx - s * 0.65f, cy - s)
          path.lineTo(cx + s * 1.05f, cy)
          path.lineTo(cx - s * 0.65f, cy + s)
          path.close()
          canvas.drawPath(path, paint)
        }
        IconKind.STOP -> {
          paint.style = Paint.Style.FILL
          val s = w * 0.34f
          val r = s * 0.2f
          rect.set(cx - s / 2f, cy - s / 2f, cx + s / 2f, cy + s / 2f)
          canvas.drawRoundRect(rect, r, r, paint)
        }
        IconKind.HOME -> {
          paint.style = Paint.Style.STROKE
          paint.strokeWidth = dp(2).toFloat()
          paint.strokeCap = Paint.Cap.ROUND
          paint.strokeJoin = Paint.Join.ROUND
          val halfW = w * 0.22f
          val roofY = cy - h * 0.04f
          val topY = cy - h * 0.21f
          val botY = cy + h * 0.20f
          path.reset()
          path.moveTo(cx - halfW, roofY)
          path.lineTo(cx, topY)
          path.lineTo(cx + halfW, roofY)
          canvas.drawPath(path, paint)
          path.reset()
          path.moveTo(cx - halfW * 0.78f, roofY)
          path.lineTo(cx - halfW * 0.78f, botY)
          path.lineTo(cx + halfW * 0.78f, botY)
          path.lineTo(cx + halfW * 0.78f, roofY)
          canvas.drawPath(path, paint)
        }
      }
    }
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      context.resources.displayMetrics
    ).toInt()

  private fun overlayWindowType(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

  fun show() {
    if (ballView != null) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
      return
    }

    val overlayType = overlayWindowType()
    val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN

    val metrics = context.resources.displayMetrics
    val ballSize = dp(52)
    val subSize = dp(40)
    val edgeMargin = dp(10)
    val maxX = (metrics.widthPixels - ballSize - edgeMargin).coerceAtLeast(edgeMargin)

    val bParams = WindowManager.LayoutParams(
      ballSize,
      ballSize,
      overlayType,
      flags,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = maxX
      y = dp(240)
    }

    val ball = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      background = createBallBackground(paused = false)
      alpha = ballAlpha
    }

    val dot = View(context).apply {
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.parseColor("#4ADE80"))
      }
    }
    ball.addView(dot, LinearLayout.LayoutParams(dp(12), dp(12)).apply {
      bottomMargin = dp(2)
    })

    val timer = TextView(context).apply {
      text = "00:00"
      setTextColor(Color.parseColor("#F2F3F5"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
      gravity = Gravity.CENTER
    }
    timerText = timer
    ball.addView(timer)

    // Separate overlay window for the sub-buttons so the main ball NEVER moves or re-layouts on click
    val menu = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      alpha = 0f
    }

    val pauseBubble = createCircleBubble(
      kind = IconKind.PAUSE,
      iconColor = Color.parseColor("#EAB308"),
      borderColor = Color.parseColor("#3F434C"),
      contentDesc = pauseLabel
    ) {
      collapse()
      onPauseOrResume()
    }
    pauseIconView = pauseBubble
    menu.addView(pauseBubble, subBubbleLayoutParams(subSize))

    val stopBubble = createCircleBubble(
      kind = IconKind.STOP,
      iconColor = Color.parseColor("#F87171"),
      borderColor = Color.parseColor("#7F3939"),
      contentDesc = stopLabel
    ) {
      collapse()
      onStop()
    }
    menu.addView(stopBubble, subBubbleLayoutParams(subSize))

    val appBubble = createCircleBubble(
      kind = IconKind.HOME,
      iconColor = Color.parseColor("#F2F3F5"),
      borderColor = Color.parseColor("#3F434C"),
      contentDesc = openAppLabel
    ) {
      collapse()
      onOpenApp()
    }
    menu.addView(appBubble, subBubbleLayoutParams(subSize))

    val mParams = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      overlayType,
      flags,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
    }

    var initialX = 0
    var initialY = 0
    var initialTouchX = 0f
    var initialTouchY = 0f
    var moved = false

    ball.setOnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          snapAnimator?.cancel()
          initialX = bParams.x
          initialY = bParams.y
          initialTouchX = event.rawX
          initialTouchY = event.rawY
          moved = false
          true
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = (event.rawX - initialTouchX).toInt()
          val dy = (event.rawY - initialTouchY).toInt()
          if (abs(dx) > dp(6) || abs(dy) > dp(6)) {
            if (!moved && expanded) {
              collapseImmediate()
            }
            moved = true
          }
          if (moved) {
            bParams.x = (initialX + dx).coerceIn(0, metrics.widthPixels - ballSize)
            bParams.y = (initialY + dy).coerceIn(dp(24), metrics.heightPixels - ballSize - dp(24))
            try {
              windowManager.updateViewLayout(ball, bParams)
            } catch (_: Exception) {
            }
          }
          true
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          if (!moved && event.action == MotionEvent.ACTION_UP) {
            toggleMenu()
          } else if (moved) {
            val snapLeft = bParams.x + ballSize / 2 < metrics.widthPixels / 2
            val targetX = if (snapLeft) edgeMargin else maxX

            snapAnimator?.cancel()
            snapAnimator = ValueAnimator.ofInt(bParams.x, targetX).apply {
              duration = 200L
              interpolator = DecelerateInterpolator()
              addUpdateListener { anim ->
                bParams.x = anim.animatedValue as Int
                try {
                  windowManager.updateViewLayout(ball, bParams)
                } catch (_: Exception) {
                }
              }
              start()
            }
          }
          true
        }
        else -> false
      }
    }

    ballView = ball
    ballParams = bParams
    menuView = menu
    menuParams = mParams

    try {
      windowManager.addView(ball, bParams)
    } catch (_: Exception) {
      ballView = null
    }
  }

  private fun createBallBackground(paused: Boolean): GradientDrawable {
    return GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#2B2E34"))
      setStroke(dp(2), Color.parseColor(if (paused) "#EAB308" else "#16A34A"))
    }
  }

  private fun createCircleBubble(
    kind: IconKind,
    iconColor: Int,
    borderColor: Int,
    contentDesc: String,
    onClick: () -> Unit
  ): BubbleIconView {
    return BubbleIconView(context, kind, iconColor).apply {
      contentDescription = contentDesc
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.parseColor("#2B2E34"))
        setStroke(dp(1), borderColor)
      }
      setOnClickListener { onClick() }
    }
  }

  private fun subBubbleLayoutParams(size: Int): LinearLayout.LayoutParams {
    return LinearLayout.LayoutParams(size, size).apply {
      bottomMargin = dp(8)
    }
  }

  private fun toggleMenu() {
    if (expanded) collapse() else expand()
  }

  private fun expand() {
    expanded = true
    val menu = menuView ?: return
    val mParams = menuParams ?: return
    val bParams = ballParams ?: return
    val ballSize = dp(52)
    val subSize = dp(40)

    menu.animate().cancel()
    menu.measure(
      View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED),
      View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
    )
    val menuH = menu.measuredHeight
    mParams.x = bParams.x + (ballSize - subSize) / 2
    mParams.y = (bParams.y - menuH).coerceAtLeast(dp(16))

    if (!menuAttached) {
      menu.alpha = 0f
      try {
        windowManager.addView(menu, mParams)
        menuAttached = true
      } catch (_: Exception) {
        return
      }
    } else {
      try {
        windowManager.updateViewLayout(menu, mParams)
      } catch (_: Exception) {
      }
    }

    menu.animate()
      .alpha(1f)
      .setDuration(120L)
      .setInterpolator(DecelerateInterpolator())
      .start()
    ballView?.animate()?.alpha(0.96f)?.setDuration(120L)?.start()
  }

  private fun collapse() {
    expanded = false
    val menu = menuView ?: return
    menu.animate().cancel()
    if (!menuAttached) return
    menu.animate()
      .alpha(0f)
      .setDuration(100L)
      .setInterpolator(DecelerateInterpolator())
      .withEndAction {
        if (!expanded && menuAttached) {
          try {
            windowManager.removeView(menu)
          } catch (_: Exception) {
          }
          menuAttached = false
        }
      }
      .start()
    ballView?.animate()?.alpha(ballAlpha)?.setDuration(120L)?.start()
  }

  private fun collapseImmediate() {
    expanded = false
    val menu = menuView ?: return
    menu.animate().cancel()
    if (menuAttached) {
      try {
        windowManager.removeView(menu)
      } catch (_: Exception) {
      }
      menuAttached = false
    }
    ballView?.alpha = ballAlpha
  }

  fun updateState(elapsedFormatted: String, paused: Boolean) {
    isPaused = paused
    timerText?.text = elapsedFormatted
    pauseIconView?.apply {
      kind = if (paused) IconKind.RESUME else IconKind.PAUSE
      iconColor = Color.parseColor(if (paused) "#4ADE80" else "#EAB308")
      contentDescription = if (paused) resumeLabel else pauseLabel
      invalidate()
    }
    ballView?.background = createBallBackground(paused)
  }

  fun hide() {
    snapAnimator?.cancel()
    snapAnimator = null
    collapseImmediate()
    val ball = ballView
    ballView = null
    ballParams = null
    menuView = null
    menuParams = null
    timerText = null
    pauseIconView = null
    if (ball != null) {
      try {
        windowManager.removeView(ball)
      } catch (_: Exception) {
      }
    }
  }
}
