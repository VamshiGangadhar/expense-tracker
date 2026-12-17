# Current state

The website, backend, and signed APK were released from the same source on 2026-12-17. The latest signed APK is v0.1.16. The Pixel installation was last verified on 2026-12-09.

| Area | Last verified state |
| --- | --- |
| Pixel 7 | My Tracker **v0.1.11** installed as an update. Android package `com.vamshigangadhar.expensetracker`, version code **12**. Verified with the package manager after installation. Temporary USB debugging was turned off and the Mac's ADB service was stopped. |
| Signed APK | `android/app/build/outputs/apk/exercise-swaps/My Tracker.apk` is **v0.1.16**, version code **17**, built from `ca18235`. Its signing certificate matches v0.1.15. The filename and Android display name are **My Tracker**. The v0.1.15 APK is in `android/app/build/outputs/apk/muscle-progress/`. |
| Hosted backend | Vercel deployed `4339356` on 2026-12-17. The health endpoint returned HTTP 200 and the records endpoint returned its expected sign-in guard. |
| Hosted website | Vercel deployed `ca18235` on 2026-12-17. Production `/todo`, `/workouts`, `/diet`, and `/settings` returned HTTP 200, and a new swap image loaded. The release adds exercise swaps, PRs, set copy, and the light Workouts theme. |
| Local servers | The user asked to stop both. Next.js and Express were stopped, and ports **3000** and **3004** had no listeners afterward. |
| iOS | The shared frontend has an iOS Xcode wrapper. The last inspected project marketing version was **0.1.2**. Physical-device signing and an installation were outside the later Android releases. |

## Exercise swaps, PRs, and set copy verified on 2026-12-17

- Released to the website, backend, and v0.1.16 APK. Every planned exercise has a **Swap exercise** list, and most include a bodyweight option. Plan cards show the PR and flag a new one. Sets can be copied from the set above or from the last session. The catalog has 44 new exercises and 83 new RepDB images.
- Lint, TypeScript, the web production build, and the mobile static export passed. The real backend code on a temporary MongoDB accepted all 173 swaps, rejected an invalid swap, and returned correct strength and timed records. A phone-width browser test passed for swap, PR, copy, finish, reload, timed sets, Progress, and Log.
- Pending: installation on the Pixel, and a signed-in check in production. Older installed APKs list the new swaps without pictures.

## Local follow-up verified on 2026-12-14

- The shared frontend removes the Workout dark-mode setting and uses the light theme. The web production build, mobile static export, and phone-width browser check passed. The browser check covered a dark system preference and a previously saved workout theme.
- The backend uses Groq for Diet analysis in the working tree. Tests with mocked provider responses covered photo estimates, nutrition labels, invalid outputs, and the daily analysis limit. The browser test verified photo review and approval with an isolated API mock.
- The Groq code is deployed. Whether production has a nonempty `GROQ_API_KEY` in the backend Vercel project is unverified. Without it, photo analysis returns "not configured" and manual meals still work. The local backend `.env` has no key. A live Groq analysis is pending.

## v0.1.15 verification

- Built and signed on 2026-12-10 from the local working tree based on `ae5bae7`. Progress shows weekly planned and logged sets by muscle group. Plan exercise cards show the best set or longest timed set from the latest completed session before the selected date.
- Lint, TypeScript, APK packaging, bundled page comparison, and signing certificate comparison passed. Phone-width browser tests with isolated data verified compound counts, no-plan and no-log groups, pending check-offs, device extras, substitutions, prior weeks, older workout pages, and comparison to the most recent session. Existing to-do and workout timer checks passed.
- The verified Pixel installation is v0.1.11.

## v0.1.14 verification

- Built and signed on 2026-12-09 from the local working tree based on `ae5bae7`. **Health → Water** shows drink count, daily volume, goal progress, and entries by date. Water reminder **Done** logs one entry at the serving size displayed in the notification.
- Lint, TypeScript, Android packaging, bundled page comparison, and signing certificate comparison passed. The Android 16 emulator verified the Water screen through the native bridge using isolated accounts. Tests covered notification deduplication, serving size, account switching, manual logging, editing, deletion, past dates, goal progress, and reload. The verified Pixel installation is v0.1.11.

## v0.1.13 verification

- Built on 2026-12-09 from the local working tree based on `ae5bae7`. The update adds the To-do tab and extra sets, rest and check-off intervals, and elapsed time in Workout Plan. The app stores the task list, extra sets, and timing on the device by account.
- Lint, TypeScript, Android packaging, and signing certificate comparison passed. A phone-width browser test of the APK's web export verified task changes, reload and account isolation, individual and bulk set completion, timer pause and resume, extra-only workouts, history, and best sets. It used the existing workout API controllers with isolated data and verified the original set count still saves.
- The APK contains the To-do, Workouts, and Settings pages. The verified Pixel installation is v0.1.11.

