"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import API_CONFIG from "@/lib/api-config";
import { weekStart, type PlannedSession, type WorkoutWeek } from "@/lib/weekly-workouts";

export function useWorkoutWeek(start: string) {
  const [week, setWeek] = useState<{ start: string; data: WorkoutWeek } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    axios.get<WorkoutWeek>(`${API_CONFIG.BASE_URL}/api/workouts/schedule/week`, {
      params: { start },
      headers: { Authorization: `Bearer ${localStorage.getItem("expense_tracker_token")}` },
      timeout: 15000, signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setWeek({ start, data });
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt, start]);

  const updateSession = useCallback((session: PlannedSession) => {
    setWeek((current) => {
      if (!current || weekStart(session.date) !== current.start) return current;
      const known = current.data.sessions.find(({ date }) => date === session.date);
      if (known && known.revision > session.revision) return current;
      return { ...current, data: {
        ...current.data,
        sessions: [...current.data.sessions.filter(({ date }) => date !== session.date), session],
      } };
    });
  }, []);

  return {
    week: week?.start === start ? week.data : null,
    failed,
    retry: () => setAttempt((value) => value + 1),
    updateSession,
  };
}
