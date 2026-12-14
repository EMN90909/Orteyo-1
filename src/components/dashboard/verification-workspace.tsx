"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Building2,
  Camera,
  CheckCircle2,
  Eye,
  FileText,
  ScanFace,
  ShieldCheck,
  Upload,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime } from "@/lib/utils";

interface VerificationRow {
  id: string;
  reference: string;
  type: string;
  status: string;
  providerMode: string;
  servedFromCache: boolean;
  riskScore: number;
  riskIndicatorsJson: string;
  costCents: number;
  createdAt: string;
  individual?: {
    fullName: string;
    documentType: string;
    nationality: string;
    documentNumber: string;
  } | null;
  business?: {
    companyName: string;
    registrationNumber: string;
    country: string;
    registrationStatus: string;
  } | null;
  results?: Array<{
    id: string;
    category: string;
    status: string;
    provider: string;
    providerMode: string;
    confidence: number | null;
    extractedDataJson: string | null;
    checksJson: string | null;
    summary: string | null;
  }>;
  documents?: Array<{
    id: string;
    kind: string;
    fileName: string;
    sizeBytes: number;
    retentionExpiresAt: string;
  }>;
}

export function VerificationWorkspace({historyOnly=false}:{historyOnly?:boolean}) {
  const { toast } = useToast();
  const [verifications, setVerifications] = useState<VerificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"individual" | "business">("individual");
  const [selected, setSelected] = useState<VerificationRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Individual form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [documentType, setDocumentType] = useState("NATIONAL_ID");
  const [documentNumber, setDocumentNumber] = useState("");
  const [nationality, setNationality] = useState("KE");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [selfieMethod, setSelfieMethod] = useState<"LIVE_CAMERA" | "STATIC_UPLOAD" | "NONE">("NONE");
  const [selfieBlob, setSelfieBlob] = useState<Blob | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Business form
  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [country, setCountry] = useState("KE");
  const [address, setAddress] = useState("");
  const [bypassCache, setBypassCache] = useState(false);

  // Manual review
  const [reviewNote, setReviewNote] = useState("");

  const loadVerifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/verifications");
      const data = await res.json();
      if(!res.ok) throw new Error(data.error || "Unable to load verifications");
      setVerifications(data.verifications || []);
    } catch(error) {
      toast({title:"Unable to load verifications",description:error instanceof Error?error.message:undefined,variant:"error"});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVerifications();
    if(historyOnly){const id=new URLSearchParams(window.location.search).get("id");if(id)void inspectDetail(id);}
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setCameraError(
        "Camera permission denied or unavailable. You can still submit document verification without live selfie."
      );
    }
  };

  const captureSelfie = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 480;
    canvas.height = videoRef.current.videoHeight || 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) {
        setSelfieBlob(blob);
        setSelfieMethod("LIVE_CAMERA");
        streamRef.current?.getTracks().forEach((t) => t.stop());
        setCameraActive(false);
        toast({ title: "Live selfie captured", variant: "success" });
      }
    }, "image/jpeg", 0.9);
  };

  const submitIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("fullName", fullName);
      fd.append("email", email);
      fd.append("documentType", documentType);
      fd.append("documentNumber", documentNumber);
      fd.append("nationality", nationality);
      fd.append("selfieCaptureMethod", selfieMethod);
      fd.append("livenessChallengePassed", selfieMethod === "LIVE_CAMERA" ? "true" : "false");
      if (docFile) fd.append("documentFile", docFile);
      if (selfieBlob) fd.append("selfieFile", new File([selfieBlob], "live-selfie.jpg", { type: "image/jpeg" }));

      const res = await fetch("/api/verifications", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Verification error", description: data.error, variant: "error" });
        return;
      }
      toast({
        title: `Verification ${data.verification.status}`,
        description: `Reference ${data.verification.reference}`,
        variant: data.verification.status === "VERIFIED" ? "success" : "info",
      });
      setFullName("");
      setDocumentNumber("");
      setDocFile(null);
      setSelfieBlob(null);
      setSelfieMethod("NONE");
      await loadVerifications();
    } finally {
      setSubmitting(false);
    }
  };

  const submitBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "BUSINESS",
          companyName,
          registrationNumber,
          country,
          address,
          bypassCache,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Business verification error", description: data.error, variant: "error" });
        return;
      }
      toast({
        title: data.servedFromCache ? "Verified from Smart Cache" : `Business ${data.verification.status}`,
        description: data.servedFromCache
          ? `Saved ${formatCurrency(data.costSavedCents)} in lookup costs`
          : `Reference ${data.verification.reference}`,
        variant: "success",
      });
      setCompanyName("");
      setRegistrationNumber("");
      await loadVerifications();
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualReview = async (verificationId: string, decision: "VERIFIED" | "REJECTED") => {
    const res = await fetch("/api/verifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verificationId, decision, note: reviewNote }),
    });
    if (res.ok) {
      toast({ title: `Marked as ${decision}`, variant: "success" });
      setReviewNote("");
      setSelected(null);
      await loadVerifications();
    }
  };

  const inspectDetail = async (id: string) => {
    try { const res = await fetch(`/api/verifications/${encodeURIComponent(id)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Unable to open verification");
    setSelected(data.verification); } catch(error){toast({title:"Unable to open verification",description:error instanceof Error?error.message:undefined,variant:"error"});}
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{historyOnly?"Verification history":"Verification"}</h1>
        <p className="text-xs text-[#70776f]">
          {historyOnly?"Review records and decisions for the selected project.":"Run individual KYC and business KYB verifications."}
        </p>
      </div>

      <div className={historyOnly?"space-y-6":"grid grid-cols-1 gap-6 lg:grid-cols-12"}>
        {/* New Verification Panel */}
        {!historyOnly&&<Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2 border-b border-[#e5e8e0] pb-3">
              <button
                onClick={() => setTab("individual")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  tab === "individual"
                    ? "bg-[#4a8f5a] text-white"
                    : "bg-[#f4f5ef] text-[#70776f]"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Individual KYC
              </button>
              <button
                onClick={() => setTab("business")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  tab === "business"
                    ? "bg-[#4a8f5a] text-white"
                    : "bg-[#f4f5ef] text-[#70776f]"
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Business KYB
              </button>
            </div>
          </CardHeader>
          <CardContent>
            {tab === "individual" ? (
              <form onSubmit={submitIndividual} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs text-[#70776f]">Full Name *</label>
                  <Input
                    required
                    placeholder="Amina Wanjiku Kamau"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-[#70776f]">Document Type</label>
                    <Select value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                      <option value="NATIONAL_ID">National ID</option>
                      <option value="PASSPORT">Passport</option>
                      <option value="DRIVING_LICENCE">Driving Licence</option>
                      <option value="OTHER">Other Government ID</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#70776f]">Nationality</label>
                    <Input
                      placeholder="KE"
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-[#70776f]">Document Number</label>
                    <Input
                      placeholder="KE-34892014"
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#70776f]">Email (optional)</label>
                    <Input
                      type="email"
                      placeholder="amina@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                {/* Encrypted Document Upload */}
                <div className="space-y-1.5">
                  <label className="text-xs text-[#70776f]">
                    Identity Document (JPEG, PNG, WebP, PDF — encrypted at rest)
                  </label>
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#e5e8e0] bg-[#f4f5ef] px-3 py-2.5 text-xs text-[#70776f] hover:border-[#4a8f5a]/60">
                    <span className="flex items-center gap-2 truncate">
                      <Upload className="h-3.5 w-3.5 text-[#4a8f5a]" />
                      {docFile ? docFile.name : "Choose document file..."}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                {/* Live Selfie & Liveness */}
                <div className="rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium flex items-center gap-1.5">
                      <ScanFace className="h-3.5 w-3.5 text-[#756ca0]" />
                      Live Selfie & Liveness
                    </span>
                    {selfieBlob && <Badge variant="success">Live Capture Ready</Badge>}
                  </div>

                  {cameraActive ? (
                    <div className="space-y-2">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full rounded-lg border border-[#e5e8e0] bg-black aspect-video object-cover"
                      />
                      <p className="text-[11px] text-[#70776f]">
                        Center your face in good lighting and click Capture.
                      </p>
                      <Button type="button" size="sm" onClick={captureSelfie} className="w-full">
                        Capture Live Selfie
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="secondary" size="sm" onClick={startCamera}>
                        <Camera className="h-3.5 w-3.5" />
                        Open Camera
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelfieMethod("STATIC_UPLOAD");
                          toast({
                            title: "Static upload selected",
                            description: "Note: Orteyo rejects static uploads for liveness verification.",
                            variant: "info",
                          });
                        }}
                      >
                        Test Static Spoof Rejection
                      </Button>
                    </div>
                  )}
                  {cameraError && <p className="text-[11px] text-[#b67b2e]">{cameraError}</p>}
                </div>

                <Button type="submit" className="w-full" loading={submitting}>
                  Run Individual Verification
                </Button>
              </form>
            ) : (
              <form onSubmit={submitBusiness} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs text-[#70776f]">Company Name *</label>
                  <Input
                    required
                    placeholder="Savannah Logistics Ltd"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-[#70776f]">Registration Number *</label>
                    <Input
                      required
                      placeholder="PVT-2021-88412"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#70776f]">Country *</label>
                    <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                      <option value="KE">Kenya (KE)</option>
                      <option value="GB">United Kingdom (GB)</option>
                      <option value="US">United States (US)</option>
                      <option value="NG">Nigeria (NG)</option>
                      <option value="ZA">South Africa (ZA)</option>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#70776f]">Business Address</label>
                  <Input
                    placeholder="Westlands Commercial Centre, Nairobi"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#70776f] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bypassCache}
                    onChange={(e) => setBypassCache(e.target.checked)}
                    className="rounded border-[#e5e8e0]"
                  />
                  Bypass intelligent cache (force fresh registry lookup)
                </label>
                <Button type="submit" className="w-full" loading={submitting}>
                  Verify Business Entity
                </Button>
              </form>
            )}
          </CardContent>
        </Card>}

        {/* Verifications List & Detail */}
        <Card className={historyOnly?"w-full":"lg:col-span-7"}>
          <CardHeader>
            <CardTitle>Verification History</CardTitle>
            <CardDescription>Click any record to inspect OCR, authenticity, liveness, or review.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : verifications.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-5 w-5" />}
                title="No verifications yet"
                description={historyOnly?"New verification records will appear here.":"Submit an individual or business verification to see results."}
              />
            ) : (
              <div className="space-y-2">
                {verifications.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => inspectDetail(v.id)}
                    className="flex items-center justify-between rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-4 py-3 hover:border-[#4a8f5a]/50 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#1a1d1a]">{v.reference}</span>
                        <Badge variant="default">{v.type}</Badge>
                        {v.servedFromCache && <Badge variant="success">CACHED</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-[#70776f] truncate">
                        {v.individual?.fullName || v.business?.companyName || "Unknown"} •{" "}
                        {formatDateTime(v.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusBadge status={v.status} />
                      <Eye className="h-4 w-4 text-[#70776f]" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Selected Verification Detail Modal/Card */}
      {selected && (
        <Card className="border-[#4a8f5a]/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                Verification {selected.reference}
                <StatusBadge status={selected.status} />
                <StatusBadge status={selected.providerMode} />
              </CardTitle>
              <CardDescription>
                Risk score: {selected.riskScore}/100 • Cost: {formatCurrency(selected.costCents)}
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
              Close
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {selected.results?.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{r.category}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-[11px] text-[#70776f]">{r.summary}</p>
                  {r.extractedDataJson && (
                    <pre className="mt-2 overflow-x-auto rounded bg-[#fbfbf8] p-2 font-mono text-[10px] text-[#1a1d1a]">
                      {JSON.stringify(JSON.parse(r.extractedDataJson), null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>

            {selected.documents && selected.documents.length > 0 && (
              <div className="rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] p-3.5">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#4a8f5a]" />
                  Encrypted Temporary Documents
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selected.documents.map((d) => (
                    <a
                      key={d.id}
                      href={(d as unknown as { signedDownloadUrl?: string }).signedDownloadUrl || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded border border-[#e5e8e0] bg-[#ffffff] px-2.5 py-1 text-xs hover:border-[#4a8f5a]"
                    >
                      {d.kind}: {d.fileName} (expires {formatDateTime(d.retentionExpiresAt)})
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Manual Review Controls */}
            <div className="rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] p-4 space-y-3">
              <p className="text-xs font-semibold">Manual Review Decision</p>
              <Textarea
                placeholder="Reviewer note (audit logged)..."
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleManualReview(selected.id, "VERIFIED")}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve (Verified)
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleManualReview(selected.id, "REJECTED")}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
