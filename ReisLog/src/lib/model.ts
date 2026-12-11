export const placeTypes = [
  "Restaurant",
  "Café",
  "Bezienswaardigheid",
  "Natuur",
  "Verblijf",
  "Winkel",
  "Overig",
] as const;

export const visitOptions = [
  { value: "planned", label: "Op de planning" },
  { value: "visited", label: "Bezocht" },
] as const;

export type PlaceType = (typeof placeTypes)[number];

export type VisitStatus = (typeof visitOptions)[number]["value"];

export type PlacePhoto = {
  id: string;
  fileName: string;
};

export type PlaceLocation = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  capturedAt: number;
  source?: "device" | "address";
};

// Allowed rating values for a place
export type PlaceRating = 1 | 2 | 3 | 4 | 5;

export type Place = {
  id: string;
  name: string;
  country: string;
  city: string;
  address: string;
  kind: PlaceType;
  status: VisitStatus;
  note: string;
  createdAt: number;
  photos?: PlacePhoto[];
  location?: PlaceLocation;
    // Optional fields keep existing saved places compatible
  rating?: PlaceRating;
  favorite?: boolean;
};

export function normalizeName(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

export function uniqueNames(values: string[]) {
  const names = new Map<string, string>();

  for (const value of values) {
    const label = value.trim().replace(/\s+/g, " ");
    const key = normalizeName(label);

    if (key && !names.has(key)) {
      names.set(key, label);
    }
  }

  return [...names.values()].sort((a, b) => a.localeCompare(b, "nl"));
}