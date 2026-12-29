import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import UIKit

class SceneDelegate: RCTDefaultReactNativeFactoryDelegate, UIWindowSceneDelegate {
  var window: UIWindow?
  var reactNativeFactory: RCTReactNativeFactory?
  private var splashOverlay: UIView?
  private static var splashReady = false

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    NotificationCenter.default.removeObserver(self, name: .init("CookNoteSplashReady"), object: nil)
    NotificationCenter.default.addObserver(
      self, selector: #selector(dismissSplash(_:)), name: .init("CookNoteSplashReady"), object: nil
    )

    dependencyProvider = RCTAppDependencyProvider()
    reactNativeFactory = RCTReactNativeFactory(delegate: self)
    window = UIWindow(windowScene: windowScene)
    
    #if DEBUG
    let devMenuConfiguration = RCTDevMenuConfiguration(
      devMenuEnabled: true,
      shakeGestureEnabled: true,
      keyboardShortcutsEnabled: true
    )
    reactNativeFactory?.devMenuConfiguration = devMenuConfiguration
    #endif
    
    reactNativeFactory?.startReactNative(
      withModuleName: "CookNote",
      in: window,
      connectionOptions: connectionOptions
    )

    if !Self.splashReady, let window = window {
      let overlay = makeSplashOverlay(frame: window.bounds)
      splashOverlay = overlay
      window.addSubview(overlay)
    }
  }

  private func makeSplashOverlay(frame: CGRect) -> UIView {
    let overlay = UIView(frame: frame)
    overlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    overlay.backgroundColor = UIColor(red: 0.9725, green: 0.9804, blue: 0.9922, alpha: 1)
    overlay.accessibilityViewIsModal = true

    let mark = UIImageView(image: UIImage(named: "CookNoteLaunch"))
    mark.contentMode = .scaleAspectFit
    mark.translatesAutoresizingMaskIntoConstraints = false
    let title = UILabel()
    title.text = "CookNote"
    title.font = .boldSystemFont(ofSize: 28)
    title.textColor = UIColor(red: 0.0784, green: 0.1098, blue: 0.1882, alpha: 1)
    title.textAlignment = .center
    title.translatesAutoresizingMaskIntoConstraints = false
    overlay.addSubview(mark)
    overlay.addSubview(title)
    NSLayoutConstraint.activate([
      mark.centerXAnchor.constraint(equalTo: overlay.centerXAnchor),
      mark.centerYAnchor.constraint(equalTo: overlay.centerYAnchor, constant: -48),
      mark.widthAnchor.constraint(equalToConstant: 96),
      mark.heightAnchor.constraint(equalToConstant: 96),
      title.topAnchor.constraint(equalTo: mark.bottomAnchor, constant: 12),
      title.centerXAnchor.constraint(equalTo: overlay.centerXAnchor),
    ])
    return overlay
  }

  @objc private func dismissSplash(_ notification: Notification) {
    Self.splashReady = true
    window?.rootViewController?.view.layoutIfNeeded()
    splashOverlay?.removeFromSuperview()
    splashOverlay = nil
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    RCTLinkingManager.scene(scene, openURLContexts: URLContexts)
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    RCTLinkingManager.scene(scene, continue: userActivity)
  }

  override func bundleURL() -> URL? {
    #if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
    #else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
    #endif
  }
}
