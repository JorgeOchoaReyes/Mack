// Any OpenAI-compatible chat endpoint (`POST {base}/chat/completions`,
// `GET {base}/models`): Fireworks, OpenRouter, a LiteLLM proxy, and local
// servers such as Ollama, LM Studio or vLLM. Model ids are settings, never hard-coded here.
//
// Streams when the caller asks for pieces (`onDelta`), sends images as
// content parts, passes the reasoning effort in the dialect the provider
// reads, and makes a call that failed transiently (a refused connection, 429,
// 5xx) again, at most `retries` times, as upstream's chat agent does
// (`program-files/chat-agent/src/retry.rs`). A call that streamed part of an
// answer is not made again: its effect is uncertain.

import type { ChatMessage, ChatRequest, ChatResponse, ModelProvider } from "./provider";

export type ReasoningDialect = "openai" | "openrouter" | "none";

export type ProviderOptions = {
  extraHeaders?: Record<string, string>;
  reasoning?: ReasoningDialect;
  /**
   * "gemini": ask Google's endpoint for thought summaries while the model thinks. They come in the answer between
   * \<thought> tags and are passed on as thinking, so a long think shows and the stream is not silent.
   */
  thoughts?: "gemini";
  retries?: number;
  /** Milliseconds before the first retry; doubled each time. */
  backoffMs?: number;
  /** Where `listPrices` reads: `pricing` on `/models` (OpenRouter), or LiteLLM's `/model/info`. */
  prices?: "models" | "litellm";
  /** A streamed reply that has begun (thinking or answer) and then sends nothing new for this long has stalled: it is given up (3 minutes by default). Before it begins, only `callTimeoutMs` holds it, since some models think without streaming their thinking. */
  idleTimeoutMs?: number;
  /** The most one call may take, start to finish (20 minutes by default): a reply slower than that is given up. */
  callTimeoutMs?: number;
};

/** A call given up for taking too long. It is not made again: it has already used its time. */
export class TimeoutError extends Error {}

class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Token counts as OpenAI-compatible APIs give them; thinking tokens are counted inside the completion tokens. */
type Usage = { prompt_tokens?: number; completion_tokens?: number; completion_tokens_details?: { reasoning_tokens?: number | null } | null };
const thinkingTokens = (u?: Usage): number | undefined => (typeof u?.completion_tokens_details?.reasoning_tokens === "number" ? u.completion_tokens_details.reasoning_tokens : undefined);

/**
 * The provider refused because the account cannot pay: a prepaid wallet too low for the request's worst case, or no
 * credits left. Not the model's doing and not worth retrying: a benchmark stops on it instead of spending attempts.
 */
export class BillingError extends Error {
  override name = "BillingError";
}
const BILLING = /wallet too low|insufficient (credits?|balance|funds)|requires more credits|not enough credits|payment required|out of credits|credit balance is too low/i;
export const isBilling = (status: number, body: string) => status === 402 || ((status === 400 || status === 403) && BILLING.test(body));

const transient = (e: unknown) => (e instanceof HttpError ? e.status === 429 || e.status >= 500 : e instanceof TypeError);

type WireCall = { index?: number; function?: { name?: string; arguments?: string } };

/** Calls the model made through the API's function calling, written as Mack's ```tool blocks. */
export function callsAsText(calls: WireCall[]): string {
  return calls
    .filter((c) => c.function?.name)
    .map((c) => {
      let args: unknown = {};
      try {
        args = c.function?.arguments ? JSON.parse(c.function.arguments) : {};
      } catch {
        args = {};
      }
      return `\n\`\`\`tool\n${JSON.stringify({ name: c.function!.name, args })}\n\`\`\``;
    })
    .join("");
}

function wireMessage(m: ChatMessage): Record<string, unknown> {
  if (!m.images?.length) return { role: m.role, content: m.content };
  return {
    role: m.role,
    content: [{ type: "text", text: m.content }, ...m.images.map((url) => ({ type: "image_url", image_url: { url } }))],
  };
}

