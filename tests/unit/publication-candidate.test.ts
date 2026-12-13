import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

test("publication checks new files before staging and leaves ignored test records private", () => {
  const cwd = mkdtempSync(join(tmpdir(), "crest-publication-"));
  const env = { ...process.env, GIT_DIR: join(cwd, ".git"), GIT_WORK_TREE: cwd,
    GIT_INDEX_FILE: join(cwd, ".git", "index"), GIT_CONFIG_NOSYSTEM: "1" };
  const git = (...args: string[]) => execFileSync("git", args, { cwd, env });
  const audit = () => spawnSync(process.execPath, ["scripts/verify-public.mjs"], { cwd, env, encoding: "utf8" });
  try {
    git("init", "--quiet");
    mkdirSync(join(cwd, "scripts"));
    copyFileSync("scripts/verify-public.mjs", join(cwd, "scripts/verify-public.mjs"));
    writeFileSync(join(cwd, ".gitignore"), ".local/\n");
    git("add", "-f", ".gitignore", "scripts/verify-public.mjs");
    mkdirSync(join(cwd, ".local"));
    writeFileSync(join(cwd, ".local", "private.csv"), "synthetic");
    const doc = join(cwd, "guide#1.md");
    writeFileSync(doc, "support@example.org");
    expect(audit().status).toBe(0);

    writeFileSync(doc, "synthetic@unreviewed.invalid");
    const privateDoc = audit();
    expect(privateDoc.status).toBe(1);
    expect(privateDoc.stderr).toContain("Unreviewed contact address in guide#1.md");
    expect(privateDoc.stderr).not.toContain("synthetic@unreviewed.invalid");

    writeFileSync(doc, "Reviewed.");
    mkdirSync(join(cwd, "backups"));
    writeFileSync(join(cwd, "backups", "item.md"), "synthetic");
    const reserved = audit();
    expect(reserved.status).toBe(1);
    expect(reserved.stderr).toContain("explicit publication review: backups/item.md");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}, 15000);
