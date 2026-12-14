import axios from "axios";

export interface AuthSession {
  success: boolean;
  token: string;
  user: { _id: string; username: string; email: string };
}

export function storeAuthSession(session: AuthSession) {
  if (!session?.success || typeof session.token !== "string" || !session.token || !session.user?._id) {
    throw new Error("Invalid account session");
  }
  localStorage.setItem("expense_tracker_user", JSON.stringify(session.user));
  localStorage.setItem("expense_tracker_token", session.token);
}

export function authErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message || error.response?.data?.error;
    if (typeof message === "string" && message) return message;
    if (!error.response) return "Could not reach My Tracker. Check your connection and try again.";
  }
  return fallback;
}
