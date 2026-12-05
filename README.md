## expense-tracker

## Android APK

The Android app bundles the Next.js frontend and uses the same production API and accounts as the website. Internet access is required for sign-in and tracker data. Gmail authorization opens in the phone's browser. Return to the app after Google confirms the connection.

Install JDK 17 and Android SDK Platform 36 with Build Tools 36.0.0. Set `JAVA_HOME` and `ANDROID_HOME`, then run the build from the repository root on macOS or Linux.

```sh
npm ci
npm run build:android
```

On Windows, run `npm ci`, then `android\gradlew.bat -p android assembleDebug` from the repository root.

The build writes `android/app/build/outputs/apk/debug/My Tracker.apk`. This debug APK is signed for direct installation and runs on Android 8.0 or later. Copy it to your phone and open it, or connect your phone with USB debugging and run `adb install -r "android/app/build/outputs/apk/debug/My Tracker.apk"`.

To build an update for the APK generated in this checkout, keep `android/.signing/debug.keystore` and set `ANDROID_USER_HOME` to the full path of `android/.signing` before you build.

## iOS app

My Tracker for iPhone and iPad uses the same accounts and production API as the website. It requires iOS 16 or later. Internet access is required for sign-in and tracker data. Gmail authorization opens in the device's browser.

With Xcode and the iOS Simulator installed, run these commands from the repository root.

```sh
npm ci
npm run build:ios
```

The simulator build is at `ios/build/Build/Products/Debug-iphonesimulator/My Tracker.app`.

To run on a physical device, run `npm run build:ios:assets` to refresh the bundled website, then open `ios/MyTracker.xcodeproj` in Xcode. Select your team under Signing & Capabilities, connect your iPhone or iPad, select it as the run destination, and click Run. [Apple's instructions for running on a device](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)
