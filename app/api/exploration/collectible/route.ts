import { z } from "zod";
import { explorationCueSchema } from "../../../lib/exploration";

const collectibleRequestSchema = z.object({
  destination: z.string().trim().max(160).optional(),
  area: z.string().trim().max(160).nullable().optional(),
  cue: explorationCueSchema,
  referenceImage: z
    .string()
    .max(4_000_000)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,/)
    .optional(),
});

const imageResponseSchema = z.object({
  data: z
    .array(
      z.object({
        b64_json: z.string().min(1),
      }),
    )
    .min(1),
});

function imageDataToBlob(imageData: string) {
  const [metadata, encoded] = imageData.split(",", 2);
  const mimeType = metadata.match(/^data:(image\/[^;]+);base64$/)?.[1];
  if (!mimeType || !encoded) {
    throw new Error("Invalid reference image");
  }

  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
}

function buildPrompt({
  destination,
  area,
  cue,
  hasReference,
}: {
  destination?: string;
  area?: string | null;
  cue: z.infer<typeof explorationCueSchema>;
  hasReference: boolean;
}) {
  return `Create one square, wordless collectible image from a slow exploratory
walk. Render it as an intimate hand-drawn field-note: loose graphite and wax
pencil, a few translucent watercolor rubbings, imperfect edges, quiet negative
space, and off-white paper grain. Focus on one ordinary sensory detail that
could make this moment memorable. Do not draw a route map, roads, labels,
captions, logos, tickets, UI, people, faces, house numbers, or exact addresses.

Walking cue: ${cue.instruction}
Sense: ${cue.sense}
Broad area: ${area || "an unnamed neighborhood"}
Destination context: ${destination || "an open-ended walk"}
${
  hasReference
    ? "Use the supplied photograph only as visual memory; simplify and reinterpret it rather than reproducing it literally."
    : "Invent a plausible, non-identifying detail inspired by the cue and broad area."
}`;
}

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return Response.json(
      { error: "Image generation is not configured." },
      { status: 503 },
    );
  }

  const parsed = collectibleRequestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: "Invalid collectible request." }, { status: 400 });
  }

  const { destination, area, cue, referenceImage } = parsed.data;
  const prompt = buildPrompt({
    destination,
    area,
    cue,
    hasReference: Boolean(referenceImage),
  });
  const model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";

  try {
    let response: Response;

    if (referenceImage) {
      const image = imageDataToBlob(referenceImage);
      const form = new FormData();
      form.set("model", model);
      form.set("prompt", prompt);
      form.set("image", image, "walking-memory");
      form.set("size", "1024x1024");
      form.set("quality", "low");
      form.set("output_format", "jpeg");
      form.set("output_compression", "82");

      response = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: form,
      });
    } else {
      response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          prompt,
          size: "1024x1024",
          quality: "low",
          output_format: "jpeg",
          output_compression: 82,
          moderation: "auto",
        }),
      });
    }

    if (!response.ok) {
      console.error("OpenAI collectible generation failed", response.status);
      return Response.json(
        { error: "The collectible could not materialize." },
        { status: 502 },
      );
    }

    const result = imageResponseSchema.safeParse(await response.json());
    if (!result.success) {
      return Response.json(
        { error: "The collectible arrived in an unexpected format." },
        { status: 502 },
      );
    }

    return Response.json(
      {
        imageUrl: `data:image/jpeg;base64,${result.data.data[0].b64_json}`,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error(
      "Collectible generation failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return Response.json(
      { error: "The collectible could not materialize." },
      { status: 502 },
    );
  }
}
