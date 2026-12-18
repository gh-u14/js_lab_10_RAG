function setting(name: string, fallback: string): string {
  const value = process.env[name]?.trim() ?? fallback;
  if (!value) throw new Error(`${name} не может быть пустым`);
  return value;
}

function serviceUrl(name: string, fallback: string): string {
  const value = setting(name, fallback);
  if (!URL.canParse(value) || !/^https?:\/\//i.test(value)) {
    throw new Error(`${name} должен содержать адрес HTTP или HTTPS`);
  }
  return value.replace(/\/+$/, "");
}

const topK = Number(setting("TOP_K", "3"));
if (!Number.isSafeInteger(topK) || topK < 1) {
  throw new Error("TOP_K должен быть положительным целым числом");
}

const minScore = Number(setting("MIN_SCORE", "0.52"));
if (!Number.isFinite(minScore) || minScore < -1 || minScore > 1) {
  throw new Error("MIN_SCORE должен быть числом от -1 до 1");
}

export const config = {
  ollamaBaseUrl: serviceUrl("OLLAMA_BASE_URL", "http://localhost:11434"),
  llmModel: setting("LLM_MODEL", "qwen3:8b"),
  embeddingModel: setting("EMBEDDING_MODEL", "bge-m3"),
  qdrantUrl: serviceUrl("QDRANT_URL", "http://localhost:6333"),
  qdrantCollection: setting("QDRANT_COLLECTION", "recipes"),
  topK,
  minScore,
} as const;
