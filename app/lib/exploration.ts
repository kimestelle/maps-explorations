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
    .max(12)
    .describe("An ordered sequence of exploratory cues"),
});

export type ExplorationRoute = z.infer<typeof explorationRouteSchema>;

export type JourneyPoint = {
  lat: number;
  lng: number;
  recordedAt: number;
  accuracyMeters?: number;
};

export type JourneyArtifact = {
  id: string;
  capturedAt: number;
  imageUrl?: string;
  note: string;
  location?: JourneyPoint;
};

export const explorationCueLibrary: ExplorationCue[] = [
  {
    id: "two-or-three-blocks",
    instruction:
      "Walk straight for two blocks. If the third feels inviting, keep going.",
    sense: "chance",
    durationMinutes: 5,
    permission: "Pause or turn whenever the route feels uncomfortable.",
  },
  {
    id: "next-left",
    instruction: "Take the next safe left and walk one block.",
    sense: "chance",
    durationMinutes: 4,
    permission: "Wait for a marked crossing when you need one.",
  },
  {
    id: "shade-side",
    instruction:
      "Move to the shadier side of the street at the next safe crossing.",
    sense: "light",
    durationMinutes: 4,
    permission: "Stay where you are if crossing is inconvenient.",
  },
  {
    id: "feel-the-find",
    instruction:
      "When something feels like a find, follow its direction for one block.",
    sense: "chance",
    durationMinutes: 6,
    permission: "Let the feeling go if it pulls you somewhere private.",
  },
  {
    id: "double-back",
    instruction: "Double back for one block, then notice what you missed.",
    sense: "sight",
    durationMinutes: 5,
    permission: "Choose another familiar stretch if doubling back feels wrong.",
  },
  {
    id: "red-vehicle",
    instruction:
      "Spot a red vehicle. Let its direction choose your next safe turn, then let it go.",
    sense: "chance",
    durationMinutes: 5,
    permission: "Never pursue it or cross against the signal.",
  },
  {
    id: "new-neighborhood",
    instruction: "Walk until you feel like you’re in a new neighborhood.",
    sense: "sight",
    durationMinutes: 12,
    permission: "Your own feeling decides when you have arrived.",
  },
  {
    id: "marked-crossing",
    instruction: "At the next marked crossing, cross the street.",
    sense: "chance",
    durationMinutes: 3,
    permission: "Skip it if the crossing is busy or inaccessible.",
  },
  {
    id: "toward-sunlight",
    instruction: "Walk towards the sun for 30 mins.",
    sense: "light",
    durationMinutes: 30,
    permission: "Avoid glare and choose only comfortable, accessible streets.",
  },
  {
    id: "path-blocked",
    instruction:
      "Keep going until your path is blocked, then pause and look around.",
    sense: "chance",
    durationMinutes: 10,
    permission: "Do not enter closed, private, or unsafe space.",
  },
  {
    id: "foliage-nearby",
    instruction: "Walk until leaves or branches come within arm’s reach.",
    sense: "touch",
    durationMinutes: 10,
    permission: "Stay on a clear path; noticing is enough, no contact required.",
  },
];

const cueCountByDuration: Record<string, number> = {
  "10-30": 4,
  "30-60": 6,
  "60-90": 8,
  open: explorationCueLibrary.length,
};

const routeCueOrder = [
  "toward-sunlight",
  "new-neighborhood",
  "two-or-three-blocks",
  "next-left",
  "shade-side",
  "feel-the-find",
  "double-back",
  "red-vehicle",
  "marked-crossing",
  "path-blocked",
  "foliage-nearby",
];

export function routeForDuration(duration: string): ExplorationRoute {
  const cueCount = cueCountByDuration[duration] ?? cueCountByDuration["10-30"];
  const orderedCues = routeCueOrder.flatMap((cueId) => {
    const cue = explorationCueLibrary.find((candidate) => candidate.id === cueId);
    return cue ? [cue] : [];
  });

  return {
    title: "Ways to lose the line",
    cues: orderedCues.slice(0, cueCount),
  };
}

export const initialRoute = routeForDuration("10-30");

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
