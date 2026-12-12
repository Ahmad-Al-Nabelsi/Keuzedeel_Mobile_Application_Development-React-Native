// Imports
import { useState } from "react";
import { router } from "expo-router";
import {
  Button,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  normalizeName,
  placeTypes,
  visitOptions,
  type Place,
  type PlaceType,
  type PlaceRating,
  type VisitStatus,
} from "../lib/model";
import { usePlaces } from "../lib/store";
// Reuse the shared menu instead of duplicating place actions
import { useManagement } from "./NavigationAndManagement";

// Match every search word against the place name, country or city
export function searchPlaces(places: Place[], query: string): Place[] {
  const words = normalizeName(query).split(" ").filter(Boolean);

  return places.filter((place) => {
    const searchableText = normalizeName(
      [place.name, place.country, place.city].join(" ")
    );

    return words.every((word) => searchableText.includes(word));
  });
}

// Supported filter values; "all" means that a filter is not active
export type PlaceFilters = {
  kind: PlaceType | "all";
  status: VisitStatus | "all";
  rating: PlaceRating | "all";
};

const ratingFilterValues: PlaceRating[] = [1, 2, 3, 4, 5];

// Combine filters with AND; a rating filter selects an exact star count
export function filterPlaces(places: Place[], filters: PlaceFilters): Place[] {
  return places.filter((place) =>
    (filters.kind === "all" || place.kind === filters.kind) &&
    (filters.status === "all" || place.status === filters.status) &&
    (filters.rating === "all" || place.rating === filters.rating)
  );
}

// Sort choices and their visible labels
const sortOptions = [
  { value: "name-asc", label: "Naam A–Z" },
  { value: "name-desc", label: "Naam Z–A" },
  { value: "rating-desc", label: "Beoordeling hoog–laag" },
  { value: "rating-asc", label: "Beoordeling laag–hoog" },
] as const;

export type PlaceSortOrder = (typeof sortOptions)[number]["value"];

// Sort a copy so the order of the shared store is never changed
export function sortPlaces(places: Place[], order: PlaceSortOrder): Place[] {
  function compareNames(first: Place, second: Place): number {
    return first.name.localeCompare(second.name, "nl", {
      sensitivity: "base",
      numeric: true,
    }) || first.id.localeCompare(second.id);
  }

  return [...places].sort((first, second) => {
    if (order === "name-asc") return compareNames(first, second);
    if (order === "name-desc") return compareNames(second, first);

    // Unrated places come last in both rating directions
    if (first.rating === undefined && second.rating === undefined) {
      return compareNames(first, second);
    }
    if (first.rating === undefined) return 1;
    if (second.rating === undefined) return -1;

    const difference = order === "rating-desc"
      ? second.rating - first.rating
      : first.rating - second.rating;

    // Equal ratings are ordered by name for predictable results
    return difference || compareNames(first, second);
  });
}

// Keep search, filters and sorting in state; derive the visible places
export function useSearchFilterSort(places: Place[]) {
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<PlaceFilters["kind"]>("all");
  const [statusFilter, setStatusFilter] = useState<PlaceFilters["status"]>("all");
  const [ratingFilter, setRatingFilter] = useState<PlaceFilters["rating"]>("all");
  const [sortOrder, setSortOrder] = useState<PlaceSortOrder>("name-asc");

  const filters: PlaceFilters = {
    kind: kindFilter,
    status: statusFilter,
    rating: ratingFilter,
  };
  const hasActiveFilters =
    kindFilter !== "all" || statusFilter !== "all" || ratingFilter !== "all";
  // Apply the selected order only after searching and filtering
  const results = sortPlaces(
    filterPlaces(searchPlaces(places, query), filters),
    sortOrder
  );

  // Reset only filters; keep the entered search query
  function clearFilters() {
    setKindFilter("all");
    setStatusFilter("all");
    setRatingFilter("all");
  }

  return {
    query, setQuery, filters, setKindFilter, setStatusFilter, setRatingFilter,
    hasActiveFilters, clearFilters, sortOrder, setSortOrder, results,
  };
}

type SearchController = ReturnType<typeof useSearchFilterSort>;

// Reusable choice button with a visible and accessible selected state
function FilterChoice({ label, selected, onPress }: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterChoice,
        selected && styles.selectedFilter,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.filterText, selected && styles.selectedFilterText]}>
        {label}
      </Text>
    </Pressable>
  );
}

// Filter controls stay in the same file as their state and filtering logic
function PlaceFilterControls({ feature }: { feature: SearchController }) {
  return (
    <View style={styles.filterPanel}>
      <Text style={styles.heading}>Filters</Text>

      <Text style={styles.label}>Soort plek</Text>
      <View style={styles.filterChoices}>
        <FilterChoice
          label="Alle soorten"
          selected={feature.filters.kind === "all"}
          onPress={() => feature.setKindFilter("all")}
        />
        {placeTypes.map((kind) => (
          <FilterChoice
            key={kind}
            label={kind}
            selected={feature.filters.kind === kind}
            onPress={() => feature.setKindFilter(kind)}
          />
        ))}
      </View>

      <Text style={styles.label}>Bezoekstatus</Text>
      <View style={styles.filterChoices}>
        <FilterChoice
          label="Alle statussen"
          selected={feature.filters.status === "all"}
          onPress={() => feature.setStatusFilter("all")}
        />
        {visitOptions.map((option) => (
          <FilterChoice
            key={option.value}
            label={option.label}
            selected={feature.filters.status === option.value}
            onPress={() => feature.setStatusFilter(option.value)}
          />
        ))}
      </View>

      <Text style={styles.label}>Beoordeling</Text>
      <View style={styles.filterChoices}>
        <FilterChoice
          label="Alle beoordelingen"
          selected={feature.filters.rating === "all"}
          onPress={() => feature.setRatingFilter("all")}
        />
        {ratingFilterValues.map((rating) => (
          <FilterChoice
            key={rating}
            label={rating === 1 ? "1 ster" : `${rating} sterren`}
            selected={feature.filters.rating === rating}
            onPress={() => feature.setRatingFilter(rating)}
          />
        ))}
      </View>
      <Text style={styles.description}>
        Een gekozen beoordeling toont alleen plekken met dat aantal sterren.
      </Text>

      <Button
        title="Filters wissen"
        color="#126B65"
        disabled={!feature.hasActiveFilters}
        onPress={feature.clearFilters}
      />
    </View>
  );
}

