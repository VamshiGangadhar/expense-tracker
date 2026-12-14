"use client";

import React, { useState } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import API_CONFIG from "@/lib/api-config";
import { authErrorMessage, storeAuthSession, type AuthSession } from "@/lib/auth-session";

interface SignupProps {
  onSwitchToLogin: () => void;
  onSignupSuccess: (token: string) => void;
  googleAction?: React.ReactNode;
}

export default function Signup({
  onSwitchToLogin,
  onSignupSuccess,
  googleAction,
}: SignupProps) {
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const username = formData.username.trim();
    const email = formData.email.trim().toLowerCase();
    const { password, confirmPassword } = formData;
    if (username.length < 3 || username.length > 30) {
      return setError("Enter a username with 3 to 30 characters.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return setError("Enter a valid email address.");
    }
    if (password.length < 6) return setError("Enter a password with at least 6 characters.");
    if (password !== confirmPassword) return setError("Passwords do not match.");

    setError("");
    setLoading(true);

    try {
      const { data } = await axios.post<AuthSession>(
        `${API_CONFIG.BASE_URL}/api/users/register`,
        { username, email, password },
        { timeout: 15000 }
      );
      storeAuthSession(data);
      onSignupSuccess(data.token);
    } catch (error) {
      setError(authErrorMessage(error, "Could not create your account. Try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto shadow-xl border-0">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-center text-gray-800">
          Sign Up
        </CardTitle>
        <p className="text-center text-gray-600 text-sm mt-2">
          Create your account to start tracking expenses
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div role="alert" className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={formData.username}
              onChange={handleInputChange}
              placeholder="Enter your username"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={formData.email}
              onChange={handleInputChange}
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={formData.password}
              onChange={handleInputChange}
              placeholder="Enter your password"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={formData.confirmPassword}
              onChange={handleInputChange}
              placeholder="Confirm your password"
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creating Account..." : "Sign Up"}
          </Button>

        </form>
        {googleAction}
        <p className="mt-4 text-center text-gray-600">
          Already have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="text-blue-600 hover:text-blue-800 underline"
          >
            Login here
          </button>
        </p>
      </CardContent>
    </Card>
  );
}
