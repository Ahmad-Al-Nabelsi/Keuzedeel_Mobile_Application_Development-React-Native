import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { usePlaces } from "../lib/store";
import { normalizeName, uniqueNames } from "../lib/model";

// Favorite shortcut UI and filtering live in the feature file
import { FavoritesShortcut } from "../features/RatingsAndFavorites";
// Search controls and matching logic live in the search feature
import { SearchShortcut } from "../features/SearchFilterSort";
// Country actions are owned by the management feature
import { useManagement } from "../features/NavigationAndManagement";

// Show the saved country folders and feature shortcuts
export default function HomeScreen() {
  const { places } = usePlaces();
  const { openCountryMenu } = useManagement();
  const countries = uniqueNames(places.map((place) => place.country));
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Mijn reizen</Text>

      <Text style={styles.description}>
        Bewaar de plekken die je wilt bezoeken.
      </Text>

      <Text style={styles.description}>
  Opgeslagen plekken · {places.length}
</Text>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/edit")}
        style={({ pressed }) => [
          styles.button,
          { opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Text style={styles.buttonText}>+ Nieuwe plek bewaren</Text>
      </Pressable>

      {/* Open the favorites feature without adding its logic to this screen */}
      <FavoritesShortcut />
      <SearchShortcut />

      <Text style={styles.heading}>Mijn landen</Text>

      {countries.length === 0 ? (
  <View style={styles.card}>
    <Text style={styles.heading}>Nog geen plekken</Text>

    <Text style={styles.description}>
      Je opgeslagen landen verschijnen hier.
    </Text>
  </View>
) : (
  countries.map((country) => {
    const count = places.filter(
      (place) => normalizeName(place.country) === normalizeName(country)
    ).length;

    return (
      <Pressable
        key={normalizeName(country)}
        accessibilityRole="button"
        accessibilityLabel={`Open ${country}`}
        accessibilityHint="Houd ingedrukt voor opties."
        delayLongPress={450}
        onLongPress={() => openCountryMenu(country)}
        onPress={() =>
          router.push({
            pathname: "/country",
            params: { country },
          })
        }
        style={({ pressed }) => [
          styles.card,
          { opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Text style={styles.heading}>{country}</Text>

        <Text style={styles.description}>
          Opgeslagen plekken · {count}
        </Text>

        <Text style={styles.countryLink}>Steden bekijken →</Text>
      </Pressable>
    );
  })
)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6F4EF",
  },
  content: {
    padding: 24,
    gap: 20,
  },
  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#183B4E",
  },
  heading: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#183B4E",
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
    color: "#485F69",
  },
  button: {
    backgroundColor: "#126B65",
    borderRadius: 14,
    padding: 16,
    minHeight: 50,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },
  card: {
  backgroundColor: "#FFFFFF",
  borderRadius: 18,
  padding: 20,
  gap: 10,
},

countryLink: {
  fontSize: 15,
  fontWeight: "bold",
  color: "#126B65",
},

});