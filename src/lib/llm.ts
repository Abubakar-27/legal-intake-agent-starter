export type LlmMode = "mock" | "live";
export type LlmProvider = "openai-compatible" | "anthropic" | "gemini";

export type LlmConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  mode: LlmMode;
  provider: LlmProvider;
};

export type CompletionRequest = {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
};

export interface LlmClient {
  complete(request: CompletionRequest): Promise<string>;
}

function detectProvider(baseUrl: string): LlmProvider {
  const override = process.env.LLM_PROVIDER?.toLowerCase();
  if (override === "anthropic" || override === "gemini" || override === "openai-compatible") {
    return override;
  }
  const url = baseUrl.toLowerCase();
  if (url.includes("anthropic")) return "anthropic";
  if (url.includes("generativelanguage.googleapis.com") && !url.includes("/openai")) {
    return "gemini";
  }
  return "openai-compatible";
}

export function loadLlmConfig(): LlmConfig {
  const baseUrl =
    process.env.LLM_BASE_URL?.replace(/\/$/, "") || "http://localhost:11434/v1";
  const apiKey = process.env.LLM_API_KEY?.trim() || "";
  const model = process.env.LLM_MODEL?.trim() || "llama3.2";
  const configuredMode = process.env.LLM_MODE?.toLowerCase();
  const mode: LlmMode =
    configuredMode === "live" || configuredMode === "mock"
      ? configuredMode
      : apiKey
        ? "live"
        : "mock";

  return {
    baseUrl,
    apiKey,
    model,
    mode,
    provider: detectProvider(baseUrl),
  };
}

function mockClient(): LlmClient {
  return {
    async complete() {
      throw new Error(
        "LLM_MODE=mock: using the deterministic legal-intake fallback (no network call).",
      );
    },
  };
}

function openAiCompatibleClient(config: LlmConfig): LlmClient {
  const url = config.baseUrl.endsWith("/chat/completions")
    ? config.baseUrl
    : `${config.baseUrl}/chat/completions`;

  return {
    async complete(request) {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: config.model,
          temperature: request.temperature ?? 0,
          max_tokens: request.maxTokens ?? 1200,
          messages: [
            { role: "system", content: request.system },
            { role: "user", content: request.user },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`LLM request failed (${response.status}): ${await response.text()}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (Array.isArray(content)) {
        return content
          .map((part) =>
            typeof part === "string"
              ? part
              : typeof part === "object" && part && "text" in part
                ? String((part as { text: unknown }).text)
                : "",
          )
          .join("");
      }
      if (typeof content !== "string" || !content.trim()) {
        throw new Error("LLM returned empty content");
      }
      return content;
    },
  };
}

function anthropicClient(config: LlmConfig): LlmClient {
  const base = config.baseUrl.replace(/\/$/, "");
  const url = base.endsWith("/v1/messages")
    ? base
    : base.endsWith("/v1")
      ? `${base}/messages`
      : `${base}/v1/messages`;

  return {
    async complete(request) {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: request.maxTokens ?? 1200,
          temperature: request.temperature ?? 0,
          system: request.system,
          messages: [{ role: "user", content: request.user }],
        }),
      });

      if (!response.ok) {
        throw new Error(`Anthropic request failed (${response.status}): ${await response.text()}`);
      }

      const data = (await response.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const text = data.content
        ?.filter((block) => block.type === "text")
        .map((block) => block.text || "")
        .join("");
      if (!text?.trim()) throw new Error("Anthropic returned empty content");
      return text;
    },
  };
}

function geminiClient(config: LlmConfig): LlmClient {
  const base = config.baseUrl.replace(/\/$/, "");
  const modelPath = base.includes("/models/")
    ? base
    : `${base}/models/${encodeURIComponent(config.model)}:generateContent`;
  const separator = modelPath.includes("?") ? "&" : "?";
  const url = config.apiKey
    ? `${modelPath}${separator}key=${encodeURIComponent(config.apiKey)}`
    : modelPath;

  return {
    async complete(request) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [{ role: "user", parts: [{ text: request.user }] }],
          generationConfig: {
            temperature: request.temperature ?? 0,
            maxOutputTokens: request.maxTokens ?? 1200,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini request failed (${response.status}): ${await response.text()}`);
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("");
      if (!text?.trim()) throw new Error("Gemini returned empty content");
      return text;
    },
  };
}

export function createLlmClient(config: LlmConfig = loadLlmConfig()): LlmClient {
  if (config.mode === "mock") return mockClient();
  switch (config.provider) {
    case "anthropic":
      return anthropicClient(config);
    case "gemini":
      return geminiClient(config);
    default:
      return openAiCompatibleClient(config);
  }
}
