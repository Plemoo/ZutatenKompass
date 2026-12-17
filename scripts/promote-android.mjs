import { sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const app = JSON.parse(
  readFileSync(new URL("../app.json", import.meta.url), "utf8"),
).expo;
const packageName = app.android.package;
const published = "RELEASE_LIFECYCLE_STATE_PUBLISHED";
const tokenUrl = "https://oauth2.googleapis.com/token";

function check(ok, message) {
  if (!ok) throw new Error(message);
}

export function releaseNotes(notes) {
  return ["de-DE", "en-US"].map((language) => {
    const text = notes?.[language];
    check(
      typeof text === "string" && text.trim() && [...text].length <= 500,
      `Ungültige Versionshinweise: ${language}`,
    );
    return { language, text: text.trim() };
  });
}

export function candidate(builds, code, notes) {
  const [build] = builds;
  check(
    builds.length === 1 &&
      build.appIdentifier === packageName &&
      build.buildProfile === "production" &&
      build.appBuildVersion === code &&
      build.submissions.some(
        (s) =>
          s.status === "FINISHED" &&
          s.androidConfig?.track === "internal" &&
          s.androidConfig.releaseStatus === "COMPLETED",
      ),
    "Kein eindeutiger, intern eingereichter EAS-Build.",
  );
  return {
    name: `${build.appVersion} (${code})`,
    versionCodes: [code],
    status: "completed",
    releaseNotes: releaseNotes(notes),
  };
}

async function json(url, options) {
  const response = await fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  check(response.ok, `${options.method} ${url}: HTTP ${response.status}`);
  if (options.method !== "DELETE") return response.json();
}

// Same project-bound submission credential as EAS Submit. Never persist or print key material.
async function expo(query, variables) {
  const result = await json("https://api.expo.dev/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.EXPO_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });
  check(
    !result.errors && result.data,
    "EAS-Abfrage fehlgeschlagen. Projekt und Zugriff auf Submit-Zugangsdaten prüfen.",
  );
  return result.data;
}

async function playClient(keyId) {
  const result = await expo(
    `query Key($id: ID!) { googleServiceAccountKey { byId(id: $id) { keyJson } } }`,
    { id: keyId },
  );
  const raw = result.googleServiceAccountKey.byId.keyJson;
  check(raw, "EAS hat keinen Submit-Schlüssel bereitgestellt.");
  let key;
  try {
    key = JSON.parse(raw);
  } catch {
    throw new Error("Ungültiger Submit-Schlüssel.");
  }
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = {
    iss: key.client_email,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: tokenUrl,
    iat: now,
    exp: now + 600,
  };
  const payload = `${encode({ alg: "RS256", typ: "JWT" })}.${encode(claims)}`;
  const signature = sign(
    "RSA-SHA256",
    Buffer.from(payload),
    key.private_key,
  ).toString("base64url");
  const token = await json(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${payload}.${signature}`,
    }),
  });
  check(token.access_token, "Google-Anmeldung fehlgeschlagen.");
  return (method, path, body) =>
    json(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}${path}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
}

function hasCode(summary, code) {
  return summary.activeArtifacts?.some((a) => String(a.versionCode) === code);
}

export async function promote(request, release, mode) {
  check(["preview", "publish"].includes(mode), "Ungültiger Modus.");
  const [code] = release.versionCodes;
  const internal = await request("GET", "/tracks/internal/releases");
  const production = await request("GET", "/tracks/production/releases");
  check(
    internal.releases?.some(
      (r) => r.releaseLifecycleState === published && hasCode(r, code),
    ),
    "Version ist nicht im internen Test verfügbar.",
  );
  check(
    (production.releases ?? []).every(
      (r) =>
        r.releaseLifecycleState === published &&
        r.activeArtifacts?.every((a) => a.versionCode < Number(code)),
    ),
    "Produktion enthält einen offenen, gleichen oder neueren Release.",
  );
  if (mode === "preview") return;

  // Recheck the tracks inside the edit to guard against concurrent changes.
  const { id } = await request("POST", "/edits", {});
  check(id, "Keine Google-Play-Edit-ID.");
  const edit = `/edits/${encodeURIComponent(id)}`;
  let committing = false;
  try {
    const source = await request("GET", `${edit}/tracks/internal`);
    const target = await request("GET", `${edit}/tracks/production`);
    check(
      source.releases?.length === 1 &&
        source.releases[0].status === "completed" &&
        source.releases[0].versionCodes?.length === 1 &&
        source.releases[0].versionCodes[0] === code,
      "Interner Release hat sich geändert oder ist nicht eindeutig.",
    );
    check(
      target.track === "production" &&
        (target.releases ?? []).every(
          (r) =>
            r.status === "completed" &&
            r.versionCodes?.length === 1 &&
            Number(r.versionCodes[0]) < Number(code),
        ),
      "Bestehenden Produktions-Rollout nicht überschreiben.",
    );
    await request("PUT", `${edit}/tracks/production`, {
      track: "production",
      releases: [release],
    });
    await request("POST", `${edit}:validate`);
    committing = true;
    await request(
      "POST",
      `${edit}:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW`,
    );
  } finally {
    // Never retry or discard a commit with an uncertain network outcome.
    if (!committing) await request("DELETE", edit);
  }
  const updated = await request("GET", "/tracks/production/releases");
  const submitted = updated.releases?.find((r) => hasCode(r, code));
  check(
    [
      published,
      "RELEASE_LIFECYCLE_STATE_IN_REVIEW",
      "RELEASE_LIFECYCLE_STATE_APPROVED_NOT_PUBLISHED",
      "RELEASE_LIFECYCLE_STATE_QUEUED",
    ].includes(submitted?.releaseLifecycleState),
    "Commit gesendet, aber noch nicht bestätigt. Vor erneutem Start Play Console prüfen.",
  );
  return submitted.releaseLifecycleState;
}

async function main() {
  const { PLAY_VERSION_CODE: code, PLAY_MODE: mode, EXPO_TOKEN } = process.env;
  check(
    EXPO_TOKEN && /^[1-9]\d{0,9}$/.test(code) && Number(code) <= 2100000000,
    "EAS-Job mit gültigem Android-VersionCode erforderlich.",
  );
  const data = await expo(
    `query Release($project: String!, $package: String, $code: String!) {
    app { byId(appId: $project) {
      androidAppCredentials(filter: { applicationIdentifier: $package }) { googleServiceAccountKeyForSubmissions { id } }
      builds(filter: {platform: ANDROID, appBuildVersion: $code, status: FINISHED}, limit: 2, offset: 0) {
        appVersion appBuildVersion appIdentifier buildProfile submissions { status androidConfig { track releaseStatus } }
      }
    } }
  }`,
    { project: app.extra.eas.projectId, package: packageName, code },
  );
  const { builds, androidAppCredentials } = data.app.byId;
  const version = builds[0]?.appVersion;
  check(
    /^\d+\.\d+\.\d+$/.test(version),
    "Kein passender Android-Build mit gültiger App-Version.",
  );
  const notes = JSON.parse(
    readFileSync(
      new URL(`../release-notes/android/${version}.json`, import.meta.url),
      "utf8",
    ),
  );
  const release = candidate(builds, code, notes);
  const keyId =
    androidAppCredentials[0]?.googleServiceAccountKeyForSubmissions?.id;
  check(
    keyId && androidAppCredentials.length === 1,
    "Google Play Submit-Zuordnung prüfen.",
  );
  console.log(mode, packageName, release.name, release.releaseNotes);
  const status = await promote(await playClient(keyId), release, mode);
  if (status) console.log("Google Play production:", code, status);
  else console.log("Vorschau bestanden. Keine Änderung an Google Play.");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
