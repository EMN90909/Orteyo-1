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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, organizationName, country }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Signup failed", description: data.error, variant: "error" });
        return;
      }
      toast({
        title: "Workspace created",
        description: data.devVerificationToken
          ? `Dev email verification token: ${data.devVerificationToken}`
          : data.verificationEmail?.message || "Account created.",
        variant: data.verificationEmail?.status === "SENT" || data.devVerificationToken ? "success" : "error",
      });
      router.push("/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#fbfbf8] px-4 py-12">
      <div className="mb-8">
        <OrteyoLogo href="/" />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-lg">Create your Orteyo account</CardTitle>
          <CardDescription>
            Create your account, then set up your first application project.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#70776f]">Full name</label>
              <Input
                required
                placeholder="Wanjiku Mwangi"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#70776f]">Work email</label>
              <Input
                type="email"
                required
                placeholder="wanjiku@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#70776f]">Password (min 8 chars)</label>
              <Input
                type="password"
                required
                minLength={8}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="text-xs font-medium text-[#70776f]">Organization name (optional)</label>
                <Input
                  placeholder="Acme Fintech Ltd"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#70776f]">Country</label>
                <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                  <option value="KE">KE</option>
                  <option value="US">US</option>
                  <option value="GB">GB</option>
                  <option value="NG">NG</option>
                  <option value="ZA">ZA</option>
                  <option value="DE">DE</option>
                </Select>
              </div>
            </div>
            <Button type="submit" className="w-full mt-2" loading={loading}>
              Create account
            </Button>
          </form>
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
