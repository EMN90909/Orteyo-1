import { prisma } from "@/lib/prisma";
import { decryptText } from "@/lib/crypto";

export interface AiProviderConfig {
  configured: boolean;
  provider: "openai" | "anthropic" | "gemini" | null;
  apiKey?: string;
  model?: string;
}

export async function resolveAiProviderConfig(organizationId: string): Promise<AiProviderConfig> {
  const integrations = await prisma.integration.findMany({
    where: {
      organizationId,
      providerSlug: { in: ["openai", "anthropic", "gemini"] },
      status: "CONNECTED",
    },
  });

  for (const item of integrations) {
    if (!item.encryptedConfig) continue;
    try {
      const creds = JSON.parse(decryptText(item.encryptedConfig)) as {
        apiKey?: string;
        model?: string;
      };
      if (creds.apiKey) {
        return {
          configured: true,
          provider: item.providerSlug as "openai" | "anthropic" | "gemini",
          apiKey: creds.apiKey,
          model: creds.model,
        };
      }
    } catch {
      // skip invalid encrypted config
    }
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      configured: true,
      provider: "openai",
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.AI_MODEL || "gpt-4o-mini",
    };
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      configured: true,
      provider: "anthropic",
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.AI_MODEL || "claude-3-5-sonnet-latest",
    };
  }
  if (process.env.GEMINI_API_KEY) {
    return {
      configured: true,
      provider: "gemini",
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.AI_MODEL || "gemini-2.0-flash",
    };
  }

  return { configured: false, provider: null };
}

export async function callConfiguredLlm(params: {
  config: AiProviderConfig;
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<string> {
  if (!params.config.configured || !params.config.apiKey || !params.config.provider) {
    throw new Error("No AI provider configured.");
  }

  if (params.config.provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.config.apiKey}`,
      },
      body: JSON.stringify({
        model: params.config.model || "gpt-4o-mini",
        messages: [{ role: "system", content: params.systemPrompt }, ...params.messages],
        temperature: 0.3,
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI error: ${res.status} ${await res.text()}`);
    }
    const json = (await res.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    return json.choices[0]?.message?.content || "";
  }

  if (params.config.provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": params.config.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: params.config.model || "claude-3-5-sonnet-latest",
        max_tokens: 1024,
        system: params.systemPrompt,
        messages: params.messages,
      }),
    });
    if (!res.ok) {
      throw new Error(`Anthropic error: ${res.status} ${await res.text()}`);
    }
    const json = (await res.json()) as {
      content: Array<{ text: string }>;
    };
    return json.content[0]?.text || "";
  }

  // Gemini
  const model = params.config.model || "gemini-2.0-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${params.config.apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: params.systemPrompt }] },
        contents: params.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini error: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as {
    candidates: Array<{ content: { parts: Array<{ text: string }> } }>;
  };
  return json.candidates[0]?.content?.parts?.[0]?.text || "";
}
