# CookNote native branding

The cooking-pot mark uses the app's primary blue (`#2563EB`), white and amber. The launch background (`#F8FAFD`) matches the shared UI theme. The mark contains no text so it remains legible at launcher sizes.

## Resources

- `cooknote-mark.svg` is the editable mark. The generator supports absolute `M`, `L`, `Q`, `C` and `Z` path commands with explicit coordinates.
- Android `mipmap-*` contains legacy launcher and round PNGs at 48, 72, 96, 144 and 192 pixels. `mipmap-anydpi-v26` supplies adaptive icons using the vector foreground and a color background.
- Android `values/styles.xml` and the launch drawable provide the pre-Android 12 window background. `values-v31/styles.xml` uses the platform splash screen, its icon and branding image. The system controls its duration and exit animation.
- iOS `AppIcon.appiconset` contains a 1024-pixel opaque icon. `CookNoteLaunch.imageset` and `LaunchScreen.storyboard` provide the launch mark and name. The storyboard and `Info.plist` already belong to the Xcode project.
- Both platforms use a fixed light launch background, matching the current light screen surfaces even when the device is in dark mode. The native launch screen does not select a user or bypass `HydrationGate`; React Native takes over normally.

## Regenerate

On Windows, run the following from the repository root with PowerShell and Windows System.Drawing available:

```powershell
.\branding\generate-assets.ps1
```

This overwrites the generated PNGs and Android mark/splash vectors from the SVG. Review the resulting changes before committing. The script uses the Windows Segoe UI font for Android's wordmark. If changing the brand colors, also update `values/cooknote_brand.xml`, the tile and wordmark colors in the generator, and the iOS storyboard colors. The iOS storyboard supplies its own text label.

Validate with a clean installation or a cold launch on Android 12+ and an older supported Android device, and with Xcode on macOS for iOS. Native resource changes require rebuilding the app. iOS asset compilation and launch behavior cannot be verified on Windows.
