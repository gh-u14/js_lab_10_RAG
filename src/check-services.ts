import { config } from "./config.ts";

async function check(url: string, validate: (data: unknown) => void) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    validate(await response.json());
    console.log(`OK — ${url}`);
  } catch (error) {
    console.error(`Ошибка — ${url}`, error);
    process.exitCode = 1;
  }
}

await check(`${config.qdrantUrl}/collections`, (data) => {
  const { result } = data as { result?: { collections?: unknown[] } };
  if (!Array.isArray(result?.collections)) throw new Error("Нет списка коллекций Qdrant");
});

await check(`${config.ollamaBaseUrl}/api/tags`, (data) => {
  const { models } = data as { models: { name: string }[] };
  for (const model of [config.llmModel, config.embeddingModel]) {
    if (!models.some(({ name }) => name === model || name === model + ":latest")) {
      throw new Error(`Ollama не нашла модель ${model}`);
    }
    console.log(`Найдена модель ${model}`);
  }
});
