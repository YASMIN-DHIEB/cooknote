# CookNote

CookNote is a React Native CLI application for browsing recipes, maintaining personal recipes, building a shopping list and keeping a cooking journal. Accounts and application data are stored locally on the device. The app does not require a backend.

## Features

- Register and sign in with a local account. Passwords are stored as salted hashes.
- Discover a daily recipe, reroll the recommendation, browse categories, and search by title or ingredient with difficulty and duration filters.
- View recipe details, scale displayed ingredient quantities for 1–8 people, favorite recipes, and add ingredients to the shopping list.
- Create, edit and delete personal recipes with dynamic ingredient and step fields. Take a photo with the camera or choose one from the gallery.
- Manage shopping items grouped by recipe, including checking items, removing checked items and clearing the list.
- Create, view, edit and delete journal entries with a recipe, date, rating, notes and an optional photo. Scan a local recipe QR code to preselect a recipe.
- View profile information and statistics, switch between light and dark themes, toggle simulated repository errors, and log out.

## Technology and architecture

The project uses React Native 0.89.1, TypeScript, React Navigation, Zustand, MMKV and VisionCamera. React Native Image Picker handles gallery selection, and React Native File Access handles local photo files.

The application is organized around screens, reusable components and hooks, Zustand stores, and a repository and storage layer.

The main data flow is **screens → components/hooks → Zustand stores → repository or MMKV storage**. Components also receive data and actions through props, and the stores use the persistence adapter for local writes and restoration.

- [Screens](src/screens) present the workflows. [Components](src/components) follow the atoms, molecules, organisms and templates structure.
- [Hooks](src/hooks) connect screens to the visible catalogue and shared behavior.
- [Stores](src/store) manage authentication, recipes, favorites, shopping and journal data. The [MMKV adapter](src/store/storage.ts) supplies Zustand persistence.
- [Recipe repository](src/repositories/recipeRepository.ts) is the only production import of the [bundled catalogue](assets/data/recipes.json). It validates the JSON and exposes asynchronous operations with simulated delays and optional failures.
- [Types](src/types), [utilities](src/utils) and [theme](src/theme) contain domain models, validation, QR parsing, quantity scaling and design tokens. The theme uses React Context and the existing MMKV adapter.
- [Navigation](src/navigation) contains typed auth stacks, private tabs and nested stacks. Profile is a tab and the journal QR scanner is a modal.

Recipes, favorites, shopping items and journal entries are indexed by the current user ID. The [image service](src/services/recipeImageService.ts) copies photos into the app's private Documents directory under `recipe-images/`. Recipe and journal metadata store relative paths rather than image bytes or temporary camera URIs.

[HydrationGate](src/navigation/HydrationGate.tsx) waits for persisted stores and legacy favorites migration before rendering session-dependent navigation. A restored session opens the private flow; logout returns to authentication. The native splash handoff signals readiness after the gate reaches a renderable state, including its recovery screen.

## Prerequisites

- Node.js 22.11.0 or newer and npm, as specified in [package.json](package.json).
- Android Studio with the Android SDK, an emulator or a connected device, and JDK 17. The React Native Gradle plugin uses the Java 17 toolchain. The project configures compile/target SDK 37, minimum SDK 24 and NDK 28.2.13676358 in [android/build.gradle](android/build.gradle).
- For iOS, macOS with Xcode, Ruby and Bundler/CocoaPods.

See the [React Native environment setup guide](https://reactnative.dev/docs/set-up-your-environment) for platform setup.

## Installation and running

From the project root, install the locked JavaScript dependencies. The postinstall script applies the project patches.

```sh
npm ci
```

### Android

Configure the Android SDK and JDK, then start an emulator or connect a device with USB debugging enabled. Start Metro in one terminal

```sh
npm start
```

In another terminal

```sh
npm run android
```

For a USB device that needs Metro port forwarding, run `adb reverse tcp:8081 tcp:8081`.

### iOS

On macOS, install the Ruby gems and CocoaPods dependencies from the project root

```sh
bundle install
cd ios
bundle exec pod install
cd ..
```

Then start Metro and run the iOS app in another terminal

```sh
npm start
```

```sh
npm run ios
```

Run pod install again after native dependency changes. Open the generated CookNote workspace in Xcode when building from Xcode.

## Native features

- Android declares camera permission in [AndroidManifest.xml](android/app/src/main/AndroidManifest.xml). iOS provides a French camera usage description in [Info.plist](ios/CookNote/Info.plist). Camera permission recovery offers a link to system settings.
- The installed image picker documentation lists `NSPhotoLibraryUsageDescription` for iOS photo selection. The current Info.plist does not contain that key; review the picker’s iOS requirements during native validation.
- Gallery selection uses the system image picker. Captured and selected photos are copied into private app storage before their relative paths are saved. The image component resolves those paths and shows a placeholder when unavailable.
- Android QR scanning uses the VisionCamera barcode-scanner package. iOS uses VisionCamera's native object output; the separate scanner is excluded from iOS autolinking in [react-native.config.js](react-native.config.js). The parser accepts `cooknote://recipe/{id}` and the older `cooknote:recipe:<id>` format, and navigation checks recipe visibility.
- Custom icons and splash resources are included in the native projects. Android holds the splash with a pre-draw listener; iOS uses a matching overlay above the React Native root. The readiness bridge connects these to the hydration gate.

## Validation

```sh
npx tsc --noEmit
npm test -- --runInBand
npm run lint
```

The TypeScript check passed in the latest verification. Jest passed 35 suites and 156 tests, covering stores, persistence and migration, navigation, discovery, scaling, photo services, QR parsing and mocked camera and splash behavior. Native builds and device checks are separate from these tests.

The latest lint run reports three errors and 27 warnings, including unused imports and an effect cleanup error in the recipe form. Lint is available as a development check and currently needs cleanup.

## Screenshots

Genuine application screenshots will be added after Android testing. No screenshots are included yet.

## Team responsibilities

- **Yasmin** — recipe catalogue, repository, recipe CRUD, discovery, favorites, and recipe photo/camera flow.
- **Roua** — authentication, shopping, journal, profile and QR features.
- **Shared** — navigation, architecture, design and integration.

## Known limitations and submission

The source includes Android and iOS native integrations. Android and iOS cold-start splash handoff, permissions and scanner behavior should be verified on native builds and devices. iOS CocoaPods installation and native execution require macOS and Xcode.

An Android APK or a three-minute demo video is required for submission. Neither artifact is linked here. Add the verified deliverable and genuine screenshots when available.
