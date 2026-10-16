import fs from "node:fs";
import path from "node:path";
import { builtinModules } from "node:module";

const root = process.cwd();
const sourceRoot = path.join(root, "src");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const declared = new Set([...Object.keys(manifest.dependencies || {}), ...Object.keys(manifest.devDependencies || {})]);
const builtins = new Set(builtinModules.flatMap((name) => [name, `node:${name}`]));
const imports = new Map();

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : /\.[cm]?[jt]sx?$/.test(entry.name) ? [file] : [];
  });
}

function packageName(specifier) {
  if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.startsWith("@/")) return null;
  if (builtins.has(specifier)) return null;
  return specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0];
}

for (const file of files(sourceRoot)) {
  const text = fs.readFileSync(file, "utf8");
  const pattern = /(?:import\s+(?:[\s\S]*?\s+from\s+|\s*)|export\s+[\s\S]*?\s+from\s+|require\s*\(|import\s*\()(['"])([^'"\n]+)\1/g;
  for (const match of text.matchAll(pattern)) {
    const name = packageName(match[2]);
    if (name) {
      const list = imports.get(name) || [];
      list.push(path.relative(root, file));
      imports.set(name, list);
    }
  }
}

const missing = [...imports.keys()].filter((name) => !declared.has(name)).sort();
if (missing.length) {
  console.error("Undeclared source dependencies:");
  for (const name of missing) console.error(`- ${name}: ${[...new Set(imports.get(name))].join(", ")}`);
  process.exit(1);
}
console.log(`Import audit passed: ${imports.size} external package(s) declared.`);
