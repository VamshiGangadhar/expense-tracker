package com.vamshigangadhar.expensetracker;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.SQLException;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.WebView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Collections;

final class HealthReminderBridge {
    static final int NOTIFICATION_PERMISSION_REQUEST = 2;
    private static final String NOTIFICATION_PERMISSION_REQUESTED = "notificationPermissionRequested";
    private final Activity activity;
    private final SharedPreferences preferences;

    HealthReminderBridge(Activity activity) {
        this.activity = activity;
        preferences = HealthReminderReceiver.preferences(activity);
    }

    void register(WebView webView, String origin) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(webView, "trackerReminders", Collections.singleton(origin),
                (view, message, sourceOrigin, isMainFrame, reply) -> {
                    if (isMainFrame && origin.equals(sourceOrigin.toString())) {
                        receive(message.getData(), reply);
                    }
                });
    }

    private void receive(String data, JavaScriptReplyProxy reply) {
        JSONObject response = new JSONObject();
        try {
            JSONObject request = new JSONObject(data);
            response.put("requestId", request.getInt("requestId"));
            String action = request.getString("action");
            if ("waterAccount".equals(action)) {
                String account = request.isNull("accountId") ? null : request.getString("accountId");
                if (account != null && !account.matches("[0-9a-f]{24}")) throw new JSONException("Invalid account.");
                WaterIntakeStore.setActiveAccount(activity, account);
                response.put("state", new JSONObject());
                reply.postMessage(response.toString());
                return;
            }
            if (action.startsWith("water")) {
                WaterIntakeStore.IO.execute(() -> updateWater(request, action, response, reply));
                return;
            }
            switch (action) {
                case "status":
                    break;
                case "save":
                    HealthReminderReceiver.save(activity, reminderSchedule(request, HealthReminderReceiver.Reminder.WATER),
                            reminderSchedule(request, HealthReminderReceiver.Reminder.WALKING));
                    break;
                case "enableNotifications":
                    enableNotifications();
                    break;
                case "enableExactAlarms":
                    if (!HealthReminderReceiver.canScheduleExactly(activity)) {
                        activity.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                Uri.fromParts("package", activity.getPackageName(), null)));
                    }
                    break;
                default:
                    throw new JSONException("Unknown reminder action.");
            }
            JSONObject state = new JSONObject()
                    .put("water", scheduleJson(HealthReminderReceiver.Reminder.WATER))
                    .put("walking", scheduleJson(HealthReminderReceiver.Reminder.WALKING))
                    .put("notificationsEnabled", HealthReminderReceiver.notificationsEnabled(activity))
                    .put("exactAlarmsEnabled", HealthReminderReceiver.canScheduleExactly(activity));
            response.put("state", state);
        } catch (ActivityNotFoundException | SecurityException error) {
            putError(response, "Open My Tracker in Android Settings to change reminder permissions.");
        } catch (JSONException error) {
            putError(response, "Check the reminder times and repeat interval, then try again.");
        }
        reply.postMessage(response.toString());
    }

    private void updateWater(JSONObject request, String action, JSONObject response, JavaScriptReplyProxy reply) {
        String accountId = request.optString("accountId", "");
        if (!accountId.equals(WaterIntakeStore.activeAccount(activity))) {
            putError(response, "Sign in again to open the water log.");
        } else {
            updateWater(request, action, accountId, response);
        }
        activity.runOnUiThread(() -> {
            if (accountId.equals(WaterIntakeStore.activeAccount(activity))) {
                reply.postMessage(response.toString());
            } else {
                JSONObject stale = new JSONObject();
                try {
                    stale.put("requestId", response.getInt("requestId"));
                    putError(stale, "The active account changed. Open the water log again.");
                    reply.postMessage(stale.toString());
                } catch (JSONException error) {
                    throw new IllegalStateException(error);
                }
            }
        });
    }

    private void updateWater(JSONObject request, String action, String accountId, JSONObject response) {
        try (WaterIntakeStore store = new WaterIntakeStore(activity)) {
            ZoneId zone = ZoneId.systemDefault();
            long now = System.currentTimeMillis();
            LocalDate today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
            LocalDate date = request.isNull("date") ? today : LocalDate.parse(request.getString("date"));
            if (date.isAfter(today)) throw new JSONException("Choose a date through today.");
            switch (action) {
                case "waterStatus":
                    break;
                case "waterSettings":
                    store.saveSettings(accountId, millilitres(request, "servingMl"),
                            request.isNull("goalMl") ? 0 : millilitres(request, "goalMl"));
                    break;
                case "waterLog":
                    store.logDrink(accountId, drinkId(request), millilitres(request, "amountMl"), now, zone);
                    break;
                case "waterEdit":
                    store.changeDrink(accountId, drinkId(request), millilitres(request, "amountMl"));
                    break;
                case "waterDelete":
                    store.removeDrink(accountId, drinkId(request));
                    break;
                default:
                    throw new JSONException("Unknown water action.");
            }
            response.put("state", store.snapshot(accountId, today, date));
        } catch (SQLException error) {
            putError(response, "Could not save or read the water log on this phone. Try again.");
        } catch (JSONException | DateTimeParseException error) {
            putError(response, "Check the date and water amounts, then try again.");
        }
    }

    private static String drinkId(JSONObject request) throws JSONException {
        String id = request.getString("id");
        if (!id.matches("(?:manual-[0-9a-f]{32}|reminder-[0-9]{1,19})")) throw new JSONException("Invalid drink.");
        return id;
    }

    private static int millilitres(JSONObject request, String key) throws JSONException {
        double amount = request.getDouble(key);
        if (amount <= 0 || amount != (int) amount) throw new JSONException("Enter whole millilitres.");
        return (int) amount;
    }

    private JSONObject scheduleJson(HealthReminderReceiver.Reminder reminder) throws JSONException {
        HealthReminderSchedule schedule = HealthReminderReceiver.readSchedule(preferences, reminder);
        return new JSONObject().put("start", schedule.start()).put("end", schedule.end())
                .put("intervalMinutes", schedule.intervalMinutes());
    }

    private HealthReminderSchedule reminderSchedule(JSONObject request, HealthReminderReceiver.Reminder reminder)
            throws JSONException {
        JSONObject data = request.getJSONObject(reminder.key);
        String start = data.getString("start");
        String end = data.getString("end");
        double interval = data.getDouble("intervalMinutes");
        if (start.isEmpty() && end.isEmpty() && interval == 0) return HealthReminderSchedule.OFF;

        HealthReminderSchedule schedule = new HealthReminderSchedule(start, end, (int) interval);
        if (end.isEmpty() && interval == 0
                && schedule.equals(HealthReminderReceiver.readSchedule(preferences, reminder))) return schedule;

        String timePattern = "([01][0-9]|2[0-3]):[0-5][0-9]";
        if (!start.matches(timePattern) || !end.matches(timePattern) || interval != (int) interval) {
            throw new JSONException("Invalid reminder schedule.");
        }
        if (!schedule.validInterval()) {
            throw new JSONException("The interval must fit at least two reminders in the daily time range.");
        }
        return schedule;
    }

    private void enableNotifications() {
        if (HealthReminderReceiver.notificationsEnabled(activity)) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && (!preferences.getBoolean(NOTIFICATION_PERMISSION_REQUESTED, false)
                || activity.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
            preferences.edit().putBoolean(NOTIFICATION_PERMISSION_REQUESTED, true).apply();
            activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_PERMISSION_REQUEST);
            return;
        }

        boolean appAllowed = activity.getSystemService(NotificationManager.class).areNotificationsEnabled();
        Intent settings = new Intent(appAllowed ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
                : Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
        if (appAllowed) settings.putExtra(Settings.EXTRA_CHANNEL_ID, HealthReminderReceiver.CHANNEL_ID);
        activity.startActivity(settings);
    }

    private static void putError(JSONObject response, String message) {
        try {
            response.put("error", message);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
