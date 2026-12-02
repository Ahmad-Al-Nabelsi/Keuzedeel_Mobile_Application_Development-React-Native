import { router, useLocalSearchParams } from "expo-router";
import { 
  Alert, 
  Button, 
  Image,
  ScrollView, 
  StyleSheet, 
  Text, 
  View } from "react-native";
  import { getPhotoUri } from "../lib/photos";
import { usePlaces } from "../lib/store";

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { places, removePlace } = usePlaces();

  const place = places.find((item) => item.id === id);

  function confirmDelete(placeId: string, placeName: string) {
  Alert.alert(
    "Plek verwijderen?",
    `Wil je “${placeName}” verwijderen?`,
    [
      {
        text: "Annuleren",
        style: "cancel",
      },
      {
        text: "Verwijderen",
        style: "destructive",
        onPress: () => {
          try {
            removePlace(placeId);
          } catch {
            Alert.alert(
              "Verwijderen mislukt",
              "De plek kon niet worden verwijderd. Probeer opnieuw."
            );
            return;
          }

          router.dismissTo("/");
        },
      },
    ]
  );
}

  if (!place) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Plek niet gevonden</Text>

        <Text style={styles.description}>
          Deze plek is niet beschikbaar.
        </Text>

        <Button
          title="Naar overzicht"
          color="#126B65"
          onPress={() => router.dismissTo("/")}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{place.name}</Text>

      <Text style={styles.description}>
        {place.city} · {place.country}
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Soort plek</Text>
        <Text style={styles.description}>{place.kind}</Text>

        <Text style={styles.label}>Bezoekstatus</Text>
        <Text style={styles.description}>
          {place.status === "visited" ? "Bezocht" : "Op de planning"}
        </Text>

        <Text style={styles.label}>Adres</Text>
        <Text style={styles.description}>
          {place.address || "Geen adres toegevoegd."}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Notities</Text>
        <Text style={styles.description}>
          {place.note || "Geen notities toegevoegd."}
        </Text>
      </View>

<View style={styles.card}>
  <Text style={styles.label}>Opgeslagen locatie</Text>

  {place.location ? (
    <>
      <Text style={styles.description}>
        Breedtegraad: {place.location.latitude.toFixed(6)}
      </Text>

      <Text style={styles.description}>
        Lengtegraad: {place.location.longitude.toFixed(6)}
      </Text>

      <Text style={styles.description}>
        {place.location.accuracy === null
          ? "Nauwkeurigheid onbekend."
          : `Geschatte nauwkeurigheid: ${Math.round(
              place.location.accuracy
            )} meter.`}
      </Text>

      <Text style={styles.description}>
        Vastgelegd op:{" "}
        {new Date(place.location.capturedAt).toLocaleString("nl-NL")}
      </Text>
    </>
  ) : (
    <Text style={styles.description}>
      Geen locatie toegevoegd.
    </Text>
  )}
</View>

      <View style={styles.card}>
  <Text style={styles.label}>Foto's</Text>

  {(place.photos?.length ?? 0) === 0 ? (
    <Text style={styles.description}>
      Geen foto's toegevoegd.
    </Text>
  ) : (
    <View style={styles.photoGallery}>
      {place.photos?.map((photo, index) => (
        <Image
          key={photo.id}
          source={{ uri: getPhotoUri(photo) }}
          style={styles.photo}
          accessibilityLabel={`Foto ${index + 1} van ${place.name}`}
        />
      ))}
    </View>
  )}
</View>

      <Button
  title="Plek bewerken"
  color="#126B65"
  onPress={() =>
    router.push({
      pathname: "/edit",
      params: { id: place.id },
    })
  }
/>

<Button
  title="Plek verwijderen"
  color="#9F3E37"
  onPress={() => confirmDelete(place.id, place.name)}
/>

      <Button
        title="Terug naar overzicht"
        color="#126B65"
        onPress={() => router.back()}
      />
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
  label: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#183B4E",
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
    color: "#485F69",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 20,
    gap: 10,
  },

  photoGallery: {
  gap: 12,
},
photo: {
  width: "100%",
  height: 220,
  borderRadius: 12,
  resizeMode: "cover",
},
});