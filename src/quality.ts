import type { loadRecipes } from "./load-recipes.ts";

export function controlQuestions(recipes: Awaited<ReturnType<typeof loadRecipes>>) {
  const sources = (test: (text: string) => boolean) =>
    recipes.filter(doc => test(doc.pageContent)).map(doc => doc.metadata.source);
  const minutes = (text: string) => Number(text.match(/Время: (\d+)/)?.[1]);
  return [
    { question: "Как приготовить борщ?", expected: ["borsch.md"] },
    { question: "Что приготовить из творога и яиц?",
      expected: sources(t => /- Творог/.test(t) && /- Яйц/.test(t)) },
    { question: "Что быстро приготовить на завтрак?",
      expected: sources(t => t.includes("Категория: Завтраки") && minutes(t) <= 15) },
    { question: "Какие есть блюда без мяса?",
      expected: sources(t => !/куриц|курин|тунец/i.test(t)) },
    { question: "Что можно приготовить за 15 минут?",
      expected: sources(t => minutes(t) <= 15) },
    { question: "Как приготовить омара?", expected: [] },
    { question: "Какая столица Франции?", expected: [] },
  ];
}

type Sample = { expected: string[]; matches: { source: string; score: number }[] };

// Доля вопросов, для которых в контекст попал хотя бы один подходящий
// рецепт, а для отрицательных примеров контекст остался пустым.
export function measure(samples: Sample[], threshold: number) {
  let correct = 0;
  let irrelevant = 0;
  for (const { expected, matches } of samples) {
    const kept = matches.filter(m => m.score >= threshold);
    const relevant = kept.filter(m => expected.includes(m.source));
    if (expected.length ? relevant.length > 0 : kept.length === 0) correct++;
    irrelevant += kept.length - relevant.length;
  }
  return { threshold, correct, irrelevant };
}

export function selectThreshold(samples: Sample[], current: number) {
  const candidates = new Set([current, ...Array.from({ length: 101 }, (_, i) => i / 100)]);
  return [...candidates].map(t => measure(samples, t)).sort((a, b) =>
    b.correct - a.correct || a.irrelevant - b.irrelevant ||
    Math.abs(a.threshold - current) - Math.abs(b.threshold - current)
  )[0];
}
