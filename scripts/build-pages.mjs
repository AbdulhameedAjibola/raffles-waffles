#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const STASH_DIR = path.join(ROOT_DIR, ".pages-build-stash");
const STASH_TARGETS = [
  "src/app/api",
  "src/app/robots.ts",
  "src/app/sitemap.ts",
];

const FORCE_DYNAMIC_FILES = [
  "src/app/page.tsx",
  "src/app/winners/page.tsx",
  "src/app/raffles/[slug]/page.tsx",
];

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "/raffles-waffles";

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function removeDirIfExists(dirPath, ignoreLockError = false) {
  if (!fs.existsSync(dirPath)) return;
  try {
    fs.rmSync(dirPath, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 250,
    });
  } catch (err) {
    if (!ignoreLockError) throw err;
  }
}

function main() {
  const stashedEntries = [];
  const originalContents = new Map();

  // Clean any leftover stash dir from an interrupted run
  if (fs.existsSync(STASH_DIR)) {
    throw new Error(
      `Found leftover stash directory at ${STASH_DIR}. Inspect or remove it before rebuilding.`
    );
  }

  ensureDir(STASH_DIR);

  try {
    // 1. Stash dynamic server-only routes not supported by `output: "export"`
    for (const relPath of STASH_TARGETS) {
      const srcPath = path.join(ROOT_DIR, relPath);
      if (fs.existsSync(srcPath)) {
        const destPath = path.join(STASH_DIR, relPath);
        ensureDir(path.dirname(destPath));
        fs.renameSync(srcPath, destPath);
        stashedEntries.push({ srcPath, destPath });
      }
    }

    // 2. Temporarily strip `export const dynamic = "force-dynamic";` from pages
    for (const relPath of FORCE_DYNAMIC_FILES) {
      const filePath = path.join(ROOT_DIR, relPath);
      if (!fs.existsSync(filePath)) continue;

      const content = fs.readFileSync(filePath, "utf8");
      originalContents.set(filePath, content);

      const stripped = content.replace(
        /^export\s+const\s+dynamic\s*=\s*["']force-dynamic["'];?\r?\n?/m,
        ""
      );
      fs.writeFileSync(filePath, stripped, "utf8");
    }

    // 3. Clear previous build caches so static export starts clean
    removeDirIfExists(path.join(ROOT_DIR, ".next"), true);
    removeDirIfExists(path.join(ROOT_DIR, "out"), true);

    // 4. Run `next build` in static export mode
    const nextBin = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
    if (!fs.existsSync(nextBin)) {
      throw new Error("Next.js binary not found. Run `npm install` first.");
    }

    console.log(
      `Building KoloDraw static GitHub Pages bundle (basePath: ${BASE_PATH})...`
    );

    const result = spawnSync(process.execPath, [nextBin, "build"], {
      cwd: ROOT_DIR,
      stdio: "inherit",
      env: {
        ...process.env,
        STATIC_EXPORT: "1",
        NEXT_PUBLIC_STATIC_EXPORT: "1",
        NEXT_PUBLIC_BASE_PATH: BASE_PATH,
      },
    });

    if (result.status !== 0) {
      process.exitCode = result.status ?? 1;
      throw new Error(`next build failed with exit code ${result.status}`);
    }

    // 5. Write out/.nojekyll so GitHub Pages serves `_next/` assets cleanly
    const outDir = path.join(ROOT_DIR, "out");
    if (!fs.existsSync(outDir)) {
      throw new Error("Static export finished without generating `out/`.");
    }
    fs.writeFileSync(path.join(outDir, ".nojekyll"), "", "utf8");

    console.log("Static GitHub Pages build succeeded -> out/");
  } finally {
    // Always restore modified page files
    for (const [filePath, content] of originalContents.entries()) {
      fs.writeFileSync(filePath, content, "utf8");
    }

    // Always restore stashed server routes in reverse order
    for (const { srcPath, destPath } of stashedEntries.reverse()) {
      if (fs.existsSync(destPath)) {
        ensureDir(path.dirname(srcPath));
        fs.renameSync(destPath, srcPath);
      }
    }

    removeDirIfExists(STASH_DIR);
  }
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(process.exitCode || 1);
}
