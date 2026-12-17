# Architecture and product context

## Repositories

- **Frontend and mobile shells** use Next.js 14, React, TypeScript, Tailwind, Axios, and existing components under `components/ui/`. This is GitHub `VamshiGangadhar/expense-tracker`.
- **Backend** is the separate sibling checkout `../expense-tracker-backend`, GitHub `VamshiGangadhar/expense-tracker-backend`. It uses Express, JWT authentication, Mongoose, and MongoDB. `src/app.js` mounts tracker routes and Vercel serves the same Express entry point.
- App routes call `components/AuthenticatedApp.tsx`, then `components/auth/AuthWrapper.tsx` handles sign-in, navigation, and account settings. The web app and mobile shells share this frontend and the same accounts and backend.
- `lib/api-config.ts` selects `http://localhost:3004` in development and the hosted backend in production. The Android and iOS builds embed a static Next.js export. The native shells do not run a Next.js or Express server on the phone.
- `../expense-tracker-backend/src/middleware/auth.js` checks the signed token and resolves the user. New persistent records must use that authenticated user ID on reads and writes.

## Navigation and settings

- **Money** contains Expenses, EMI, Savings, Lending, and Monthly Sheet.
- **Health** contains Habits, Diet, and Workouts. The Android app also shows Water.
- **To-do** contains an add, edit, check-off, and delete list. The app stores this list by account ID in the current browser or mobile WebView. Separate browsers and devices have separate lists.
- **Settings** contains the Study mode checkbox, Workout tracker toggle, and integration settings.
- The Workout tracker shows only when the account setting `workoutTrackerEnabled` is true. The backend checks that setting for workout routes. Turning it off preserves saved sessions.
- `GET/PUT /api/users/settings` supports partial updates for `studyMode`, `workoutTrackerEnabled`, `heightCm`, and `bodyWeightKg`. Preserve values omitted by older clients.
- Workouts uses the light theme on web and mobile, including on devices with a previously saved dark theme preference.
- Habits supports backdated check-ins and date-sorted history. Study mode shows study-plan completion with progress percentage and the MCQ question. The ordinary reading and skill-practice answers and the gym attendance streak are preserved.

## Expenses

- `lib/expenses.ts` defines the shared category list, including **Trip**. The add and edit forms and the Expenses and Monthly Sheet filters use this list. The expense API stores the category as a string.
- Expenses and Monthly Sheet show skeletons during the expense fetch. The existing empty, error, and retry states appear after the request finishes.

## Android daily reminders

- **Settings → Daily reminders** lets the user set a start time, end time, and repeat interval in minutes for water and walking independently. A range can cross midnight. Android keeps the settings on the device. Existing daily reminder times stay saved and become the start times when the user sets a repeat interval.
- `HealthReminderBridge.java` exposes the settings to the bundled WebView. `HealthReminderSchedule.java` calculates each occurrence from the start of its local daily time range. `HealthReminderReceiver.java` restores alarms after a reboot, clock change, time zone change, or app update. It skips missed occurrences and suppresses delayed notifications after the end time.
- Android notification permission controls delivery. When exact alarm access is available, Android schedules an exact alarm and keeps an inexact fallback. The receiver posts one notification per reminder occurrence.
- The notification's **Done** action clears its occurrence. Each occurrence has its own notification tag, so completing an older alert leaves a newer alert and future alarms in place.
- A water notification for a signed-in account shows the serving it will log. **Done** records that serving once for the account on the local date of the tap. **Health → Water** shows each day's drink count, total, and progress toward a goal the user sets. The default serving is 250 mL and is editable. The log also supports manual entries, corrections, and deletion.
- `WaterIntakeStore.java` keeps water entries in on-device SQLite and stores the serving size and goal per account. The shared Android WebView bridge reads the active account's data. Log entries stay on the device across app restarts and updates.

## Diet

