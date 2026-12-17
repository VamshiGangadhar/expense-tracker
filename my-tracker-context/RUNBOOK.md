# Development and release runbook

## Local services

Start each service from its own repo in a separate terminal when the task calls for local testing.

Frontend, from this repo:

```sh
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Backend, from the sibling repo:

```sh
cd ../expense-tracker-backend
export PATH="$HOME/.nvm/versions/node/v24.22.1/bin:$PATH"
npm start
```

The Node v24 path was verified on this Mac. Use the installed Node 24 release if its patch or path changes. Node 26 previously failed while loading the backend JWT dependency chain. The backend defaults to port 3004. It reads the existing ignored `.env` through dotenv and uses the configured Mongo database. Keep the backend key and database credentials in the environment.

Set `GROQ_API_KEY` in the backend `.env` for local Diet photo analysis. For a hosted release, set the same variable in the backend Vercel project before deploying. Groq's Data Controls page manages retention for photo analysis. [Groq Data Controls documentation](https://console.groq.com/docs/your-data)

Open `http://127.0.0.1:3000` for local testing. A request to `http://localhost:3004/api/test` checks backend reachability. Use isolated test accounts or an isolated API store for flows that create or edit records. The local configuration can point at a shared database.

Stop the specific Next.js and nodemon terminal processes with Ctrl+C when requested. Verify they released the ports:

```sh
lsof -nP -iTCP:3000 -iTCP:3004 -sTCP:LISTEN
```

An empty listing means neither port is listening.

## Verification

- Run `npm run lint` and `./node_modules/.bin/tsc --noEmit --incremental false` in the frontend. Check edited backend files with `node --check`.
- Some existing files use CRLF. Use `git -c core.whitespace=cr-at-eol diff --check` in each repo when those files change.
- Verify user flows at a phone-sized viewport. Check authentication, settings visibility, empty and error states, persistence across refresh, and established behavior affected by the change.
- For workouts, test one checked set, a substitution, a refresh during autosave, a finished session in history, timed exercises, and the personal record when those paths change. Check old-client writes when changing a shared payload.
- For Diet, test a meal photo and a readable nutrition screenshot when changing analysis. Keep provider tests small and use approved test inputs. An authenticated route's expected HTTP 401 without a token confirms its sign-in guard. It takes a signed-in workflow test to verify a save or analysis.
- Local headless Chrome smoke scripts from the last session were in `/private/tmp/my-tracker-compact-plan/` and `/private/tmp/my-tracker-weekly-plan/`. Those are scratch files and may disappear. The test data was isolated from the user's records.

## Android build

Use JDK 17, Android SDK Platform 36, and Build Tools 36.0.0. See the repo [README](../README.md) for the normal build commands. On this Mac, the Android SDK was at `/Volumes/HVG - 512/expense-tracker-android/sdk`. The cached JDK was at `/private/tmp/expense-tracker-android-tools/zulu17.70.201-ca-jdk17.0.21.1-macosx_aarch64/Contents/Home`.

If the temporary JDK is incomplete, extract `/Volumes/HVG - 512/expense-tracker-android/downloads/jdk.tar.gz` to a new directory under `/private/tmp`. Point `JAVA_HOME` to the extracted `Contents/Home` and check `$JAVA_HOME/bin/java -version`.

Set `JAVA_HOME` and `ANDROID_HOME` for installed tools. Set `ANDROID_USER_HOME` to the absolute path of this repo's `android/.signing` before building an update. Keep the existing debug keystore in that directory. Increment `versionCode` and set `versionName` in `android/app/build.gradle` for a new phone release.

```sh
export ANDROID_USER_HOME="$PWD/android/.signing"
npm run build:android
```

The standard output is `android/app/build/outputs/apk/debug/My Tracker.apk`. Previously verified release copies are in feature folders under `android/app/build/outputs/apk/`. The APK, the keystore, and build artifacts are local and ignored by Git.

A mobile build exports the shared frontend into `out/` and uses the hosted API. If a development server is serving `.next`, build from a scratch copy of the relevant working tree under `/private/tmp` or stop the dev server first. The scratch copy needs `app/`, `components/`, `lib/`, `public/`, `android/`, the project config and package files, access to installed dependencies, and the original keystore path in `ANDROID_USER_HOME`. Include the actual local source required by the release when parts of it are still uncommitted. With the previously warmed Gradle cache, `npm run build:android -- --offline --no-daemon` has worked.

Inspect a finished APK before handoff or install. Use `apksigner verify --print-certs` to confirm the signature and compare its certificate digest to the last installed build. Use `aapt dump badging` to confirm the application ID, version, and **My Tracker** label. For a mobile route or asset change, check that the exported page and assets are inside the APK.

## Pixel installation

1. Use this workflow when the user requests a phone update. The Pixel 7 connects over USB. If the Mac sees the cable connection and ADB has no device, ask the user to unlock the phone, turn on **USB debugging** in **Settings → System → Developer options**, and tap **Allow** if prompted.
2. On this Mac, the existing ADB service for the physical Pixel has used port **5038**. Check `adb -P 5038 devices -l` and validate the model with `adb -P 5038 -d shell getprop ro.product.model`. A second default service on 5037 once reported no devices because the 5038 process already held the USB interface. Check `ioreg -l -r -n 'ADB Interface' -w0` if ownership is unclear. A missing ADB interface means device-side debugging or USB authorization still needs attention.
3. On the authorized connection, run `adb -P 5038 -d install -r "/absolute/path/to/My Tracker.apk"`. The replacement keeps the app's data and requires a matching package and signing key. Preserve that update path if a build fails.
4. Verify the installation with `adb -P 5038 -d shell dumpsys package com.vamshigangadhar.expensetracker` and inspect `versionName`. For temporary debugging as agreed with this user, turn it back off after verification with `adb -P 5038 -d shell settings put global adb_enabled 0` and verify the Pixel's ADB interface disappears.
5. Report the installed version and any backend dependency the requested feature still needs. Keep device serial numbers out of handoff notes.

Use the Android SDK's full `platform-tools/adb` path when `adb` is absent from the shell path. This workflow uses a signed update and the phone's normal authorization prompts.

## Git and Vercel

- Check both repositories and use the `VamshiGangadhar` commit author and GitHub account for authorized pushes. `git var GIT_AUTHOR_IDENT` shows the effective author. `gh api user --jq .login` verifies the authenticated GitHub account.
- Stage the files for the authorized release. If unrelated changes share a file, verify and stage only the relevant hunks.
- Pushing to the connected `main` branch starts Vercel for that repo. Deploy a backward-compatible API before relying on it from a new client. Check the exact commit's status with `gh api repos/VamshiGangadhar/REPO/commits/SHA/status --jq .state` and confirm the production URL responds.
- Keep hosted backend, hosted website, local code, signed APK, and physical installation separate in release reports. A successful Android build or install does not publish the website. Update [STATUS.md](STATUS.md) with the actual results.

Hosted links for verification are the [My Tracker website](https://expense-tracker-orpin-delta-27.vercel.app) and the [backend health endpoint](https://expense-tracker-backend-delta-seven.vercel.app/api/test).

## iOS

The shared frontend exports with `npm run build:ios:assets`. The Xcode wrapper lives at `ios/MyTracker.xcodeproj` and the repo `npm run build:ios` builds the simulator target. Installation on an iPhone requires Xcode device signing or another authorized distribution path. Use the repo [README](../README.md) for the available iOS commands.
