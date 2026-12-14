import { validateProductionSecrets } from "@/lib/crypto";

export async function register() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_RUNTIME === "nodejs") {
    validateProductionSecrets();
  }
}
