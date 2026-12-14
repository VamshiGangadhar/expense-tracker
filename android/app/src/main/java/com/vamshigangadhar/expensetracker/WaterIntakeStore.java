package com.vamshigangadhar.expensetracker;

import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class WaterIntakeStore extends SQLiteOpenHelper {
    static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static final int DEFAULT_SERVING_ML = 250;
    private static final String ACTIVE_ACCOUNT = "activeAccount";
    private final SharedPreferences preferences;

    WaterIntakeStore(Context context) {
        super(context.getApplicationContext(), "water-intake.db", null, 1);
        preferences = preferences(context);
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("water-intake", Context.MODE_PRIVATE);
    }

    static String activeAccount(Context context) {
        return preferences(context).getString(ACTIVE_ACCOUNT, null);
    }

    static void setActiveAccount(Context context, String accountId) {
        preferences(context).edit().putString(ACTIVE_ACCOUNT, accountId).apply();
    }

    static int servingMl(Context context, String accountId) {
        return preferences(context).getInt(accountId + ".servingMl", DEFAULT_SERVING_ML);
    }

    @Override
    public void onCreate(SQLiteDatabase database) {
        database.execSQL("CREATE TABLE drinks (account_id TEXT NOT NULL, id TEXT NOT NULL, "
                + "day TEXT NOT NULL, time_ms INTEGER NOT NULL, amount_ml INTEGER NOT NULL CHECK(amount_ml > 0), "
                + "PRIMARY KEY (account_id, id))");
        database.execSQL("CREATE INDEX drinks_by_day ON drinks (account_id, day, time_ms DESC)");
    }

    @Override
    public void onUpgrade(SQLiteDatabase database, int oldVersion, int newVersion) {
        throw new IllegalStateException("Unsupported water database version.");
    }

    void saveSettings(String accountId, int servingMl, int goalMl) {
        preferences.edit().putInt(accountId + ".servingMl", servingMl).putInt(accountId + ".goalMl", goalMl).apply();
    }

    void logDrink(String accountId, String id, int amountMl, long timeMs, ZoneId zone) {
        ContentValues values = new ContentValues();
        values.put("account_id", accountId);
        values.put("id", id);
        values.put("day", Instant.ofEpochMilli(timeMs).atZone(zone).toLocalDate().toString());
        values.put("time_ms", timeMs);
        values.put("amount_ml", amountMl);
        getWritableDatabase().insertWithOnConflict("drinks", null, values, SQLiteDatabase.CONFLICT_IGNORE);
    }

    void changeDrink(String accountId, String id, int amountMl) {
        ContentValues changes = new ContentValues();
        changes.put("amount_ml", amountMl);
        getWritableDatabase().update("drinks", changes, "account_id = ? AND id = ?", new String[]{ accountId, id });
    }

    void removeDrink(String accountId, String id) {
        getWritableDatabase().delete("drinks", "account_id = ? AND id = ?", new String[]{ accountId, id });
    }

    JSONObject snapshot(String accountId, LocalDate today, LocalDate day) throws JSONException {
        JSONArray drinks = new JSONArray();
        long totalMl = 0;
        try (Cursor rows = getReadableDatabase().query("drinks", new String[]{ "id", "time_ms", "amount_ml" },
                "account_id = ? AND day = ?", new String[]{ accountId, day.toString() }, null, null, "time_ms DESC, id")) {
            while (rows.moveToNext()) {
                int amountMl = rows.getInt(2);
                totalMl += amountMl;
                drinks.put(new JSONObject().put("id", rows.getString(0)).put("timeMs", rows.getLong(1)).put("amountMl", amountMl));
            }
        }
        int goalMl = preferences.getInt(accountId + ".goalMl", 0);
        return new JSONObject().put("today", today.toString()).put("date", day.toString())
                .put("servingMl", preferences.getInt(accountId + ".servingMl", DEFAULT_SERVING_ML))
                .put("goalMl", goalMl > 0 ? goalMl : JSONObject.NULL)
                .put("totalMl", totalMl).put("drinks", drinks);
    }
}
