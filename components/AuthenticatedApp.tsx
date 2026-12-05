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

  const renderContent = (studyMode: boolean) => {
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
