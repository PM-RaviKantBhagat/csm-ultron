import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// End-to-end over stdio: start the real server and call the tools that need no network.
test("MCP server exposes the job tools and answers list_companies", async () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["--import", "tsx", join(root, "src/server.ts")],
    cwd: root,
    env: { ...process.env, CSM_ULTRON_DATA_DIR: mkdtempSync(join(tmpdir(), "ultron-mcp-")) } as Record<string, string>,
  });
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["get_job", "get_tracked_jobs", "list_companies", "poll_jobs", "search_jobs", "verify_sources"]);

    const all = JSON.parse((await client.callTool({ name: "list_companies", arguments: {} })).content[0].text);
    assert.equal(all.count, 100);
    const india = JSON.parse((await client.callTool({ name: "list_companies", arguments: { hq: "IN" } })).content[0].text);
    assert.ok(india.count >= 15, `India companies: ${india.count}`);

    const tracked = JSON.parse((await client.callTool({ name: "get_tracked_jobs", arguments: {} })).content[0].text);
    assert.equal(tracked.matches, 0);
    assert.equal(tracked.lastPollAt, null);

    const missing = await client.callTool({ name: "get_job", arguments: { id: "nope" } });
    assert.equal(missing.isError, true);
  } finally {
    await client.close();
  }
});
