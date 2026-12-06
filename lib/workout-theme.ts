"use client";

import { useEffect, useState } from "react";

const preferenceKey = "workouts-theme";

export function useWorkoutTheme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    function update() {
      const saved = localStorage.getItem(preferenceKey);
      setDark(saved === "dark" || (saved === null && preference.matches));
    }
    update();
    preference.addEventListener("change", update);
    window.addEventListener("storage", update);
    return () => {
      preference.removeEventListener("change", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  function setPreference(next: boolean) {
    localStorage.setItem(preferenceKey, next ? "dark" : "light");
    setDark(next);
  }

  return { dark, setPreference };
}
