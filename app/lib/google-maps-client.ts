"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import type { JourneyPoint } from "./exploration";

let configuredKey: string | null = null;
let mapsLibraryPromise: Promise<google.maps.MapsLibrary> | null = null;
let geocodingLibraryPromise: Promise<google.maps.GeocodingLibrary> | null = null;

function configureGoogleMaps(key: string) {
  if (!configuredKey) {
    setOptions({ key, v: "weekly" });
    configuredKey = key;
  }
}

export function loadGoogleMapsLibrary(key: string) {
  configureGoogleMaps(key);
  mapsLibraryPromise ??= importLibrary(
    "maps",
  ) as Promise<google.maps.MapsLibrary>;
  return mapsLibraryPromise;
}

function loadGoogleGeocodingLibrary(key: string) {
  configureGoogleMaps(key);
  geocodingLibraryPromise ??= importLibrary(
    "geocoding",
  ) as Promise<google.maps.GeocodingLibrary>;
  return geocodingLibraryPromise;
}

export async function reverseGeocodeArea(point: JourneyPoint) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return null;

  const { Geocoder } = await loadGoogleGeocodingLibrary(key);
  const geocoder = new Geocoder();
  const { results } = await geocoder.geocode({
    location: { lat: point.lat, lng: point.lng },
  });

  const broadResult =
    results.find((result) => result.types.includes("neighborhood")) ??
    results.find((result) => result.types.includes("sublocality")) ??
    results.find((result) => result.types.includes("locality"));

  if (!broadResult) return null;

  const allowedTypes = new Set([
    "neighborhood",
    "sublocality",
    "locality",
    "administrative_area_level_1",
  ]);
  const label = broadResult.address_components
    .filter((component) =>
      component.types.some((type) => allowedTypes.has(type)),
    )
    .map((component) => component.long_name)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(", ");

  return label || broadResult.formatted_address;
}
