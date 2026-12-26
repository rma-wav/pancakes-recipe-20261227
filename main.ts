// One-line fluffy pancake recipe: a deterministic, offline tournament.
// 24 candidate recipes across 6 families, each at most 200 characters on
// one line, are scored on 5 axes. The winner is written to entry.txt.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Family =
  | "buttermilk"
  | "whipped-white"
  | "soda-acid"
  | "ricotta"
  | "yeast"
  | "brown-butter";

interface Candidate {
  family: Family;
  line: string;
}

const CANDIDATES: Candidate[] = [
  // Buttermilk: tang and tenderness, but most versions under-specify.
  { family: "buttermilk", line: "200g flour, 1 tsp baking powder, 1 tsp sugar, pinch salt; whisk 250ml buttermilk, 1 egg, 30g butter, rest 5 min, medium pan, flip when edges set." },
  { family: "buttermilk", line: "1 cup flour, 2 tsp baking powder, ½ tsp salt; add 1¼ cups buttermilk, 1 egg, 2 tbsp oil, stir lumpy, hot griddle, flip at bubbles." },
  { family: "buttermilk", line: "250g flour, 1½ tsp baking powder, 300ml buttermilk, 2 eggs, 40g butter; rest 10 min, medium-low pan, flip when bubbles pop." },
  { family: "buttermilk", line: "Flour, baking powder, salt, sugar, buttermilk, egg and butter whisked smooth, rested briefly, fried until golden on both sides." },
  // Whipped white: beaten egg white folded in last is the lift trick.
  { family: "whipped-white", line: "250g flour, 2 tsp baking powder, ½ tsp salt, 2 tbsp sugar; stir in 300ml buttermilk, 1 yolk, 2 tbsp butter until lumpy, fold in whipped white, rest 10 min, medium-low pan, flip when bubbles pop." },
  { family: "whipped-white", line: "180g flour, 1 tsp baking powder, 200ml milk, 2 yolks; fold in 2 whipped whites, rest 5 min, medium pan, flip when surface dulls." },
  { family: "whipped-white", line: "200g flour, 2 tsp baking powder, 250ml milk, 1 yolk, 30g butter; fold whipped white, low pan, flip when bubbles hold." },
  { family: "whipped-white", line: "Separate 2 eggs, whisk yolks with flour, milk and baking powder, fold in stiff whites, spoon into hot pan, flip once puffed." },
  // Soda-acid: soda needs acid (yogurt, sour milk, lemon) to work.
  { family: "soda-acid", line: "200g flour, ½ tsp soda, ½ tsp salt, 1 tbsp sugar; stir 300ml yogurt, 1 egg, 30g butter, rest 5 min, medium pan, flip at bubbles." },
  { family: "soda-acid", line: "1 cup flour, ½ tsp baking soda, 1 cup sour milk, 1 egg, 2 tbsp butter; mix lumpy, hot pan, flip when edges dry." },
  { family: "soda-acid", line: "220g flour, 1 tsp soda, lemon juice, 280ml milk, 1 egg; rest 8 min, medium-low pan, flip when bubbles pop and stay." },
  { family: "soda-acid", line: "Flour plus soda, soured milk, egg and melted butter, mixed thick, cooked in a buttered pan until browned both sides." },
];

CANDIDATES.push(
  // Ricotta: creamy and rich, but heavier and slower to set.
  { family: "ricotta", line: "150g flour, 1 tsp baking powder, 200g ricotta, 120ml milk, 2 yolks; fold whipped whites, medium pan, flip when edges set." },
  { family: "ricotta", line: "1 cup ricotta, ¾ cup flour, 2 eggs, 1 tsp baking powder, lemon zest; spoon into medium pan, flip when bubbles appear." },
  { family: "ricotta", line: "200g ricotta, 100g flour, 2 eggs, 2 tbsp sugar, pinch salt; rest 5 min, low pan, flip gently when underside is gold." },
  { family: "ricotta", line: "Ricotta, flour, eggs, sugar and lemon stirred thick, dolloped into a hot pan and flipped once set." },
  // Yeast: deep flavour, but proofing time fights a one-line promise.
  { family: "yeast", line: "250g flour, 1 tsp yeast, 300ml warm milk, 1 egg, 30g butter; rise 45 min, medium pan, flip when bubbles pop." },
  { family: "yeast", line: "200g flour, ½ tsp yeast, 1 tbsp sugar, 250ml milk, pinch salt; proof 1 hour, low pan, flip when surface is pocked." },
  { family: "yeast", line: "1 cup flour, 1 tsp yeast, 1 cup warm buttermilk, 1 egg; rest 30 min, griddle medium, flip at open bubbles." },
  { family: "yeast", line: "Yeasted batter of flour, milk, egg and butter, left to foam, ladled into a pan and flipped when set." },
  // Brown butter: nutty flavour, but no extra lift on its own.
  { family: "brown-butter", line: "220g flour, 2 tsp baking powder, 280ml milk, 1 egg, 40g brown butter; rest 10 min, medium pan, flip when bubbles pop." },
  { family: "brown-butter", line: "200g flour, 1 tsp baking powder, 250ml buttermilk, 1 egg, nutty brown butter; stir lumpy, hot pan, flip at bubbles." },
  { family: "brown-butter", line: "1 cup flour, 2 tsp baking powder, 1 cup milk, 2 tbsp brown butter, 1 egg; rest 5 min, medium-low, flip when edges dry." },
  { family: "brown-butter", line: "Brown the butter, whisk into flour, milk, egg and baking powder, rest, then fry and flip once golden." },
);

