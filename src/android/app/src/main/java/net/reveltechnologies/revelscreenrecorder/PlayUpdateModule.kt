package net.reveltechnologies.revelscreenrecorder

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.install.model.UpdateAvailability

class PlayUpdateModule(
  private val reactCtx: ReactApplicationContext
) : ReactContextBaseJavaModule(reactCtx) {

  override fun getName(): String = "PlayUpdate"

  @ReactMethod
  fun checkForUpdate(promise: Promise) {
    try {
      val manager = AppUpdateManagerFactory.create(reactCtx)
      manager.appUpdateInfo
        .addOnSuccessListener { info ->
          val availability = info.updateAvailability()
          val available = availability == UpdateAvailability.UPDATE_AVAILABLE ||
            availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
          val map = Arguments.createMap().apply {
            putBoolean("updateAvailable", available)
            putInt("availableVersionCode", info.availableVersionCode())
          }
          promise.resolve(map)
        }
        .addOnFailureListener {
          val map = Arguments.createMap().apply {
            putBoolean("updateAvailable", false)
          }
          promise.resolve(map)
        }
    } catch (_: Exception) {
      val map = Arguments.createMap().apply {
        putBoolean("updateAvailable", false)
      }
      promise.resolve(map)
    }
  }

  @ReactMethod
  fun openStoreListing(promise: Promise) {
    val packageName = reactCtx.packageName
    try {
      val marketIntent = Intent(
        Intent.ACTION_VIEW,
        Uri.parse("market://details?id=$packageName")
      ).apply {
        setPackage("com.android.vending")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactCtx.startActivity(marketIntent)
    } catch (_: ActivityNotFoundException) {
      openPlayWebUrl(packageName)
    } catch (_: Exception) {
      openPlayWebUrl(packageName)
    }
    promise.resolve(null)
  }

  private fun openPlayWebUrl(packageName: String) {
    try {
      val webIntent = Intent(
        Intent.ACTION_VIEW,
        Uri.parse("https://play.google.com/store/apps/details?id=$packageName")
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactCtx.startActivity(webIntent)
    } catch (_: Exception) {
      // Ignore if no browser or Play Store can handle the intent
    }
  }
}
