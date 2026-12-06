import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(HERE, "dist");
const FUNC_BUNDLE = resolve(HERE, "functions", "_bundle");
const FUNC_WASM = resolve(HERE, "functions", "_wasm");
const NODE_MODULES = resolve(HERE, "node_modules");

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
mkdirSync(FUNC_BUNDLE, { recursive: true });
mkdirSync(FUNC_WASM, { recursive: true });

const spaceShimPlugin = {
  name: "biolab-space-shim",
  setup(build) {
    build.onResolve({ filter: /^@hatch\/space-sdk$/ }, () => ({
      path: resolve(HERE, "sdk-shim/index.ts"),
    }));
    build.onResolve({ filter: /^@hatch\/space-sdk\/client$/ }, () => ({
      path: resolve(HERE, "sdk-shim/client.tsx"),
    }));
    build.onResolve({ filter: /^@hatch\/space-sdk\/fields$/ }, () => ({
      path: resolve(HERE, "sdk-shim/fields.ts"),
    }));
    build.onResolve({ filter: /^@space\/privileged$/ }, () => ({
      path: resolve(HERE, "src/edge-privileged.ts"),
    }));
    build.onResolve({ filter: /^\.\.?\/privileged$/ }, (args) => {
      if (args.importer.includes("/space/server/")) {
        return { path: resolve(HERE, "src/edge-privileged.ts") };
      }
      return null;
    });
    build.onLoad({ filter: /libC01\.tsx$/ }, (args) => {
      const src = readFileSync(args.path, "utf-8").replace(
        /\s+with\s*\{\s*type:\s*["']macro["']\s*\}/g,
        "",
      );
      return { contents: src, loader: "tsx" };
    });
    build.onResolve({ filter: /^(fs|path|crypto)$/ }, () => ({
      path: "emscripten-empty-node",
      namespace: "empty-node",
    }));
    build.onLoad({ filter: /.*/, namespace: "empty-node" }, () => ({
      contents: "export default {};",
      loader: "js",
    }));
  },
};

console.log("1/4 Building Tailwind v4 Glass-OLED CSS...");
const rawTheme = readFileSync(resolve(HERE, "../space/client/src/theme.css"), "utf-8");
const tmpCss = resolve(HERE, "src/.generated-theme.css");
const extraCss = readFileSync(resolve(HERE, "src/styles.css"), "utf-8")
  .replace(/@import\s+["']\.\.\/\.\.\/space\/client\/src\/theme\.css["'];?/g, "");
writeFileSync(tmpCss, `${extraCss}\n${rawTheme}\n`, "utf-8");
try {
  execFileSync(
    resolve(HERE, "node_modules/.bin/tailwindcss"),
    ["-i", tmpCss, "-o", resolve(DIST, "styles.css"), "--minify"],
    { stdio: "inherit", cwd: HERE },
  );
} finally {
  try {
    unlinkSync(tmpCss);
  } catch {}
}

console.log("2/4 Bundling React 19 BioLab Client...");
await esbuild.build({
  entryPoints: [resolve(HERE, "src/entry.tsx")],
  bundle: true,
  minify: true,
  format: "esm",
  target: ["es2022"],
  platform: "browser",
  nodePaths: [NODE_MODULES],
  outfile: resolve(DIST, "app.js"),
  publicPath: "/",
  assetNames: "assets/[name]-[hash]",
  loader: {
    ".woff2": "file",
    ".woff": "file",
  },
  plugins: [spaceShimPlugin],
  define: {
    "process.env.NODE_ENV": '"production"',
  },
});

console.log("3/4 Bundling BioLab Cloudflare Edge Server + sql.js WASM...");
await esbuild.build({
  entryPoints: [resolve(HERE, "src/edge-server.ts")],
  bundle: true,
  minify: true,
  format: "esm",
  target: ["es2022"],
  platform: "browser",
  conditions: ["worker", "browser", "import"],
  nodePaths: [NODE_MODULES],
  outfile: resolve(FUNC_BUNDLE, "biolabServer.js"),
  plugins: [spaceShimPlugin],
});

copyFileSync(
  resolve(HERE, "node_modules/sql.js/dist/sql-wasm.wasm"),
  resolve(FUNC_WASM, "sql-wasm.wasm"),
);

console.log("4/4 Writing dist/index.html + icon...");
copyFileSync(resolve(HERE, "../space/icon.webp"), resolve(DIST, "icon.webp"));
writeFileSync(
  resolve(DIST, "index.html"),
  `<!doctype html>
<html lang="id" class="dark">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="dark" />
    <meta name="theme-color" content="#000000" />
    <link rel="icon" type="image/webp" href="/icon.webp" />
    <link rel="stylesheet" href="/app.css" />
    <link rel="stylesheet" href="/styles.css" />
    <title>Gayuh BioLab Graph — Sovereign Health Analytics</title>
  </head>
  <body class="bg-black text-slate-100 antialiased">
    <div data-generated-space-root="" data-generated-space-slug="gayuh-biolab-graph"></div>
    <script type="module" src="/app.js"></script>
  </body>
</html>
`,
  "utf-8",
);

console.log("Build Gayuh BioLab Pages SELESAI!");
