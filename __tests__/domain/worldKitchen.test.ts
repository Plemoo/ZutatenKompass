/// <reference types="jest" />
import { createBundledRecipeRepository } from "../../src/data";
const repository = createBundledRecipeRepository();
const catalog = repository.getCatalog();
const additions = catalog.recipes.filter(({ id }) => id.startsWith("world-"));
function search(
  includeIngredientIds: string[],
  excludeIngredientIds: string[] = [],
) {
  return repository
    .search({
      includeIngredientIds,
      excludeIngredientIds,
      facets: [{ groupId: "meal", optionIds: ["meal-lunch"] }],
      locale: "de",
    })
    .matches.map(({ recipe }) => recipe.id);
}
it("keeps the December discoveries searchable by their defining ingredients", () => {
  expect(search(["turkey", "masa-harina"])).toContain("world-tamales");
  expect(search(["chicken", "milk"])).toContain("world-shkmeruli");
  expect(search(["beef", "rice"])).toContain("world-fen-zheng-niu-rou");
  expect(search(["egg", "ricotta"])).toContain("world-raviolo");
  expect(search(["peanut", "cabbage"])).toContain("world-lahpet");
  expect(search(["legume", "yogurt"])).toContain("world-dahi-vada");
  expect(search(["cucumber", "acorn-starch"])).toContain("world-dotorimuk");
  expect(search(["chicken", "lentil"])).toContain("world-rfissa");
  expect(search(["turkey", "seafood", "pork"])).toContain("world-gumbo");
  expect(search(["turkey"], ["seafood"])).not.toContain("world-gumbo");
  expect(search(["beef", "wild-betel"])).toContain("world-bo-la-lot");
});

it("adds at least 110 standalone dishes, not variants or renamed ingredient lists", () => {
  expect(additions.length).toBeGreaterThanOrEqual(110);
  const key = (r: (typeof additions)[number]) =>
    r.ingredients
      .map((i) => i.ingredientId)
      .sort()
      .join("|");
  const sets = new Set(
    catalog.recipes.filter((r) => !r.id.startsWith("world-")).map(key),
  );
  for (const r of additions) {
    expect(r.id).toBe(r.baseRecipeId);
    expect(r.variationLabel).toBeUndefined();
    expect(r.variationOptions).toBeUndefined();
    expect(sets.has(key(r))).toBe(false);
    sets.add(key(r));
    expect(new Set(r.ingredients.map((i) => i.ingredientId)).size).toBe(
      r.ingredients.length,
    );
  }
  for (const locale of ["de", "en"] as const) {
    const existing = new Set(
      catalog.recipes
        .filter((r) => !r.id.startsWith("world-"))
        .flatMap((r) =>
          [r.title[locale], r.variationLabel?.[locale]]
            .filter(Boolean)
            .map((s) => s!.toLowerCase()),
        ),
    );
    for (const recipe of additions) {
      expect(existing.has(recipe.title[locale].toLowerCase())).toBe(false);
    }
    expect(
      new Set(additions.map((r) => r.steps.map((s) => s[locale]).join(" ")))
        .size,
    ).toBe(additions.length);
  }
});

it("keeps meat and seafood out of plant-based filters and checks raw cuts", () => {
  const animalDishes = new Set([...search(["meat"]), ...search(["seafood"])]);
  for (const recipe of additions) {
    expect(recipe.facetOptionIds).toContain("meal-lunch");
    const animal = animalDishes.has(recipe.id);
    expect(recipe.facetOptionIds.includes("diet-omnivore")).toBe(animal);
    if (
      animal &&
      !recipe.ingredients.some((i) => i.ingredientId === "canned-tuna")
    ) {
      for (const locale of ["de", "en"] as const) {
        expect(recipe.steps.some((s) => /70\s?°C/.test(s[locale]))).toBe(true);
      }
    }
  }
  expect(search(["turkey"], ["pork"])).not.toContain("world-saltimbocca");
  expect(search(["turkey"], ["pork"])).toContain("world-larb");
  expect(search(["turkey", "lime"])).toContain("world-larb");
  expect(search(["turkey", "lime"])).not.toContain("world-waldorf");
  expect(repository.getRecipeById("world-palak")?.facetOptionIds).toContain(
    "diet-vegetarian",
  );
  expect(repository.getRecipeById("world-arepa")?.facetOptionIds).toContain(
    "diet-vegan",
  );
});

it.each([
  ["Pute", "turkey", "turkey-mince", "world-larb"],
  ["Hühnchen", "chicken", "chicken-thigh", "world-adobo"],
  ["Rind", "beef", "beef-mince", "world-bobotie"],
  ["Schweine", "pork", "pork-tenderloin", "world-satay"],
])(
  "finds %s by species and cut, and excludes its descendants",
  (name, id, cut, dish) => {
    expect(repository.resolveIngredient(name, "de")).toMatchObject({
      status: "resolved",
      ingredient: { id },
    });
    expect(repository.resolveIngredient(id, "en")).toMatchObject({
      status: "resolved",
      ingredient: { id },
    });
    expect(search([id])).toContain(dish);
    expect(search([cut])).toContain(dish);
    expect(search(["meat"], [id])).not.toContain(dish);
    expect(search([id], [cut])).not.toContain(dish);
    expect(repository.getRecipeById(dish)?.facetOptionIds).toContain(
      "diet-omnivore",
    );
  },
);
it("preserves AND and resolves both filets without guessing a species", () => {
  expect(search(["pumpkin", "zucchini"])).toContain("world-caponata");
  expect(search(["turkey", "white-chocolate"])).toHaveLength(0);
  for (const [label, id] of [
    ["Hühnchen Filet", "chicken-breast"],
    ["Schweine Lände", "pork-tenderloin"],
    ["Putenbrust", "turkey-breast"],
  ] as const) {
    expect(repository.resolveIngredient(label, "de")).toMatchObject({
      status: "resolved",
      ingredient: { id },
    });
  }
  expect(repository.resolveIngredient("Filet", "de").status).not.toBe(
    "resolved",
  );
});
