package com.cooknote

import android.os.Bundle
import android.view.ViewTreeObserver
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

class MainActivity : ReactActivity() {
  private var splashListener: ViewTreeObserver.OnPreDrawListener? = null


  override fun onCreate(savedInstanceState: Bundle?) {
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    super.onCreate(savedInstanceState)
    if (!CookNoteSplashState.ready) {
      val listener = ViewTreeObserver.OnPreDrawListener {
        if (CookNoteSplashState.ready) {
          releaseSplash()
          true
        } else {
          false
        }
      }
      splashListener = listener
      window.decorView.viewTreeObserver.addOnPreDrawListener(listener)
    }
  }

  fun releaseSplash() {
    val listener = splashListener ?: return
    val observer = window.decorView.viewTreeObserver
    if (observer.isAlive) observer.removeOnPreDrawListener(listener)
    splashListener = null
    window.decorView.invalidate()
  }

  override fun onDestroy() {
    releaseSplash()
    super.onDestroy()
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "CookNote"

  /**
   * Returns the instance of the [ReactActivityDelegate].
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName)
}
