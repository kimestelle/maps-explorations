import { fetchAccessToken } from "hume";

export async function GET() {
  const apiKey = process.env.HUME_API_KEY;
  const secretKey = process.env.HUME_SECRET_KEY;

  if (!apiKey || !secretKey) {
    return Response.json(
      { error: "Hume voice credentials are not configured." },
      { status: 503 },
    );
  }

  try {
    const accessToken = await fetchAccessToken({ apiKey, secretKey });

    return Response.json(
      {
        accessToken,
        configId: process.env.HUME_CONFIG_ID || null,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return Response.json(
      { error: "Hume voice authentication failed." },
      { status: 502 },
    );
  }
}
