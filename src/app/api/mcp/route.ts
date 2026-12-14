import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/api-auth";
import { executeMcpTool, MCP_TOOLS } from "@/mcp/tools";

export async function GET(req: NextRequest) {
  const { auth, errorResponse } = await authenticateApiRequest(req);
  if (errorResponse || !auth) return errorResponse!;

  return NextResponse.json({
    protocol: "model-context-protocol",
    server: "orteyo-mcp",
    version: "1.0.0",
    tools: MCP_TOOLS,
  });
}

export async function POST(req: NextRequest) {
  const { auth, errorResponse } = await authenticateApiRequest(req);
  if (errorResponse || !auth) return errorResponse!;

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON-RPC payload" }, { status: 400 });
  }

  const { id, method, params } = body as {
    id?: string | number;
    method?: string;
    params?: { name?: string; arguments?: Record<string, unknown> };
  };

  if (method === "tools/list") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id: id ?? null,
      result: { tools: MCP_TOOLS },
    });
  }

  if (method === "tools/call" && params?.name) {
    try {
      const output = await executeMcpTool({
        organizationId: auth.organizationId,
        projectId: auth.projectId,
        scopes: auth.scopes,
        toolName: params.name,
        args: params.arguments ?? {},
      });

      return NextResponse.json({
        jsonrpc: "2.0",
        id: id ?? null,
        result: {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        },
      });
    } catch (err) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: id ?? null,
          error: {
            code: -32000,
            message: err instanceof Error ? err.message : "Tool execution failed",
          },
        },
        { status: 400 }
      );
    }
  }

  return NextResponse.json(
    {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code: -32601, message: `Method '${method}' not found` },
    },
    { status: 404 }
  );
}
