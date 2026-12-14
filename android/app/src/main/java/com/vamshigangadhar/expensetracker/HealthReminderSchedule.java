package com.vamshigangadhar.expensetracker;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

record HealthReminderSchedule(String start, String end, int intervalMinutes) {
    static final HealthReminderSchedule OFF = new HealthReminderSchedule("", "", 0);

    boolean enabled() {
        return !start.isEmpty();
    }

    boolean repeats() {
        return intervalMinutes > 0;
    }

    boolean validInterval() {
        long windowMinutes = Math.floorMod(ChronoUnit.MINUTES.between(LocalTime.parse(start), LocalTime.parse(end)), 1440L);
        return intervalMinutes > 0 && intervalMinutes < windowMinutes;
    }

    long nextTrigger(ZonedDateTime now, long lastDeliveredAt) {
        long after = Math.max(now.toInstant().toEpochMilli(), lastDeliveredAt);
        ZoneId zone = now.getZone();
        LocalDate day = Instant.ofEpochMilli(after).atZone(zone).toLocalDate();
        if (!repeats()) {
            long today = startAt(day, zone);
            return today > after ? today : startAt(day.plusDays(1), zone);
        }

        long intervalMillis = intervalMinutes * 60_000L;
        // The previous day's window can still be active if it crosses midnight.
        for (LocalDate date = day.minusDays(1); ; date = date.plusDays(1)) {
            long startAt = startAt(date, zone);
            long slot = after < startAt ? startAt
                    : startAt + ((after - startAt) / intervalMillis + 1) * intervalMillis;
            if (slot < endAt(date, zone)) return slot;
        }
    }

    boolean allowsDelivery(long triggerAt, ZonedDateTime now) {
        if (!repeats()) return true;
        ZoneId zone = now.getZone();
        long nowAt = now.toInstant().toEpochMilli();
        LocalDate day = Instant.ofEpochMilli(triggerAt).atZone(zone).toLocalDate();
        return insideWindow(day.minusDays(1), zone, triggerAt, nowAt)
                || insideWindow(day, zone, triggerAt, nowAt);
    }

    long startAt(LocalDate day, ZoneId zone) {
        return day.atTime(LocalTime.parse(start)).atZone(zone).toInstant().toEpochMilli();
    }

    private long endAt(LocalDate day, ZoneId zone) {
        LocalTime endTime = LocalTime.parse(end);
        LocalDate endDay = endTime.isAfter(LocalTime.parse(start)) ? day : day.plusDays(1);
        return endDay.atTime(endTime).atZone(zone).toInstant().toEpochMilli();
    }

    private boolean insideWindow(LocalDate day, ZoneId zone, long triggerAt, long nowAt) {
        return startAt(day, zone) <= triggerAt && nowAt < endAt(day, zone);
    }
}
