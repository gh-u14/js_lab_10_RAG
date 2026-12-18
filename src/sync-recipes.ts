import { randomUUID } from "node:crypto";
import { Document } from "@langchain/core/documents";
import type { QdrantVectorStore } from "@langchain/qdrant";
import { config } from "./config.ts";
import { dataset } from "./vector-store.ts";

type Recipe = Document<{ source: string; title: string }>;

export async function syncRecipes(store: QdrantVectorStore, recipes: Recipe[]) {
  await store.ensureCollection();

  // Читаем только записи загрузчика, без самих векторов.
  const existing = new Map<string, { id: string; content: unknown; model: unknown }>();
  const obsolete: string[] = [];
  let offset: string | number | Record<string, unknown> | undefined;
  do {
    const page = await store.client.scroll(store.collectionName, {
      filter: { must: [{ key: "metadata.dataset", match: { value: dataset } }] },
      with_payload: true,
      with_vector: false,
      limit: 64,
      offset,
    });
    for (const { id, payload } of page.points) {
      const metadata = payload?.metadata as Record<string, unknown> | undefined;
      const source = metadata?.source;
      if (typeof id !== "string" || typeof source !== "string") continue;
      if (existing.has(source)) obsolete.push(id);
      else existing.set(source, { id, content: payload?.content, model: metadata?.model });
    }
    offset = page.next_page_offset ?? undefined;
  } while (offset !== undefined);

  const changed: Document[] = [];
  let added = 0;
  for (const { pageContent, metadata } of recipes) {
    const previous = existing.get(metadata.source);
    existing.delete(metadata.source);
    if (previous?.content === pageContent && previous.model === config.embeddingModel) continue;
    if (!previous) added++;
    changed.push(new Document({
      id: previous?.id ?? randomUUID(),
      pageContent,
      metadata: { ...metadata, dataset, model: config.embeddingModel },
    }));
  }

  // Qdrant обновляет точки с тем же ID. Удаляем устаревшие только после записи.
  if (changed.length) await store.addDocuments(changed);
  for (const point of existing.values()) obsolete.push(point.id);
  if (obsolete.length) await store.delete({ ids: obsolete });

  return {
    added,
    updated: changed.length - added,
    unchanged: recipes.length - changed.length,
    deleted: obsolete.length,
  };
}
