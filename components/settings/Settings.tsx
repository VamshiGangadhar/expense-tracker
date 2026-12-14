"use client";

import React, { useState } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import ReminderSettings from "./ReminderSettings";
import API_CONFIG from "@/lib/api-config";
import type { BodyMeasurements } from "@/lib/workouts";
import { useWorkoutTheme } from "@/lib/workout-theme";

export type TrackerSettings = BodyMeasurements & {
  studyMode: boolean;
  workoutTrackerEnabled: boolean;
};

export type TrackerSetting = "studyMode" | "workoutTrackerEnabled";
export type SavingSetting = TrackerSetting | "measurements";

const trackerControls = [
  {
    key: "studyMode",
    heading: "Habit check-ins",
    label: "Are you studying?",
    description: "Show study progress and MCQs in your daily check-in.",
  },
  {
    key: "workoutTrackerEnabled",
    heading: "Workouts",
    label: "Enable Workout tracker",
    description: "Show Workouts in your navigation. Your sessions stay saved when you turn it off.",
  },
] satisfies { key: TrackerSetting; heading: string; label: string; description: string }[];

export default function Settings({ trackerSettings, savingSetting, settingsError, onSettingChange, onRetrySettings }: {
  trackerSettings: TrackerSettings | null;
  savingSetting: SavingSetting | null;
  settingsError: string;
  onSettingChange: (key: TrackerSetting, enabled: boolean) => void;
  onRetrySettings: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const { dark, setPreference } = useWorkoutTheme();
  const handleConnectGmail = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("expense_tracker_token");
      // Calling the backend we just updated
      const response = await axios.get(`${API_CONFIG.BASE_URL}/api/google/auth`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.url) {
        window.location.href = response.data.url;
      }
    } catch (error: unknown) {
      console.error("Error fetching Google Auth URL:", error);
      alert("Failed to connect to Google.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:p-8">
      <h2 className="text-2xl font-bold mb-6">Settings</h2>
      {settingsError && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-red-700">{settingsError}</p>
          {trackerSettings === null && <Button type="button" variant="outline" onClick={onRetrySettings}>Retry</Button>}
        </div>
      )}
      {trackerSettings === null && !settingsError && (
        <p role="status" className="mb-4 text-sm text-gray-600">Loading tracker settings…</p>
      )}
      {trackerControls.map(({ key, heading, label, description }) => (
        <section key={key} aria-labelledby={`setting-${key}`} className="mb-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
          <h3 id={`setting-${key}`} className="mb-1 text-lg font-semibold">{heading}</h3>
          <label className="flex min-h-11 items-center gap-3 font-medium text-gray-900">
            <input
              type="checkbox"
              aria-describedby={`setting-${key}-hint`}
              checked={trackerSettings?.[key] === true}
              disabled={trackerSettings === null || savingSetting !== null}
              onChange={(event) => onSettingChange(key, event.currentTarget.checked)}
              className="size-5 shrink-0 accent-tracker-deep"
            />
            {label}
          </label>
          <p id={`setting-${key}-hint`} className="text-sm text-gray-600">{description}</p>
          {savingSetting === key && <p role="status" className="mt-2 text-sm text-gray-600">Saving…</p>}
        </section>
      ))}
      <section aria-labelledby="appearance-heading" className="mb-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
        <h3 id="appearance-heading" className="mb-1 text-lg font-semibold">Appearance</h3>
        <label className="flex min-h-11 items-center gap-3 font-medium text-gray-900">
          <input type="checkbox" checked={dark} onChange={(event) => setPreference(event.currentTarget.checked)}
            aria-describedby="workout-dark-hint" className="size-5 shrink-0 accent-tracker-deep" />
          Dark mode
        </label>
        <p id="workout-dark-hint" className="text-sm text-gray-600">Use a dark theme in Workouts.</p>
      </section>
      <ReminderSettings />
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold mb-2">Google Integration</h3>
        <p className="text-gray-600 mb-4 text-sm">
          Connect your Gmail to allow the app to read expense emails and receipts.
        </p>
        <button
          onClick={handleConnectGmail}
          disabled={loading}
          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700
      disabled:opacity-50"
        >
          {loading ? "Connecting..." : "Connect Gmail"}
        </button>
      </div>
    </div>
  );
}
