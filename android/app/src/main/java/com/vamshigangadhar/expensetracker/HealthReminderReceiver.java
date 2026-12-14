package com.vamshigangadhar.expensetracker;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.SQLException;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;

public final class HealthReminderReceiver extends BroadcastReceiver {
    static final String CHANNEL_ID = "health-reminders";
    private static final String ACTION_REMIND = "com.vamshigangadhar.expensetracker.HEALTH_REMINDER";
    private static final String ACTION_DONE = "com.vamshigangadhar.expensetracker.HEALTH_REMINDER_DONE";
    private static final String EXTRA_REMINDER = "reminder";
    private static final String EXTRA_TRIGGER_AT = "triggerAt";
    private static final String EXTRA_WATER_ACCOUNT = "waterAccount";
    private static final String EXTRA_WATER_ML = "waterMl";

    enum Reminder {
        WATER("water", 1, "Drink water", "Time to drink a glass of water."),
        WALKING("walking", 2, "Go for a walk", "Time to go for a walk.");

        final String key;
        final int id;
        final String title;
        final String message;

        Reminder(String key, int id, String title, String message) {
            this.key = key;
            this.id = id;
            this.title = title;
            this.message = message;
        }
    }

    static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("health-reminders", Context.MODE_PRIVATE);
    }

    static HealthReminderSchedule readSchedule(SharedPreferences settings, Reminder reminder) {
        return new HealthReminderSchedule(settings.getString(reminder.key, ""),
                settings.getString(reminder.key + ".end", ""), settings.getInt(reminder.key + ".intervalMinutes", 0));
    }

    static void save(Context context, HealthReminderSchedule water, HealthReminderSchedule walking) {
        SharedPreferences settings = preferences(context);
        SharedPreferences.Editor editor = settings.edit();
        boolean waterChanged = saveSchedule(settings, editor, Reminder.WATER, water);
        boolean walkingChanged = saveSchedule(settings, editor, Reminder.WALKING, walking);
        editor.apply();
        if (waterChanged) scheduleNext(context, Reminder.WATER);
        if (walkingChanged) scheduleNext(context, Reminder.WALKING);
    }

    private static boolean saveSchedule(SharedPreferences settings, SharedPreferences.Editor editor,
                                        Reminder reminder, HealthReminderSchedule schedule) {
        if (readSchedule(settings, reminder).equals(schedule)) return false;
        editor.putString(reminder.key, schedule.start())
                .putString(reminder.key + ".end", schedule.end())
                .putInt(reminder.key + ".intervalMinutes", schedule.intervalMinutes())
                .remove(reminder.key + ".delivered")
                .remove(reminder.key + ".deliveredAt");
        return true;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (ACTION_REMIND.equals(action) || ACTION_DONE.equals(action)) {
            int id = intent.getIntExtra(EXTRA_REMINDER, 0);
            for (Reminder reminder : Reminder.values()) {
                if (reminder.id == id) {
                    long triggerAt = intent.getLongExtra(EXTRA_TRIGGER_AT, 0);
                    if (triggerAt <= 0) return;
                    if (ACTION_DONE.equals(action)) {
                        completeReminder(context, intent, reminder, triggerAt);
                    } else {
                        deliver(context, reminder, triggerAt);
                    }
                    return;
                }
            }
        } else if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(action)) {
            scheduleAll(context);
        }
    }

    static void restoreMissingAlarms(Context context) {
        SharedPreferences settings = preferences(context);
        for (Reminder reminder : Reminder.values()) {
            if (readSchedule(settings, reminder).enabled()
                    && alarmIntent(context, reminder, false, 0, PendingIntent.FLAG_NO_CREATE) == null) {
                scheduleNext(context, reminder);
            }
        }
    }

    private static void scheduleAll(Context context) {
        for (Reminder reminder : Reminder.values()) scheduleNext(context, reminder);
    }

    static boolean canScheduleExactly(Context context) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static void scheduleNext(Context context, Reminder reminder) {
        SharedPreferences settings = preferences(context);
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        HealthReminderSchedule schedule = readSchedule(settings, reminder);
        if (!schedule.enabled()) {
            settings.edit().remove(reminder.key + ".trigger").apply();
            cancel(context, alarms, reminder, false);
            cancel(context, alarms, reminder, true);
            return;
        }
        ZonedDateTime now = ZonedDateTime.now();
        long lastDeliveredAt = settings.getLong(reminder.key + ".deliveredAt", Long.MIN_VALUE);
        long legacyDay = settings.getLong(reminder.key + ".delivered", Long.MIN_VALUE);
        if (lastDeliveredAt == Long.MIN_VALUE && legacyDay != Long.MIN_VALUE) {
            lastDeliveredAt = schedule.startAt(LocalDate.ofEpochDay(legacyDay), now.getZone());
        }
        long triggerAt = schedule.nextTrigger(now, lastDeliveredAt);
        settings.edit().putLong(reminder.key + ".trigger", triggerAt).apply();
        // Keep an inexact alarm scheduled if Android revokes the exact alarm permission.
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt,
                alarmIntent(context, reminder, false, triggerAt, PendingIntent.FLAG_UPDATE_CURRENT));
        if (canScheduleExactly(context)) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt,
                        alarmIntent(context, reminder, true, triggerAt, PendingIntent.FLAG_UPDATE_CURRENT));
            } catch (SecurityException ignored) {
                cancel(context, alarms, reminder, true);
            }
        }
    }

    private static PendingIntent alarmIntent(Context context, Reminder reminder, boolean exact,
                                             long triggerAt, int flags) {
        Intent intent = new Intent(context, HealthReminderReceiver.class).setAction(ACTION_REMIND)
                .putExtra(EXTRA_REMINDER, reminder.id).putExtra(EXTRA_TRIGGER_AT, triggerAt);
        int requestCode = exact ? -reminder.id : reminder.id;
        return PendingIntent.getBroadcast(context, requestCode, intent, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void cancel(Context context, AlarmManager alarms, Reminder reminder, boolean exact) {
        PendingIntent pending = alarmIntent(context, reminder, exact, 0, PendingIntent.FLAG_NO_CREATE);
        if (pending != null) {
            alarms.cancel(pending);
            pending.cancel();
        }
    }

    private void completeReminder(Context context, Intent intent, Reminder reminder, long triggerAt) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        String tag = Long.toString(triggerAt);
        String accountId = intent.getStringExtra(EXTRA_WATER_ACCOUNT);
        int waterMl = intent.getIntExtra(EXTRA_WATER_ML, 0);
        if (reminder != Reminder.WATER || waterMl <= 0 || accountId == null
                || !accountId.equals(WaterIntakeStore.activeAccount(context))) {
            manager.cancel(tag, reminder.id);
            return;
        }

        PendingResult pending = goAsync();
        long consumedAt = System.currentTimeMillis();
        ZoneId zone = ZoneId.systemDefault();
        WaterIntakeStore.IO.execute(() -> {
            try (WaterIntakeStore store = new WaterIntakeStore(context)) {
                if (accountId.equals(WaterIntakeStore.activeAccount(context))) {
                    store.logDrink(accountId, "reminder-" + tag, waterMl, consumedAt, zone);
                }
                manager.cancel(tag, reminder.id);
            } catch (SQLException error) {
                Log.w("HealthReminder", "Could not record a drink from its reminder.");
            } finally {
                pending.finish();
            }
        });
    }

    private static Notification.Action doneAction(Context context, Reminder reminder, long triggerAt,
                                                  String waterAccount, int waterMl) {
        Uri occurrence = new Uri.Builder().scheme("tracker-reminder").authority(reminder.key)
                .appendPath(Long.toString(triggerAt)).build();
        Intent done = new Intent(context, HealthReminderReceiver.class).setAction(ACTION_DONE).setData(occurrence)
                .putExtra(EXTRA_REMINDER, reminder.id).putExtra(EXTRA_TRIGGER_AT, triggerAt);
        if (waterAccount != null) done.putExtra(EXTRA_WATER_ACCOUNT, waterAccount).putExtra(EXTRA_WATER_ML, waterMl);
        PendingIntent action = PendingIntent.getBroadcast(context, reminder.id, done,
                PendingIntent.FLAG_IMMUTABLE | (waterAccount == null ? PendingIntent.FLAG_ONE_SHOT : 0));
        Icon checkmark = Icon.createWithResource(context, android.R.drawable.checkbox_on_background);
        return new Notification.Action.Builder(checkmark, "Done", action).build();
    }

    private static void deliver(Context context, Reminder reminder, long triggerAt) {
        SharedPreferences settings = preferences(context);
        if (triggerAt != settings.getLong(reminder.key + ".trigger", 0)
                || System.currentTimeMillis() < triggerAt) return;
        HealthReminderSchedule schedule = readSchedule(settings, reminder);
        if (!schedule.enabled()) return;
        settings.edit().putLong(reminder.key + ".deliveredAt", triggerAt).apply();
        scheduleNext(context, reminder);
        if (!schedule.allowsDelivery(triggerAt, ZonedDateTime.now()) || !notificationsEnabled(context)) return;

        Intent open = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE);
        String waterAccount = reminder == Reminder.WATER ? WaterIntakeStore.activeAccount(context) : null;
        int waterMl = waterAccount == null ? 0 : WaterIntakeStore.servingMl(context, waterAccount);
        Notification notice = new Notification.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_health_reminder)
                .setContentTitle(reminder.title)
                .setContentText(waterMl > 0 ? "Tap Done to log " + waterMl + " mL." : reminder.message)
                .setContentIntent(contentIntent)
                .addAction(doneAction(context, reminder, triggerAt, waterAccount, waterMl))
                .setAutoCancel(true)
                .build();
        try {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            for (StatusBarNotification active : manager.getActiveNotifications()) {
                if (active.getId() == reminder.id && CHANNEL_ID.equals(active.getNotification().getChannelId())) {
                    manager.cancel(active.getTag(), reminder.id);
                }
            }
            manager.notify(Long.toString(triggerAt), reminder.id, notice);
        } catch (SecurityException ignored) {
            // Notification permission can change between the check and delivery.
        }
    }

    static boolean notificationsEnabled(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL_ID, "Health reminders",
                NotificationManager.IMPORTANCE_DEFAULT));
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL_ID);
        return manager.areNotificationsEnabled() && channel != null
                && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }
}
