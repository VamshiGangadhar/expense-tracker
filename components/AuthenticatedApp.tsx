"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import axios from "axios";
import AuthWrapper from "@/components/auth/AuthWrapper";
import ExpenseTracker from "@/components/expense-tracker";
import { EMITracker } from "@/components/emi-tracker";
import SavingsTracker from "@/components/savings-tracker";
import LendingTracker from "@/components/lending-tracker";
import MonthlyExpenseSheet from "@/components/monthly-expense-sheet";
import DailyHabits from "@/components/daily-habits";
import DietTracker from "@/components/diet-tracker";
import WorkoutTracker from "@/components/workout-tracker";
import TodoList from "@/components/todo-list";
import WaterTracker from "@/components/water-tracker";
import { deviceAccountId } from "@/lib/device-account";

export default function AuthenticatedApp() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const pathname = usePathname();

  // Initialize token from localStorage on component mount
  useEffect(() => {
    const savedToken = localStorage.getItem("expense_tracker_token");
    if (savedToken) {
      setAuthToken(savedToken);
    }
  }, []);

  // Set up axios interceptor to include auth token in all requests
  useEffect(() => {
    if (authToken) {
      // Set default authorization header for all axios requests
      axios.defaults.headers.common["Authorization"] = `Bearer ${authToken}`;
    } else {
      // Remove authorization header
      delete axios.defaults.headers.common["Authorization"];
    }
  }, [authToken]);

  const renderContent: React.ComponentProps<typeof AuthWrapper>["children"] = (studyMode, measurements, onMeasurementsChange) => {
    switch (pathname) {
      case "/emi":
        return <EMITracker />;
      case "/savings":
        return <SavingsTracker />;
      case "/lending":
        return <LendingTracker />;
      case "/monthly-sheet":
        return <MonthlyExpenseSheet />;
      case "/habits":
        return <DailyHabits studyMode={studyMode} />;
      case "/diet":
        return <DietTracker />;
      case "/todo": {
        const accountId = deviceAccountId(authToken);
        return <TodoList key={accountId} accountId={accountId} />;
      }
      case "/water": {
        const accountId = deviceAccountId(authToken);
        return <WaterTracker key={accountId} accountId={accountId} />;
      }
      case "/workouts": {
        const accountId = deviceAccountId(authToken);
        return <WorkoutTracker key={accountId} accountId={accountId} measurements={measurements} onMeasurementsChange={onMeasurementsChange} />;
      }
      default:
        return <ExpenseTracker />;
    }
  };

  return (
    <AuthWrapper onAuthSuccess={setAuthToken}>
      {renderContent}
    </AuthWrapper>
  );
}
