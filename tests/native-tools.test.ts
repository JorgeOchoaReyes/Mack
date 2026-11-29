import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { OpenAICompatibleProvider } from "../core/model/openai-compatible";
import { nativeTools, parseToolCalls } from "../core/chat/tools";

let server: Server | undefined;
afterEach(() => server?.close());

/** A local /chat/completions that records each request body and answers as `handler` says. */
async function endpoint(handler: (res: ServerResponse, body: Record<string, unknown>, n: number) => void): Promise<{ url: string; bodies: Record<string, unknown>[] }> {
  const bodies: Record<string, unknown>[] = [];
  server = createServer((req: IncomingMessage, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw) as Record<string, unknown>;
      bodies.push(body);
      handler(res, body, bodies.length);
    });
  });
  await new Promise<void>((ok) => server!.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${(server!.address() as AddressInfo).port}/v1`, bodies };
}

const tools = nativeTools(["list_files", "read_file"]);
const sse = (res: ServerResponse, events: unknown[]) => {
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const e of events) res.write(`data: ${JSON.stringify(e)}\n\n`);
  res.end("data: [DONE]\n\n");
};

describe("tools offered through the API's own function calling", () => {
  it("describes each tool with its arguments, the ones without ? required", () => {
    const read = tools.find((t) => t.name === "read_file")!;
    expect(read.parameters).toMatchObject({ type: "object", required: ["path"] });
    expect(Object.keys((read.parameters as { properties: object }).properties)).toEqual(["path", "offset", "limit"]);
  });

  it("sends them, and turns a call made that way into Mack's tool block (no content, as Kimi answers)", async () => {
    const { url, bodies } = await endpoint((res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "list_files", arguments: '{"path":"."}' } }] }, finish_reason: "tool_calls" }] }));
    });
    const r = await new OpenAICompatibleProvider("Fake", url, "k").chat({ model: "kimi", messages: [{ role: "user", content: "go" }], tools });
    expect((bodies[0].tools as { function: { name: string } }[]).map((t) => t.function.name)).toEqual(["list_files", "read_file"]);
    expect(parseToolCalls(r.content, ["list_files", "read_file"]).calls).toEqual([{ name: "list_files", args: { path: "." } }]);
  });

  it("puts streamed calls together from their pieces", async () => {
    const { url } = await endpoint((res) =>
      sse(res, [
        { choices: [{ delta: { content: "Looking." } }] },
        { choices: [{ delta: { tool_calls: [{ index: 0, function: { name: "read_file", arguments: '{"pa' } }] } }] },
        { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'th":"A.lean"}' } }] } }] },
        { choices: [{ delta: { tool_calls: [{ index: 1, function: { name: "list_files", arguments: "{}" } }] } }] },
        { choices: [{ delta: {}, finish_reason: "tool_calls" }] },
      ]),
    );
    const r = await new OpenAICompatibleProvider("Fake", url, "k").chat({ model: "m", messages: [{ role: "user", content: "go" }], tools, onDelta: () => undefined });
    expect(r.content.startsWith("Looking.")).toBe(true);
    expect(parseToolCalls(r.content, ["list_files", "read_file"]).calls).toEqual([{ name: "read_file", args: { path: "A.lean" } }, { name: "list_files", args: {} }]);
  });

  it("drops them for a provider that refuses function calling, and keeps the text format", async () => {
    const { url, bodies } = await endpoint((res, body) => {
      if (body.tools) {
        res.writeHead(400, { "content-type": "application/json" });
        return res.end(JSON.stringify({ error: { message: "tools are not supported for this model" } }));
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: "ok" } }] }));
    });
    const p = new OpenAICompatibleProvider("Fake", url, "k", { retries: 0 });
    expect((await p.chat({ model: "m", messages: [{ role: "user", content: "go" }], tools })).content).toBe("ok");
    await p.chat({ model: "m", messages: [{ role: "user", content: "again" }], tools });
    expect(bodies.map((b) => !!b.tools)).toEqual([true, false, false]);
  });
});
