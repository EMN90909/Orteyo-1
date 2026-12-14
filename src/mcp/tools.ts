import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import {
  executeBusinessVerification,
  executeIndividualVerification,
} from "@/lib/services/verifications";

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: "create_individual_verification",
    description:
      "Start an individual identity verification (never exposes raw identity documents).",
    inputSchema: {
      type: "object",
      required: ["full_name", "document_type"],
      properties: {
        full_name: { type: "string" },
        document_type: {
          type: "string",
          enum: ["PASSPORT", "NATIONAL_ID", "DRIVING_LICENCE", "OTHER"],
        },
        nationality: { type: "string" },
        external_ref: { type: "string" },
      },
    },
  },
  {
    name: "create_business_verification",
    description:
      "Verify a company against official registry adapters with intelligent verification caching.",
    inputSchema: {
      type: "object",
      required: ["company_name", "registration_number", "country"],
      properties: {
        company_name: { type: "string" },
        registration_number: { type: "string" },
        country: { type: "string" },
        bypass_cache: { type: "boolean" },
      },
    },
  },
  {
    name: "get_verification_status",
    description: "Retrieve verification status, risk score, and check summaries by ID or reference.",
    inputSchema: {
      type: "object",
      required: ["verification_id"],
      properties: {
        verification_id: { type: "string" },
      },
    },
  },
  {
    name: "get_business_verification",
    description: "Retrieve business profile and its latest verification result.",
    inputSchema: {
      type: "object",
      required: ["business_id"],
      properties: {
        business_id: { type: "string" },
      },
    },
  },
  {
    name: "list_verifications",
    description: "List recent verifications for the authorized organization.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string" },
        type: { type: "string", enum: ["INDIVIDUAL", "BUSINESS"] },
        limit: { type: "number" },
      },
    },
  },
  {
    name: "get_verification_analytics",
    description: "Get real-time verification volume, success rate, costs, and cache savings.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_verification_flow",
    description: "Inspect a verification flow and its configured steps.",
    inputSchema: {
      type: "object",
      required: ["flow_id"],
      properties: {
        flow_id: { type: "string" },
      },
    },
  },
  {
    name: "create_verification_flow",
    description: "Create a new verification flow in DRAFT status (requires human publish).",
    inputSchema: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string" },
        target_type: { type: "string", enum: ["INDIVIDUAL", "BUSINESS", "HYBRID"] },
        description: { type: "string" },
      },
    },
  },
];

