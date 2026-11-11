// Builds src/utils/cards.ts from the master spreadsheet, cards/Zed-Rush-Cards.xlsx.
//   pnpm cards        rebuild the card file and report problems
//   pnpm cards:check  fail if the sheet has errors or the card file is out of date (runs in `pnpm build`)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHEET = path.join(root, "cards", "Zed-Rush-Cards.xlsx");
const OUT = path.join(root, "src", "utils", "cards.ts");
const checkOnly = process.argv.includes("--check");

const MIN_BUZZ = 4;
const MAX_BUZZ = 5;
// A buzz word on more cards than this is probably filler, not a real clue
const FILLER_LIMIT = 5;

function text(value) {
  if (value == null) return "";
  if (typeof value === "object") {
    if (Array.isArray(value.richText)) return value.richText.map((r) => r.text).join("").trim();
    if ("text" in value) return String(value.text).trim();
    if ("result" in value) return String(value.result ?? "").trim();
  }
  return String(value).trim();
}

const words = (s) => s.toLowerCase().split(/[^a-z0-9']+/).filter((w) => w.length > 2);

async function readSheet() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(SHEET);
  const ws = wb.getWorksheet("Cards");
  if (!ws) throw new Error(`No "Cards" sheet in ${SHEET}`);

  // Find columns by their header, so columns can be moved around in Excel
  const col = {};
  ws.getRow(1).eachCell((cell, n) => { col[text(cell.value)] = n; });
  for (const h of ["Category", "Word to guess", "Status"]) {
    if (!col[h]) throw new Error(`Missing column "${h}" in the Cards sheet`);
  }
  const buzzCols = [1, 2, 3, 4, 5].map((i) => col[`Buzz ${i}`]).filter(Boolean);

  const cards = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const word = text(row.getCell(col["Word to guess"]).value);
    const buzz = buzzCols.map((c) => text(row.getCell(c).value)).filter(Boolean);
    const status = text(row.getCell(col["Status"]).value) || "Live";
    const category = text(row.getCell(col["Category"]).value) || "Other";
    if (!word && buzz.length === 0) return; // blank row
    cards.push({ row: n, category, word, buzz, status });
  });
  return cards;
}

function check(cards) {
  const errors = [];
  const warnings = [];
  const where = (c) => `row ${c.row} (${c.word || "no word"})`;
  const live = cards.filter((c) => c.status === "Live");

  // Proposed cards wait for review and stay out of the game, like Removed ones
  for (const c of cards) {
    if (!["Live", "Removed", "Proposed"].includes(c.status)) errors.push(`${where(c)}: Status must be Live, Removed or Proposed, not "${c.status}"`);
  }
  const seen = new Map();
  for (const c of live) {
    if (!c.word) errors.push(`${where(c)}: no word to guess`);
    if (c.buzz.length < MIN_BUZZ || c.buzz.length > MAX_BUZZ) {
      errors.push(`${where(c)}: has ${c.buzz.length} buzz words, needs ${MIN_BUZZ} or ${MAX_BUZZ}`);
    }
    const lower = c.buzz.map((b) => b.toLowerCase());
    if (new Set(lower).size !== lower.length) errors.push(`${where(c)}: the same buzz word is listed twice`);
    if (lower.includes(c.word.toLowerCase())) errors.push(`${where(c)}: a buzz word is the word itself`);
    const key = c.word.toLowerCase();
    if (seen.has(key)) errors.push(`${where(c)}: duplicate of row ${seen.get(key)}`);
    else seen.set(key, c.row);

    const answerWords = words(c.word);
    const partOfAnswer = c.buzz.filter((b) => words(b).some((w) => answerWords.includes(w)));
    if (partOfAnswer.length) warnings.push(`${where(c)}: buzz word repeats part of the word: ${partOfAnswer.join(", ")}`);
    const numbers = c.buzz.filter((b) => /\d/.test(b));
    if (numbers.length) warnings.push(`${where(c)}: number or date (keep only if everyone knows it): ${numbers.join(", ")}`);
  }

  const uses = new Map();
  for (const c of live) for (const b of c.buzz) uses.set(b.toLowerCase(), (uses.get(b.toLowerCase()) ?? 0) + 1);
  const filler = [...uses].filter(([, n]) => n > FILLER_LIMIT).sort((a, b) => b[1] - a[1]);
  if (filler.length) warnings.push(`buzz words on more than ${FILLER_LIMIT} cards (likely filler): ${filler.map(([w, n]) => `${w} x${n}`).join(", ")}`);

  const fourOnly = live.filter((c) => c.buzz.length === MIN_BUZZ).length;
  return { errors, warnings, live, fourOnly };
}

function render(live) {
  const lines = [
    "// Generated from cards/Zed-Rush-Cards.xlsx by `pnpm cards`. Edit the spreadsheet, not this file.",
    "// Each card: the word to guess, then its buzz (forbidden) words.",
    "export const zambianCards: string[][] = [",
  ];
  let category = null;
  for (const c of live) {
    if (c.category !== category) {
      if (category !== null) lines.push("");
      lines.push(`  // ============= ${c.category.toUpperCase()} =============`);
      category = c.category;
    }
    lines.push(`  ${JSON.stringify([c.word, ...c.buzz]).replace(/","/g, '", "')},`);
  }
  lines.push("];", "");
  return lines.join("\n");
}

const cards = await readSheet();
const { errors, warnings, live, fourOnly } = check(cards);
const generated = render(live);

for (const w of warnings) console.log(`warning: ${w}`);
for (const e of errors) console.log(`ERROR: ${e}`);
const proposed = cards.filter((c) => c.status === "Proposed").length;
const removed = cards.filter((c) => c.status === "Removed").length;
console.log(`${live.length} live cards (${removed} removed, ${proposed} proposed); ${live.length - fourOnly} have 5 buzz words, ${fourOnly} still have 4.`);

if (errors.length) {
  console.log(`\n${errors.length} error(s) in ${path.relative(root, SHEET)}. Fix them in the spreadsheet and run \`pnpm cards\` again.`);
  process.exit(1);
}

const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
if (checkOnly) {
  if (current !== generated) {
    console.log(`\nsrc/utils/cards.ts doesn't match the spreadsheet. Run \`pnpm cards\` to rebuild it.`);
    process.exit(1);
  }
  console.log("Card file matches the spreadsheet.");
} else if (current === generated) {
  console.log("Card file already up to date.");
} else {
  fs.writeFileSync(OUT, generated);
  console.log(`Wrote ${path.relative(root, OUT)}.`);
}
