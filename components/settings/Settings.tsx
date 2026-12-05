"use client";

import React, { useState } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import API_CONFIG from "@/lib/api-config";

export default function Settings({ studyMode, savingStudyMode, studyModeError, onStudyModeChange, onRetryStudyMode }: {
  studyMode: boolean | null;
  savingStudyMode: boolean;
  studyModeError: string;
  onStudyModeChange: (enabled: boolean) => void;
  onRetryStudyMode: () => void;
}) {
  const [loading, setLoading] = useState(false);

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
    <div className="p-8 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">Settings</h2>
      <section aria-labelledby="habit-settings" className="mb-4 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h3 id="habit-settings" className="mb-2 text-lg font-semibold">Habit check-ins</h3>
        <label className="flex min-h-11 items-center gap-3 font-medium text-gray-900">
          <input
            type="checkbox"
            checked={studyMode ?? false}
            disabled={studyMode === null || savingStudyMode}
            onChange={(event) => onStudyModeChange(event.currentTarget.checked)}
            className="size-5 accent-tracker-deep"
          />
          Are you studying?
        </label>
        <p className="text-sm text-gray-600">Show study progress and MCQs in your daily check-in.</p>
        {studyMode === null && !studyModeError && <p role="status" className="mt-2 text-sm text-gray-600">Loading Study mode…</p>}
        {savingStudyMode && <p role="status" className="mt-2 text-sm text-gray-600">Saving Study mode…</p>}
        {studyModeError && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-red-700">{studyModeError}</p>
            {studyMode === null && <Button type="button" variant="outline" onClick={onRetryStudyMode}>Retry</Button>}
          </div>
        )}
      </section>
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
