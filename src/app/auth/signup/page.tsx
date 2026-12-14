"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OrteyoLogo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

export default function SignUpPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [country, setCountry] = useState("KE");
  const [loading, setLoading] = useState(false);
  const [step,setStep] = useState(0);
  const [error,setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); if(step===1){setStep(2);return;} setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, organizationName: organizationName.trim() || undefined, country }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        return;
      }
      toast({
        title: "Workspace created",
        description: data.devVerificationToken
          ? `Dev email verification token: ${data.devVerificationToken}`
          : "Welcome to Orteyo.",
        variant: "success",
      });
      router.push("/dashboard/projects?new=1");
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
          <CardTitle className="text-lg">{["Welcome to Orteyo.","Create your account.","Create a workspace."][step]}</CardTitle>
          <CardDescription>
            {["Build verification into products people trust.","Use your work email to get started.","A workspace keeps your team and projects together."][step]}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step===0 ? <Button className="w-full" onClick={()=>setStep(1)}>Get started</Button> : <form onSubmit={handleSubmit} className="space-y-3.5">
            {step===1 ? <>
            <div className="space-y-1">
              <label htmlFor="signup-name" className="text-xs font-medium text-[#70776f]">Full name</label>
              <Input
                id="signup-name" autoComplete="name" minLength={2} maxLength={80} required
                placeholder="Wanjiku Mwangi"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="signup-email" className="text-xs font-medium text-[#70776f]">Work email</label>
              <Input
                id="signup-email" autoComplete="email" type="email"
                required
                placeholder="wanjiku@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="signup-password" className="text-xs font-medium text-[#70776f]">Password (min 8 chars)</label>
              <Input
                id="signup-password" autoComplete="new-password" maxLength={128} type="password"
                required
                minLength={8}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            </> : <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label htmlFor="signup-org" className="text-xs font-medium text-[#70776f]">Organization name (optional)</label>
                <Input
                  id="signup-org" minLength={2} maxLength={80} placeholder="Acme Fintech Ltd"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="signup-country" className="text-xs font-medium text-[#70776f]">Country</label>
                <Select id="signup-country" value={country} onChange={(e) => setCountry(e.target.value)}>
                  <option value="KE">KE</option>
                  <option value="US">US</option>
                  <option value="GB">GB</option>
                  <option value="NG">NG</option>
                  <option value="ZA">ZA</option>
                  <option value="DE">DE</option>
                </Select>
              </div>
            </div>
            }
            {error && <p role="alert" className="auth-error">{error}</p>}
            <Button type="submit" className="w-full mt-2" loading={loading}>
              {step===1 ? "Continue" : "Create workspace"}
            </Button><Button type="button" variant="ghost" className="w-full" disabled={loading} onClick={()=>setStep(step-1)}>Back</Button>
          </form>}
          <div className="mt-8 flex justify-center gap-2" aria-label={`Step ${step+1} of 3`}>{[0,1,2].map(n=><span key={n} className={`h-2 w-2 rounded-full ${n===step?"bg-[#CFED83]":"bg-[#465049]"}`}/>)}</div>
          <p className="mt-5 text-center text-xs text-[#70776f]">
            Already have an account?{" "}
            <Link href="/auth/signin" className="text-[#4a8f5a] hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
