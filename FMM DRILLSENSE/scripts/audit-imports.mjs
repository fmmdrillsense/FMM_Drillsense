import fs from "node:fs";
import path from "node:path";
import { builtinModules } from "node:module";

const root = process.cwd();
const sourceRoot = path.join(root, "src");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const declared = new Set([...Object.keys(manifest.dependencies || {}), ...Object.keys(manifest.devDependencies || {})]);
const builtins = new Set(builtinModules.flatMap((name) => [name, `node:${name}`]));
const imports = new Map();
const missingLocal = [];

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : /\.[cm]?[jt]sx?$/.test(entry.name) ? [file] : [];
  });
}

function packageName(specifier) {
  if (specifier.startsWith(".") || specifier.startsWith("/")) return null;
  if (specifier.startsWith("@/")) return null;
  if (builtins.has(specifier)) return null;
  return specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0];
}

function localCandidates(specifier, file) {
  const base = specifier.startsWith("@/") ? path.join(sourceRoot, specifier.slice(2)) : path.resolve(path.dirname(file), specifier);
  return [base, ...[".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"].map((ext) => `${base}${ext}`), ...["index.js", "index.jsx", "index.ts", "index.tsx"].map((name) => path.join(base, name))];
}

for (const file of files(sourceRoot)) {
  const text = fs.readFileSync(file, "utf8");
  const pattern = /(?:import\s+(?:[\s\S]*?\s+from\s+|\s*)|export\s+[\s\S]*?\s+from\s+|require\s*\(|import\s*\()(['"])([^'"\n]+)\1/g;
  for (const match of text.matchAll(pattern)) {
    const specifier = match[2];
    const name = packageName(specifier);
    if (name) {
      const list = imports.get(name) || [];
      list.push(path.relative(root, file));
      imports.set(name, list);
    } else if (specifier.startsWith(".") || specifier.startsWith("@/")) {
      if (!localCandidates(specifier, file).some((candidate) => fs.existsSync(candidate))) missingLocal.push(`${path.relative(root, file)} -> ${specifier}`);
    }
  }
}

const missing = [...imports.keys()].filter((name) => !declared.has(name)).sort();
if (missing.length || missingLocal.length) {
  if (missing.length) {
    console.error("Undeclared source dependencies:");
    for (const name of missing) console.error(`- ${name}: ${[...new Set(imports.get(name))].join(", ")}`);
  }
  if (missingLocal.length) {
    console.error("Missing local import targets:");
    for (const item of missingLocal) console.error(`- ${item}`);
  }
  process.exit(1);
}
console.log(`Import audit passed: ${imports.size} external package(s) declared and local targets resolved.`);
