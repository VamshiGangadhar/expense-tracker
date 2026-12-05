"use client";

import React, { useState, useEffect } from "react";
import axios from "axios";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardCheck, CreditCard, HandCoins, PiggyBank, Receipt, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import API_CONFIG from "@/lib/api-config";
import Login from "./Login";
import Signup from "./Signup";
import Settings from "../settings/Settings";

const trackerLinks = [
  { href: "/", label: "Expenses", icon: Receipt },
  { href: "/emi", label: "EMI", icon: CreditCard },
  { href: "/savings", label: "Savings", icon: PiggyBank },
  { href: "/lending", label: "Lending", icon: HandCoins },
  { href: "/monthly-sheet", label: "Monthly Sheet", icon: CalendarDays },
  { href: "/habits", label: "Habits", icon: ClipboardCheck },
  { href: "/diet", label: "Diet", icon: Utensils },
];

interface AuthWrapperProps {
  onAuthSuccess: (token: string) => void;
  children: (studyMode: boolean) => React.ReactNode;
}

const settingsUrl = `${API_CONFIG.BASE_URL}/api/users/settings`;

export default function AuthWrapper({ onAuthSuccess, children }: AuthWrapperProps) {
  const [token, setToken] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<"login" | "signup">("login");
  const [activeTab, setActiveTab] = useState<"dashboard" | "settings">("dashboard");
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState<boolean | null>(null);
  const [studyModeError, setStudyModeError] = useState("");
  const [settingsAttempt, setSettingsAttempt] = useState(0);
  const [savingStudyMode, setSavingStudyMode] = useState(false);
  const pathname = usePathname();
  const needsSettings = activeTab === "settings" || pathname === "/habits";

  useEffect(() => {
    const checkAuthStatus = async () => {
      const token = localStorage.getItem("expense_tracker_token");
      if (token) {
        setToken(token);
        onAuthSuccess(token);
      }
      setLoading(false);
    };
    checkAuthStatus();
  }, [onAuthSuccess]);

  useEffect(() => {
    if (!token || !needsSettings || studyMode !== null) return;

    const controller = new AbortController();
    axios.get<{ studyMode: boolean }>(settingsUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
      timeout: 15000,
    }).then(({ data }) => {
      if (!controller.signal.aborted) {
        setStudyMode(data.studyMode);
        setStudyModeError("");
      }
    }).catch(() => {
      if (!controller.signal.aborted) setStudyModeError("Could not load Study mode.");
    });
    return () => controller.abort();
  }, [needsSettings, settingsAttempt, studyMode, token]);

  function retrySettings() {
    setStudyModeError("");
    setSettingsAttempt((attempt) => attempt + 1);
  }

  async function saveStudyMode(enabled: boolean) {
    setSavingStudyMode(true);
    setStudyModeError("");
    try {
      const { data } = await axios.put<{ studyMode: boolean }>(settingsUrl, { studyMode: enabled }, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15000,
      });
      if (localStorage.getItem("expense_tracker_token") === token) setStudyMode(data.studyMode);
    } catch {
      if (localStorage.getItem("expense_tracker_token") === token) setStudyModeError("Could not save Study mode.");
    } finally {
      if (localStorage.getItem("expense_tracker_token") === token) setSavingStudyMode(false);
    }
  }

  const handleAuthSuccess = (token: string) => {
    setToken(token);
    onAuthSuccess(token);
  };

  const handleLogout = () => {
    localStorage.removeItem("expense_tracker_token");
    localStorage.removeItem("expense_tracker_user");
    setToken(null);
    setStudyMode(null);
    setStudyModeError("");
    setSavingStudyMode(false);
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

  const loadingHabits = pathname === "/habits" && (savingStudyMode || (studyMode === null && !studyModeError));

  return (
    <div className="min-h-dvh bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-2 px-3 sm:px-6 min-[1120px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[1120px]:gap-x-4 min-[1120px]:px-8">
          <Button
            variant="ghost"
            onClick={() => setActiveTab("dashboard")}
            className="h-11 justify-self-start gap-2 px-1 text-sm font-bold text-tracker-deep sm:px-2 sm:text-base"
          >
            <span aria-hidden="true" className="text-lg">💰</span>
            Expense Tracker
          </Button>
          <div className="flex items-center gap-1 justify-self-end min-[1120px]:col-start-3 min-[1120px]:row-start-1">
            <Button
              variant="ghost"
              aria-pressed={activeTab === "settings"}
              onClick={() => setActiveTab("settings")}
              className="h-11 px-2 text-xs text-gray-600 aria-pressed:bg-tracker-mist aria-pressed:text-tracker-deep sm:px-3 sm:text-sm"
            >
              Settings
            </Button>
            <Button variant="ghost" onClick={handleLogout} className="h-11 px-2 text-xs text-red-500 sm:px-3 sm:text-sm">
              Sign out
            </Button>
          </div>
          <nav aria-label="Trackers" className="col-span-2 row-start-2 grid grid-cols-7 gap-1 pb-1.5 sm:flex sm:gap-2 min-[1120px]:col-span-1 min-[1120px]:col-start-2 min-[1120px]:row-start-1 min-[1120px]:justify-center min-[1120px]:py-1.5">
            {trackerLinks.map(({ href, label, icon: Icon }) => {
              const isActive = activeTab === "dashboard" && pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setActiveTab("dashboard")}
                  className={cn(
                    "flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-center text-[11px] font-medium leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep max-[360px]:px-0 max-[360px]:text-[10px] sm:flex-row sm:gap-2 sm:px-3 sm:text-sm",
                    isActive ? "bg-tracker-deep text-white" : "text-gray-600 hover:bg-tracker-mist hover:text-tracker-deep"
                  )}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main>
        {activeTab === "settings" ? (
          <Settings studyMode={studyMode} savingStudyMode={savingStudyMode} studyModeError={studyModeError}
            onStudyModeChange={saveStudyMode} onRetryStudyMode={retrySettings} />
        ) : loadingHabits ? (
          <p role="status" className="mx-auto max-w-5xl p-4 text-sm text-gray-600">Loading habit settings…</p>
        ) : (
          <>
            {pathname === "/habits" && studyMode === null && (
              <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-3 pt-3 sm:px-6">
                <p role="alert" className="text-sm text-red-700">{studyModeError}</p>
                <Button type="button" variant="outline" onClick={retrySettings}>Retry settings</Button>
              </div>
            )}
            {children(studyMode ?? false)}
          </>
        )}
      </main>
    </div>
  );
}
