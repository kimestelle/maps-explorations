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
    generatedCollectible,
    onboarding,
    globalStyles,
    humeTokenRoute,
    openAiCueRoute,
    openAiCollectibleRoute,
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
      new URL("../app/components/GeneratedCollectible.tsx", import.meta.url),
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
      new URL("../app/api/exploration/collectible/route.ts", import.meta.url),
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
  assert.match(generatedCollectible, /GeneratedCollectible/);
  assert.match(generatedCollectible, /AspectRatio/);
  assert.match(generatedCollectible, /collectible-media-ready/);
  assert.match(generatedCollectible, /Tap the image to let it shimmer again/);
  assert.match(experience, /setStage\("collectible"\)/);
  assert.match(experience, /<GeneratedCollectible/);
  assert.doesNotMatch(experience, /ticket/i);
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
  assert.match(
    openAiCollectibleRoute,
    /https:\/\/api\.openai\.com\/v1\/images\/generations/,
  );
  assert.match(openAiCollectibleRoute, /process\.env\.OPENAI_API_KEY/);
  assert.match(openAiCollectibleRoute, /gpt-image-2/);
  assert.match(openAiCollectibleRoute, /quality: "low"/);
  assert.match(globalStyles, /@keyframes collectible-shimmer-sweep/);
  assert.match(globalStyles, /var\(--color-background-purple\)/);
  assert.match(globalStyles, /var\(--color-background-orange\)/);
  assert.match(globalStyles, /var\(--color-background-teal\)/);
  assert.match(fullMapDialog, /variant="fullscreen"/);
  assert.match(fullMapDialog, /The whole map/);
  assert.match(explorationMap, /loadGoogleMapsLibrary/);
  assert.match(explorationMap, /current location and walked path/);
  assert.match(exampleEnvironment, /HUME_API_KEY=/);
  assert.match(exampleEnvironment, /HUME_SECRET_KEY=/);
  assert.match(exampleEnvironment, /OPENAI_API_KEY=/);
  assert.match(exampleEnvironment, /OPENAI_IMAGE_MODEL=gpt-image-2/);
  assert.match(exampleEnvironment, /NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=/);
  assert.doesNotMatch(
    exampleEnvironment,
    /AIza[0-9A-Za-z_-]{30,}/,
    "The example environment file must never contain a real Maps key.",
  );
});