- Start in `components/diet-tracker.tsx` for the review UI and in `../expense-tracker-backend/src/controllers/dietController.js` for image analysis. `src/routes/dietRoutes.js` mounts `/api/diet` and protects analysis, listing, and saving with authentication.
- Take or choose a photo, run analysis, edit detected foods and portions, then approve the meal. The log stores approved entries with calories, protein, carbs, and fat. It does not persist the uploaded photo.
- A readable restaurant or product nutrition panel supplies the four listed values for the same serving. The result appears as one editable row with a **from label** note. A food photo supplies a portion estimate. Keep those cases distinct when testing or describing accuracy.
- The backend uses Groq for photo analysis. Set `GROQ_API_KEY` on the backend. The default model is `qwen/qwen3.8-27b`. `GROQ_DIET_MODEL` can override it with a model that supports image input and JSON mode. The backend validates the result before it returns editable meal items. [Groq vision docs](https://console.groq.com/docs/vision)
- Android’s `MainActivity.java` handles camera and gallery through the native picker and a scoped FileProvider. iOS has the camera usage string for its shared web frontend.

## Workouts

- Main UI is `components/workout-tracker.tsx` with **Plan**, **Log**, and **Progress** views. The current phone UI uses a compact header, uses **—** in blank load fields, and keeps save actions in normal scroll order on phones.
- `components/weekly-workout-plan.tsx` renders the week picker and stats, `components/weekly-workout-day.tsx` renders a day and its exercise cards, and `lib/use-weekly-workout-day.ts` syncs checked sets, reps, load, timed entries, substitutions, and optional cardio.
- `components/workout-measurements.tsx` shows height and body weight together as a short summary. **Edit** opens the fields. Weigh-ins and optional cardio use on-demand dialogs via `components/workout-number-edit.tsx`.
- The canonical plan is `../expense-tracker-backend/src/data/weeklyWorkoutPlan.json`. Monday and Thursday are Back + Triceps + Abs. Tuesday and Friday are Chest + Biceps. Wednesday and Saturday are Legs + Shoulders + Abs. Sunday is Cardio + Recovery. It contains the exact targets, rests, substitutions, and exercise cues.
- Strength days have a 45-minute target. Saturday includes two timed plank sets. Sunday's scheduled treadmill walking is 25–30 minutes, cycling is an alternative, and mobility is 10 minutes. **Add cardio** records extra minutes on any day, separately from the planned sets and Sunday activities.
- `src/routes/workoutRoutes.js` connects the API to `src/controllers/weeklyWorkoutController.js` and `src/controllers/workoutController.js`. `GET /api/workouts/schedule/week?start=YYYY-MM-DD` requires a Monday. `PUT /api/workouts/schedule/:date` saves a day. `GET /api/workouts/records` returns best logged strength sets.
- The MongoDB `Workout` model stores one planned session per user, date, and plan ID. Scheduled writes use revisions to detect conflicts. A per-tab, per-account draft backup survives refresh, and the UI resyncs it with the server. A workout must be finished to enter completed history and personal records. Legacy manual sessions remain supported.
- The Plan records extra sets and timing on the device by account, plan, and date. It submits the original set count to the workout API. The local history joins extra sets and elapsed time to the corresponding synced workout and shows device-only workouts in the log and progress views.
- **Start workout** starts the elapsed clock. **Pause timer** pauses it, and **Finish workout** saves the elapsed time. Individual set check-offs use the plan's rest interval and show the time since the previous individually checked set for that exercise. The group checkbox clears its set timings and skips the rest countdown.
- **Progress → Sets by muscle group** shows weekly planned and logged counts. It uses the split's exercise targets and substitutions, checked sets and device extras, and matching manual exercises. One compound set counts once for each target group. It flags groups with zero planned sets and shows groups with zero logged sets.
- Each exercise card in **Plan** shows the best result from its most recent completed session before the selected day. The lookup uses the actual exercise, including substitutions, and uses the existing paged history and on-device extra sets. Strength results compare load first and reps second. Timed results show the longest set from that session.
- **Swap exercise** on each card opens `components/workout-exercise-swap.tsx`. It lists the planned exercise and its catalog `alternatives`, including bodyweight options, with each option's PR. A swap applies to that date. The backend accepts only the planned exercise's `alternatives`. Add a swap by editing the catalog in `weeklyWorkoutPlan.json`, bundling its images, and using a muscle group known to `lib/workout-muscle-focus.ts`.
- `lib/workout-records.ts` supplies PRs to the Plan cards, swap list, Log form, and Progress. It merges `GET /api/workouts/records?timed=1` with loaded workouts and device extras. Load ranks first, then reps. Timed exercises use the longest set. The earliest date wins a tie. Without `timed=1` the endpoint returns strength records only, for older clients. Exercises where the load is assistance, such as assisted pull-ups, do not fit this ranking.
- The copy icon on an unchecked set copies the reps and load from the set above. **Copy last time** fills unchecked sets from the latest completed session of that exercise. Checked sets stay unchanged.
- Each planned exercise has a bundled thumbnail and a larger preview under `public/workout-images/`. Keep the visible RepDB credit when changing the workout UI or assets. [RepDB source and license](https://huggingface.co/datasets/RepDB/exercise-dataset)
- The exercise preview shows Start, Finish, and a muscle focus panel. `lib/workout-muscle-focus.ts` maps the selected exercise and its catalog muscle group to labeled anatomical illustrations bundled in `public/workout-images/muscles/`. Substitutions use the replacement exercise's mapping. [RepDB muscle illustrations](https://huggingface.co/datasets/RepDB/exercise-dataset/tree/main/images/muscles)
