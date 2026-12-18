import { createInterface } from "node:readline";
import { config } from "./config.ts";
import { ask } from "./rag.ts";
import { createVectorStore } from "./vector-store.ts";

let store: ReturnType<typeof createVectorStore> | undefined;

async function answerQuestion(question: string, debug: boolean) {
  try {
    store ??= createVectorStore();
    const { answer, sources, matches } = await ask(question, store);
    if (debug) {
      console.log(`Найдено рецептов: ${matches.length}, порог ${config.minScore}`);
      for (const { title, source, score } of matches) {
        const status = score >= config.minScore ? "в контексте" : "ниже порога";
        console.log(`  ${score.toFixed(4)}  ${title} (${source}) — ${status}`);
      }
    }
    console.log(answer);
    if (sources.length) console.log("Источники:", sources.join(", "));
    return true;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Не удалось обработать вопрос.");
    return false;
  }
}

async function chat() {
  const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: "Вы> " });
  let debug = false;
  console.log("Задайте вопрос о рецептах. Каждый вопрос обрабатывается отдельно.");
  console.log("/debug — включить или выключить оценки поиска, /exit — выйти");
  rl.prompt();
  for await (const line of rl) {
    const question = line.trim();
    if (question === "/exit") {
      rl.close();
      break;
    }
    if (question === "/debug") {
      debug = !debug;
      console.log(`Отладка ${debug ? "включена" : "выключена"}.`);
    } else if (question.startsWith("/")) {
      console.log("Неизвестная команда. Доступны /debug и /exit.");
    } else if (question) {
      await answerQuestion(question, debug);
    }
    rl.prompt();
  }
}

const question = process.argv.slice(2).join(" ").trim();
if (question) {
  if (!await answerQuestion(question, false)) process.exitCode = 1;
} else {
  await chat();
}
