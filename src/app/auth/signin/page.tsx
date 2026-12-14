"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OrteyoLogo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

export default function SignInPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to sign in.");
        return;
      }
      toast({ title: "Welcome back", variant: "success" });
      router.push("/dashboard");
      router.refresh();
    } catch { setError("Unable to connect. Please try again."); } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center ort-auth px-4 py-12">
      <div className="mb-8">
        <OrteyoLogo href="/" />
      </div>
      <Card className="auth-panel">
        <CardHeader>
          <CardTitle className="text-lg">Welcome back.</CardTitle>
          <CardDescription>Access your organization verification workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="signin-email" className="text-xs font-medium text-[#70776f]">Work email</label>
              <Input
                id="signin-email" autoComplete="email" type="email"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="signin-password" className="text-xs font-medium text-[#70776f]">Password</label>
                <Link
                  href="/auth/reset-password"
                  className="text-xs text-[#4a8f5a] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="signin-password" autoComplete="current-password" type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p role="alert" className="auth-error">{error}</p>}
            <Button type="submit" className="w-full" loading={loading}>
              Sign in
            </Button>
          </form>
          <p className="mt-5 text-center text-xs text-[#70776f]">
            Don&apos;t have an organization yet?{" "}
            <Link href="/auth/signup" className="text-[#4a8f5a] hover:underline">
              Create account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
