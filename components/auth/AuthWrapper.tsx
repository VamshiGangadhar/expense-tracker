"use client";

import React, { useState, useEffect } from "react";
import axios from "axios";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardCheck, CreditCard, Droplet, Dumbbell, HandCoins, HeartPulse, ListTodo, PiggyBank, Receipt, Settings as SettingsIcon, Utensils, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import API_CONFIG from "@/lib/api-config";
import { setWaterAccount } from "@/lib/android-health";
import { deviceAccountId } from "@/lib/device-account";
import type { BodyMeasurements } from "@/lib/workouts";
import Login from "./Login";
import Signup from "./Signup";
import Settings, { type SavingSetting, type TrackerSettings } from "../settings/Settings";

const moneyTrackers = [
  { href: "/", label: "Expenses", icon: Receipt },
  { href: "/emi", label: "EMI", icon: CreditCard },
  { href: "/savings", label: "Savings", icon: PiggyBank },
  { href: "/lending", label: "Lending", icon: HandCoins },
  { href: "/monthly-sheet", label: "Monthly Sheet", icon: CalendarDays },
];

const healthTrackers = [
  { href: "/habits", label: "Habits", icon: ClipboardCheck },
  { href: "/diet", label: "Diet", icon: Utensils },
];

interface AuthWrapperProps {
  onAuthSuccess: (token: string) => void;
  children: (
    studyMode: boolean,
    measurements: BodyMeasurements | null,
    onMeasurementsChange: (measurements: BodyMeasurements) => Promise<boolean>,
  ) => React.ReactNode;
}

