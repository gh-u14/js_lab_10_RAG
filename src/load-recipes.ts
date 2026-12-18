import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Document } from "@langchain/core/documents";

export async function loadRecipes(directory = "data/recipes") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();

  const recipes: Document<{ title: string; source: string }>[] = [];
  for (const source of files) {
    const pageContent = await readFile(join(directory, source), "utf8");
    const title = pageContent.match(/^# (.+)/)?.[1]?.trim();
    if (!title) {
      throw new Error(`В начале ${source} ожидается заголовок «# Название блюда»`);
    }
    recipes.push(new Document({ pageContent, metadata: { title, source } }));
  }
  return recipes;
}
