"use client";

import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useEffect, useRef, useState } from "react";
import type { JourneyArtifact, JourneyPoint } from "../lib/exploration";
import { loadGoogleMapsLibrary } from "../lib/google-maps-client";

type ExplorationMapProps = {
  points: JourneyPoint[];
  artifacts: JourneyArtifact[];
  isLive: boolean;
};

function FallbackMap() {
  return (
    <VStack
      className="fallback-map"
      height="100%"
      hAlign="center"
      vAlign="center"
      padding={5}
      gap={2}
    >
      <Text type="large">The full map could not be revealed.</Text>
      <Text type="supporting" color="secondary" justify="center">
        Your path outline is still available in the main journey view.
      </Text>
    </VStack>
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
  const currentLocationRef = useRef<google.maps.Circle | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (!apiKey || !containerRef.current) return;

    let cancelled = false;

    loadGoogleMapsLibrary(apiKey)
      .then(({ Circle, Map, Polyline }) => {
        if (cancelled || !containerRef.current) return;

        const center = points.at(-1) ?? { lat: 37.7749, lng: -122.4226 };
        const computedStyles = window.getComputedStyle(containerRef.current);
        const pathColor =
          computedStyles.getPropertyValue("--color-accent").trim() || "black";
        const artifactColor =
          computedStyles
            .getPropertyValue("--color-background-yellow")
            .trim() || "gold";
        const locationColor =
          computedStyles.getPropertyValue("--color-icon-blue").trim() ||
          "royalblue";
        const map = new Map(containerRef.current, {
          center,
          zoom: 17,
          clickableIcons: true,
          disableDefaultUI: false,
          fullscreenControl: false,
          gestureHandling: "greedy",
          keyboardShortcuts: true,
          mapTypeControl: false,
          mapTypeId: "roadmap",
          streetViewControl: false,
        });
        const path = new Polyline({
          map,
          path: points,
          geodesic: true,
          strokeColor: pathColor,
          strokeOpacity: 0.96,
          strokeWeight: 4,
        });

        if (points.length > 1) {
          const bounds = new google.maps.LatLngBounds();
          points.forEach((point) => bounds.extend(point));
          const mapPadding =
            Number.parseFloat(
              computedStyles.getPropertyValue("--spacing-12"),
            ) || 48;
          map.fitBounds(bounds, mapPadding);
        }

        if (points.length > 0) {
          currentLocationRef.current = new Circle({
            map,
            center,
            radius: Math.min(points.at(-1)?.accuracyMeters ?? 10, 80),
            fillColor: locationColor,
            fillOpacity: 0.2,
            strokeColor: locationColor,
            strokeOpacity: 0.9,
            strokeWeight: 2,
          });
        }

        artifactCirclesRef.current = artifacts
          .filter((artifact) => artifact.location)
          .map(
            (artifact) =>
              new Circle({
                map,
                center: artifact.location,
                radius: 12,
                fillColor: artifactColor,
                fillOpacity: 1,
                strokeColor: pathColor,
                strokeOpacity: 0.8,
                strokeWeight: 2,
              }),
          );

        mapRef.current = map;
        pathRef.current = path;
        setMapReady(true);
      })
      .catch(() => setMapFailed(true));

    return () => {
      cancelled = true;
      pathRef.current?.setMap(null);
      currentLocationRef.current?.setMap(null);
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
    if (!latest) return;

    currentLocationRef.current?.setCenter(latest);
    currentLocationRef.current?.setRadius(
      Math.min(latest.accuracyMeters ?? 10, 80),
    );
    if (isLive) map.panTo(latest);
  }, [isLive, points]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !containerRef.current) return;
    const { Circle } = google.maps;
    const computedStyles = window.getComputedStyle(containerRef.current);
    const artifactColor =
      computedStyles
        .getPropertyValue("--color-background-yellow")
        .trim() || "gold";
    const pathColor =
      computedStyles.getPropertyValue("--color-accent").trim() || "black";

    artifactCirclesRef.current.forEach((circle) => circle.setMap(null));
    artifactCirclesRef.current = artifacts
      .filter((artifact) => artifact.location)
      .map(
        (artifact) =>
          new Circle({
            map,
            center: artifact.location,
            radius: 12,
            fillColor: artifactColor,
            fillOpacity: 1,
            strokeColor: pathColor,
            strokeOpacity: 0.8,
            strokeWeight: 2,
          }),
      );
  }, [artifacts, mapReady]);

  if (!apiKey || mapFailed) {
    return <FallbackMap />;
  }

  return (
    <section className="google-map-shell" aria-label="Full journey map">
      <section
        ref={containerRef}
        className="google-map"
        aria-label="Google map showing your current location and walked path"
      />
    </section>
  );
}
