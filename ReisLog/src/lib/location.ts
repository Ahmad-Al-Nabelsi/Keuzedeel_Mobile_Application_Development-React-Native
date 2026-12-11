import * as Location from "expo-location";
import type { PlaceLocation } from "./model";

type Coordinates = {
  latitude: number;
  longitude: number;
};

export type AddressCheck =
  | { status: "near" | "far"; distanceMeters: number }
  | { status: "unknown" };

export function distanceInMeters(
  first: Coordinates,
  second: Coordinates
): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;

  const latitudeDifference = radians(
    second.latitude - first.latitude
  );

  const longitudeDifference = radians(
    second.longitude - first.longitude
  );

  const value =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(radians(first.latitude)) *
      Math.cos(radians(second.latitude)) *
      Math.sin(longitudeDifference / 2) ** 2;

  const limitedValue = Math.min(1, Math.max(0, value));

  return (
    6371000 *
    2 *
    Math.atan2(
      Math.sqrt(limitedValue),
      Math.sqrt(1 - limitedValue)
    )
  );
}

export async function checkAddressLocation(
  address: string,
  city: string,
  country: string,
  location: PlaceLocation
): Promise<AddressCheck> {
  if (!address.trim() || !city.trim() || !country.trim()) {
    return { status: "unknown" };
  }

if (
  location.source !== "address" &&
  (
    location.accuracy === null ||
    !Number.isFinite(location.accuracy) ||
    location.accuracy < 0 ||
    location.accuracy > 200
  )
) {
  return { status: "unknown" };
}

  try {
    const permission =
      await Location.getForegroundPermissionsAsync();

    if (!permission.granted) {
      return { status: "unknown" };
    }

    const fullAddress = [
      address.trim(),
      city.trim(),
      country.trim(),
    ].join(", ");

    const results = await Location.geocodeAsync(fullAddress);

    if (results.length !== 1) {
      return { status: "unknown" };
    }

    const found = results[0];

    if (
      !Number.isFinite(found.latitude) ||
      !Number.isFinite(found.longitude)
    ) {
      return { status: "unknown" };
    }

    const addressAccuracy = found.accuracy;

    if (
      addressAccuracy != null &&
      (!Number.isFinite(addressAccuracy) ||
        addressAccuracy < 0 ||
        addressAccuracy > 200)
    ) {
      return { status: "unknown" };
    }

    const distance = distanceInMeters(location, found);

    const margin =
  250 + (location.accuracy ?? 0) + (addressAccuracy ?? 0);

    return {
      status: distance <= margin ? "near" : "far",
      distanceMeters: Math.round(distance),
    };
  } catch {
    return { status: "unknown" };
  }
}