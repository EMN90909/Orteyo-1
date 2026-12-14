"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/empty-state";

interface MemberItem {
  id: string;
  role: string;
  user: { id: string; name: string; email: string };
}

interface InvitationItem {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

export default function TeamPage() {
  const { toast } = useToast();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("DEVELOPER");
  const [inviteToken, setInviteToken] = useState("");

  const acceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/organizations/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accept_invitation", token: inviteToken }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Could not accept invitation", description: data.error, variant: "error" });
      return;
    }
    toast({ title: "Invitation accepted", variant: "success" });
    setInviteToken("");
    window.location.reload();
  };

  const load = async () => {
    setLoading(true);
    fetch("/api/organizations/members")
      .then((r) => r.json())
      .then((d) => {
        setMembers(d.members || []);
        setInvitations(d.invitations || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/organizations/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Invite failed", description: data.error, variant: "error" });
      return;
    }
    toast({
      title: "Invitation created",
      description: data.devInviteToken ? `Dev token: ${data.devInviteToken}` : undefined,
      variant: "success",
    });
    setEmail("");
    load();
  };

  const updateRole = async (memberId: string, newRole: string) => {
    const res = await fetch("/api/organizations/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_role", memberId, role: newRole }),
    });
    if (res.ok) {
      toast({ title: "Role updated", variant: "success" });
      load();
    }
  };

  const removeMember = async (memberId: string) => {
    await fetch(`/api/organizations/members?memberId=${memberId}`, { method: "DELETE" });
    toast({ title: "Member removed", variant: "info" });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Team & Role-Based Access</h1>
        <p className="text-xs text-[#70776f]">
          Invite teammates and enforce Owner, Admin, Developer, Analyst, and Viewer permissions.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invite Team Member</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={invite} className="flex flex-col gap-3 sm:flex-row">
            <Input
              type="email"
              required
              placeholder="teammate@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1"
            />
            <Select value={role} onChange={(e) => setRole(e.target.value)} className="sm:w-44">
              <option value="ADMIN">Admin</option>
              <option value="DEVELOPER">Developer</option>
              <option value="ANALYST">Analyst</option>
              <option value="VIEWER">Viewer</option>
            </Select>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Send Invite
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#4a8f5a]" />
            Organization Members
          </CardTitle>
          <CardDescription>{members.length} active members</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <div className="space-y-2">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-[#1a1d1a]">{m.user.name}</p>
                    <p className="text-[#70776f]">{m.user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={m.role}
                      disabled={m.role === "OWNER"}
                      onChange={(e) => updateRole(m.id, e.target.value)}
                      className="w-32 h-8 text-xs"
                    >
                      <option value="OWNER">OWNER</option>
                      <option value="ADMIN">ADMIN</option>
                      <option value="DEVELOPER">DEVELOPER</option>
                      <option value="ANALYST">ANALYST</option>
                      <option value="VIEWER">VIEWER</option>
                    </Select>
                    {m.role !== "OWNER" && (
                      <Button variant="ghost" size="sm" onClick={() => removeMember(m.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-[#c64843]" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-4 py-2.5 text-xs"
              >
                <span>{inv.email}</span>
                <Badge variant="warning">{inv.role}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Accept an Organization Invitation</CardTitle>
          <CardDescription>Paste an invitation token to join another organization.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={acceptInvite} className="flex gap-2">
            <Input
              required
              placeholder="Paste invitation token"
              value={inviteToken}
              onChange={(e) => setInviteToken(e.target.value)}
            />
            <Button type="submit" variant="secondary">
              Accept Invite
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