// Sorting controls use the same choice buttons as the filters
function PlaceSortControls({ feature }: { feature: SearchController }) {
  return (
    <View style={styles.filterPanel}>
      <Text style={styles.heading}>Sorteren</Text>
      <View style={styles.filterChoices}>
        {sortOptions.map((option) => (
          <FilterChoice
            key={option.value}
            label={option.label}
            selected={feature.sortOrder === option.value}
            onPress={() => feature.setSortOrder(option.value)}
          />
        ))}
      </View>
      {(feature.sortOrder === "rating-asc" || feature.sortOrder === "rating-desc") && (
        <Text style={styles.description}>
          Plekken zonder beoordeling staan onderaan.
        </Text>
      )}
    </View>
  );
}

// Home shortcut for opening the search feature
export function SearchShortcut() {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push("/search")}
      style={({ pressed }) => [
        styles.shortcut,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={styles.shortcutText}>Plekken zoeken</Text>
    </Pressable>
  );
}

// Search screen and matching place cards
export function SearchPlacesScreen() {
  const { places } = usePlaces();
  const { openPlaceMenu } = useManagement();
  const searchFeature = useSearchFilterSort(places);
  const { query, setQuery, results } = searchFeature;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Plekken zoeken</Text>
        <Text style={styles.label}>Zoeken op naam, land of stad</Text>

        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Bijvoorbeeld museum of Amsterdam"
          placeholderTextColor="#687A82"
          accessibilityLabel="Zoeken op naam, land of stad"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={150}
          returnKeyType="search"
        />

        {query.length > 0 && (
          <Button
            title="Zoekopdracht wissen"
            color="#126B65"
            onPress={() => setQuery("")}
          />
        )}

        {/* Search and filters are applied together */}
        <PlaceFilterControls feature={searchFeature} />
        <PlaceSortControls feature={searchFeature} />

        <Text style={styles.description}>Gevonden plekken · {results.length}</Text>

        {results.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.heading}>
              {places.length === 0 ? "Nog geen plekken" : "Geen resultaten"}
            </Text>
            <Text style={styles.description}>
              {places.length === 0
                ? "Voeg eerst een plek toe via het overzicht."
                : "Er zijn geen plekken die bij je zoekopdracht en filters passen."}
            </Text>
          </View>
        ) : (
          results.map((place) => (
            <Pressable
              key={place.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${place.name} in ${place.city}`}
              accessibilityHint="Houd ingedrukt voor opties."
              delayLongPress={450}
              onLongPress={() => openPlaceMenu(place.id)}
              onPress={() =>
                router.push({ pathname: "/place", params: { id: place.id } })
              }
              style={({ pressed }) => [
                styles.card,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={styles.heading}>{place.name}</Text>
              <Text style={styles.description}>
                {place.city} · {place.country}
              </Text>
              <Text style={styles.description}>
                {place.kind} · {place.status === "visited" ? "Bezocht" : "Op de planning"}
              </Text>
              <Text style={styles.description}>
                {place.rating === undefined
                  ? "Nog geen beoordeling."
                  : `Beoordeling: ${place.rating} van 5 sterren`}
              </Text>
              <Text style={styles.linkText}>Details bekijken →</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Styles for search, filtering, sorting and result cards
const styles = StyleSheet.create({
  filterPanel: { gap: 12 },
  filterChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChoice: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CDD9D6",
    backgroundColor: "#FFFFFF",
  },
  selectedFilter: { backgroundColor: "#126B65", borderColor: "#126B65" },
  filterText: { fontSize: 14, color: "#183B4E" },
  selectedFilterText: { color: "#FFFFFF" },
  screen: { flex: 1, backgroundColor: "#F6F4EF" },
  content: { padding: 24, gap: 16, paddingBottom: 40 },
  title: { fontSize: 30, fontWeight: "bold", color: "#183B4E" },
  heading: { fontSize: 20, fontWeight: "bold", color: "#183B4E" },
  label: { fontSize: 16, fontWeight: "bold", color: "#183B4E" },
  description: { fontSize: 16, lineHeight: 24, color: "#485F69" },
  input: {
    minHeight: 52,
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CDD9D6",
    backgroundColor: "#FFFFFF",
    fontSize: 16,
    color: "#183B4E",
  },
  card: { padding: 20, gap: 10, borderRadius: 18, backgroundColor: "#FFFFFF" },
  shortcut: {
    minHeight: 52,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#126B65",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutText: { fontSize: 16, fontWeight: "bold", color: "#126B65" },
  linkText: { fontSize: 15, fontWeight: "bold", color: "#126B65" },
});