export class OpenAICompatibleProvider implements ModelProvider {
  private readonly opts: Required<Omit<ProviderOptions, "thoughts">> & Pick<ProviderOptions, "thoughts">;
  /** Set once the provider refused a request for its tools: later requests offer them in the text only. */
  private noTools = false;
  /** Set when the provider refused the request for thought summaries: it is not asked for them again. */
  private noThoughts = false;

  constructor(
    readonly name: string,
    private readonly baseUrl: string,
    private readonly apiKey: string,
    o: ProviderOptions = {},
  ) {
    if (!/^https?:\/\//.test(baseUrl)) throw new Error(`${name}: the endpoint must be an http(s) URL`);
    this.opts = { extraHeaders: o.extraHeaders ?? {}, reasoning: o.reasoning ?? "openai", retries: o.retries ?? 2, backoffMs: o.backoffMs ?? 1500, prices: o.prices ?? "models", idleTimeoutMs: o.idleTimeoutMs ?? 3 * 60_000, callTimeoutMs: o.callTimeoutMs ?? 20 * 60_000, thoughts: o.thoughts };
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json", ...this.opts.extraHeaders };
    if (this.apiKey) h.Authorization = `Bearer ${this.apiKey}`;
    return h;
  }

  private url(path: string): string {
    return `${this.baseUrl.replace(/\/+$/, "")}${path}`;
  }

  private body(request: ChatRequest): Record<string, unknown> {
    const body: Record<string, unknown> = { model: request.model, messages: request.messages.map(wireMessage) };
    if (request.maxTokens) body.max_tokens = request.maxTokens;
    if (request.temperature !== undefined) body.temperature = request.temperature;
    const effort = request.reasoningEffort;
    if (effort && effort !== "off" && this.opts.reasoning !== "none") {
      if (this.opts.reasoning === "openrouter") body.reasoning = effort === "on" ? { enabled: true } : { effort: effort === "xhigh" ? "high" : effort };
      else if (effort !== "on") body.reasoning_effort = effort === "xhigh" ? "high" : effort;
    }
    if (this.opts.thoughts === "gemini" && !this.noThoughts && effort !== "off") body.extra_body = { google: { thinking_config: { include_thoughts: true } } };
    if (request.tools?.length && !this.noTools) {
      body.tools = request.tools.map((t) => ({ type: "function", function: t }));
      body.tool_choice = "auto";
    }
    if (request.onDelta) {
      body.stream = true;
      body.stream_options = { include_usage: true };
    }
    return body;
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    for (let attempt = 0; ; attempt++) {
      let streamed = false;
      try {
        return await this.once(request, () => (streamed = true));
      } catch (e) {
        // A provider that does not take function calling refuses the request: it is sent again without it.
        // One that does not take the request for thought summaries: the same, without it.
        if (this.opts.thoughts && !this.noThoughts && e instanceof HttpError && e.status >= 400 && e.status < 500 && /extra_body|thinking|thought|unknown|invalid/i.test(e.message)) {
          this.noThoughts = true;
          continue;
        }
        if (request.tools?.length && !this.noTools && e instanceof HttpError && e.status >= 400 && e.status < 500 && /tool|function/i.test(e.message)) {
          this.noTools = true;
          continue;
        }
        if (request.signal?.aborted || streamed || attempt >= this.opts.retries || !transient(e)) throw e;
        await new Promise((r) => setTimeout(r, this.opts.backoffMs * 2 ** attempt));
      }
    }
  }

  private async once(request: ChatRequest, markStreamed: () => void): Promise<ChatResponse> {
    // A reply that stalls, or crawls past the limit, is given up instead of holding its caller forever.
    const ctl = new AbortController();
    const signal = request.signal ? AbortSignal.any([request.signal, ctl.signal]) : ctl.signal;
    const callMs = this.opts.callTimeoutMs;
    const whole = setTimeout(() => ctl.abort(new TimeoutError(`${this.name} gave no complete reply within ${Math.round(callMs / 60_000)} min`)), callMs);
    let idle: ReturnType<typeof setTimeout> | undefined;
    const alive = () => {
      clearTimeout(idle);
      const ms = this.opts.idleTimeoutMs;
      idle = setTimeout(() => ctl.abort(new TimeoutError(`${this.name}'s reply stalled: nothing for ${Math.round(ms / 1000)}s`)), ms);
    };
    try {
      return await this.request(request, signal, markStreamed, alive);
    } catch (e) {
      // Our own limit, not the caller's stop: say which.
      if (ctl.signal.aborted && !request.signal?.aborted) throw ctl.signal.reason;
      throw e;
    } finally {
      clearTimeout(whole);
      clearTimeout(idle);
    }
  }

  private async request(request: ChatRequest, signal: AbortSignal, markStreamed: () => void, alive: () => void): Promise<ChatResponse> {
    const res = await fetch(this.url("/chat/completions"), {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(this.body(request)),
      signal,
    });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 500);
      if (isBilling(res.status, body)) throw new BillingError(`${this.name} refused for billing (${res.status}): ${body}`);
      throw new HttpError(`${this.name} returned ${res.status}: ${body}`, res.status);
    }
    if (request.onDelta && (res.headers.get("content-type") ?? "").includes("text/event-stream") && res.body) {
      return this.readStream(res.body, request.onDelta, markStreamed, alive, request.onThinking, request.onProgress);
    }
    const json = (await res.json()) as {
      model?: string;
      choices?: { message?: { content?: string | null; reasoning?: string | null; reasoning_content?: string | null; tool_calls?: WireCall[]; extra_content?: GoogleExtra }; finish_reason?: string | null }[];
      usage?: Usage;
      error?: { message?: string };
    };
    if (json.error) throw new Error(`${this.name}: ${json.error.message ?? "error"}`);
    const calls = json.choices?.[0]?.message?.tool_calls ?? [];
    const text = json.choices?.[0]?.message?.content;
    if (typeof text !== "string" && !calls.length) throw new Error(`${this.name} returned no message content`);
    const split = this.opts.thoughts ? splitThoughts(text ?? "") : { answer: text ?? "", thought: "" };
    const content = `${split.answer}${callsAsText(calls)}`;
    request.onDelta?.(content);
    const thinking = (json.choices?.[0]?.message?.reasoning ?? json.choices?.[0]?.message?.reasoning_content ?? "") + split.thought || undefined;
    return {
      content,
      ...(thinking ? { reasoning: thinking } : {}),
      usage: json.usage && { promptTokens: json.usage.prompt_tokens ?? 0, completionTokens: json.usage.completion_tokens ?? 0 },
      ...(json.choices?.[0]?.finish_reason === "length" ? { truncated: true } : {}),
      ...(json.choices?.[0]?.finish_reason ? { finishReason: json.choices[0].finish_reason } : {}),
      ...(json.model ? { servedModel: json.model } : {}),
      ...(thinkingTokens(json.usage) !== undefined ? { reasoningTokens: thinkingTokens(json.usage) } : {}),
    };
  }

  /** Server-sent events: `data: {choices:[{delta:{content}}]}` lines until `data: [DONE]`. */
  private async readStream(body: ReadableStream<Uint8Array>, onDelta: (t: string) => void, markStreamed: () => void, alive: () => void, onThinking?: (t: string) => void, onProgress?: (chars: number) => void): Promise<ChatResponse> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let content = "";
    let usage: ChatResponse["usage"];
    let truncated = false;
    let finishReason = "";
    let reasoning = "";
    let servedModel = "";
    let reasoningTokens: number | undefined;
    const calls: WireCall[] = [];
    const thoughtTags = this.opts.thoughts ? new ThoughtTags() : undefined;
    const handle = (line: string) => {
      if (!line.startsWith("data:")) return;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") return;
      let j: { model?: string; choices?: { delta?: { content?: string | null; reasoning?: string | null; reasoning_content?: string | null; tool_calls?: WireCall[]; extra_content?: GoogleExtra }; extra_content?: GoogleExtra; finish_reason?: string | null }[]; usage?: Usage; error?: { message?: string } };
      try {
        j = JSON.parse(data);
      } catch {
        return;
      }
      if (j.error) throw new Error(`${this.name}: ${j.error.message ?? "error"}`);
      const thought = j.choices?.[0]?.delta?.reasoning ?? j.choices?.[0]?.delta?.reasoning_content;
      if (thought || j.choices?.[0]?.delta?.content) alive();
      if (thought) {
        reasoning += thought;
        onThinking?.(thought);
        // Thinking already paid for: the call is not made again if it then stalls.
        markStreamed();
      }
      const raw = j.choices?.[0]?.delta?.content;
      if (raw) {
        markStreamed();
        // Gemini marks a piece of its thinking with extra_content.google.thought rather than with tags.
        const flagged = !!thoughtTags && isThought(j.choices?.[0]?.delta?.extra_content ?? j.choices?.[0]?.extra_content);
        for (const part of flagged ? [{ thought: true, text: raw }] : thoughtTags ? thoughtTags.push(raw) : [{ thought: false, text: raw }]) {
          if (!part.text) continue;
          if (part.thought) {
            reasoning += part.text;
            onThinking?.(part.text);
          } else {
            // Gemini sends its answer in parts that run together ("…first!In plain words"): a new part that starts a
            // sentence right after a finished one starts a new paragraph.
            const text = thoughtTags && /[.!?:]$/.test(content) && /^[A-Z]/.test(part.text) ? `\n\n${part.text}` : part.text;
            content += text;
            onDelta(text);
          }
        }
      }
      // Function calls stream in pieces: each call's name, then its arguments a fragment at a time.
      for (const c of j.choices?.[0]?.delta?.tool_calls ?? []) {
        const i = c.index ?? 0;
        const cur = (calls[i] ??= { index: i, function: { name: "", arguments: "" } });
        if (c.function?.name) cur.function!.name = (cur.function!.name ?? "") + c.function.name;
        if (c.function?.arguments) cur.function!.arguments = (cur.function!.arguments ?? "") + c.function.arguments;
        onProgress?.((c.function?.name?.length ?? 0) + (c.function?.arguments?.length ?? 0));
        alive();
        markStreamed();
      }
      if (j.choices?.[0]?.finish_reason === "length") truncated = true;
      if (j.choices?.[0]?.finish_reason) finishReason = j.choices[0].finish_reason;
      if (j.model) servedModel = j.model;
      if (j.usage) {
        usage = { promptTokens: j.usage.prompt_tokens ?? 0, completionTokens: j.usage.completion_tokens ?? 0 };
        reasoningTokens = thinkingTokens(j.usage) ?? reasoningTokens;
      }
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buffer.indexOf("\n")) !== -1) {
        handle(buffer.slice(0, i).replace(/\r$/, ""));
        buffer = buffer.slice(i + 1);
      }
    }
    handle(buffer);
    content += callsAsText(calls.filter(Boolean));
    return { content, usage, ...(truncated ? { truncated } : {}), ...(finishReason ? { finishReason } : {}), ...(reasoning ? { reasoning } : {}), ...(servedModel ? { servedModel } : {}), ...(reasoningTokens !== undefined ? { reasoningTokens } : {}) };
  }

  /** Prices the catalogue publishes, USD per million tokens (OpenRouter and LiteLLM give them per token, Cheaper Inference per million); empty when it gives none. */
  async listPrices(): Promise<Record<string, { input: number; output: number }>> {
    if (this.opts.prices === "litellm") return this.litellmPrices();
    const res = await fetch(this.url("/models"), { headers: this.headers() });
    if (!res.ok) return {};
    type Pricing = { prompt?: string | number; completion?: string | number; input_per_million?: string | number; output_per_million?: string | number };
    const json = (await res.json()) as { data?: { id?: string; pricing?: Pricing }[] };
    const out: Record<string, { input: number; output: number }> = {};
    for (const m of json.data ?? []) {
      const perMillion = m.pricing?.input_per_million !== undefined;
      const input = Number(perMillion ? m.pricing?.input_per_million : m.pricing?.prompt) * (perMillion ? 1 : 1_000_000);
      const output = Number(perMillion ? m.pricing?.output_per_million : m.pricing?.completion) * (perMillion ? 1 : 1_000_000);
      if (m.id && Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0) out[m.id] = { input, output };
    }
    return out;
  }

  /** LiteLLM's `/model/info`: each deployment's cost per token; the first priced deployment of a model name wins. */
  private async litellmPrices(): Promise<Record<string, { input: number; output: number }>> {
    const res = await fetch(this.url("/model/info"), { headers: this.headers() });
    if (!res.ok) return {};
    const json = (await res.json()) as { data?: { model_name?: string; model_info?: { input_cost_per_token?: number | null; output_cost_per_token?: number | null } }[] };
    const out: Record<string, { input: number; output: number }> = {};
    for (const d of json.data ?? []) {
      const input = d.model_info?.input_cost_per_token;
      const output = d.model_info?.output_cost_per_token;
      if (d.model_name && !out[d.model_name] && typeof input === "number" && typeof output === "number" && input >= 0 && output >= 0) {
        out[d.model_name] = { input: input * 1_000_000, output: output * 1_000_000 };
      }
    }
    return out;
  }

  async listModels(): Promise<string[]> {
    const res = await fetch(this.url("/models"), { headers: this.headers() });
    if (!res.ok) throw new Error(`${this.name} returned ${res.status}: ${(await res.text()).slice(0, 500)}`);
    // A catalogue that also lists image, audio or video models marks each with its `type`; only chat models are offered.
    const json = (await res.json()) as { data?: { id?: string; type?: string }[] };
    return (
      (json.data ?? [])
        .filter((m) => m.type === undefined || m.type === "text")
        .map((m) => m.id)
        .filter((id): id is string => typeof id === "string")
        // Google lists `models/gemini-…` (and its embedding, image and speech models), but chat takes the bare id.
        .flatMap((id) => (id.startsWith("models/") ? (/embedding|imagen|veo|aqa|tts|image-generation/.test(id) ? [] : [id.slice("models/".length)]) : [id]))
        .sort()
    );
  }
}