const waterTracker = { href: "/water", label: "Water", icon: Droplet };
const workoutTracker = { href: "/workouts", label: "Workouts", icon: Dumbbell };
const trackerGroups = [
  { href: "/", label: "Money", icon: Wallet },
  { href: "/habits", label: "Health", icon: HeartPulse },
  { href: "/todo", label: "To-do", icon: ListTodo },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

const settingsUrl = `${API_CONFIG.BASE_URL}/api/users/settings`;

export default function AuthWrapper({ onAuthSuccess, children }: AuthWrapperProps) {
  const [token, setToken] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(true);
  const [waterAvailable, setWaterAvailable] = useState(false);
  const [userSettings, setUserSettings] = useState<TrackerSettings | null>(null);
  const [settingsError, setSettingsError] = useState("");
  const [settingsAttempt, setSettingsAttempt] = useState(0);
  const [savingSetting, setSavingSetting] = useState<SavingSetting | null>(null);
  const pathname = usePathname();
  const workoutEnabled = userSettings?.workoutTrackerEnabled === true;

  useEffect(() => {
    const checkAuthStatus = async () => {
      const token = localStorage.getItem("expense_tracker_token");
      setWaterAvailable(Boolean(window.trackerReminders));
      setWaterAccount(deviceAccountId(token));
      if (token) {
        setToken(token);
        onAuthSuccess(token);
      }
      setLoading(false);
    };
    checkAuthStatus();
  }, [onAuthSuccess]);

  useEffect(() => {
    if (!token || userSettings !== null) return;

    const controller = new AbortController();
    axios.get<TrackerSettings>(settingsUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
      timeout: 15000,
    }).then(({ data }) => {
      if (!controller.signal.aborted) {
        setUserSettings(data);
        setSettingsError("");
      }
    }).catch(() => {
      if (!controller.signal.aborted) setSettingsError("Could not load tracker settings.");
    });
    return () => controller.abort();
  }, [settingsAttempt, userSettings, token]);

  function retrySettings() {
    setSettingsError("");
    setSettingsAttempt((attempt) => attempt + 1);
  }

  async function saveSettings(update: Partial<TrackerSettings>, key: SavingSetting) {
    setSavingSetting(key);
    setSettingsError("");
    try {
      const { data } = await axios.put<TrackerSettings>(settingsUrl, update, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15000,
      });
      if (localStorage.getItem("expense_tracker_token") !== token) return false;
      setUserSettings(data);
      return true;
    } catch {
      if (key !== "measurements" && localStorage.getItem("expense_tracker_token") === token) {
        setSettingsError("Could not save this setting.");
      }
      return false;
    } finally {
      if (localStorage.getItem("expense_tracker_token") === token) setSavingSetting(null);
    }
  }

  const handleAuthSuccess = (token: string) => {
    setWaterAccount(deviceAccountId(token));
    setToken(token);
    onAuthSuccess(token);
  };

  const handleLogout = () => {
    setWaterAccount(null);
    localStorage.removeItem("expense_tracker_token");
    localStorage.removeItem("expense_tracker_user");
    setToken(null);
    setUserSettings(null);
    setSettingsError("");
    setSavingSetting(null);
  };

  if (loading) return <div className="flex justify-center p-10">Loading...</div>;

  if (!token) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-gray-100 px-4 py-8">
        <div className="w-full max-w-md">
          {currentView === "login" ? (
            <Login onSwitchToSignup={() => setCurrentView("signup")} onLoginSuccess={handleAuthSuccess} />
          ) : (
            <Signup onSwitchToLogin={() => setCurrentView("login")} onSignupSuccess={handleAuthSuccess} />
          )}
        </div>
      </div>
    );
  }

  const workoutPage = pathname === workoutTracker.href;
  const habitPage = pathname === "/habits";
  const settingsPage = pathname === "/settings";
  const todoPage = pathname === "/todo";
  const healthPage = workoutPage || pathname === waterTracker.href || healthTrackers.some(({ href }) => pathname === href);
  const currentGroup = settingsPage ? "Settings" : todoPage ? "To-do" : healthPage ? "Health" : "Money";
  const visibleTrackers = healthPage
    ? [...healthTrackers, ...(waterAvailable ? [waterTracker] : []), ...(workoutEnabled ? [workoutTracker] : [])]
    : moneyTrackers;
  const loadingPageSettings = (workoutPage || habitPage) && userSettings === null && !settingsError;

  return (
    <div className="min-h-dvh bg-gray-50 pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <div className="flex min-h-12 items-center justify-between gap-2">
            <Button asChild variant="ghost" className="h-11 gap-2 px-1 font-bold text-tracker-deep sm:px-2 sm:text-base">
              <Link href="/">
                <span aria-hidden="true" className="text-lg">💰</span>
                My Tracker
              </Link>
            </Button>
            <Button type="button" variant="ghost" onClick={handleLogout} className="h-11 px-2 text-xs text-red-600 sm:px-3 sm:text-sm">
              Sign out
            </Button>
          </div>
          {!settingsPage && !todoPage && (
            <nav aria-label={`${currentGroup} trackers`} className={cn(
              "grid gap-1 pb-1.5 sm:flex sm:gap-2",
              healthPage ? { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[visibleTrackers.length] : "grid-cols-5"
            )}>
              {visibleTrackers.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-md px-1 text-center text-[11px] font-medium leading-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep sm:flex-row sm:gap-2 sm:px-3 sm:text-sm",
                    pathname === href ? "bg-tracker-mist text-tracker-deep" : "text-gray-600 hover:bg-gray-100"
                  )}>
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main>
        {settingsPage ? (
          <Settings trackerSettings={userSettings} savingSetting={savingSetting} settingsError={settingsError}
            onSettingChange={(key, value) => saveSettings({ [key]: value }, key)}
            onRetrySettings={retrySettings} />
        ) : loadingPageSettings || (habitPage && savingSetting === "studyMode") ? (
          <p role="status" className="mx-auto max-w-5xl p-4 text-sm text-gray-600">Loading tracker settings…</p>
        ) : workoutPage && !workoutEnabled ? (
          <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
            <h1 className="mb-3 text-2xl font-bold text-tracker-deep">Workouts</h1>
            {userSettings === null ? (
              <div className="flex flex-wrap items-center gap-2">
                <p role="alert" className="text-sm text-red-700">{settingsError}</p>
                <Button type="button" variant="outline" onClick={retrySettings}>Retry</Button>
              </div>
            ) : (
              <>
                <p className="mb-4 text-sm text-gray-600">Turn on Workout tracker in Settings to log sessions.</p>
                <Button asChild><Link href="/settings">Open Settings</Link></Button>
              </>
            )}
          </div>
        ) : (
          <>
            {habitPage && userSettings === null && (
              <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-3 pt-3 sm:px-6">
                <p role="alert" className="text-sm text-red-700">{settingsError}</p>
                <Button type="button" variant="outline" onClick={retrySettings}>Retry settings</Button>
              </div>
            )}
            {children(userSettings?.studyMode === true, userSettings, (measurements) => saveSettings(measurements, "measurements"))}
          </>
        )}
      </main>
      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid min-h-16 max-w-lg grid-cols-4 items-center gap-1 px-3">
          {trackerGroups.map(({ href, label, icon: Icon }) => (
            <Link key={label} href={href} aria-current={currentGroup === label ? "true" : undefined}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep",
                currentGroup === label ? "bg-tracker-mist font-semibold text-tracker-deep" : "text-gray-600 hover:bg-gray-100"
              )}>
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
