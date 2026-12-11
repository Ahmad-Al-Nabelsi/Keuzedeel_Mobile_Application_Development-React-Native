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
import { normalizeName, type Place } from "../lib/model";
import { usePlaces } from "../lib/store";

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

// Keep only the query in state; derive results from the latest saved places
export function useSearchFilterSort(places: Place[]) {
  const [query, setQuery] = useState("");
  const results = searchPlaces(places, query);

  return { query, setQuery, results };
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
  const { query, setQuery, results } = useSearchFilterSort(places);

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

        <Text style={styles.description}>Gevonden plekken · {results.length}</Text>

        {results.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.heading}>
              {places.length === 0 ? "Nog geen plekken" : "Geen resultaten"}
            </Text>
            <Text style={styles.description}>
              {places.length === 0
                ? "Voeg eerst een plek toe via het overzicht."
                : "Er zijn geen plekken die bij je zoekopdracht passen."}
            </Text>
          </View>
        ) : (
          results.map((place) => (
            <Pressable
              key={place.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${place.name} in ${place.city}`}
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

// Styles for the shortcut, search input and result cards
const styles = StyleSheet.create({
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