export async function executeMcpTool(params: {
  organizationId: string;
  projectId: string;
  scopes: string[];
  toolName: string;
  args: Record<string, unknown>;
}) {
  const { organizationId, projectId, scopes, toolName, args } = params;

  const hasScope = (s: string) => scopes.includes(s) || scopes.includes("*");

  await writeAuditLog({
    organizationId,
    actorType: "MCP",
    action: `mcp.tool.${toolName}`,
    resourceType: "MCPTool",
    metadata: { projectId, args },
  });

  switch (toolName) {
    case "create_individual_verification": {
      if (!hasScope("verifications:write")) throw new Error("Missing scope: verifications:write");
      const parsed = z
        .object({
          full_name: z.string().min(2),
          document_type: z.enum(["PASSPORT", "NATIONAL_ID", "DRIVING_LICENCE", "OTHER"]),
          nationality: z.string().optional(),
          external_ref: z.string().optional(),
        })
        .parse(args);

      const v = await executeIndividualVerification({
        organizationId,
        projectId,
        fullName: parsed.full_name,
        documentType: parsed.document_type,
        nationality: parsed.nationality,
        externalRef: parsed.external_ref,
      });
      return {
        id: v.id,
        reference: v.reference,
        status: v.status,
        riskScore: v.riskScore,
        providerMode: v.providerMode,
      };
    }

    case "create_business_verification": {
      if (!hasScope("verifications:write")) throw new Error("Missing scope: verifications:write");
      const parsed = z
        .object({
          company_name: z.string().min(2),
          registration_number: z.string().min(2),
          country: z.string().min(2).max(4),
          bypass_cache: z.boolean().optional(),
        })
        .parse(args);

      const res = await executeBusinessVerification({
        organizationId,
        projectId,
        companyName: parsed.company_name,
        registrationNumber: parsed.registration_number,
        country: parsed.country,
        bypassCache: parsed.bypass_cache,
      });

      return {
        id: res.verification.id,
        reference: res.verification.reference,
        status: res.verification.status,
        servedFromCache: res.servedFromCache,
        costSavedCents: res.costSavedCents,
      };
    }

    case "get_verification_status": {
      if (!hasScope("verifications:read")) throw new Error("Missing scope: verifications:read");
      const parsed = z.object({ verification_id: z.string() }).parse(args);
      const v = await prisma.verification.findFirst({
        where: {
          organizationId,
          projectId,
          OR: [{ id: parsed.verification_id }, { reference: parsed.verification_id }],
        },
        include: {
          results: {
            select: { category: true, status: true, provider: true, confidence: true, summary: true },
          },
        },
      });
      if (!v) throw new Error("Verification not found");
      return v;
    }

    case "get_business_verification": {
      if (!hasScope("verifications:read")) throw new Error("Missing scope: verifications:read");
      const parsed = z.object({ business_id: z.string() }).parse(args);
      const b = await prisma.business.findFirst({
        where: { id: parsed.business_id, organizationId, projectId },
        include: { verifications: { orderBy: { createdAt: "desc" }, take: 5 } },
      });
      if (!b) throw new Error("Business not found");
      return b;
    }

    case "list_verifications": {
      if (!hasScope("verifications:read")) throw new Error("Missing scope: verifications:read");
      const parsed = z
        .object({
          status: z.string().optional(),
          type: z.enum(["INDIVIDUAL", "BUSINESS"]).optional(),
          limit: z.number().int().min(1).max(50).default(15),
        })
        .parse(args);

      return prisma.verification.findMany({
        where: {
          organizationId,
          projectId,
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(parsed.type ? { type: parsed.type } : {}),
        },
        select: {
          id: true,
          reference: true,
          type: true,
          status: true,
          riskScore: true,
          servedFromCache: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: parsed.limit,
      });
    }

    case "get_verification_analytics": {
      if (!hasScope("verifications:read")) throw new Error("Missing scope: verifications:read");
      const verifications = await prisma.verification.findMany({
        where: { organizationId, projectId },
        select: { status: true, type: true, servedFromCache: true, costCents: true },
      });
      const total = verifications.length;
      const verified = verifications.filter((v) => v.status === "VERIFIED").length;
      const cached = verifications.filter((v) => v.servedFromCache).length;
      return {
        totalVerifications: total,
        verifiedCount: verified,
        successRatePercent: total > 0 ? Math.round((verified / total) * 1000) / 10 : 0,
        cachedBusinessLookups: cached,
        estimatedSavingsCents: cached * 450,
      };
    }

    case "get_verification_flow": {
      if (!hasScope("flows:read")) throw new Error("Missing scope: flows:read");
      const parsed = z.object({ flow_id: z.string() }).parse(args);
      const flow = await prisma.verificationFlow.findFirst({
        where: { id: parsed.flow_id, organizationId, projectId },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
            include: { steps: { orderBy: { stepOrder: "asc" } } },
          },
        },
      });
      if (!flow) throw new Error("Flow not found");
      return flow;
    }

    case "create_verification_flow": {
      if (!hasScope("flows:write")) throw new Error("Missing scope: flows:write");
      const parsed = z
        .object({
          name: z.string().min(2),
          target_type: z.enum(["INDIVIDUAL", "BUSINESS", "HYBRID"]).default("INDIVIDUAL"),
          description: z.string().optional(),
        })
        .parse(args);

      return prisma.verificationFlow.create({
        data: {
          organizationId,
          projectId,
          name: parsed.name,
          slug: `mcp-flow-${randomToken(2)}`,
          targetType: parsed.target_type,
          description: parsed.description ?? "",
          status: "DRAFT",
          versions: { create: { versionNumber: 1, status: "DRAFT" } },
        },
      });
    }

    default:
      throw new Error(`Unknown MCP tool: ${toolName}`);
  }
}
