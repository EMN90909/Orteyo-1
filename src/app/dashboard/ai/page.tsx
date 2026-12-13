"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, Plug, Send, Sparkles, Terminal } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

interface Message {
  id: string;
  role: string;
  content: string;
}

const SUGGESTIONS = [
  "Create a verification flow for a financial services application.",
  "Add passport verification and make live selfie mandatory.",
  "Explain why a verification might be marked NEEDS_REVIEW.",
  "Help me configure an HMAC-verified webhook handler.",
];

export default function CharlotteAiPage() {
  const { toast } = useToast();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetch("/api/ai/charlotte")
      .then((r) => r.json())
      .then((d) => {
        setConfigured(Boolean(d.configured));
        setProvider(d.provider || null);
        if (d.conversations?.[0]) {
          setConversationId(d.conversations[0].id);
          setMessages(d.conversations[0].messages || []);
        }
      });
  }, []);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    setSending(true);
    const userMsg: Message = { id: `tmp-${Date.now()}`, role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    try {
      const res = await fetch("/api/ai/charlotte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Charlotte AI", description: data.message || data.error, variant: "error" });
        return;
      }
      setConversationId(data.conversationId);
      setMessages((prev) => [...prev, data.message]);
    } finally {
      setSending(false);
    }
  };

  const applySuggestedFlow = async (content: string) => {
    const match = content.match(/```orteyo-flow\s*([\s\S]*?)```/);
    if (!match) return;
    try {
      const flow = JSON.parse(match[1]);
      const res = await fetch("/api/ai/charlotte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_create_flow", flow }),
      });
      if (res.ok) {
        toast({
          title: "Flow saved as Draft",
          description: "Review and publish it in the Workflow Builder.",
          variant: "success",
        });
      }
    } catch {
      toast({ title: "Could not parse flow draft", variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Bot className="h-5 w-5 text-[#756ca0]" />
            Charlotte AI & MCP Automation
          </h1>
          <p className="text-xs text-[#70776f]">
            Configure verification workflows, troubleshoot results, and connect ChatGPT or Claude via MCP.
          </p>
        </div>
        {configured && <Badge variant="purple">Provider: {provider}</Badge>}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Charlotte AI Assistant</CardTitle>
            <CardDescription>
              Project-aware assistant with controlled tool access (never accesses raw ID documents).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {configured === false ? (
              <div className="rounded-xl border border-dashed border-[#e5e8e0] bg-[#f4f5ef] p-8 text-center space-y-3">
                <Sparkles className="mx-auto h-6 w-6 text-[#756ca0]" />
                <h3 className="text-sm font-semibold">AI Provider Setup Required</h3>
                <p className="mx-auto max-w-md text-xs text-[#70776f]">
                  No LLM credentials are currently configured. Connect OpenAI, Anthropic Claude, or
                  Google Gemini in Integrations (or set <code className="text-[#1a1d1a]">OPENAI_API_KEY</code> /{" "}
                  <code className="text-[#1a1d1a]">ANTHROPIC_API_KEY</code> /{" "}
                  <code className="text-[#1a1d1a]">GEMINI_API_KEY</code>) to activate Charlotte AI.
                </p>
                <Link href="/dashboard/integrations">
                  <Button size="sm">
                    <Plug className="h-3.5 w-3.5" />
                    Configure AI Provider
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-80 overflow-y-auto rounded-lg border border-[#e5e8e0] bg-[#f4f5ef] p-4 space-y-3">
                  {messages.length === 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs text-[#70776f]">Try asking Charlotte AI:</p>
                      <div className="flex flex-wrap gap-2">
                        {SUGGESTIONS.map((s) => (
                          <button
                            key={s}
                            onClick={() => sendMessage(s)}
                            className="rounded-lg border border-[#e5e8e0] bg-[#ffffff] px-3 py-1.5 text-left text-xs hover:border-[#756ca0]/60 cursor-pointer"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg p-3 text-xs leading-relaxed whitespace-pre-wrap ${
                          m.role === "user"
                            ? "ml-8 bg-[#4a8f5a]/15 border border-[#4a8f5a]/30 text-[#1a1d1a]"
                            : "mr-8 bg-[#ffffff] border border-[#e5e8e0] text-[#1a1d1a]"
                        }`}
                      >
                        {m.content}
                        {m.role === "assistant" && m.content.includes("```orteyo-flow") && (
                          <div className="mt-3 pt-2 border-t border-[#e5e8e0]">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => applySuggestedFlow(m.content)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#4ca56a]" />
                              Confirm & Save Draft Flow
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage(input);
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Ask Charlotte AI to design a flow or explain a verification..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <Button type="submit" loading={sending}>
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </form>
              </div>
            )}
          </CardContent>
        </Card>

        {/* MCP Setup Panel */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#4a8f5a]" />
              MCP Server Integration
            </CardTitle>
            <CardDescription>
              Connect Claude Desktop or ChatGPT to Orteyo tools
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[#70776f]">
            <p>
              Endpoint: <code className="text-[#1a1d1a]">POST /api/mcp</code>
            </p>
            <p>
              Stdio runner: <code className="text-[#1a1d1a]">npm run mcp</code>
            </p>
            <div className="rounded-lg border border-[#e5e8e0] bg-[#fbfbf8] p-3 font-mono text-[11px] text-[#1a1d1a] overflow-x-auto">
{`{
  "mcpServers": {
    "orteyo": {
      "command": "npm",
      "args": ["run", "mcp"],
      "env": {
        "ORTEYO_API_KEY": "ort_test_..."
      }
    }
  }
}`}
            </div>
            <p className="text-[11px]">
              Available tools: <code className="text-[#1a1d1a]">create_individual_verification</code>,{" "}
              <code className="text-[#1a1d1a]">create_business_verification</code>,{" "}
              <code className="text-[#1a1d1a]">get_verification_status</code>,{" "}
              <code className="text-[#1a1d1a]">list_verifications</code>,{" "}
              <code className="text-[#1a1d1a]">get_verification_analytics</code>,{" "}
              <code className="text-[#1a1d1a]">create_verification_flow</code>.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
