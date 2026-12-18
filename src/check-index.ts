import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loadRecipes } from "./load-recipes.ts";
import { syncRecipes } from "./sync-recipes.ts";
import { createVectorStore } from "./vector-store.ts";

const recipes = (await loadRecipes()).slice(0, 2);
assert.equal(recipes.length, 2, "Для проверки нужны хотя бы два рецепта");
const store = createVectorStore(`recipes_test_${randomUUID()}`);
const [first, second] = recipes;

await store.ensureCollection();
try {
  assert.equal((await syncRecipes(store, recipes)).added, 2);
  assert.equal((await syncRecipes(store, recipes)).unchanged, 2);

  first.pageContent += "\nПримечание: подавать охлаждённым.\n";
  assert.equal((await syncRecipes(store, recipes)).updated, 1);
  const hits = await store.similaritySearch(first.pageContent, 5);
  assert.equal(hits.length, 2);
  assert.ok(hits.some((doc) => doc.pageContent === first.pageContent));

  assert.equal((await syncRecipes(store, [first])).deleted, 1);
  const remaining = await store.similaritySearch(second.pageContent, 5);
  assert.deepEqual(remaining.map((doc) => doc.metadata.source), [first.metadata.source]);
  console.log("Проверены повторная индексация, обновление и удаление без дубликатов.");
} finally {
  await store.client.deleteCollection(store.collectionName);
}
