// Imports
import { useState } from "react";
import { Button, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { usePlaces } from "../lib/store";
// Reuse the shared menu instead of duplicating place actions
import { useManagement } from "./NavigationAndManagement";
import type { Place, PlaceRating } from "../lib/model";

// Rating choices accepted by the shared place model
const ratingValues: PlaceRating[] = [1, 2, 3, 4, 5];

// Draft values: the edit screen saves them together with the place
export function useRatingsAndFavorites(initialPlace?: Place) {
  const [rating, setRating] = useState<PlaceRating | undefined>(
    initialPlace?.rating
  );
  const [favorite, setFavorite] = useState(initialPlace?.favorite ?? false);

  return { rating, setRating, favorite, setFavorite };
}

type RatingsController = ReturnType<typeof useRatingsAndFavorites>;

// Form controls for choosing a rating and marking a favorite
export function RatingsAndFavoritesForm({
  feature,
  disabled = false,
}: {
  feature: RatingsController;
  disabled?: boolean;
}) {
  return (
    <View style={styles.form}>
      <Text style={styles.label}>Beoordeling</Text>

      <View style={styles.choices}>
        {ratingValues.map((value) => {
          const selected = feature.rating === value;

          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={`${value} van 5 sterren`}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => feature.setRating(value)}
              style={[
                styles.option,
                selected && styles.selectedOption,
                disabled && styles.disabledOption,
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  selected && styles.selectedOptionText,
                ]}
              >
                {value} ★
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.description}>
        {feature.rating === undefined
          ? "Nog geen beoordeling."
          : `Gekozen beoordeling: ${feature.rating} van 5.`}
      </Text>

      <Button
        title="Beoordeling verwijderen"
        color="#126B65"
        disabled={disabled || feature.rating === undefined}
        onPress={() => feature.setRating(undefined)}
      />

      <View style={styles.favoriteRow}>
        <Text style={styles.label}>Favoriet</Text>
        <Switch
          value={feature.favorite}
          onValueChange={feature.setFavorite}
          disabled={disabled}
          accessibilityLabel="Bewaren als favoriet"
          trackColor={{ false: "#CDD9D6", true: "#126B65" }}
        />
      </View>

      <Text style={styles.description}>
        Wijzigingen worden bewaard met Plek opslaan.
      </Text>
    </View>
  );
}

// Saved values shown on the place details screen
export function RatingsAndFavoritesDetails({ place }: { place: Place }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>Beoordeling</Text>
      <Text style={styles.description}>
        {place.rating === undefined
          ? "Nog geen beoordeling."
          : `${place.rating} van 5 sterren`}
      </Text>

      <Text style={styles.label}>Favoriet</Text>
      <Text style={styles.description}>
        {place.favorite ? "Ja" : "Nee"}
      </Text>
    </View>
  );
}

// Select only saved places explicitly marked as favorites
export function getFavoritePlaces(places: Place[]): Place[] {
  return places.filter((place) => place.favorite === true);
}

// Home shortcut: the count updates when saved places change
export function FavoritesShortcut() {
  const { places } = usePlaces();
  const favorites = getFavoritePlaces(places);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open favorieten, ${favorites.length} plekken`}
      onPress={() => router.push("/favorites")}
      style={({ pressed }) => [
        styles.shortcut,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={styles.shortcutText}>
        Mijn favorieten · {favorites.length}
      </Text>
    </Pressable>
  );
}

// Favorites screen: read the shared store so the list stays up to date
export function FavoritePlacesScreen() {
  const { places } = usePlaces();
  const { openPlaceMenu } = useManagement();
  const favorites = getFavoritePlaces(places);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.title}>Mijn favorieten</Text>
      <Text style={styles.description}>
        Favoriete plekken · {favorites.length}
      </Text>

      {favorites.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.heading}>Nog geen favorieten</Text>
          <Text style={styles.description}>
            Zet Favoriet aan via Plek bewerken en sla de plek op.
          </Text>
          <Button
            title="Naar overzicht"
            color="#126B65"
            onPress={() => router.dismissTo("/")}
          />
        </View>
      ) : (
        favorites.map((place) => (
          <Pressable
            key={place.id}
            accessibilityRole="button"
            accessibilityLabel={`Open ${place.name} in ${place.city}`}
            accessibilityHint="Houd ingedrukt voor opties."
            delayLongPress={450}
            onLongPress={() => openPlaceMenu(place.id)}
            onPress={() =>
              router.push({
                pathname: "/place",
                params: { id: place.id },
              })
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
            <Text style={styles.description}>{place.kind}</Text>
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
  );
}

// Styles for ratings, favorites and the favorites overview
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F4EF" },
  content: { padding: 24, gap: 20, paddingBottom: 40 },
  title: { fontSize: 30, fontWeight: "bold", color: "#183B4E" },
  heading: { fontSize: 20, fontWeight: "bold", color: "#183B4E" },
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
  form: { gap: 16 },
  label: { fontSize: 16, fontWeight: "bold", color: "#183B4E" },
  description: { fontSize: 16, lineHeight: 24, color: "#485F69" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: {
    minWidth: 48,
    minHeight: 48,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CDD9D6",
    backgroundColor: "#FFFFFF",
  },
  selectedOption: { backgroundColor: "#126B65", borderColor: "#126B65" },
  disabledOption: { opacity: 0.5 },
  optionText: { fontSize: 16, color: "#183B4E" },
  selectedOptionText: { color: "#FFFFFF" },
  favoriteRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 20, gap: 10 },
});
