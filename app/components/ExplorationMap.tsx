"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { useEffect, useRef, useState } from "react";
import type { JourneyArtifact, JourneyPoint } from "../lib/exploration";

type ExplorationMapProps = {
  points: JourneyPoint[];
  artifacts: JourneyArtifact[];
  isLive: boolean;
};

const mapStyles: google.maps.MapTypeStyle[] = [
  {
    elementType: "geometry",
    stylers: [{ color: "#d9d5ca" }],
  },
  {
    elementType: "labels",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "administrative",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "poi",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "transit",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "landscape",
    elementType: "geometry.fill",
    stylers: [{ color: "#d9d5ca" }],
  },
  {
    featureType: "road",
    elementType: "geometry.fill",
    stylers: [{ color: "#f0eee7" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#8c8a82" }, { weight: 1.1 }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#c3bfb2" }],
  },
  {
    featureType: "water",
    elementType: "geometry.fill",
    stylers: [{ color: "#c8d1cf" }],
  },
];

let mapsLibraryPromise: Promise<google.maps.MapsLibrary> | null = null;

function loadMaps(key: string) {
  if (!mapsLibraryPromise) {
    setOptions({ key, v: "weekly" });
    mapsLibraryPromise = importLibrary("maps") as Promise<google.maps.MapsLibrary>;
  }
  return mapsLibraryPromise;
}

function FallbackMap() {
  return (
    <section
      className="fallback-map"
      aria-label="Abstract road-outline map preview"
    />
  );
}

export function ExplorationMap({
  points,
  artifacts,
  isLive,
}: ExplorationMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const containerRef = useRef<HTMLElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const pathRef = useRef<google.maps.Polyline | null>(null);
  const artifactCirclesRef = useRef<google.maps.Circle[]>([]);
  const fogCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectionOverlayRef = useRef<google.maps.OverlayView | null>(null);
  const pointsRef = useRef(points);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  pointsRef.current = points;

  useEffect(() => {
    if (!apiKey || !containerRef.current) return;

    let cancelled = false;
    let resizeObserver: ResizeObserver | undefined;

    loadMaps(apiKey)
      .then(({ Map, Polyline, OverlayView }) => {
        if (cancelled || !containerRef.current) return;

        const center = points.at(-1) ?? { lat: 37.7749, lng: -122.4226 };
        const map = new Map(containerRef.current, {
          center,
          zoom: 16.8,
          clickableIcons: false,
          disableDefaultUI: true,
          gestureHandling: "greedy",
          keyboardShortcuts: false,
          mapTypeId: "roadmap",
          renderingType: google.maps.RenderingType.RASTER,
          styles: mapStyles,
        });
        const path = new Polyline({
          map,
          path: points,
          geodesic: true,
          strokeColor: "#d94f2c",
          strokeOpacity: 0.96,
          strokeWeight: 4,
        });

        let drawFog = () => {};

        class DiscoveryProjection extends OverlayView {
          draw() {
            drawFog();
          }
        }

        const projectionOverlay = new DiscoveryProjection();

        drawFog = () => {
          const canvas = fogCanvasRef.current;
          const projection = projectionOverlay.getProjection();
          const mapNode = containerRef.current;
          if (!canvas || !projection || !mapNode) return;

          const density = window.devicePixelRatio || 1;
          const width = mapNode.clientWidth;
          const height = mapNode.clientHeight;
          canvas.width = width * density;
          canvas.height = height * density;
          canvas.style.width = `${width}px`;
          canvas.style.height = `${height}px`;

          const context = canvas.getContext("2d");
          if (!context) return;
          context.scale(density, density);
          context.fillStyle = "rgba(223, 220, 210, 0.88)";
          context.fillRect(0, 0, width, height);
          context.globalCompositeOperation = "destination-out";

          pointsRef.current.forEach((point, index) => {
            const pixel = projection.fromLatLngToContainerPixel(
              new google.maps.LatLng(point.lat, point.lng),
            );
            if (!pixel) return;
            const radius = index === pointsRef.current.length - 1 ? 94 : 72;
            const gradient = context.createRadialGradient(
              pixel.x,
              pixel.y,
              radius * 0.2,
              pixel.x,
              pixel.y,
              radius,
            );
            gradient.addColorStop(0, "rgba(0,0,0,1)");
            gradient.addColorStop(0.65, "rgba(0,0,0,0.94)");
            gradient.addColorStop(1, "rgba(0,0,0,0)");
            context.fillStyle = gradient;
            context.beginPath();
            context.arc(pixel.x, pixel.y, radius, 0, Math.PI * 2);
            context.fill();
          });
          context.globalCompositeOperation = "source-over";
        };

        projectionOverlay.setMap(map);
        mapRef.current = map;
        pathRef.current = path;
        projectionOverlayRef.current = projectionOverlay;
        map.addListener("idle", drawFog);
        resizeObserver = new ResizeObserver(drawFog);
        resizeObserver.observe(containerRef.current);
        setMapReady(true);
        drawFog();
      })
      .catch(() => setMapFailed(true));

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      projectionOverlayRef.current?.setMap(null);
      pathRef.current?.setMap(null);
      artifactCirclesRef.current.forEach((circle) => circle.setMap(null));
      mapRef.current = null;
    };
    // The map instance should be created only once for a key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  useEffect(() => {
    const map = mapRef.current;
    const path = pathRef.current;
    if (!map || !path) return;

    path.setPath(points);
    const latest = points.at(-1);
    if (latest && isLive) map.panTo(latest);
    google.maps.event.trigger(map, "idle");
  }, [isLive, points]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    artifactCirclesRef.current.forEach((circle) => circle.setMap(null));
    artifactCirclesRef.current = artifacts
      .filter((artifact) => artifact.location)
      .map(
        (artifact) =>
          new google.maps.Circle({
            map,
            center: artifact.location,
            radius: 12,
            fillColor: "#f5c754",
            fillOpacity: 1,
            strokeColor: "#171816",
            strokeOpacity: 0.8,
            strokeWeight: 2,
          }),
      );
  }, [artifacts, mapReady]);

  if (!apiKey || mapFailed) {
    return <FallbackMap />;
  }

  return (
    <section className="google-map-shell">
      <section
        ref={containerRef}
        className="google-map"
        aria-label="Discovered road outlines"
      />
      <canvas ref={fogCanvasRef} className="discovery-fog" aria-hidden="true" />
    </section>
  );
}
