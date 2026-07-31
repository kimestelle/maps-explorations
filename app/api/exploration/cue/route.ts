import { z } from "zod";
import { explorationCueSchema } from "../../../lib/exploration";

const cueRequestSchema = z.object({
  destination: z.string().trim().max(160).default(""),
  duration: z.string().trim().max(40).default("10-30"),
  reason: z.enum(["journey_start", "block_reached", "detour_skipped"]),
  area: z.string().trim().max(160).nullable().default(null),
  location: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracyMeters: z.number().positive().max(100_000).nullable(),
    })
    .nullable(),
  recentPath: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
    )
    .max(8),
  previousCues: z.array(z.string().trim().max(240)).max(12),
});

const cueJsonSchema = {
  type: "object",
  properties: {
    id: {
      type: "string",
      description: "A short kebab-case identifier unique to this cue.",
    },
    instruction: {
      type: "string",
      description: "One concise, sensory walking instruction.",
    },
    sense: {
      type: "string",
      enum: ["sight", "sound", "touch", "light", "chance"],
    },
    durationMinutes: {
      type: "number",
      minimum: 1,
      maximum: 30,
    },
    permission: {
      type: "string",
      description: "A brief safety-first permission to skip or reinterpret.",
    },
  },
  required: [
    "id",
    "instruction",
    "sense",
    "durationMinutes",
    "permission",
  ],
  additionalProperties: false,
} as const;

type OpenAIResponse = {
  output?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
      refusal?: string;
    }>;
  }>;
};

function getOutputText(payload: OpenAIResponse) {
  for (const item of payload.output ?? []) {
    if (item.type !== "message") continue;
    for (const content of item.content ?? []) {
      if (content.type === "output_text" && content.text) {
        return content.text;
      }
    }
  }
  return null;
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "OpenAI prompt generation is not configured." },
      { status: 503 },
    );
  }

  const parsedRequest = cueRequestSchema.safeParse(await request.json());
  if (!parsedRequest.success) {
    return Response.json(
      { error: "The exploration context was invalid." },
      { status: 400 },
    );
  }

  const context = parsedRequest.data;

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_CUE_MODEL || "gpt-5.6-sol",
        store: false,
        max_output_tokens: 320,
        reasoning: {
          effort: "low",
        },
        text: {
          verbosity: "low",
          format: {
            type: "json_schema",
            name: "drift_exploration_cue",
            strict: true,
            schema: cueJsonSchema,
          },
        },
        instructions: `Role: You create one in-the-moment cue for Drift, a
low-attention walking experience.

Goal: Invite safe, spontaneous discovery without optimizing a route.

Success criteria:
- return one cue grounded in the supplied journey context
- make it easy to understand when heard once
- prefer noticing light, sound, texture, chance, or a reversible turn
- make it materially different from the previous cues

Constraints:
- never encourage trespassing, unsafe crossings, following people or vehicles,
touching hazards, looking at a phone while moving, or claiming knowledge that
is not in the supplied context
- coordinates and area labels are approximate context, not proof of street,
weather, traffic, or accessibility conditions
- the walker may always skip or reinterpret the cue

Output: Return only the requested JSON object.`,
        input: JSON.stringify(context),
      }),
    });

    if (!response.ok) {
      return Response.json(
        { error: "A new walking cue could not be generated." },
        { status: 502 },
      );
    }

    const payload = (await response.json()) as OpenAIResponse;
    const outputText = getOutputText(payload);
    if (!outputText) {
      return Response.json(
        { error: "The generated cue was empty." },
        { status: 502 },
      );
    }

    const cue = explorationCueSchema.parse(JSON.parse(outputText));
    return Response.json(
      { cue },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return Response.json(
      { error: "A new walking cue could not be generated." },
      { status: 502 },
    );
  }
}
