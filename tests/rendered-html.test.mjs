import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Drift exploration instrument", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Drift — a path that appears by walking<\/title>/i);
  assert.match(html, /What’s your destination\?/i);
  assert.match(html, /Type\.\.\./i);
});

test("keeps the visible route road-free and camera artifacts local", async () => {
  const [
    camera,
    experience,
    exploration,
    generatedTicket,
    onboarding,
    globalStyles,
    humeTokenRoute,
    openAiCueRoute,
    fullMapDialog,
    explorationMap,
    exampleEnvironment,
  ] =
    await Promise.all([
    readFile(
      new URL("../app/components/CameraOverlay.tsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/components/ExplorationExperience.tsx", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../app/lib/exploration.ts", import.meta.url), "utf8"),
    readFile(
      new URL("../app/components/GeneratedJourneyTicket.tsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/components/JourneyOnboarding.tsx", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(
      new URL("../app/api/hume/token/route.ts", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/api/exploration/cue/route.ts", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/components/FullMapDialog.tsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/components/ExplorationMap.tsx", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../.env.example", import.meta.url), "utf8"),
    ]);

  assert.match(camera, /getUserMedia/);
  assert.match(camera, /toDataURL\("image\/jpeg"/);
  assert.match(experience, /FullMapDialog/);
  assert.doesNotMatch(experience, /fetch\([^)]*imageUrl/);
  assert.match(onboarding, /How much time do you have\?/);
  assert.match(onboarding, /Let’s start your journey/);
  assert.match(exploration, /Double back for one block/);
  assert.match(exploration, /Spot a red vehicle/);
  assert.match(exploration, /leaves or branches come within arm’s reach/);
  assert.match(exploration, /Never pursue it or cross against the signal/);
  assert.match(generatedTicket, /ClickableCard/);
  assert.match(generatedTicket, /DRIFT \/ WALK TICKET/);
  assert.match(generatedTicket, /stamp ticket/);
  assert.match(generatedTicket, /keep the stub/);
  assert.match(experience, /setStage\("ticket"\)/);
  assert.match(experience, /<GeneratedJourneyTicket \{\.\.\.cue\} \/>/);
  assert.match(experience, /continue with this ticket/);
  assert.match(experience, /\/figma\/route-sun\.svg/);
  assert.match(experience, /\/figma\/route-neighborhood\.svg/);
  assert.match(experience, /Complete cue:/);
  assert.match(globalStyles, /url\("\/textures\/sandpaper\.png"\)/);
  assert.match(globalStyles, /url\("\/textures\/clean-gray-paper\.png"\)/);
  assert.match(globalStyles, /mix-blend-mode: soft-light/);
  assert.match(globalStyles, /\.figma-route-scene/);
  assert.match(globalStyles, /--survey-grid-step/);
  assert.match(globalStyles, /var\(--survey-grid-point\)/);
  assert.match(
    globalStyles,
    /var\(--survey-grid-step\) var\(--survey-grid-step\)/,
  );
  assert.match(humeTokenRoute, /fetchAccessToken/);
  assert.doesNotMatch(humeTokenRoute, /NEXT_PUBLIC_HUME/);
  assert.match(experience, /pendingSpeechRef/);
  assert.match(experience, /humeStatus\.value === "connected"/);
  assert.match(experience, /hume listening/);
  assert.match(openAiCueRoute, /https:\/\/api\.openai\.com\/v1\/responses/);
  assert.match(openAiCueRoute, /process\.env\.OPENAI_API_KEY/);
  assert.match(openAiCueRoute, /json_schema/);
  assert.match(openAiCueRoute, /store: false/);
  assert.match(fullMapDialog, /variant="fullscreen"/);
  assert.match(fullMapDialog, /The whole map/);
  assert.match(explorationMap, /loadGoogleMapsLibrary/);
  assert.match(explorationMap, /current location and walked path/);
  assert.match(exampleEnvironment, /HUME_API_KEY=/);
  assert.match(exampleEnvironment, /HUME_SECRET_KEY=/);
  assert.match(exampleEnvironment, /OPENAI_API_KEY=/);
  assert.match(exampleEnvironment, /NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=/);
  assert.doesNotMatch(
    exampleEnvironment,
    /AIza[0-9A-Za-z_-]{30,}/,
    "The example environment file must never contain a real Maps key.",
  );
});
