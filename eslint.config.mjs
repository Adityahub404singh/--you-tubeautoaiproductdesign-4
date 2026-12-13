import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    files: [
      "add-password-column.js",
      "check-prisma-db.cjs",
      "check-user.js",
      "gen-hash.js",
      "set-admin.cjs",
      "set-password.js",
      "setup-db.js",
    ],
    // These root-level CLI utilities are CommonJS scripts; require is their runtime format.
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "storage/**",
    "backups/**",
    ".autopilot-patch-backup-*/**",
    "ui-review/**",
    "**/*.bak*",
    "**/*.backup*",
    "**/backup-*/**",
    "**/*-backup-*/**",
    "**/before-*/**",
    "**/before-*.*/**",
    "**/fix-backup-*/**",
    "**/homepage-backup-*/**",
    "**/landing-pages-before-restore/**",
    "**/kage-footer-fixed/**",
    "**/yta-assets-*/**",
    "**/generated/**",
    "archive/**",
    "archive/**/*",
    "**/__pycache__/**",
    "**/public/**",
    "**/src/shaders/**",
    "**/*.zip",
    "**/*.db",
    "**/*.db-*",
  ]),
]);
