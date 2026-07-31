import type { JourneyArtifact, JourneyPoint } from "./exploration";
import { journeyDistance } from "./exploration";

type KeepsakeInput = {
  title: string;
  points: JourneyPoint[];
  artifacts: JourneyArtifact[];
  durationMinutes: number;
};

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

export async function downloadJourneyKeepsake({
  title,
  points,
  artifacts,
  durationMinutes,
}: KeepsakeInput) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1500;
  const context = canvas.getContext("2d");
  if (!context) return;

  context.fillStyle = "#e9e5da";
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < canvas.height; y += 7) {
    context.strokeStyle = y % 14 === 0 ? "rgba(67,55,40,.045)" : "rgba(255,255,255,.07)";
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y + 2);
    context.stroke();
  }

  context.fillStyle = "#171816";
  context.font = "500 34px system-ui, sans-serif";
  context.fillText("DRIFT / JOURNEY 01", 84, 100);
  context.font = "600 84px system-ui, sans-serif";
  context.fillText(title, 84, 214, 1020);
  context.fillStyle = "rgba(23,24,22,.56)";
  context.font = "500 25px ui-monospace, monospace";
  const distance = journeyDistance(points);
  context.fillText(
    `${Math.max(1, durationMinutes)} MIN · ${Math.round(distance)} M · ${artifacts.length} THINGS FOUND`,
    88,
    274,
  );

  const plot = { x: 90, y: 352, width: 1020, height: 730 };
  context.fillStyle = "rgba(255,255,255,.24)";
  context.fillRect(plot.x, plot.y, plot.width, plot.height);

  if (points.length > 1) {
    const minLat = Math.min(...points.map((point) => point.lat));
    const maxLat = Math.max(...points.map((point) => point.lat));
    const minLng = Math.min(...points.map((point) => point.lng));
    const maxLng = Math.max(...points.map((point) => point.lng));
    const latRange = Math.max(maxLat - minLat, 0.0001);
    const lngRange = Math.max(maxLng - minLng, 0.0001);
    const positioned = points.map((point) => ({
      x: plot.x + 70 + ((point.lng - minLng) / lngRange) * (plot.width - 140),
      y: plot.y + plot.height - 70 - ((point.lat - minLat) / latRange) * (plot.height - 140),
    }));

    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#d95130";
    context.lineWidth = 14;
    context.beginPath();
    positioned.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.stroke();

    positioned.forEach((point, index) => {
      if (index !== 0 && index !== positioned.length - 1) return;
      context.fillStyle = index === 0 ? "#171816" : "#f1c853";
      context.beginPath();
      context.arc(point.x, point.y, 20, 0, Math.PI * 2);
      context.fill();
    });
  }

  const photographed = artifacts.filter(
    (artifact): artifact is JourneyArtifact & { imageUrl: string } =>
      Boolean(artifact.imageUrl),
  );
  const thumbnails = await Promise.all(
    photographed.slice(0, 3).map(async (artifact) => ({
      artifact,
      image: await loadImage(artifact.imageUrl).catch(() => null),
    })),
  );

  context.fillStyle = "#171816";
  context.font = "600 30px system-ui, sans-serif";
  context.fillText("THINGS THAT MADE THE ROUTE", 88, 1160);

  const thumbSize = 214;
  thumbnails.forEach(({ image }, index) => {
    if (!image) return;
    const x = 88 + index * (thumbSize + 26);
    const y = 1208;
    context.save();
    context.beginPath();
    context.roundRect(x, y, thumbSize, thumbSize, 24);
    context.clip();
    const scale = Math.max(thumbSize / image.width, thumbSize / image.height);
    context.drawImage(
      image,
      x + (thumbSize - image.width * scale) / 2,
      y + (thumbSize - image.height * scale) / 2,
      image.width * scale,
      image.height * scale,
    );
    context.restore();
  });

  if (thumbnails.length === 0) {
    context.fillStyle = "rgba(23,24,22,.46)";
    context.font = "400 28px system-ui, sans-serif";
    context.fillText("Nothing photographed. The line is enough.", 88, 1235);
  }

  context.fillStyle = "rgba(23,24,22,.45)";
  context.font = "500 22px ui-monospace, monospace";
  context.fillText(
    new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date()),
    88,
    1440,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) return;

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `drift-${new Date().toISOString().slice(0, 10)}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
}
