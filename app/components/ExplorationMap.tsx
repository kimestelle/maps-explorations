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

function routePath(points: JourneyPoint[]) {
  if (points.length < 2) {
    return "M 18 72 C 28 60, 33 48, 48 45 S 67 23, 83 31 S 91 55, 106 49 S 124 30, 142 38 S 153 66, 177 58";
  }

  const latitudes = points.map((point) => point.lat);
  const longitudes = points.map((point) => point.lng);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);
  const latRange = Math.max(maxLat - minLat, 0.0001);
  const lngRange = Math.max(maxLng - minLng, 0.0001);

  return points
    .map((point, index) => {
      const x = 18 + ((point.lng - minLng) / lngRange) * 164;
      const y = 82 - ((point.lat - minLat) / latRange) * 64;
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function FallbackMap({ points, isLive }: Pick<ExplorationMapProps, "points" | "isLive">) {
  return (
    <div className="fallback-map" aria-label="Preview road-outline map">
      <svg
        className="fallback-map__roads"
        viewBox="0 0 200 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M-12 18 C30 8 56 22 93 14 S154 4 214 19" />
        <path d="M-6 62 C26 51 48 62 75 56 S127 42 210 53" />
        <path d="M21 -8 C30 22 20 48 34 108" />
        <path d="M67 -8 C58 28 79 50 74 108" />
        <path d="M119 -8 C103 29 127 66 112 108" />
        <path d="M162 -8 C148 27 171 51 159 108" />
        <path d="M-10 88 C31 80 53 92 94 82 S158 70 213 84" />
      </svg>
      <svg
        className="fallback-map__journey"
        viewBox="0 0 200 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={routePath(points)} />
      </svg>
      <div className="fallback-map__fog" />
      <div className={`map-position-dot ${isLive ? "is-live" : ""}`} aria-hidden="true">
        <span />
      </div>
      <p className="map-key-note">
        <span />
        map preview · add a Google Maps key for local roads
      </p>
    </div>
  );
}

export function ExplorationMap({
  points,
  artifacts,
  isLive,
}: ExplorationMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const containerRef = useRef<HTMLDivElement>(null);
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
    return <FallbackMap points={points} isLive={isLive} />;
  }

  return (
    <div className="google-map-shell">
      <div ref={containerRef} className="google-map" aria-label="Discovered road outlines" />
      <canvas ref={fogCanvasRef} className="discovery-fog" aria-hidden="true" />
      <div className={`map-position-dot ${isLive ? "is-live" : ""}`} aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
