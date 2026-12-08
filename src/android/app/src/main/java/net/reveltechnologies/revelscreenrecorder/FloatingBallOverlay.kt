package net.reveltechnologies.revelscreenrecorder

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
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
  private var container: LinearLayout? = null
  private var menuLayout: LinearLayout? = null
  private var ballView: LinearLayout? = null
  private var timerText: TextView? = null
  private var pauseBubbleText: TextView? = null
  private var layoutParams: WindowManager.LayoutParams? = null
  private var snapAnimator: ValueAnimator? = null
  private var expanded = false
  private var isPaused = false
  private var lastMenuOffsetY = 0

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      context.resources.displayMetrics
    ).toInt()

  fun show() {
    if (container != null) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
      return
    }

    val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    var flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
    if (hideInRecording) {
      flags = flags or WindowManager.LayoutParams.FLAG_SECURE
    }

    val metrics = context.resources.displayMetrics
    val ballSize = dp(52)
    val edgeMargin = dp(10)
    val maxX = (metrics.widthPixels - ballSize - edgeMargin).coerceAtLeast(edgeMargin)

    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      overlayType,
      flags,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = maxX
      y = dp(240)
    }

    val root = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.END
    }

    val menu = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.END
      visibility = View.GONE
      alpha = 0f
      setPadding(0, 0, 0, dp(8))
    }

    val pauseBubble = createBubble(pauseLabel, Color.parseColor("#EAB308")) {
      collapse()
      onPauseOrResume()
    }
    pauseBubbleText = pauseBubble
    menu.addView(pauseBubble, bubbleLayoutParams())

    val stopBubble = createBubble(stopLabel, Color.parseColor("#F87171")) {
      collapse()
      onStop()
    }
    menu.addView(stopBubble, bubbleLayoutParams())

    val appBubble = createBubble(openAppLabel, Color.parseColor("#F2F3F5")) {
      collapse()
      onOpenApp()
    }
    menu.addView(appBubble, bubbleLayoutParams())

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

    var initialX = 0
    var initialY = 0
    var initialTouchX = 0f
    var initialTouchY = 0f
    var moved = false

    ball.setOnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          snapAnimator?.cancel()
          initialX = params.x
          initialY = params.y
          initialTouchX = event.rawX
          initialTouchY = event.rawY
          moved = false
          ball.animate().scaleX(0.92f).scaleY(0.92f).setDuration(90L).start()
          true
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = (event.rawX - initialTouchX).toInt()
          val dy = (event.rawY - initialTouchY).toInt()
          if (abs(dx) > dp(4) || abs(dy) > dp(4)) {
            moved = true
          }
          params.x = (initialX + dx).coerceIn(0, metrics.widthPixels - ballSize)
          params.y = (initialY + dy).coerceIn(dp(24), metrics.heightPixels - ballSize - dp(24))
          try {
            windowManager.updateViewLayout(root, params)
          } catch (_: Exception) {
          }
          true
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          ball.animate().scaleX(1f).scaleY(1f).setDuration(120L).start()
          if (!moved && event.action == MotionEvent.ACTION_UP) {
            toggleMenu()
          } else if (moved) {
            val snapLeft = params.x + ballSize / 2 < metrics.widthPixels / 2
            val targetX = if (snapLeft) edgeMargin else maxX
            val align = if (snapLeft) Gravity.START else Gravity.END
            root.gravity = align
            menu.gravity = align

            snapAnimator?.cancel()
            snapAnimator = ValueAnimator.ofInt(params.x, targetX).apply {
              duration = 220L
              interpolator = DecelerateInterpolator()
              addUpdateListener { anim ->
                params.x = anim.animatedValue as Int
                try {
                  windowManager.updateViewLayout(root, params)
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

    root.addView(menu)
    root.addView(ball, LinearLayout.LayoutParams(ballSize, ballSize))

    container = root
    menuLayout = menu
    ballView = ball
    layoutParams = params

    try {
      windowManager.addView(root, params)
    } catch (_: Exception) {
      container = null
    }
  }

  private fun createBallBackground(paused: Boolean): GradientDrawable {
    return GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#2B2E34"))
      setStroke(dp(2), Color.parseColor(if (paused) "#EAB308" else "#16A34A"))
    }
  }

  private fun createBubble(label: String, textColor: Int, onClick: () -> Unit): TextView {
    return TextView(context).apply {
      text = label
      setTextColor(textColor)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      setPadding(dp(12), dp(8), dp(12), dp(8))
      background = GradientDrawable().apply {
        cornerRadius = dp(18).toFloat()
        setColor(Color.parseColor("#2B2E34"))
        setStroke(dp(1), Color.parseColor("#3F434C"))
      }
      setOnClickListener { onClick() }
    }
  }

  private fun bubbleLayoutParams(): LinearLayout.LayoutParams {
    return LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply {
      bottomMargin = dp(6)
    }
  }

  private fun toggleMenu() {
    if (expanded) collapse() else expand()
  }

  private fun expand() {
    expanded = true
    val menu = menuLayout ?: return
    val root = container ?: return
    val params = layoutParams ?: return
    menu.animate().cancel()
    menu.measure(
      View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED),
      View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
    )
    lastMenuOffsetY = menu.measuredHeight
    params.y = (params.y - lastMenuOffsetY).coerceAtLeast(0)
    menu.visibility = View.VISIBLE
    try {
      windowManager.updateViewLayout(root, params)
    } catch (_: Exception) {
    }
    menu.alpha = 0f
    menu.translationY = dp(10).toFloat()
    menu.scaleX = 0.9f
    menu.scaleY = 0.9f
    menu.animate()
      .alpha(1f)
      .translationY(0f)
      .scaleX(1f)
      .scaleY(1f)
      .setDuration(170L)
      .setInterpolator(DecelerateInterpolator())
      .start()
    ballView?.animate()?.alpha(0.96f)?.setDuration(150L)?.start()
  }

  private fun collapse() {
    expanded = false
    val menu = menuLayout ?: return
    val root = container ?: return
    val params = layoutParams ?: return
    menu.animate().cancel()
    menu.animate()
      .alpha(0f)
      .translationY(dp(10).toFloat())
      .scaleX(0.9f)
      .scaleY(0.9f)
      .setDuration(140L)
      .setInterpolator(DecelerateInterpolator())
      .withEndAction {
        if (!expanded) {
          menu.visibility = View.GONE
          params.y = params.y + lastMenuOffsetY
          lastMenuOffsetY = 0
          try {
            windowManager.updateViewLayout(root, params)
          } catch (_: Exception) {
          }
        }
      }
      .start()
    ballView?.animate()?.alpha(ballAlpha)?.setDuration(150L)?.start()
  }

  fun updateState(elapsedFormatted: String, paused: Boolean) {
    isPaused = paused
    timerText?.text = elapsedFormatted
    pauseBubbleText?.text = if (paused) resumeLabel else pauseLabel
    ballView?.background = createBallBackground(paused)
  }

  fun hide() {
    snapAnimator?.cancel()
    snapAnimator = null
    val view = container ?: return
    container = null
    menuLayout = null
    ballView = null
    timerText = null
    pauseBubbleText = null
    layoutParams = null
    try {
      windowManager.removeView(view)
    } catch (_: Exception) {
    }
  }
}
