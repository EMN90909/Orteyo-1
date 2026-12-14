"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { OrteyoLogo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

export default function ResetPasswordPage() {
  const { toast } = useToast();
  const [step, setStep] = useState<"request" | "confirm">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const resetToken = new URLSearchParams(window.location.search).get("token");
    if (resetToken) { setToken(resetToken); setStep("confirm"); }
  }, []);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if(process.env.NEXT_PUBLIC_STATIC_PREVIEW==="1"){toast({title:"Preview only",description:"Password reset is currently unavailable in this preview.",variant:"error"});return;}
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) { toast({title:"Reset failed",description:data.error,variant:"error"}); return; }
      if (data.devResetToken) setToken(data.devResetToken);
      toast({
        title: "Reset request accepted",
        description: data.devResetToken
          ? "Development reset token pre-filled."
          : data.message || "If the account exists and email delivery is configured, reset instructions will be sent.",
        variant: "info",
      });
      setStep("confirm");
    } catch { toast({title:"Unable to connect",description:"Please try again.",variant:"error"}); } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if(process.env.NEXT_PUBLIC_STATIC_PREVIEW==="1"){toast({title:"Preview only",description:"Password reset is currently unavailable in this preview.",variant:"error"});return;}
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Reset failed", description: data.error, variant: "error" });
        return;
      }
      toast({ title: "Password updated", description: "You can now sign in.", variant: "success" });
    } catch { toast({title:"Unable to connect",description:"Please try again.",variant:"error"}); } finally {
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
          <CardTitle className="text-lg">Reset password</CardTitle>
          <CardDescription>
            {step === "request"
              ? "Enter your account email to receive a password reset token."
              : "Enter your reset token and a new password."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === "request" ? (
            <form onSubmit={requestReset} className="space-y-4">
              <Input
                type="email"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" className="w-full" loading={loading}>
                Send reset token
              </Button>
            </form>
          ) : (
            <form onSubmit={confirmReset} className="space-y-4">
              <Input
                required
                placeholder="Reset token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <Input
                type="password"
                required
                minLength={8}
                placeholder="New password (min 8 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Button type="submit" className="w-full" loading={loading}>
                Update password
              </Button>
            </form>
          )}
          <p className="mt-5 text-center text-xs text-[#70776f]">
            <Link href="/auth/signin" className="text-[#4a8f5a] hover:underline">
              Back to sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