// --- Scoring: 5 axes, each a small deterministic count of real cues. ---

function countHits(text: string, cues: string[]): number {
  return cues.filter((cue) => text.includes(cue)).length;
}

// Cookable: can a stranger actually cook from this line alone?
function cookableScore(line: string): number {
  const t = line.toLowerCase();
  const actions = ["stir", "whisk", "fold", "rest", "rise", "proof", "flip", "spoon", "ladle", "dollop", "separate", "mix"];
  const heat = ["medium-low", "medium pan", "low pan", "hot pan", "hot griddle", "griddle medium", "medium-low,"];
  const staples = ["flour", "egg", "yolk", "butter", "milk", "salt", "sugar"];
  return countHits(t, actions) * 2 + countHits(t, heat) * 2 + countHits(t, staples);
}

// Ratio detail: explicit quantities a cook can reproduce.
function ratioScore(line: string): number {
  const quantities = line.match(/\d|½|¼|¾/g)?.length ?? 0;
  const units = line.match(/\b(g|ml|tsp|tbsp|cup|cups|min|hour)\b/g)?.length ?? 0;
  return quantities + units;
}

// Leavening: named lift, with a second mechanism earning extra credit.
function leaveningScore(line: string): number {
  const t = line.toLowerCase();
  let score = 0;
  if (t.includes("baking powder")) score += 4;
  if (t.includes("soda")) score += 4;
  if (t.includes("yeast") || t.includes("yeasted")) score += 4;
  if (t.includes("whipped white") || t.includes("stiff whites")) score += 4;
  if (t.includes("buttermilk") || t.includes("yogurt") || t.includes("sour")) score += 1;
  return score;
}

// Flip cue: "flip when <observable sign>" beats a bare "flip".
function flipCueScore(line: string): number {
  const t = line.toLowerCase();
  let score = 0;
  if (t.includes("flip")) score += 2;
  if (/flip (when|at|once|gently when)/.test(t)) score += 3;
  if (t.includes("bubbles pop")) score += 3;
  else if (t.includes("bubbles")) score += 2;
  if (t.includes("edges set") || t.includes("edges dry")) score += 2;
  return score;
}

// Memorable trick: the one move worth remembering tomorrow.
function trickScore(line: string): number {
  const t = line.toLowerCase();
  const tricks = ["whipped white", "until lumpy", "mix lumpy", "stir lumpy", "brown butter", "lemon zest", "rest 10 min", "stiff whites"];
  return countHits(t, tricks) * 3;
}

interface Scored {
  candidate: Candidate;
  axes: [number, number, number, number, number];
  total: number;
}

function score(candidate: Candidate): Scored {
  const axes: Scored["axes"] = [
    cookableScore(candidate.line),
    ratioScore(candidate.line),
    leaveningScore(candidate.line),
    flipCueScore(candidate.line),
    trickScore(candidate.line),
  ];
  return { candidate, axes, total: axes.reduce((a, b) => a + b, 0) };
}

function validate(line: string, label: string): void {
  if (line.includes("\n") || line.includes("\r")) {
    throw new Error(`${label}: must be exactly one line`);
  }
  if ([...line].length > 200) {
    throw new Error(`${label}: ${[...line].length} chars exceeds 200`);
  }
  if (line.trim() !== line || line.length === 0) {
    throw new Error(`${label}: empty or padded line`);
  }
}

// Every candidate must itself satisfy the brief's hard limits.
for (const candidate of CANDIDATES) validate(candidate.line, candidate.family);
const families = new Set(CANDIDATES.map((c) => c.family));
if (CANDIDATES.length < 24 || families.size < 6) {
  throw new Error(`need >=24 candidates across >=6 families, got ${CANDIDATES.length}/${families.size}`);
}

// Tournament: rank by total, break ties by ratio detail, then by the
// shorter line (compression), then by family name for determinism.
const ranked = CANDIDATES.map(score).sort(
  (a, b) =>
    b.total - a.total ||
    b.axes[1] - a.axes[1] ||
    a.candidate.line.length - b.candidate.line.length ||
    a.candidate.family.localeCompare(b.candidate.family),
);

for (const entry of ranked) {
  console.log(
    `${entry.total}\t[${entry.axes.join(",")}]\t${entry.candidate.family}\t${[...entry.candidate.line].length} chars\t${entry.candidate.line}`,
  );
}

const winner = ranked[0].candidate.line;
validate(winner, "winner");

const outDir = process.env.MAKEFUN_OUTPUT_DIR || join(process.cwd(), "output");
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.txt");
writeFileSync(outPath, winner + "\n", "utf8");
console.log(`\nWinner (${[...winner].length} chars) written to ${outPath}:\n${winner}`);
