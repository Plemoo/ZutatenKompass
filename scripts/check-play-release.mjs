import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { candidate, promote, releaseNotes } from "./promote-android.mjs";

const build = {
  appIdentifier: "com.zutatenkompass",
  appVersion: "1.0.6",
  appBuildVersion: "5",
  buildProfile: "production",
  submissions: [
    {
      status: "FINISHED",
      androidConfig: { track: "internal", releaseStatus: "COMPLETED" },
    },
  ],
};
const notes = JSON.parse(
  readFileSync("release-notes/android/1.0.6.json", "utf8"),
);
const release = candidate([build], "5", notes);

test("validate all versioned release notes in the repository", () => {
  for (const file of readdirSync("release-notes/android")) {
    assert.match(file, /^\d+\.\d+\.\d+\.json$/);
    releaseNotes(
      JSON.parse(readFileSync(`release-notes/android/${file}`, "utf8")),
    );
  }
});

test("bind the two notes to one successful internal submission", () => {
  assert.deepEqual(release.versionCodes, ["5"]);
  assert.equal(release.status, "completed");
  assert.deepEqual(
    release.releaseNotes,
    ["de-DE", "en-US"].map((language) => ({ language, text: notes[language] })),
  );
  for (const builds of [
    [],
    [build, build],
    [{ ...build, appIdentifier: "other" }],
    [{ ...build, submissions: [] }],
    [
      {
        ...build,
        submissions: [
          {
            status: "FINISHED",
            androidConfig: { track: "internal", releaseStatus: "DRAFT" },
          },
        ],
      },
    ],
  ]) {
    assert.throws(() => candidate(builds, "5", notes));
  }
  for (const code of ["6", "05", "5; exit", "", "-1"])
    assert.throws(() => candidate([build], code, notes));
});

test("require both localized notes and enforce Play length limit", () => {
  for (const text of ["  ", null, "x".repeat(501)])
    assert.throws(() => releaseNotes({ ...notes, "de-DE": text }));
  assert.throws(() => releaseNotes({ "de-DE": "OK" }));
});

// Deterministic API contract fixtures; never use a real edit in CI.
function fixture({
  internal = "5",
  production = "4",
  status = "completed",
  fail,
  pending = false,
  afterCommit,
  editCode = internal,
} = {}) {
  const calls = [];
  const summary = (code) => ({
    activeArtifacts: [{ versionCode: Number(code) }],
    releaseLifecycleState: "RELEASE_LIFECYCLE_STATE_PUBLISHED",
  });
  const request = async (method, path, body) => {
    calls.push(`${method} ${path}`);
    if (path === fail) throw new Error("fixture failure");
    switch (path) {
      case "/tracks/internal/releases":
        return { releases: [summary(internal)] };
      case "/tracks/production/releases":
        if (production === "5" && afterCommit) return afterCommit;
        return {
          releases: [
            pending
              ? {
                  ...summary(production),
                  releaseLifecycleState: "RELEASE_LIFECYCLE_STATE_IN_REVIEW",
                }
              : summary(production),
          ],
        };
      case "/edits":
        return { id: "e" };
      case "/edits/e/tracks/internal":
        return {
          track: "internal",
          releases: [{ versionCodes: [editCode], status: "completed" }],
        };
      case "/edits/e/tracks/production":
        if (method === "PUT") {
          assert.deepEqual(body, { track: "production", releases: [release] });
          production = "5";
          return body;
        }
        return {
          track: "production",
          releases: [{ versionCodes: [production], status }],
        };
      case "/edits/e:validate":
      case "/edits/e:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW":
        return { id: "e" };
      case "/edits/e":
        assert.equal(method, "DELETE");
        return;
      default:
        assert.fail(path);
    }
  };
  return { calls, request };
}

test("preview only reads Play, invalid mode cannot publish", async () => {
  const { request, calls } = fixture();
  await promote(request, release, "preview");
  await assert.rejects(promote(request, release, "yes"));
  assert.deepEqual(calls, [
    "GET /tracks/internal/releases",
    "GET /tracks/production/releases",
  ]);
});

test("promote exactly the existing bundle, validate before commit, verify by reading production", async () => {
  const { request, calls } = fixture();
  await promote(request, release, "publish");
  assert.deepEqual(calls.slice(2), [
    "POST /edits",
    "GET /edits/e/tracks/internal",
    "GET /edits/e/tracks/production",
    "PUT /edits/e/tracks/production",
    "POST /edits/e:validate",
    "POST /edits/e:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW",
    "GET /tracks/production/releases",
  ]);
});

test("block stale, duplicate, downgrade, pending or partially rolled out releases", async () => {
  for (const options of [
    { internal: "6" },
    { editCode: "6" },
    { production: "5" },
    { production: "7" },
    { pending: true },
    { status: "halted" },
    { status: "draft" },
    { status: "inProgress" },
  ]) {
    const { calls, request } = fixture(options);
    await assert.rejects(promote(request, release, "publish"));
    assert.ok(
      !calls.some((call) => call.startsWith("PUT") || call.includes(":commit")),
    );
  }
});

test("discard failed validation without committing", async () => {
  const { request, calls } = fixture({ fail: "/edits/e:validate" });
  await assert.rejects(promote(request, release, "publish"), /fixture failure/);
  assert.equal(calls.at(-1), "DELETE /edits/e");
  assert.ok(!calls.some((call) => call.includes(":commit")));
});

test("never retry a commit or claim success for an unconfirmed release", async () => {
  for (const afterCommit of [
    {},
    {
      releases: [
        {
          activeArtifacts: [{ versionCode: 5 }],
          releaseLifecycleState: "RELEASE_LIFECYCLE_STATE_DRAFT",
        },
      ],
    },
  ]) {
    const { request, calls } = fixture({ afterCommit });
    await assert.rejects(promote(request, release, "publish"), /Play Console/);
    assert.equal(calls.filter((call) => call.includes(":commit")).length, 1);
    assert.ok(!calls.includes("DELETE /edits/e"));
  }
});
