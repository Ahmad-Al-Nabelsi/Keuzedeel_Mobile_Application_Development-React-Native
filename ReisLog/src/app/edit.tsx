// Imports
import { useRef, useState } from "react";
import { router, Stack, useLocalSearchParams } from "expo-router";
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
  Alert,
} from "react-native";
import {
  placeTypes,
  visitOptions,
  type Place,
  type PlaceType,
  type VisitStatus,
} from "../lib/model";

import { usePlaces } from "../lib/store";

// Photo feature: state, controls and file preparation
import { PhotoForm, usePlacePhotos, type PreparedPhotos } from "../features/Photos";

// Location feature: coordinates, address dialog and user actions
import { LocationForm, LocationAddressDialog, usePlaceLocation } from "../features/Location";

// Ratings and favorites: draft values and form controls
import { RatingsAndFavoritesForm, useRatingsAndFavorites } from "../features/RatingsAndFavorites";

// Route data and form state
export default function EditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { places, savePlace } = usePlaces();

  const original = places.find((place) => place.id === id);
  const saving = useRef(false);
  const pickerBusy = useRef(false);

  const [name, setName] = useState(original?.name ?? "");
  const [country, setCountry] = useState(original?.country ?? "");
  const [city, setCity] = useState(original?.city ?? "");

  const [address, setAddress] = useState(original?.address ?? "");

  const [kind, setKind] = useState<PlaceType>(
    original?.kind ?? "Bezienswaardigheid"
  );

  const [status, setStatus] = useState<VisitStatus>(
    original?.status ?? "planned"
  );

  const [note, setNote] = useState(original?.note ?? "");

  // Keep the rating and favorite changes in the form until the place is saved
  const ratingsFeature = useRatingsAndFavorites(original);

  // Saving state and photo feature integration
  const [isSaving, setIsSaving] = useState(false);

  // Connect location actions to the shared form and database
  const locationFeature = usePlaceLocation({
    original, address, city, country, onAddressChange: setAddress,
    savePlace, saving, pickerBusy,
  });
  const { location, locating, locationBusy, confirmLocationAddress } = locationFeature;
  const photoFeature = usePlacePhotos(original?.photos ?? [], {
    saving,
    pickerBusy,
    locationBusy,
    isSaving,
    locating,
  });
  const { pickingPhotos } = photoFeature;

  // Validate and save the complete place
  async function handleSave() {
    if (
      saving.current ||
      pickerBusy.current ||
      locationBusy.current
    ) {
      return;
    }

    if (!name.trim() || !country.trim() || !city.trim()) {
      Alert.alert(
        "Gegevens ontbreken",
        "Vul de naam, het land en de stad in."
      );
      return;
    }

    saving.current = true;
    setIsSaving(true);

    const now = Date.now();
    let preparedPhotos: PreparedPhotos | undefined;

    const place: Place = {
      ...original,
      id: original?.id ?? `${now}-${Math.random().toString(36).slice(2)}`,
      name: name.trim(),
      country: country.trim(),
      city: city.trim(),
      address: address.trim(),
      location,
      kind,
      status,
      note: note.trim(),
      rating: ratingsFeature.rating,
      favorite: ratingsFeature.favorite,
      createdAt: original?.createdAt ?? now,
    };

    try {
      if (location) {
        const accepted = await confirmLocationAddress(
          location,
          place.address,
          place.city,
          place.country
        );

        if (!accepted) {
          saving.current = false;
          setIsSaving(false);
          return;
        }
      }
      // Prepare the photos before saving the place
      preparedPhotos = await photoFeature.prepareSave();

      savePlace({
        ...place,
        photos: preparedPhotos.photos,
      });
    } catch {
      // Undo new photo copies if saving the place fails
      preparedPhotos?.rollback();

      saving.current = false;
      setIsSaving(false);

      Alert.alert(
        "Opslaan mislukt",
        "De plek kon niet worden opgeslagen. Je invoer blijft staan. Probeer opnieuw."
      );
      return;
    }

    // Remove discarded photo files after the database update succeeds
    preparedPhotos?.cleanupRemoved();

    router.dismissTo("/");
  }

  // Handle a place that no longer exists
  if (id && !original) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.title}>Plek niet gevonden</Text>

        <Button
          title="Naar overzicht"
          color="#126B65"
          onPress={() => router.dismissTo("/")}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >

      <Stack.Screen
        options={{
          title: original ? "Plek bewerken" : "Nieuwe plek",
          gestureEnabled: !locating && !isSaving,
          headerBackVisible: !locating && !isSaving,
        }}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        pointerEvents={locating || isSaving ? "none" : "auto"}
      >
        <Text style={styles.title}>Plekgegevens</Text>

        <Text style={styles.label}>Naam *</Text>
        <TextInput
          editable={!locating && !isSaving}
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Bijvoorbeeld Colosseum"
          placeholderTextColor="#687A82"
          accessibilityLabel="Naam van de plek"
          maxLength={100}
        />

        <Text style={styles.label}>Land *</Text>
        <TextInput
          editable={!locating && !isSaving}
          style={styles.input}
          value={country}
          onChangeText={setCountry}
          placeholder="Bijvoorbeeld Italië"
          placeholderTextColor="#687A82"
          accessibilityLabel="Land"
          maxLength={80}
        />

        <Text style={styles.label}>Stad *</Text>
        <TextInput
          editable={!locating && !isSaving}
          style={styles.input}
          value={city}
          onChangeText={setCity}
          placeholder="Bijvoorbeeld Rome"
          placeholderTextColor="#687A82"
          accessibilityLabel="Stad"
          maxLength={80}
        />

        <Text style={styles.label}>Adres</Text>
        <TextInput
          editable={!locating && !isSaving}
          style={styles.input}
          value={address}
          onChangeText={setAddress}
          placeholder="Straat en huisnummer"
          placeholderTextColor="#687A82"
          accessibilityLabel="Adres"
          maxLength={250}
        />

        {/* Location controls are defined in the location feature */}
        <LocationForm feature={locationFeature} disabled={isSaving || pickingPhotos} />

        <Text style={styles.label}>Soort plek</Text>
        <View style={styles.choices}>
          {placeTypes.map((placeType) => (
            <Pressable
              key={placeType}
              accessibilityRole="button"
              accessibilityState={{ selected: kind === placeType }}
              onPress={() => setKind(placeType)}
              style={[
                styles.option,
                kind === placeType && styles.selectedOption,
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  kind === placeType && styles.selectedOptionText,
                ]}
              >
                {placeType}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Bezoekstatus</Text>
        <View style={styles.choices}>
          {visitOptions.map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: status === option.value }}
              onPress={() => setStatus(option.value)}
              style={[
                styles.option,
                status === option.value && styles.selectedOption,
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  status === option.value && styles.selectedOptionText,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Rating and favorite controls are defined in their feature file */}
        <RatingsAndFavoritesForm
          feature={ratingsFeature}
          disabled={isSaving || locating || pickingPhotos}
        />

        <Text style={styles.label}>Notities</Text>
        <TextInput
          editable={!locating && !isSaving}
          style={[styles.input, styles.notes]}
          value={note}
          onChangeText={setNote}
          placeholder="Tips of informatie over deze plek"
          placeholderTextColor="#687A82"
          accessibilityLabel="Notities"
          multiline
          maxLength={2000}
        />

        {/* Photo controls and previews are defined in the photo feature */}
        <PhotoForm photos={photoFeature} />

        <Button
          title={isSaving ? "Bezig met opslaan..." : "Plek opslaan"}
          color="#126B65"
          disabled={isSaving || pickingPhotos || locating}
          onPress={handleSave}
        />

        <Button
          title="Terug naar overzicht"
          color="#126B65"
          disabled={isSaving}
          onPress={() => router.back()}
        />
      </ScrollView>

      <LocationAddressDialog feature={locationFeature} />

    </KeyboardAvoidingView>
  );
}

// Styles for the shared place form
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6F4EF",
  },
  content: {
    padding: 24,
    gap: 16,
    paddingBottom: 40,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#183B4E",
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#183B4E",
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CDD9D6",
    borderRadius: 14,
    padding: 15,
    minHeight: 52,
    fontSize: 16,
    color: "#183B4E",
  },

  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  option: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CDD9D6",
    borderRadius: 14,
    padding: 12,
    minHeight: 44,
    justifyContent: "center",
  },
  selectedOption: {
    backgroundColor: "#126B65",
    borderColor: "#126B65",
  },
  optionText: {
    fontSize: 14,
    color: "#183B4E",
  },
  selectedOptionText: {
    color: "#FFFFFF",
  },
  notes: {
    minHeight: 110,
    textAlignVertical: "top",
  },
});