import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { prisma } from "../lib/prisma";
import { sha256Hex } from "../lib/crypto";
import { executeMcpTool, MCP_TOOLS } from "./tools";

async function main() {
  const apiKeyRaw = process.env.ORTEYO_API_KEY;
  if (!apiKeyRaw) {
    console.error("ORTEYO_API_KEY environment variable is required to run Orteyo MCP stdio server.");
    process.exit(1);
  }

  const key = await prisma.apiKey.findUnique({
    where: { keyHash: sha256Hex(apiKeyRaw) },
  });

  if (!key || key.revokedAt || !key.projectId) {
    console.error("Invalid or revoked ORTEYO_API_KEY.");
    process.exit(1);
  }

  const scopes = key.scopes.split(",").map((s) => s.trim()).filter(Boolean);

  const server = new Server(
    { name: "orteyo-mcp", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: MCP_TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const result = await executeMcpTool({
      organizationId: key.organizationId,
      projectId: key.projectId,
      scopes,
      toolName: request.params.name,
      args: (request.params.arguments as Record<string, unknown>) ?? {},
    });

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
