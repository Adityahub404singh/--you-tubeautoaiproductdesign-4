// Project folder se chalayein: node fix-autopilot-api.mjs
import fs from "node:fs";
import path from "node:path";

const fixes = [
  {
    name: "run: safety",
    id: "[AUTOPILOT RUN QUEUED]",
    edits: [
      // Browser se safety breaker bypass nahi ho sakta
      ["  const payload = validation.data;\n",
       "  const payload = validation.data;\n  // Never let a browser request switch off the circuit breaker.\n  payload.forceBypassCircuit = false;\n"],
      ["recoveryReport = await recoverStaleAutopilotJobs(userId);",
       "recoveryReport = await recoverStaleAutopilotJobs(userId).catch((err: unknown) => {\n      console.error(`[AUTOPILOT RECOVERY FAILED] runId=${runId}`, err);\n      return recoveryReport;\n    });"],
      // Server ke andar ka error user ko na dikhe
      ['const message = err instanceof Error ? err.message : "AUTOPILOT_RUN_FAILED";',
       'const message = "Could not start your video. Please try again.";'],
    ],
  },
  {
    name: "settings: schedule limit",
    id: "Autopilot settings POST error",
    edits: [
      ["    const existing = await prisma.autopilotSettings.findUnique({ where: { userId } });\n",
       `    if (cronSchedule !== undefined) {
      const [minute, hour] = cronSchedule.split(" ");
      // At most 4 runs a day, so one schedule cannot drain a user's credits.
      if (!/^\\d{1,2}$/.test(minute) || !/^(\\d{1,2}(,\\d{1,2}){0,3}|\\*\\/(6|8|12))$/.test(hour)) {
        return badRequest("Autopilot can run at most 4 times a day.");
      }
    }

    const existing = await prisma.autopilotSettings.findUnique({ where: { userId } });
`],
    ],
  },
  {
    name: "cron: notification",
    id: "[AUTOPILOT CRON] tick finished",
    edits: [
      ['        results.push({ userId, status: "queued", detail: `${runRes.projectId}:${runRes.jobId}` });\n',
       `        results.push({ userId, status: "queued", detail: \`\${runRes.projectId}:\${runRes.jobId}\` });
        await prisma.notification
          .create({
            data: {
              userId,
              type: "autopilot_run_started",
              title: "Your scheduled video is being created",
              message: \`Topic: "\${runRes.topic}"\`,
              link: "/dashboard/autopilot",
            },
          })
          .catch(() => undefined);
`],
    ],
  },
];

function routes(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? routes(p) : e.name === "route.ts" ? [p] : [];
  });
}

const files = [...routes("app/_api_handlers"), ...routes("app/api"), ...routes("src/app/api")];
for (const fix of fixes) {
  const file = files.find((f) => fs.readFileSync(f, "utf8").includes(fix.id));
  if (!file) { console.log(`NOT FOUND  ${fix.name}`); continue; }
  const raw = fs.readFileSync(file, "utf8");
  const crlf = raw.includes("\r\n");
  let text = raw.replace(/\r\n/g, "\n");
  if (fix.edits.every(([, to]) => text.includes(to))) { console.log(`ALREADY    ${fix.name}`); continue; }
  if (!fix.edits.every(([from]) => text.split(from).length === 2)) {
    console.log(`SKIPPED    ${fix.name} (code alag hai: ${file})`); continue;
  }
  for (const [from, to] of fix.edits) text = text.replace(from, () => to);
  fs.writeFileSync(file + ".bak", raw);
  fs.writeFileSync(file, crlf ? text.replace(/\n/g, "\r\n") : text);
  console.log(`FIXED      ${fix.name} -> ${file}`);
}

