import { ChatOllama, OllamaEmbeddings } from "@langchain/ollama";
import { config } from "./config.ts";

export const embeddings = new OllamaEmbeddings({
  baseUrl: config.ollamaBaseUrl,
  maxRetries: 0,
  model: config.embeddingModel,
  truncate: false,
});

export const chatModel = new ChatOllama({
  baseUrl: config.ollamaBaseUrl,
  maxRetries: 0,
  model: config.llmModel,
  temperature: 0,
  think: false,
});
