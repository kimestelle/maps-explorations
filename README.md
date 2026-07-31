# Drift

Drift is a low-attention exploration instrument. It records the route a person
actually walks, gradually reveals nearby road outlines, speaks sensory cues,
and turns the accumulated path and discoveries into a keepsake.

## What is working

- Google Maps JavaScript API road-outline layer with labels, POIs, buildings,
  and default controls removed.
- A fog canvas that reveals the map around recorded GPS points.
- Browser location tracking that draws the walk rather than calculating a
  destination route.
- Spoken CopilotKit cues, a small audio signal, and supported-device vibration.
- A device-local camera view for collecting artifacts along the path.
- A downloadable PNG route drawing at the end of an exploration.
- A no-key preview map so the whole interaction can be explored immediately.
- Sandpaper material on AI-generated cues and collected-object stamps.

## CopilotKit contract

- `show_exploration_cue` renders a typed generative-UI cue.
- `set_active_exploration_cue` makes a generated cue audible and visible now.
- `replace_exploration_route` replaces the upcoming cue sequence.
- Shared agent context includes the current cue, journey state, approximate
  distance, and artifact count. Captured image data is never shared.

## Run locally

Copy `.env.example` to `.env.local` and add:

- `OPENAI_API_KEY` for the CopilotKit guide.
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` for local road outlines. Enable the Maps
  JavaScript API for the key and restrict it to the app's allowed web origins.

Then run:

```bash
npm run dev
```

Open `http://127.0.0.1:3000`. Location and camera permissions are requested only
after the corresponding controls are used. Without a Google Maps key, Drift
uses its built-in visual preview.
