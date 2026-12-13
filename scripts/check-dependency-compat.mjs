// Exercise the installed consumers, not Jest mocks or a separate copy of glob.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";

const require = createRequire(import.meta.url);
const fromPackage = (name) => createRequire(require.resolve(name));

test("Expo Router query parameters decode spaces, Unicode and repeated keys", () => {
  const query = fromPackage("expo-router")("query-string");
  const parsed = query.parse(
    "a=hello%20world&food=K%C3%A4se&food=Salz%2BPfeffer",
  );
  assert.equal(parsed.a, "hello world");
  assert.deepEqual(parsed.food, ["Käse", "Salz+Pfeffer"]);
  assert.equal(query.parse("a=%ZZ").a, "%ZZ");
});

test("Istanbul file discovery respects exclusions in both glob APIs", async () => {
  const TestExclude = fromPackage("babel-plugin-istanbul")("test-exclude");
  const files = new TestExclude({
    cwd: path.resolve("scripts"),
    include: ["*-catalog.mjs"],
    exclude: ["generate-catalog.mjs"],
    extension: [".mjs"],
  });
  assert.deepEqual(files.globSync(), ["validate-catalog.mjs"]);
  assert.deepEqual(await files.glob(), ["validate-catalog.mjs"]);
});

test("Jest suggests files with a missing extension", () => {
  const { findSiblingsWithFileExtension } =
    fromPackage("jest-runtime")("./helpers.js");
  const hint = findSiblingsWithFileExtension(
    ["js"],
    path.resolve("scripts/check-dependency-compat.mjs"),
    "./validate-catalog",
  );
  assert.match(hint, /validate-catalog\.mjs/);
});

test("Jest resolves a coverage threshold glob against a covered file", () => {
  const reporters = fromPackage("@jest/reporters");
  const CoverageReporter = reporters("./CoverageReporter.js").default;
  const coverage = reporters("istanbul-lib-coverage");
  const map = coverage.createCoverageMap({});
  map.addFileCoverage(
    coverage.createFileCoverage(path.resolve("scripts/validate-catalog.mjs")),
  );
  const reporter = new CoverageReporter({
    coverageThreshold: { "scripts/*-catalog.mjs": { lines: 100 } },
  });
  reporter._checkThreshold(map);
  assert.ifError(reporter.getLastError());
});

test("Expo fingerprint ignores only matching paths", () => {
  const { isIgnoredPath } = fromPackage("@expo/fingerprint")("./utils/Path.js");
  const patterns = ["**/generated/**"];
  assert.equal(
    isIgnoredPath("src/data/generated/catalog.json", patterns),
    true,
  );
  assert.equal(isIgnoredPath("src/data/catalog.ts", patterns), false);
});
