const fs = require("node:fs");
const path = require("node:path");

function readLocalEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map((match) => [match[1], match[2].replace(/^(["'])(.*)\1$/, "$2")]),
  );
}

const localEnv = readLocalEnv(path.resolve(__dirname, "../../.env"));
const url = process.env.SUPABASE_URL || localEnv.SUPABASE_URL;
const publishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  localEnv.SUPABASE_PUBLISHABLE_KEY ||
  localEnv.SUPABASE_ANON_KEY;

if (!url || !publishableKey) {
  throw new Error(
    "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the Vercel environment or local .env file.",
  );
}

const outputPath = path.resolve(__dirname, "../assets/js/supabase-config.js");
const config = `export const supabaseConfig = Object.freeze(${JSON.stringify({ url, publishableKey })});\n`;
fs.writeFileSync(outputPath, config, "utf8");
console.log("Generated browser Supabase config using the publishable key.");
