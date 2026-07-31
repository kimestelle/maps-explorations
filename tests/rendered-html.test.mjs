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
  assert.match(html, /DRIFT \/ 01 OF 06/i);
  assert.match(html, /start walking/i);
  assert.match(html, /PREPARING THE ROUTE/i);
  assert.match(html, /Let the route arrive slowly/i);
});

test("keeps the visible route road-free and camera artifacts local", async () => {
  const [camera, experience, exampleEnvironment] = await Promise.all([
    readFile(
      new URL("../app/components/CameraOverlay.tsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/components/ExplorationExperience.tsx", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../.env.example", import.meta.url), "utf8"),
  ]);

  assert.match(camera, /getUserMedia/);
  assert.match(camera, /toDataURL\("image\/jpeg"/);
  assert.doesNotMatch(experience, /ExplorationMap/);
  assert.doesNotMatch(experience, /fetch\([^)]*imageUrl/);
  assert.match(exampleEnvironment, /NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=/);
  assert.doesNotMatch(
    exampleEnvironment,
    /AIza[0-9A-Za-z_-]{30,}/,
    "The example environment file must never contain a real Maps key.",
  );
});
