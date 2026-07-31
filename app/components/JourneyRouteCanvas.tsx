"use client";

import { useEffect, useRef } from "react";

type JourneyRouteCanvasProps = {
  progress: number;
  artifactCount: number;
  isListening?: boolean;
};

const artifactPositions = [
  { x: 0.43, y: 0.58, size: 0.055 },
  { x: 0.52, y: 0.62, size: 0.034 },
  { x: 0.61, y: 0.68, size: 0.026 },
  { x: 0.36, y: 0.77, size: 0.045 },
];

export function JourneyRouteCanvas({
  progress,
  artifactCount,
  isListening = false,
}: JourneyRouteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = () => {
      const bounds = canvas.getBoundingClientRect();
      const density = window.devicePixelRatio || 1;
      canvas.width = Math.round(bounds.width * density);
      canvas.height = Math.round(bounds.height * density);

      const context = canvas.getContext("2d");
      if (!context) return;
      context.scale(density, density);

      const styles = getComputedStyle(canvas);
      const ink = styles.getPropertyValue("--route-ink").trim();
      const discovered = styles.getPropertyValue("--route-discovered").trim();
      const marker = styles.getPropertyValue("--route-marker").trim();
      const width = bounds.width;
      const height = bounds.height;

      const route = new Path2D();
      route.moveTo(width * 0.56, height * 0.07);
      route.bezierCurveTo(
        width * 0.29,
        height * 0.16,
        width * 0.25,
        height * 0.29,
        width * 0.43,
        height * 0.34,
      );
      route.bezierCurveTo(
        width * 0.7,
        height * 0.42,
        width * 0.67,
        height * 0.56,
        width * 0.38,
        height * 0.55,
      );
      route.bezierCurveTo(
        width * 0.22,
        height * 0.54,
        width * 0.35,
        height * 0.66,
        width * 0.6,
        height * 0.71,
      );
      route.bezierCurveTo(
        width * 0.65,
        height * 0.73,
        width * 0.63,
        height * 0.78,
        width * 0.73,
        height * 0.8,
      );
      route.bezierCurveTo(
        width * 0.86,
        height * 0.84,
        width * 0.66,
        height * 0.88,
        width * 0.48,
        height * 0.89,
      );
      route.bezierCurveTo(
        width * 0.39,
        height * 0.9,
        width * 0.47,
        height * 0.96,
        width * 0.38,
        height * 0.97,
      );

      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = Math.max(width * 0.0033, 1);
      context.strokeStyle = discovered;
      context.stroke(route);

      context.save();
      context.strokeStyle = ink;
      context.setLineDash([height * progress, height * 1.2]);
      context.stroke(route);
      context.restore();

      artifactPositions.slice(0, artifactCount).forEach((artifact, index) => {
        const size = width * artifact.size;
        context.fillStyle = index === artifactCount - 1 ? marker : discovered;
        context.fillRect(
          width * artifact.x,
          height * artifact.y,
          size,
          size,
        );
      });

      if (isListening) {
        context.strokeStyle = marker;
        context.lineWidth = Math.max(width * 0.0025, 1);
        context.beginPath();
        context.arc(
          width * 0.49,
          height * 0.89,
          width * 0.035,
          0,
          Math.PI * 2,
        );
        context.stroke();
      }
    };

    draw();
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(canvas);
    return () => resizeObserver.disconnect();
  }, [artifactCount, isListening, progress]);

  return (
    <canvas
      ref={canvasRef}
      className="journey-route-canvas"
      aria-label={`A discovered route with ${artifactCount} collected places`}
    />
  );
}