## v0.1.12 verification

- Built and signed on 2026-12-09 from the local working tree based on `ae5bae7`. Water and walking notifications have a **Done** action. The Android release removes the Bank Alerts notification listener, bridge, settings, and expense review controls.
- Lint, TypeScript, Android packaging, and the signature comparison passed. The APK manifest, DEX files, and web assets were checked for Bank Alerts code and controls. The mobile browser checks passed for expense creation, editing, filtering, and loading states.
- The Android 16 emulator verified dismissal from both Done actions, protection of newer notifications, and preservation of the next scheduled alarms. The verified Pixel installation is v0.1.11.

## v0.1.11 verification

- Built and signed on 2026-12-09 from the local working tree based on `ae5bae7`. Water and walking reminders repeat at separate user-selected intervals within their daily time ranges. The app preserves legacy start times.
- Lint, TypeScript, the APK build, the signature comparison, and the bundled Settings check passed. The scheduler checks covered repeat timing, end times, overnight windows, daylight saving time, delayed alarms, and legacy daily times.
- The Android 16 emulator delivered two water notifications one minute apart with the app in the background. It also verified legacy settings, time-range validation, an independent walking interval, persistence, and cancellation. The Pixel 7 package manager verified v0.1.11 after the update.

## v0.1.10 verification

- The APK contains the frontend from the local working tree based on `ae5bae7`. The build adds the Trip expense category, loading skeletons on Expenses and Monthly Sheet, and daily Android reminders for water and walking.
- Lint, TypeScript, the Android build, and signing verification passed. A phone-width browser test used the expense controllers with isolated in-memory data to verify Trip creation, editing, filtering and totals, and the skeleton, failure, and retry states. The scheduling check covered same-day and next-day timing, duplicate prevention, and daylight saving time.
- An isolated Android 16 emulator verified persistence after reload, background delivery of both notifications, scheduling for the next day, and independent cancellation. The delivery test granted Android permissions through ADB after the emulator's System UI stalled during the permission test. The emulator and its dedicated ADB service were stopped afterward.
- The Pixel 7 package manager verified v0.1.10 after installation. Reminder delivery was verified on the emulator.

## 2026-12-14 source sync

- Commit `6d294ee` includes the website workout release `27f9379` and the newer Android work. The Next.js production build and mobile static export passed lint and TypeScript checks. A phone-width browser test with mocked accounts passed password sign-in, invalid-password feedback, signup, To-do persistence and account isolation, and browser Settings visibility.
- The v0.1.15 APK contains the To-do, Workouts, Water, and Settings pages. It was built before `6d294ee`. Packaging this source for Android or iOS and installing it on a phone are pending.
- The backend matched GitHub `main` at `37c22bf`. The only untracked path was local Finder metadata.
- GitHub CLI was switched to `VamshiGangadhar` and the account was verified. Both repositories already use that name for commit authorship.

## Recent releases

| Release | Result |
| --- | --- |
| v0.1.4 and Diet | Website and backend deployed. Android APK installed. Photo analysis and review before approval verified. |
| Diet backend `4c23a9f` | Deployed menu screenshot reading. The default model remained GPT-4.1 Mini. |
| v0.1.5 and workout logging | Android update installed. Backend `8a8fe14` deployed. Added Money, Health, and Settings tabs and the Workout tracker toggle. |
| v0.1.6 and measurements | Android update installed. Backend `c320285` deployed. Added set checkboxes, height and body weight, workout weigh-ins, and relative load. |
| v0.1.7 and weekly plan | Android update installed. Backend `f1a36e9` deployed. Verified the split, exercise previews, substitution, autosave and refresh, history, revision conflicts, account isolation, and records with isolated data. |
| v0.1.8 and optional cardio | Android update installed. Backend `37c22bf` deployed. Verified compact editors, theme settings, neutral load placeholders, optional cardio autosave, and compatibility with older clients using isolated data. |
| v0.1.9 and muscle focus | Signed Android update installed on the Pixel 7. Verified single-muscle and multi-muscle previews, substitutions, and cardio in the mobile web export. Uses the existing workout API. |
| Workouts on web `27f9379` | Vercel deployment verified. The site uses the same workout API and account settings as Android. |

The current frontend and backend can be tested together locally using [RUNBOOK.md](RUNBOOK.md).
