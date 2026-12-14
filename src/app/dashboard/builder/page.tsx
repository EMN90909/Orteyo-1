"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  GripVertical,
  History,
  Palette,
  Plus,
  Rocket,
  Save,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/ui/empty-state";
import Link from "next/link";

const BLOCK_LIBRARY = [
  { blockType: "WELCOME", label: "Welcome Screen", defaultTitle: "Verify your identity" },
  { blockType: "PERSONAL_INFO", label: "Personal Information", defaultTitle: "Personal details" },
  { blockType: "DOCUMENT_UPLOAD", label: "Document Upload", defaultTitle: "Upload government ID" },
  { blockType: "DOCUMENT_SCAN", label: "Document Scanning", defaultTitle: "Scanning document OCR" },
  { blockType: "SELFIE_CAPTURE", label: "Selfie Capture", defaultTitle: "Take a live selfie" },
  { blockType: "LIVENESS_CHECK", label: "Liveness Check", defaultTitle: "Liveness verification" },
  { blockType: "ADDRESS_INFO", label: "Address Information", defaultTitle: "Residential address" },
  { blockType: "BUSINESS_INFO", label: "Business Information", defaultTitle: "Company registration" },
  { blockType: "REVIEW", label: "Review Screen", defaultTitle: "Review your submission" },
  { blockType: "SUCCESS", label: "Success Screen", defaultTitle: "Verification complete" },
  { blockType: "REJECTION", label: "Rejection Screen", defaultTitle: "Unable to verify" },
  { blockType: "CUSTOM_CONTENT", label: "Custom Content", defaultTitle: "Compliance notice" },
];

interface StepItem {
  blockType: string;
  title: string;
  subtitle: string;
  required: boolean;
  configJson: string;
}

interface Branding {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  fontFamily: string;
  buttonStyle: string;
  language: string;
  logoUrl: string;
}

interface FlowRecord {
  id: string;
  name: string;
  status: string;
  versions: Array<{
    id: string;
    versionNumber: number;
    status: string;
    brandingJson: string;
    createdAt: string;
    publishedAt?: string | null;
    steps: StepItem[];
  }>;
}

