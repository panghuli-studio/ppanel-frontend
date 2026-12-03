import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("the real pre-commit hook retains both parents of an upstream merge", () => {
  const fixture = mkdtempSync(join(tmpdir(), "frontend-merge-hook-"));
  const gitEnvironment = { ...process.env };
  for (const name of [
    "GIT_DIR",
    "GIT_COMMON_DIR",
    "GIT_INDEX_FILE",
    "GIT_WORK_TREE",
    "GIT_PREFIX",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
    "GIT_CONFIG_PARAMETERS",
    "GIT_CONFIG_COUNT",
  ]) {
    delete gitEnvironment[name];
  }
  const git = (...args) => {
    const result = spawnSync("git", args, {
      cwd: fixture,
      encoding: "utf8",
      env: gitEnvironment,
    });
    assert.equal(
      result.status,
      0,
      `${args.join(" ")}\n${result.stdout}\n${result.stderr}`
    );
    return result.stdout.trim();
  };
  try {
    git("init", "-b", "main");
    git("config", "user.name", "Hook test");
    git("config", "user.email", "hook-test@example.invalid");
    git("config", "core.hooksPath", ".git/hooks");
    writeFileSync(join(fixture, ".gitignore"), "node_modules/\n");
    writeFileSync(
      join(fixture, "package.json"),
      JSON.stringify({
        name: "merge-hook-fixture",
        scripts: { test: 'node -e "process.exit(0)"' },
        "lint-staged": { "*.txt": 'node -e "process.exit(0)"' },
      })
    );
    writeFileSync(join(fixture, "base.txt"), "base\n");
    git("add", ".");
    git("commit", "-m", "test: base");
    git("switch", "-c", "upstream");
    writeFileSync(join(fixture, "upstream.txt"), "upstream\n");
    git("add", ".");
    git("commit", "-m", "test: upstream");
    const upstream = git("rev-parse", "HEAD");
    git("switch", "main");
    writeFileSync(join(fixture, "fork.txt"), "fork\n");
    git("add", ".");
    git("commit", "-m", "test: fork");
    const fork = git("rev-parse", "HEAD");
    git("merge", "--no-commit", "--no-ff", "upstream");
    symlinkSync(
      join(root, "node_modules"),
      join(fixture, "node_modules"),
      "dir"
    );
    const hook = join(fixture, ".git/hooks/pre-commit");
    writeFileSync(
      hook,
      `#!/bin/sh\n${readFileSync(join(root, ".husky/pre-commit"), "utf8")}`
    );
    chmodSync(hook, 0o755);
    git("commit", "-m", "test: merge upstream");
    assert.deepEqual(git("show", "-s", "--format=%P", "HEAD").split(" "), [
      fork,
      upstream,
    ]);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
