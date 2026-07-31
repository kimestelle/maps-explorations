import { z } from "zod";

export const explorationCueSchema = z.object({
  id: z.string().describe("A stable short id for this cue"),
  instruction: z
    .string()
    .describe("A concise instruction the walker can follow"),
  sense: z
    .enum(["sight", "sound", "touch", "light", "chance"])
    .describe("The environmental sense anchoring the cue"),
  durationMinutes: z
    .number()
    .min(1)
    .max(30)
    .describe("A safe, approximate duration"),
  permission: z
    .string()
    .describe("A short reminder that the walker may skip or reinterpret it"),
});

export type ExplorationCue = z.infer<typeof explorationCueSchema>;

export const explorationRouteSchema = z.object({
  title: z.string().describe("A short evocative title for the route"),
  cues: z
    .array(explorationCueSchema)
    .min(2)
    .max(6)
    .describe("An ordered sequence of exploratory cues"),
});

export type ExplorationRoute = z.infer<typeof explorationRouteSchema>;

export type JourneyPoint = {
  lat: number;
  lng: number;
  recordedAt: number;
};

export type JourneyArtifact = {
  id: string;
  capturedAt: number;
  imageUrl?: string;
  note: string;
  location?: JourneyPoint;
};

export const initialRoute: ExplorationRoute = {
  title: "A route that loosens",
  cues: [
    {
      id: "warm-light",
      instruction: "Take the next street where the light feels warmer.",
      sense: "light",
      durationMinutes: 4,
      permission: "Skip it if the crossing feels wrong.",
    },
    {
      id: "red-signal",
      instruction: "Notice something red. Let it choose your next turn.",
      sense: "chance",
      durationMinutes: 6,
      permission: "Any red thing counts.",
    },
    {
      id: "new-block",
      instruction: "Continue until the block begins to feel unfamiliar.",
      sense: "sight",
      durationMinutes: 8,
      permission: "Turn back whenever you want.",
    },
  ],
};

export const previewJourney: JourneyPoint[] = [
  { lat: 37.77472, lng: -122.42412, recordedAt: 0 },
  { lat: 37.77495, lng: -122.4236, recordedAt: 40_000 },
  { lat: 37.77518, lng: -122.42308, recordedAt: 80_000 },
  { lat: 37.77548, lng: -122.42252, recordedAt: 120_000 },
  { lat: 37.77522, lng: -122.42192, recordedAt: 160_000 },
  { lat: 37.7749, lng: -122.42142, recordedAt: 200_000 },
];

export function distanceBetween(
  first: Pick<JourneyPoint, "lat" | "lng">,
  second: Pick<JourneyPoint, "lat" | "lng">,
) {
  const earthRadiusMeters = 6_371_000;
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(second.lat - first.lat);
  const longitudeDelta = radians(second.lng - first.lng);
  const firstLatitude = radians(first.lat);
  const secondLatitude = radians(second.lat);

  const chord =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(chord), Math.sqrt(1 - chord));
}

export function journeyDistance(points: JourneyPoint[]) {
  return points.slice(1).reduce((total, point, index) => {
    return total + distanceBetween(points[index], point);
  }, 0);
}
