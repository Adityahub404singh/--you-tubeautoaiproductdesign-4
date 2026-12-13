import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const baselinePath = path.join(root, "docs", "LINT_BASELINE.json");
const sourceRoots = ["app", "components", "lib", "scripts", "tests"];
const writeBaseline = process.argv.includes("--write-baseline");
const printReport = process.argv.includes("--report");

function relativePath(filePath) {
  return path.relative(root, filePath).split(path.sep).join("/");
}

const eslintCli = path.join(root, "node_modules", "eslint", "bin", "eslint.js");
const execution = spawnSync(process.execPath, [eslintCli, ...sourceRoots, "--format", "json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 100 * 1024 * 1024,
});

if (execution.error) {
  console.error(`Could not start ESLint: ${execution.error.message}`);
  process.exit(2);
}
if (execution.status !== 0 && execution.status !== 1) {
  console.error(execution.stderr || `ESLint exited with status ${execution.status}.`);
  process.exit(execution.status || 2);
}

let results;
try {
  results = JSON.parse(execution.stdout);
} catch {
  console.error(execution.stderr || "ESLint did not return valid JSON output.");
  process.exit(2);
}

const current = Object.fromEntries(
  results
    .filter((result) => result.errorCount > 0)
    .map((result) => [relativePath(result.filePath), result.errorCount])
    .sort(([left], [right]) => left.localeCompare(right)),
);
const totalErrors = results.reduce((sum, result) => sum + result.errorCount, 0);
const totalWarnings = results.reduce((sum, result) => sum + result.warningCount, 0);

if (writeBaseline) {
  await writeFile(baselinePath, `${JSON.stringify(current, null, 2)}\n`, "utf8");
  console.log(`Wrote lint baseline for ${Object.keys(current).length} files (${totalErrors} errors).`);
} else {
  let baseline;
  try {
    baseline = JSON.parse(await readFile(baselinePath, "utf8"));
  } catch {
    console.error("Lint baseline is missing or invalid. Use --write-baseline only for an intentional baseline update.");
    process.exit(2);
  }

  const regressions = Object.entries(current).filter(([file, errors]) => errors > (baseline[file] || 0));
  const baselineErrors = Object.values(baseline).reduce((sum, count) => sum + count, 0);
  if (regressions.length > 0) {
    console.error(`Lint ratchet failed: ${regressions.length} file(s) exceed baseline.`);
    for (const [file, errors] of regressions) {
      console.error(`  ${file}: ${errors} errors (baseline ${baseline[file] || 0})`);
    }
    process.exitCode = 1;
  } else {
    console.log(`Lint ratchet passed: ${results.length} active source files checked; ${totalErrors} errors / ${totalWarnings} warnings (baseline ${baselineErrors} errors).`);
  }
}

if (printReport) {
  for (const result of results) {
    const errors = result.messages.filter((message) => message.severity === 2);
    for (const error of errors) {
      console.log(`${relativePath(result.filePath)}:${error.line ?? 0}:${error.column ?? 0} ${error.ruleId || "fatal"}`);
    }
  }
}