/** Google's own fields on a message or a streamed piece: `thought` marks a piece of Gemini's thinking. */
type GoogleExtra = { google?: { thought?: boolean } };
const isThought = (e?: GoogleExtra) => e?.google?.thought === true;

/** An answer's text without its \<thought> blocks, and those blocks' text (Gemini's thought summaries). */
export function splitThoughts(text: string): { answer: string; thought: string } {
  let thought = "";
  const answer = text.replace(/<thought>([\s\S]*?)(<\/thought>|$)/g, (_m, t: string) => ((thought += t), ""));
  return { answer, thought };
}

/**
 * Splits streamed text into answer and \<thought> parts as it arrives. A tag cut between two pieces is held back
 * until the next piece shows what it is.
 */
export class ThoughtTags {
  private inThought = false;
  private held = "";
  push(piece: string): { thought: boolean; text: string }[] {
    let text = this.held + piece;
    this.held = "";
    const out: { thought: boolean; text: string }[] = [];
    for (;;) {
      const tag = this.inThought ? "</thought>" : "<thought>";
      const at = text.indexOf(tag);
      if (at >= 0) {
        out.push({ thought: this.inThought, text: text.slice(0, at) });
        text = text.slice(at + tag.length);
        this.inThought = !this.inThought;
        continue;
      }
      // Keep back an ending that could be the start of the tag.
      let keep = 0;
      for (let n = Math.min(tag.length - 1, text.length); n > 0; n--) {
        if (tag.startsWith(text.slice(-n))) {
          keep = n;
          break;
        }
      }
      out.push({ thought: this.inThought, text: text.slice(0, text.length - keep) });
      this.held = text.slice(text.length - keep);
      return out;
    }
  }
}
