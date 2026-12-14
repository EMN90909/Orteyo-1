type AuthEmailKind = "EMAIL_VERIFICATION" | "PASSWORD_RESET";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);
}

export function buildAuthEmailHtml(kind: AuthEmailKind, name: string, link: string): string {
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(link);
  const action = kind === "EMAIL_VERIFICATION" ? "Verify your email" : "Reset your password";
  return `<p>Hello ${safeName},</p><p><a href="${safeLink}">${action}</a></p><p>If you did not request this, you can ignore this message.</p>`;
}

export function isEmailProviderConfigured(): boolean {
  return process.env.EMAIL_PROVIDER === "resend"
    && Boolean(process.env.RESEND_API_KEY?.trim())
    && Boolean(process.env.EMAIL_FROM?.trim());
}

export async function sendAuthEmail(params: {
  to: string;
  name: string;
  kind: AuthEmailKind;
  token: string;
  idempotencyKey: string;
}): Promise<void> {
  if (process.env.EMAIL_PROVIDER !== "resend") {
    throw new Error("Email delivery is not configured. Set EMAIL_PROVIDER=resend.");
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!apiKey || !from || !appUrl) {
    throw new Error("Resend email delivery requires RESEND_API_KEY, EMAIL_FROM, and NEXT_PUBLIC_APP_URL.");
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(appUrl);
  } catch {
    throw new Error("NEXT_PUBLIC_APP_URL must be a valid absolute URL for email links.");
  }
  if (baseUrl.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && baseUrl.hostname === "localhost" && baseUrl.protocol === "http:")) {
    throw new Error("Email links must use HTTPS in production.");
  }

  const path = params.kind === "EMAIL_VERIFICATION" ? "/auth/verify-email" : "/auth/reset-password";
  const link = new URL(path, baseUrl);
  link.searchParams.set("token", params.token);
  const subject = params.kind === "EMAIL_VERIFICATION" ? "Verify your Orteyo email" : "Reset your Orteyo password";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": params.idempotencyKey,
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject,
      html: buildAuthEmailHtml(params.kind, params.name, link.toString()),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    // Do not include the provider response body: it can contain submitted recipient data.
    throw new Error(`Email provider rejected the message (HTTP ${response.status}).`);
  }
}
