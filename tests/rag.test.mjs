import assert from "node:assert/strict";
import test from "node:test";
import { QdrantVectorStore } from "@langchain/qdrant";
import { chatModel, embeddings } from "../src/models.ts";
import { ask } from "../src/rag.ts";
import { config } from "../src/config.ts";

test("Поиск, фильтрация и привязка ответа к файлам", async (t) => {
  const question = "Что приготовить из творога?";
  const point = (source, content, score) => ({
    score, payload: { content, metadata: { source, title: content } },
  });
  let points = [
    point("a.md", "Сырники", 0.9),
    point("b.md", "Вареники", 0.8),
    point("c.md", "Борщ", 0.1),
  ];
  const client = {
    getCollections: async () => ({ collections: [{ name: "recipes" }] }),
    query: async (_, { query, limit, filter }) => {
      assert.deepEqual(query, [1, 0]);
      assert.equal(limit, config.topK);
      assert.equal(filter.must[1].match.value, config.embeddingModel);
      return { points };
    },
  };
  const store = new QdrantVectorStore(embeddings, { client, collectionName: "recipes" });
  t.mock.method(embeddings.client, "embed", async ({ input }) => {
    assert.deepEqual(input, [question]);
    return { embeddings: [[1, 0]] };
  });
  let response = { answer: "Вареники", recipeIds: [2, 2] };
  const chat = t.mock.method(chatModel.client, "chat", async function* (request) {
    assert.equal(request.think, false);
    assert.equal(request.format.type, "object");
    const context = request.messages.at(-1).content;
    assert.ok(context.includes(question));
    assert.match(context, /Сырники.*Вареники/s);
    assert.doesNotMatch(context, /Борщ/);
    yield { message: { role: "assistant", content: JSON.stringify(response) }, done: true };
  });

  const result = await ask(question, store);
  assert.equal(result.answer, "Вареники");
  assert.deepEqual(result.sources, ["b.md"]);
  assert.deepEqual(result.matches.map(m => m.score), [0.9, 0.8, 0.1]);

  for (const recipeIds of [[3], []]) {
    response = { answer: "Неподтверждённый ответ", recipeIds };
    const refusal = await ask(question, store);
    assert.deepEqual(refusal.sources, []);
    assert.match(refusal.answer, /нет подходящего рецепта/);
  }
  points = points.slice(2);
  assert.deepEqual((await ask(question, store)).sources, []);
  points = [];
  assert.match((await ask(question, store)).answer, /npm run index/);
  assert.deepEqual((await ask(question, store)).sources, []);
  assert.equal(chat.mock.callCount(), 3);
});

test("Ошибка указывает на сервис, который не ответил", async () => {
  const fail = async () => { throw new Error("offline"); };
  const store = {
    embeddings: { embedQuery: fail },
    similaritySearchVectorWithScore: fail,
    collectionName: "recipes",
  };
  await assert.rejects(ask("Сырники", store), /Ollama/);
  store.embeddings.embedQuery = async () => [1, 0];
  await assert.rejects(ask("Сырники", store), /Qdrant/);
});
