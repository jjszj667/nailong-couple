export type MealIdea = {
  label: string;
  source: "place" | "preset" | "custom";
};

export const DEFAULT_MEAL_PRESETS: readonly string[] = [
  "热气腾腾小火锅 🍲",
  "滋滋烤肉配生菜 🥩",
  "日料寿司 / 寿喜烧 🍣",
  "番茄肥牛麻辣烫 🥘",
  "鲜虾云吞面 / 米线 🍜",
  "砂锅海鲜粥 + 小菜 🥣",
  "一起下厨做家常菜 🍳",
  "意面披萨西餐 🍝",
  "清爽轻食能量碗 🥗",
  "韩式石锅拌饭 / 炸鸡 🍗",
  "粤式茶点 / 煲仔饭 🥟",
  "汉堡薯条快乐餐 🍔",
];

export function buildMealPool(
  placeNames: readonly string[],
  customItems: readonly string[] = [],
): MealIdea[] {
  const seen = new Set<string>();
  const pool: MealIdea[] = [];

  const push = (raw: string, source: MealIdea["source"]) => {
    const clean = raw.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    pool.push({ label: clean, source });
  };

  for (const custom of customItems) push(custom, "custom");
  for (const place of placeNames) push(place, "place");
  for (const preset of DEFAULT_MEAL_PRESETS) push(preset, "preset");

  return pool;
}

export function pickRandomMeal(
  pool: readonly MealIdea[],
  previousLabel?: string | null,
  randomFn: () => number = Math.random,
): MealIdea | null {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];
  const candidates = previousLabel ? pool.filter((item) => item.label !== previousLabel) : pool;
  const active = candidates.length > 0 ? candidates : pool;
  const index = Math.min(active.length - 1, Math.max(0, Math.floor(randomFn() * active.length)));
  return active[index];
}
