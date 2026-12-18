import { loadRecipes } from "./load-recipes.ts";
import { syncRecipes } from "./sync-recipes.ts";
import { createVectorStore } from "./vector-store.ts";

const recipes = await loadRecipes();
const store = createVectorStore();
console.log(`Коллекция: ${store.collectionName}. Загружено рецептов: ${recipes.length}`);

const { added, updated, unchanged, deleted } = await syncRecipes(store, recipes);
console.log(`Добавлено: ${added}, обновлено: ${updated}, без изменений: ${unchanged}, удалено: ${deleted}.`);
