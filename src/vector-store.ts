import { QdrantVectorStore } from "@langchain/qdrant";
import { config } from "./config.ts";
import { embeddings } from "./models.ts";

export const dataset = "lab_rag/recipes";

export function createVectorStore(collectionName = config.qdrantCollection) {
  return new QdrantVectorStore(embeddings, {
    url: config.qdrantUrl,
    collectionName,
    collectionConfig: { vectors: { size: 1024, distance: "Cosine" } },
    contentPayloadKey: "content",
    metadataPayloadKey: "metadata",
  });
}
