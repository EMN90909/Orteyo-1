"use client";

import { useEffect, useRef, useState } from "react";
import { OrteyoLogo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type VerificationState = "loading" | "verified" | "invalid" | "missing";

export default function VerifyEmailPage() {
  const [state, setState] = useState<VerificationState>("loading");
  const [message, setMessage] = useState("Checking your verification link…");

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if(process.env.NEXT_PUBLIC_STATIC_PREVIEW==="1"){setState("missing");setMessage("Email verification requires the Orteyo server. This is a static preview.");return;}
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setState("missing");
      setMessage("This link does not contain a verification token.");
      return;
    }

    void fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setState("invalid");
        setMessage(typeof data.error === "string" ? data.error : "This verification link is invalid or expired.");
        return;
      }
      setState("verified");
      setMessage("Your email is verified. You can continue to Orteyo.");
    }).catch(() => {
      setState("invalid");
      setMessage("We could not verify this link. Please try again.");
    });
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center ort-auth px-4 py-12">
      <div className="mb-8"><OrteyoLogo href="/" /></div>
      <Card className="auth-panel">
        <CardHeader>
          <CardTitle className="text-lg">Email verification</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button className="w-full" disabled={state === "loading"} onClick={() => {
            window.location.href = state === "verified" ? "/dashboard" : "/auth/signin";
          }}>
            {state === "verified" ? "Continue to Orteyo" : "Go to sign in"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
