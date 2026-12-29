package com.cooknote

import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.BaseReactPackage
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

internal object CookNoteSplashState {
  @Volatile var ready = false
}

@ReactModule(name = "CookNoteSplash")
class CookNoteSplashModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
  override fun getName() = "CookNoteSplash"

  @ReactMethod
  fun markReady() {
    UiThreadUtil.runOnUiThread {
      CookNoteSplashState.ready = true
      (context.currentActivity as? MainActivity)?.releaseSplash()
    }
  }
}

class CookNoteSplashPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      if (name == "CookNoteSplash") CookNoteSplashModule(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf("CookNoteSplash" to ReactModuleInfo(
      "CookNoteSplash", CookNoteSplashModule::class.java.name,
      false, false, false, false,
    ))
  }
}
