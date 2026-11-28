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
const siteUrl =
  process.env.SIRMS_SITE_URL ||
  localEnv.SIRMS_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "");
const publishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  localEnv.SUPABASE_PUBLISHABLE_KEY ||
  localEnv.SUPABASE_ANON_KEY;

if (!url || !publishableKey || !siteUrl) {
  throw new Error(
    "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the Vercel environment or local .env file. Set SIRMS_SITE_URL only when building outside Vercel.",
  );
}

let productionOrigin;
try {
  productionOrigin = new URL(siteUrl).origin;
} catch {
  throw new Error("SIRMS_SITE_URL must be a valid https:// site URL.");
}
if (!productionOrigin.startsWith("https://")) {
  throw new Error("SIRMS_SITE_URL must use HTTPS.");
}

const outputPath = path.resolve(__dirname, "../assets/js/supabase-config.js");
const config = `export const supabaseConfig = Object.freeze(${JSON.stringify({ url, publishableKey, siteUrl: productionOrigin })});\n`;
fs.writeFileSync(outputPath, config, "utf8");
console.log("Generated browser Supabase config using the publishable key.");
