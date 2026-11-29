import { afterEach, describe, expect, it, vi } from "vitest";
import { FireworksProvider } from "../core/model/fireworks";
import { OpenAICompatibleProvider } from "../core/model/openai-compatible";
import { PROVIDERS, providerInfo } from "../core/model/providers";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(body: unknown, status = 200) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  });
  return calls;
}

describe("model providers", () => {
  it("offers Gemini's chat models by the bare id chat takes, without its embedding and image models", async () => {
    stubFetch({ data: [{ id: "models/gemini-3.5-flash" }, { id: "models/text-embedding-005" }, { id: "models/imagen-4" }, { id: "models/gemini-4-neon" }] });
    const p = new OpenAICompatibleProvider("Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "k");
    expect(await p.listModels()).toEqual(["gemini-3.5-flash", "gemini-4-neon"]);
  });

  it("lists Fireworks, OpenRouter, Cheaper Inference, Google Gemini, LiteLLM and a custom endpoint, each with its own key variable", () => {
    expect(PROVIDERS.map((p) => p.id)).toEqual(["fireworks", "openrouter", "cheaperinference", "gemini", "litellm", "custom"]);
    expect(new Set(PROVIDERS.map((p) => p.keyEnv)).size).toBe(6);
    expect(providerInfo("gemini")).toMatchObject({ baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", keyEnv: "GEMINI_API_KEY", keyRequired: true });
    expect(providerInfo("cheaperinference")).toMatchObject({ baseUrl: "https://api.cheaperinference.com/v1", keyRequired: true, headers: { "x-ci-model-lock": "1" } });
    expect(providerInfo("custom").keyRequired).toBe(false);
    expect(providerInfo("litellm")).toMatchObject({ keyRequired: false, endpointSetting: "litellmBaseUrl", prices: "litellm" });
  });

  it("reads a LiteLLM proxy's prices from /model/info, per million tokens", async () => {
    const calls = stubFetch({
      data: [
        { model_name: "deepseek-flash", model_info: { input_cost_per_token: 2.2e-7, output_cost_per_token: 6.6e-7 } },
        { model_name: "deepseek-flash", model_info: { input_cost_per_token: 9e-6, output_cost_per_token: 9e-6 } },
        { model_name: "local-llama", model_info: { input_cost_per_token: null, output_cost_per_token: null } },
      ],
    });
    const p = new OpenAICompatibleProvider("LiteLLM", "http://localhost:4000/v1", "sk-master", { prices: "litellm" });
    const prices = await p.listPrices();
    expect(calls[0].url).toBe("http://localhost:4000/v1/model/info");
    expect(Object.keys(prices)).toEqual(["deepseek-flash"]);
    expect(prices["deepseek-flash"].input).toBeCloseTo(0.22);
    expect(prices["deepseek-flash"].output).toBeCloseTo(0.66);
  });

  it("reads Cheaper Inference's per-million prices and offers only its chat models", async () => {
    const calls = stubFetch({
      object: "list",
      data: [
        { id: "glm-5.3", type: "text", pricing: { currency: "USD", input_per_million: "0.110000", output_per_million: "1.180000" } },
        { id: "flux-pro", type: "image", pricing: { currency: "USD", input_per_million: "0", output_per_million: "0", media_unit_price: "0.04" } },
        { id: "glyph-cluster", type: "text", pricing: { currency: "USD", input_per_million: "0.000000", output_per_million: "0.000000" } },
      ],
    });
    const p = new OpenAICompatibleProvider("Cheaper Inference", "https://api.cheaperinference.com/v1", "ci_live_test", { extraHeaders: { "x-ci-model-lock": "1" } });
    const prices = await p.listPrices();
    expect(prices["glm-5.3"].input).toBeCloseTo(0.11);
    expect(prices["glm-5.3"].output).toBeCloseTo(1.18);
    expect(prices["glyph-cluster"]).toEqual({ input: 0, output: 0 });
    expect(await p.listModels()).toEqual(["glm-5.3", "glyph-cluster"]);
    expect(calls[0].url).toBe("https://api.cheaperinference.com/v1/models");
    expect((calls[0].init?.headers as Record<string, string>)["x-ci-model-lock"]).toBe("1");
  });

  it("calls the chat endpoint with the key and extra headers, and reads usage", async () => {
    const calls = stubFetch({ choices: [{ message: { content: "hi" } }], usage: { prompt_tokens: 3, completion_tokens: 5 } });
    const p = new OpenAICompatibleProvider("OpenRouter", "https://openrouter.ai/api/v1/", "sk-test", { extraHeaders: { "X-Title": "Mack" } });
    const r = await p.chat({ model: "m", messages: [{ role: "user", content: "x" }], maxTokens: 10 });
    expect(r).toEqual({ content: "hi", usage: { promptTokens: 3, completionTokens: 5 } });
    expect(calls[0].url).toBe("https://openrouter.ai/api/v1/chat/completions");
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer sk-test");
    expect(headers["X-Title"]).toBe("Mack");
    expect(JSON.parse(String(calls[0].init?.body))).toMatchObject({ model: "m", max_tokens: 10 });
  });

  it("sends no Authorization header when a local server has no key", async () => {
    const calls = stubFetch({ data: [{ id: "b" }, { id: "a" }] });
    const p = new OpenAICompatibleProvider("Local", "http://localhost:11434/v1", "");
    expect(await p.listModels()).toEqual(["a", "b"]);
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("reports HTTP and in-body errors", async () => {
    stubFetch({ error: "nope" }, 401);
    await expect(new FireworksProvider("k").chat({ model: "m", messages: [] })).rejects.toThrow("Fireworks returned 401");
    stubFetch({ error: { message: "rate limited" } });
    await expect(new FireworksProvider("k").chat({ model: "m", messages: [] })).rejects.toThrow("rate limited");
  });

  it("refuses a missing Fireworks key and a non-http endpoint", () => {
    expect(() => new FireworksProvider("")).toThrow("no Fireworks API key");
    expect(() => new OpenAICompatibleProvider("X", "file:///etc", "")).toThrow("http(s) URL");
  });
});
