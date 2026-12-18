import { createHash } from "node:crypto";
import { config } from "./config.ts";
import { loadRecipes } from "./load-recipes.ts";
import { chatModel } from "./models.ts";
import { controlQuestions, measure, selectThreshold } from "./quality.ts";
import { answerFromHits, retrieve } from "./rag.ts";
import { createVectorStore } from "./vector-store.ts";

const store = createVectorStore();
const recipes = await loadRecipes();
const questions = controlQuestions(recipes);
const files = new Map(recipes.map(doc => [doc.metadata.source, doc.pageContent]));

// Запрашиваем всю небольшую коллекцию через векторный поиск, не вызывая index.
async function snapshot() {
  const hits = await retrieve(questions[0].question, store, recipes.length + 1);
  const documents = hits.map(([doc]) => doc);
  const sources = new Set(documents.map(doc => doc.metadata.source));
  if (!recipes.length || hits.length !== files.size || sources.size !== files.size ||
      documents.some(doc => !doc.id || files.get(doc.metadata.source) !== doc.pageContent)) {
    throw new Error("Индекс не совпадает с файлами. Проверьте коллекцию и выполните npm run index.");
  }
  const ids = documents.map(doc => [doc.metadata.source, doc.id]).sort();
  return createHash("sha256").update(JSON.stringify(ids)).digest("hex");
}

async function evaluate() {
  const samples = [];
  for (const item of questions) {
    const hits = await retrieve(item.question, store);
    const matches = hits.map(([doc, score]) => ({ source: String(doc.metadata.source), score }));
    samples.push({ ...item, hits, matches });
  }
  const initial = measure(samples, config.minScore);
  const best = selectThreshold(samples, config.minScore);
  console.log("# Проверка Recipe RAG\n");
  console.log(`Модели — ${config.llmModel} и ${config.embeddingModel}. TOP_K = ${config.topK}.`);
  console.log("\nПоиск до и после перезапуска вернул те же документы и ID. Тексты совпали с файлами. Всего рецептов —", files.size);
  console.log("\n## Подбор порога\n");
  console.log("Успех означает хотя бы один подходящий рецепт в контексте или пустой контекст для отрицательного примера. Быстрый завтрак занимает до 15 минут. Для блюд без мяса исключены также рыба и куриный бульон.\n");
  console.log("| Порог | Успехи | Лишних документов |\n|---|---|---|");
  for (const row of [initial, best]) {
    console.log(`| ${row.threshold} | ${row.correct}/${samples.length} | ${row.irrelevant} |`);
  }
  console.log("\nПервая строка показывает текущую настройку, вторая — выбор на тех же вопросах. При равенстве успехов предпочтительны меньше лишних документов и близость к текущему порогу. Независимой проверки нет.");
  console.log(`\nДля ответов с RAG использован MIN_SCORE=${best.threshold}. Оценка источников не проверяет достоверность каждой фразы.`);
  const references = new Set<string>();
  let passed = 0;
  for (const { question, expected, hits, matches } of samples) {
    console.log(`\n## ${question}\n`);
    for (const { source, score } of matches) {
      console.log(`- ${source} — ${score.toFixed(4)}, ${expected.includes(source) ? "подходит" : "не подходит"}, ${score >= best.threshold ? "в контексте" : "отсеян"}`);
    }
    const result = await answerFromHits(question, hits, best.threshold);
    const ok = expected.length ? result.sources.length > 0 &&
      result.sources.every(source => expected.includes(source)) : result.sources.length === 0;
    if (ok) passed++;
    console.log("\n**С RAG**\n\n" + result.answer);
    console.log("\nИсточники —", result.sources.join(", ") || "нет");
    console.log("\nПроверка источников или отказа —", ok ? "пройдена" : "не пройдена");
    const plain = await chatModel.invoke([
      ["system", "Ответь по-русски. Учитывай ограничения вопроса. Если спрашивают, как приготовить блюдо, укажи время, порции, ингредиенты и шаги."],
      ["human", question],
    ]);
    console.log("\n**Без RAG**\n\n" + plain.text);
    for (const source of result.sources) references.add(source);
  }
  console.log(`\nПроверка источников и отказов пройдена для ${passed} из ${samples.length} вопросов.`);
  console.log("\n## Исходные рецепты для сверки времени, ингредиентов и шагов");
  for (const source of references) {
    console.log(`\n### ${source}\n\n~~~text`);
    console.log(files.get(source));
    console.log("~~~");
  }
}

const fingerprint = await snapshot();
if (process.argv[2] === "--snapshot") {
  console.log(fingerprint);
} else {
  if (process.argv[2] !== fingerprint) throw new Error("Снимки индекса не совпали. Повторите проверку по инструкции в README.md.");
  await evaluate();
}
