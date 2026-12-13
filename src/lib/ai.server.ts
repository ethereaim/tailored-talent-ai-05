type Message = {
  role: "system" | "user";
  content: string | Array<Record<string, unknown>>;
};

type AiConfig = {
  url: string;
  model: string;
  apiKey?: string;
  isLocal: boolean;
};

const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const LOVABLE_DEFAULT_MODEL = "google/gemini-3.7-flash";
const LOCAL_DEFAULT_BASE_URL = "http://localhost:20128/v1";
const LOCAL_DEFAULT_MODEL = "gemini/gemini-4-hydrogen";

function isLocalRuntime(): boolean {
  if (typeof import.meta !== "undefined" && import.meta.env?.DEV) return true;
  return process.env["NODE_ENV"] !== "production";
}

function normalizeChatCompletionsUrl(baseOrFullUrl: string): string {
  const trimmed = baseOrFullUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  return `${trimmed}/chat/completions`;
}

function getAiConfig(): AiConfig {
  const lovableKey = process.env["LOVABLE_API_KEY"]?.trim();
  if (lovableKey) {
    return {
      url: LOVABLE_GATEWAY_URL,
      model: process.env["LOVABLE_AI_MODEL"]?.trim() || LOVABLE_DEFAULT_MODEL,
      apiKey: lovableKey,
      isLocal: false,
    };
  }

  const configuredBaseUrl =
    process.env["AI_BASE_URL"]?.trim() ||
    process.env["LOCAL_AI_BASE_URL"]?.trim() ||
    process.env["OPENAI_BASE_URL"]?.trim();

  if (configuredBaseUrl || isLocalRuntime()) {
    const baseUrl = configuredBaseUrl || LOCAL_DEFAULT_BASE_URL;
    const model =
      process.env["AI_MODEL"]?.trim() ||
      process.env["LOCAL_AI_MODEL"]?.trim() ||
      process.env["OPENAI_MODEL"]?.trim() ||
      LOCAL_DEFAULT_MODEL;
    const apiKey =
      process.env["AI_API_KEY"]?.trim() ||
      process.env["LOCAL_AI_API_KEY"]?.trim() ||
      process.env["NINEROUTER_API_KEY"]?.trim() ||
      process.env["OPENAI_API_KEY"]?.trim();

    return {
      url: normalizeChatCompletionsUrl(baseUrl),
      model,
      ...(apiKey ? { apiKey } : {}),
      isLocal: true,
    };
  }

  throw new Error("AI belum dikonfigurasi.");
}

function extractMessageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          const text = (part as { text?: unknown }).text;
          return typeof text === "string" ? text : "";
        }
        return "";
      })
      .join("\n");
  }
  return "";
}

async function requestCompletion(
  config: AiConfig,
  messages: Message[],
  useJsonResponseFormat: boolean,
): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.apiKey) {
    headers["Authorization"] = `Bearer ${config.apiKey}`;
  }

  const payload: Record<string, unknown> = {
    model: config.model,
    messages,
    stream: false,
  };
  if (useJsonResponseFormat) {
    payload["response_format"] = { type: "json_object" };
  }

  try {
    return await fetch(config.url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (config.isLocal) {
      throw new Error(
        `Server AI lokal tidak dapat dihubungi (${config.url}). Pastikan 9Router berjalan atau isi LOVABLE_API_KEY.`,
      );
    }
    throw err;
  }
}

function extractContentFromResponseBody(rawBody: string, contentType: string): string {
  const trimmed = rawBody.trim();
  if (contentType.includes("text/event-stream") || trimmed.startsWith("data:")) {
    let combined = "";
    for (const line of trimmed.split(/\r?\n/)) {
      const clean = line.trim();
      if (!clean.startsWith("data:")) continue;
      const jsonPart = clean.slice(5).trim();
      if (!jsonPart || jsonPart === "[DONE]") continue;
      try {
        const chunk = JSON.parse(jsonPart) as {
          choices?: Array<{ delta?: { content?: unknown }; message?: { content?: unknown } }>;
        };
        const choice = chunk.choices?.[0];
        combined += extractMessageText(choice?.delta?.content ?? choice?.message?.content);
      } catch {
        // Skip malformed SSE keepalive/chunk lines
      }
    }
    return combined;
  }

  const data = JSON.parse(trimmed) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  return extractMessageText(data.choices?.[0]?.message?.content);
}

export async function aiJson<T>(messages: Message[]): Promise<T> {
  const config = getAiConfig();

  let res = await requestCompletion(config, messages, true);

  if (res.status === 400 && config.isLocal) {
    const detail = await res.clone().text();
    if (/response_format/i.test(detail)) {
      res = await requestCompletion(config, messages, false);
    }
  }

  if (!res.ok) {
    const detail = await res.text();
    if (res.status === 401 && config.isLocal) {
      throw new Error(
        "Autentikasi AI lokal gagal (401). Set AI_API_KEY (atau NINEROUTER_API_KEY / OPENAI_API_KEY) di .env.local jika 9Router membutuhkan API key.",
      );
    }
    if (res.status === 429)
      throw new Error("Terlalu banyak permintaan AI. Coba lagi sebentar lagi.");
    if (res.status === 402)
      throw new Error("Kredit AI habis. Tambahkan kredit di workspace Lovable untuk melanjutkan.");
    throw new Error(`AI gagal memproses (${res.status}). ${detail.slice(0, 200)}`);
  }

  const rawBody = await res.text();
  const contentType = res.headers.get("content-type") ?? "";
  const content = extractContentFromResponseBody(rawBody, contentType);
  try {
    return JSON.parse(content) as T;
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]) as T;
    throw new Error("AI mengembalikan format yang tidak dikenali.");
  }
}

export async function fetchJobPage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
  });
  if (!res.ok)
    throw new Error(`Situs loker tidak bisa dibuka (${res.status}). Salin-tempel teksnya saja.`);
  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < 200)
    throw new Error(
      "Isi halaman tidak terbaca (mungkin terproteksi). Salin-tempel teks lokernya saja.",
    );
  return text.slice(0, 15000);
}