export default function WorkflowBuilderPage() {
  const { toast } = useToast();
  const [flows, setFlows] = useState<FlowRecord[]>([]);
  const [loadingFlows, setLoadingFlows] = useState(true);
  const [activeFlowId, setActiveFlowId] = useState<string>("");
  const [steps, setSteps] = useState<StepItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [branding, setBranding] = useState<Branding>({
    primaryColor: "#4a8f5a",
    accentColor: "#756ca0",
    backgroundColor: "#fbfbf8",
    fontFamily: "Inter",
    buttonStyle: "rounded",
    language: "en",
    logoUrl: "",
  });
  const [previewMode, setPreviewMode] = useState(false);
  const [rightTab, setRightTab] = useState<"step" | "brand">("step");
  const [saving, setSaving] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [historyVersionId, setHistoryVersionId] = useState("");

  const loadFlows = async () => {
    try {
      const res = await fetch("/api/flows");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load workflows.");
      const list: FlowRecord[] = data.flows || [];
      setFlows(list);
      if (list.length > 0 && !activeFlowId) {
        const requestedId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("flowId") : null;
        const target = (requestedId && list.find((f) => f.id === requestedId)) || list[0];
        selectFlow(target);
      }
    } finally { setLoadingFlows(false); }
  };

  useEffect(() => {
    loadFlows().catch((error) => toast({ title: "Could not load workflows", description: error instanceof Error ? error.message : "Unexpected error.", variant: "error" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectFlow = (flow: FlowRecord) => {
    setActiveFlowId(flow.id);
    const latest = flow.versions[0];
    setHistoryVersionId(latest?.id ?? "");
    setSteps(
      (latest?.steps || []).map((s) => ({
        blockType: s.blockType,
        title: s.title,
        subtitle: s.subtitle || "",
        required: s.required,
        configJson: s.configJson || "{}",
      }))
    );
    try {
      const parsed = JSON.parse(latest?.brandingJson || "{}");
      setBranding((prev) => ({ ...prev, ...parsed }));
    } catch {
      // keep defaults
    }
    setSelectedIdx(0);
  };

  const addBlock = (blockType: string, defaultTitle: string) => {
    const next: StepItem = {
      blockType,
      title: defaultTitle,
      subtitle: "Configure instructions for your user.",
      required: true,
      configJson: JSON.stringify({ condition: "always" }),
    };
    setSteps((prev) => [...prev, next]);
    setSelectedIdx(steps.length);
  };

  const moveStep = (from: number, to: number) => {
    if (to < 0 || to >= steps.length) return;
    const copy = [...steps];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    setSteps(copy);
    setSelectedIdx(to);
  };

  const removeStep = (idx: number) => {
    const copy = steps.filter((_, i) => i !== idx);
    setSteps(copy);
    setSelectedIdx(Math.max(0, idx - 1));
  };

  const updateRouting = (field: "successStepOrder" | "failureStepOrder", value: string) => {
    if (!selectedStep) return;
    let config: Record<string, unknown> = {};
    try { const parsed = JSON.parse(selectedStep.configJson); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) config = parsed; } catch { /* save validation will report malformed JSON */ }
    const current = (config.conditionalNavigation && typeof config.conditionalNavigation === "object") ? config.conditionalNavigation as Record<string, unknown> : {};
    if (value === "") delete current[field];
    else current[field] = Number(value);
    if (Object.keys(current).length) config.conditionalNavigation = current;
    else delete config.conditionalNavigation;
    const next = [...steps];
    next[selectedIdx] = { ...selectedStep, configJson: JSON.stringify(config, null, 2) };
    setSteps(next);
  };

  const getRoute = (field: "successStepOrder" | "failureStepOrder") => {
    try { return String(JSON.parse(selectedStep?.configJson || "{}").conditionalNavigation?.[field] ?? ""); }
    catch { return ""; }
  };

  const saveFlow = async () => {
    if (!activeFlowId) return false;
    setSaving(true);
    try {
      const res = await fetch(`/api/flows/${activeFlowId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandingJson: JSON.stringify(branding),
          steps,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not save workflow", description: data.error || "Check the workflow settings and try again.", variant: "error" });
        return false;
      }
      toast({ title: "Workflow draft saved", variant: "success" });
      if (data.flow) {
        setFlows((current) => current.map((flow) => flow.id === data.flow.id ? data.flow : flow));
        setHistoryVersionId(data.flow.versions?.[0]?.id ?? "");
      } else await loadFlows();
      return true;
    } catch (error) {
      toast({ title: "Could not save workflow", description: error instanceof Error ? error.message : "Unexpected save error.", variant: "error" });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publishFlow = async () => {
    if (!activeFlowId) return;
    if (!window.confirm("Publish this version? It will become the active workflow for the project.")) return;
    const saved = await saveFlow();
    if (!saved) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/flows/${activeFlowId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish" }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Workflow published", variant: "success" });
        await loadFlows();
      } else toast({ title: "Could not publish workflow", description: data.error || "Review the workflow and try again.", variant: "error" });
    } catch (error) {
      toast({ title: "Could not publish workflow", description: error instanceof Error ? error.message : "Unexpected publish error.", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const restoreVersion = async () => {
    if (!activeFlowId || !historyVersionId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/flows/${activeFlowId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "restore_version", versionId: historyVersionId }) });
      const data = await res.json();
      if (!res.ok || !data.flow) { toast({ title: "Could not restore version", description: data.error || "Try again.", variant: "error" }); return; }
      setFlows((current) => current.map((flow) => flow.id === data.flow.id ? data.flow : flow));
      selectFlow(data.flow);
      toast({ title: "Version restored as a draft", description: "The original version remains in history.", variant: "success" });
    } catch (error) {
      toast({ title: "Could not restore version", description: error instanceof Error ? error.message : "Unexpected restore error.", variant: "error" });
    } finally { setSaving(false); }
  };

  const activeFlow = flows.find((f) => f.id === activeFlowId);
  const selectedStep = steps[selectedIdx];
  const historyVersion = activeFlow?.versions.find((version) => version.id === historyVersionId);

  if (loadingFlows) return <div className="rounded-xl border border-[#e5e8e0] bg-white p-8 text-center text-sm text-[#70776f]">Loading workflows…</div>;

  if (flows.length === 0) {
    return (
      <EmptyState
        icon={<Plus className="h-5 w-5" />}
        title="Create a verification flow first"
        description="Once you create a flow, you can customize every step, validation rule, and brand theme here."
        action={
          <Link href="/dashboard/flows">
            <Button size="sm">Go to Verification Flows</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e8e0] bg-[#ffffff] px-4 py-3">
        <div className="flex items-center gap-3">
          <Select
            value={activeFlowId}
            onChange={(e) => {
              const f = flows.find((item) => item.id === e.target.value);
              if (f) selectFlow(f);
            }}
            className="w-56"
          >
            {flows.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
          {activeFlow && <StatusBadge status={activeFlow.status} />}
          <Badge variant="default">v{activeFlow?.versions[0]?.versionNumber ?? 1}</Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPreviewMode(!previewMode)}
          >
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? "Edit Canvas" : "Live Preview"}
          </Button>
          <Button variant="outline" size="sm" onClick={saveFlow} loading={saving}>
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </Button>
          <Button size="sm" onClick={publishFlow} loading={saving}>
            <Rocket className="h-3.5 w-3.5" />
            Publish
          </Button>
        </div>
      </div>

      {activeFlow && historyVersion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e8e0] bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <History className="h-4 w-4 text-[#756ca0]" />
            <span className="text-xs font-medium">Version history</span>
            <Select value={historyVersionId} onChange={(e) => setHistoryVersionId(e.target.value)} className="w-44">
              {activeFlow.versions.map((version) => <option key={version.id} value={version.id}>v{version.versionNumber} · {version.status}</option>)}
            </Select>
            <span className="text-[11px] text-[#70776f]">{new Date(historyVersion.createdAt).toLocaleString()} · {historyVersion.steps.length} steps</span>
            {historyVersionId !== activeFlow.versions[0]?.id && <Button size="sm" variant="outline" onClick={restoreVersion} loading={saving}><RotateCcw className="h-3.5 w-3.5"/>Restore as draft</Button>}
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer text-[#756ca0]">View saved steps</summary>
            <ol className="mt-2 max-h-48 space-y-1 overflow-auto rounded-lg border border-[#e5e8e0] bg-[#fbfbf8] p-3">
              {historyVersion.steps.map((step, index) => <li key={`${index}-${step.blockType}`}><span className="mr-2 font-mono text-[#756ca0]">{index + 1}.</span>{step.title} <span className="text-[#70776f]">({step.blockType}{step.required ? ", required" : ""})</span></li>)}
            </ol>
          </details>
        </div>
      )}

      {/* Three-Panel Editor */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT: Component Library */}
        <div className="lg:col-span-3 rounded-xl border border-[#e5e8e0] bg-[#ffffff] p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#70776f]">
            Block Library
          </p>
          <div className="space-y-1.5">
            {BLOCK_LIBRARY.map((b) => (
              <button
                key={b.blockType}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("orteyo/block", JSON.stringify(b))}
                onClick={() => addBlock(b.blockType, b.defaultTitle)}
                className="flex w-full items-center justify-between rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] px-3 py-2 text-left text-xs text-[#1a1d1a] hover:border-[#4a8f5a]/60 cursor-pointer transition-colors"
              >
                <span>{b.label}</span>
                <Plus className="h-3.5 w-3.5 text-[#70776f]" />
              </button>
            ))}
          </div>
        </div>

        {/* CENTER: Visual Canvas or Live Preview */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const raw = e.dataTransfer.getData("orteyo/block");
            if (raw) {
              const parsed = JSON.parse(raw);
              addBlock(parsed.blockType, parsed.defaultTitle);
            }
          }}
          className="lg:col-span-5 rounded-xl border border-[#e5e8e0] bg-[#f4f5ef] p-5 min-h-[540px]"
        >
          {previewMode ? (
            <div
              className="mx-auto max-w-sm rounded-2xl border border-[#e5e8e0] p-6 shadow-2xl"
              style={{ backgroundColor: branding.backgroundColor }}
            >
              <div className="flex items-center justify-between border-b border-[#e5e8e0] pb-3">
                <span className="text-xs font-semibold">
                  {activeFlow?.name} ({branding.language.toUpperCase()})
                </span>
                <span className="text-[11px] text-[#70776f]">
                  Step {selectedIdx + 1} / {Math.max(1, steps.length)}
                </span>
              </div>
              {selectedStep ? (
                <div className="py-8 space-y-4">
                  <Badge variant="purple">{selectedStep.blockType}</Badge>
                  <h3 className="text-lg font-semibold">{selectedStep.title}</h3>
                  <p className="text-xs text-[#70776f]">{selectedStep.subtitle}</p>
                  <button
                    onClick={() =>
                      setSelectedIdx((prev) => (prev + 1 < steps.length ? prev + 1 : 0))
                    }
                    className={`w-full py-2.5 text-xs font-semibold text-white cursor-pointer ${
                      branding.buttonStyle === "pill" ? "rounded-full" : "rounded-lg"
                    }`}
                    style={{ backgroundColor: branding.primaryColor }}
                  >
                    Continue
                  </button>
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-[#70776f]">Add steps to preview.</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#70776f]">
                  Workflow Canvas ({steps.length} steps)
                </p>
                <span className="text-[11px] text-[#70776f]">Drag blocks or click to add</span>
              </div>

              {steps.map((s, idx) => (
                <div key={`${s.blockType}-${idx}`}>
                  <div
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null && dragIdx !== idx) {
                        moveStep(dragIdx, idx);
                      }
                      setDragIdx(null);
                    }}
                    onClick={() => setSelectedIdx(idx)}
                    className={`flex items-center justify-between rounded-xl border p-3.5 cursor-pointer transition-colors ${
                      selectedIdx === idx
                        ? "border-[#4a8f5a] bg-[#ffffff]"
                        : "border-[#e5e8e0] bg-[#ffffff]/60 hover:border-[#b9c2b8]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <GripVertical className="h-4 w-4 text-[#70776f] shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-[#4a8f5a]">
                            0{idx + 1}
                          </span>
                          <span className="text-xs font-semibold truncate">{s.title}</span>
                          {s.required && <Badge variant="default">Required</Badge>}
                        </div>
                        <p className="text-[11px] text-[#70776f] truncate">{s.blockType}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveStep(idx, idx - 1);
                        }}
                        className="p-1 text-[#70776f] hover:text-[#1a1d1a]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveStep(idx, idx + 1);
                        }}
                        className="p-1 text-[#70776f] hover:text-[#1a1d1a]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeStep(idx);
                        }}
                        className="p-1 text-[#70776f] hover:text-[#c64843]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {idx < steps.length - 1 && (
                    <div className="mx-auto h-4 w-px bg-[#e5e8e0]" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Selected Step & Branding Settings */}
        <div className="lg:col-span-4 rounded-xl border border-[#e5e8e0] bg-[#ffffff] p-4 space-y-4">
          <div className="flex gap-2 border-b border-[#e5e8e0] pb-3">
            <button
              onClick={() => setRightTab("step")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                rightTab === "step" ? "bg-[#4a8f5a] text-white" : "text-[#70776f]"
              }`}
            >
              Step Settings
            </button>
            <button
              onClick={() => setRightTab("brand")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                rightTab === "brand" ? "bg-[#4a8f5a] text-white" : "text-[#70776f]"
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              Appearance
            </button>
          </div>

          {rightTab === "step" && selectedStep ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-[#70776f]">Title</label>
                <Input
                  value={selectedStep.title}
                  onChange={(e) => {
                    const copy = [...steps];
                    copy[selectedIdx] = { ...selectedStep, title: e.target.value };
                    setSteps(copy);
                  }}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#70776f]">Instructions / Subtitle</label>
                <Textarea
                  value={selectedStep.subtitle}
                  onChange={(e) => {
                    const copy = [...steps];
                    copy[selectedIdx] = { ...selectedStep, subtitle: e.target.value };
                    setSteps(copy);
                  }}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#1a1d1a] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedStep.required}
                  onChange={(e) => {
                    const copy = [...steps];
                    copy[selectedIdx] = { ...selectedStep, required: e.target.checked };
                    setSteps(copy);
                  }}
                />
                Step is mandatory
              </label>
              <div className="space-y-1">
                <label className="text-xs text-[#70776f]">Validation & step configuration (JSON)</label>
                <Textarea
                  className="font-mono text-xs"
                  value={selectedStep.configJson}
                  onChange={(e) => {
                    const copy = [...steps];
                    copy[selectedIdx] = { ...selectedStep, configJson: e.target.value };
                    setSteps(copy);
                  }}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {([ ["successStepOrder", "On success, go to"], ["failureStepOrder", "On failure, go to"] ] as const).map(([field, label]) => (
                  <label key={field} className="space-y-1 text-xs text-[#70776f]">{label}
                    <Select value={getRoute(field)} onChange={(e) => updateRouting(field, e.target.value)}>
                      <option value="">Default next step</option>
                      {steps.map((step, index) => index !== selectedIdx && <option key={index} value={index}>{index + 1}. {step.title || step.blockType}</option>)}
                    </Select>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#70776f]">Primary Color</label>
                  <Input
                    type="color"
                    value={branding.primaryColor}
                    onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#70776f]">Background</label>
                  <Input
                    type="color"
                    value={branding.backgroundColor}
                    onChange={(e) => setBranding({ ...branding, backgroundColor: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#70776f]">Button Style</label>
                <Select
                  value={branding.buttonStyle}
                  onChange={(e) => setBranding({ ...branding, buttonStyle: e.target.value })}
                >
                  <option value="rounded">Rounded</option>
                  <option value="pill">Pill</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#70776f]">Language</label>
                <Select
                  value={branding.language}
                  onChange={(e) => setBranding({ ...branding, language: e.target.value })}
                >
                  <option value="en">English (EN)</option>
                  <option value="sw">Swahili (SW)</option>
                  <option value="fr">French (FR)</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#70776f]">Brand Logo URL</label>
                <Input
                  placeholder="https://..."
                  value={branding.logoUrl}
                  onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
