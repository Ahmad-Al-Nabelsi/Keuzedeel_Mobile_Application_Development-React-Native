// Imports
import * as Location from "expo-location";
import { useRef, useState, type RefObject } from "react";
import { Alert, Button, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Place, PlaceLocation } from "../lib/model";

// Location calculations and address comparison
type Coordinates = {
  latitude: number;
  longitude: number;
};

export type AddressCheck =
  | { status: "near" | "far"; distanceMeters: number }
  | { status: "unknown" };

// Calculate the approximate distance between two coordinates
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

// Compare an entered address with the selected coordinates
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

// Data and callbacks provided by the edit screen
type LocationOptions = {
  original?: Place;
  address: string;
  city: string;
  country: string;
  onAddressChange: (value: string) => void;
  savePlace: (place: Place) => void;
  saving: RefObject<boolean>;
  pickerBusy: RefObject<boolean>;
};

// Location state, address dialog and user actions
export function usePlaceLocation({
  original, address, city, country, onAddressChange: setAddress,
  savePlace, saving, pickerBusy,
}: LocationOptions) {
  const [location, setLocation] = useState<PlaceLocation | undefined>(original?.location);
  const [locating, setLocating] = useState(false);
  const locationBusy = useRef(false);
  const suggestedAddress = useRef("");
  const [addressDialogVisible, setAddressDialogVisible] = useState(false);
  const [detectedAddressInput, setDetectedAddressInput] = useState("");
  const addressDialogResolver = useRef<((value: string | undefined) => void) | null>(null);
  const addressDialogResult = useRef<string | undefined>(undefined);

  // Compare the entered address with the selected location
  async function confirmLocationAddress(
    candidate: PlaceLocation,
    enteredAddress: string,
    enteredCity: string,
    enteredCountry: string
  ): Promise<boolean> {

    if (!enteredAddress.trim()) {
      return true;
    }

    const result = await checkAddressLocation(
      enteredAddress,
      enteredCity,
      enteredCountry,
      candidate
    );

    if (result.status === "near") {
      return true;
    }

    const enteredLocation = [
      enteredAddress,
      enteredCity,
      enteredCountry,
    ]
      .map((value) => value.trim())
      .filter(Boolean)
      .join(", ");

    const message =
      result.status === "far"
        ? `De locatie ligt ongeveer ${result.distanceMeters} meter van het gevonden adres. Ze komen mogelijk niet overeen.`
        : "Het adres kon niet betrouwbaar met de locatie worden vergeleken.";

    return new Promise<boolean>((resolve) => {
      Alert.alert(
        result.status === "far"
          ? "Adres en locatie verschillen"
          : "Adres niet gecontroleerd",
        `${message}\n\nIngevoerd: ${enteredLocation || "Geen adres ingevuld"
        }\n\nWil je de locatie toch bij deze plek gebruiken? Het ingevulde adres blijft staan.`,
        [
          {
            text: "Annuleren",
            style: "cancel",
            onPress: () => resolve(false),
          },
          {
            text: "Toch gebruiken",
            onPress: () => resolve(true),
          },
        ],
        { cancelable: false }
      );
    });
  }

  // Remove saved coordinates immediately after confirmation
  function confirmRemoveLocation() {
    if (
      !location ||
      saving.current ||
      locationBusy.current ||
      pickerBusy.current
    ) {
      return;
    }

    Alert.alert(
      "Locatie verwijderen?",
      "De locatie wordt direct verwijderd. Het ingevulde adres blijft staan.",
      [
        {
          text: "Annuleren",
          style: "cancel",
        },
        {
          text: "Verwijderen",
          style: "destructive",
          onPress: () => {
            if (
              saving.current ||
              locationBusy.current ||
              pickerBusy.current
            ) {
              return;
            }

            try {
              if (original) {
                const updatedPlace = { ...original };

                delete updatedPlace.location;

                savePlace(updatedPlace);
              }

              setLocation(undefined);
            } catch {
              Alert.alert(
                "Verwijderen mislukt",
                "De locatie kon niet worden verwijderd. Probeer opnieuw."
              );
            }
          },
        },
      ]
    );
  }

  // Resolve the address choice after the dialog closes
  function completeAddressDialog() {
    const resolve = addressDialogResolver.current;

    addressDialogResolver.current = null;

    if (resolve) {
      resolve(addressDialogResult.current);
    }
  }

  // Close the address dialog on Android and iOS
  function closeAddressDialog(value: string | undefined) {
    addressDialogResult.current = value;
    setAddressDialogVisible(false);

    if (Platform.OS !== "ios") {
      completeAddressDialog();
    }
  }

  // Find an address and let the user review it
  async function getAddressForLocation(
    candidate: PlaceLocation
  ): Promise<string | undefined> {
    let results: Location.LocationGeocodedAddress[] = [];

    try {
      results = await Location.reverseGeocodeAsync({
        latitude: candidate.latitude,
        longitude: candidate.longitude,
      });
    } catch (error) {
      console.warn("Adres ophalen mislukt.", error);
    }

    const found = results.length === 1 ? results[0] : undefined;

    const detectedAddress = found?.street?.trim()
      ? [found.street.trim(), found.streetNumber?.trim()]
        .filter(Boolean)
        .join(" ")
      : found?.formattedAddress?.trim() ?? "";

    if (!detectedAddress) {
      Alert.alert(
        "Geen adres gevonden",
        "Het adres kon niet worden opgehaald. Vul het handmatig in. Je huidige invoer blijft staan."
      );

      return address;
    }

    return new Promise<string | undefined>((resolve) => {
      addressDialogResolver.current = resolve;
      addressDialogResult.current = undefined;

      suggestedAddress.current = detectedAddress;
      setDetectedAddressInput(detectedAddress);
      setAddressDialogVisible(true);
    });

  }

  // Resolve coordinates for an edited address
  async function resolveAddressLocation(
    selectedAddress: string,
    measuredLocation: PlaceLocation
  ): Promise<PlaceLocation | undefined> {
    const clean = (value: string) =>
      value.trim().replace(/\s+/g, " ").toLowerCase();

    if (clean(selectedAddress) === clean(suggestedAddress.current)) {
      return measuredLocation;
    }

    if (!city.trim() || !country.trim()) {
      Alert.alert(
        "Land en stad ontbreken",
        "Vul eerst Land en Stad in. Daarna kunnen we de locatie van het aangepaste adres zoeken."
      );
      return undefined;
    }

    try {
      const fullAddress = [
        selectedAddress.trim(),
        city.trim(),
        country.trim(),
      ].join(", ");

      const results = await Location.geocodeAsync(fullAddress);

      if (results.length !== 1) {
        Alert.alert(
          "Adres niet duidelijk gevonden",
          "Controleer het adres, de stad en het land. De eerdere gegevens blijven staan."
        );
        return undefined;
      }

      const found = results[0];

      if (
        !Number.isFinite(found.latitude) ||
        !Number.isFinite(found.longitude)
      ) {
        throw new Error("Ongeldige coördinaten.");
      }

      return {
        latitude: found.latitude,
        longitude: found.longitude,
        accuracy: found.accuracy ?? null,
        capturedAt: Date.now(),
        source: "address",
      };
    } catch {
      Alert.alert(
        "Adres zoeken mislukt",
        "De locatie van het aangepaste adres kon niet worden opgehaald. De eerdere gegevens blijven staan."
      );
      return undefined;
    }
  }

  // Request permission and capture the current location
  async function captureLocation() {
    if (
      locationBusy.current ||
      saving.current ||
      pickerBusy.current
    ) {
      return;
    }

    locationBusy.current = true;
    setLocating(true);

    try {
      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Geen toegang tot locatie",
          permission.canAskAgain
            ? "Geef toestemming om je huidige locatie te bewaren."
            : "Geef Expo Go toegang tot je locatie via de instellingen van je telefoon."
        );
        return;
      }

      const enabled = await Location.hasServicesEnabledAsync();

      if (!enabled) {
        Alert.alert(
          "Locatie staat uit",
          "Zet locatievoorzieningen aan op je telefoon en probeer opnieuw."
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const candidate: PlaceLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        capturedAt: position.timestamp,
      };

      const proposedAddress = await getAddressForLocation(candidate);

      if (proposedAddress === undefined) return;

      const resolvedLocation = await resolveAddressLocation(
        proposedAddress,
        candidate
      );

      if (!resolvedLocation) return;

      const accepted =
        resolvedLocation.source === "address"
          ? true
          : await confirmLocationAddress(
            resolvedLocation,
            proposedAddress,
            city,
            country
          );

      if (accepted) {
        setLocation(resolvedLocation);
        setAddress(proposedAddress);
      }

    } catch {
      Alert.alert(
        "Locatie ophalen mislukt",
        "Je locatie kon niet worden bepaald. Probeer opnieuw."
      );
    } finally {
      locationBusy.current = false;
      setLocating(false);
    }
  }

  return {
    address, location, locating, locationBusy,
    confirmLocationAddress, confirmRemoveLocation, captureLocation,
    addressDialogVisible, detectedAddressInput, setDetectedAddressInput,
    closeAddressDialog, completeAddressDialog,
  };
}

type LocationController = ReturnType<typeof usePlaceLocation>;

// Location controls and coordinates shown in the edit form
export function LocationForm({ feature, disabled = false }: {
  feature: LocationController;
  disabled?: boolean;
}) {
  const { location, locating, captureLocation, confirmRemoveLocation } = feature;
  return (
    <View style={styles.form}>
      <Text style={styles.label}>Locatie</Text>

      <Button
        title={
          locating
            ? "Locatie ophalen..."
            : "Huidige locatie bewaren"
        }
        color="#126B65"
        disabled={locating || disabled}
        onPress={captureLocation}
      />

      {location ? (
        <View>
          <Text>
            Breedtegraad: {location.latitude.toFixed(6)}
          </Text>

          <Text>
            Lengtegraad: {location.longitude.toFixed(6)}
          </Text>

          <Text>
            {location.accuracy === null
              ? "Nauwkeurigheid onbekend."
              : `Geschatte nauwkeurigheid: ${Math.round(
                location.accuracy
              )} meter.`}
          </Text>

          <Text>
            Bij het ophalen van de locatie vullen we het gevonden adres
            in. Een bestaand adres vervangen we alleen na bevestiging.
            Controleer het adres voordat je de plek opslaat.
          </Text>
        </View>
      ) : (
        <Text>Nog geen locatie toegevoegd.</Text>
      )}

      {location && (
        <Button
          title="Locatie verwijderen"
          color="#9F3E37"
          disabled={locating || disabled}
          onPress={confirmRemoveLocation}
        />
      )}
    </View>
  );
}

// Editable address dialog, kept outside the disabled form
export function LocationAddressDialog({ feature }: { feature: LocationController }) {
  const {
    address, addressDialogVisible, detectedAddressInput, setDetectedAddressInput,
    closeAddressDialog, completeAddressDialog,
  } = feature;
  return (
    <Modal
      visible={addressDialogVisible}
      transparent
      animationType="none"
      onRequestClose={() => closeAddressDialog(undefined)}
      onDismiss={completeAddressDialog}
    >
      <KeyboardAvoidingView
        style={styles.addressOverlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.addressWindow}
          contentContainerStyle={styles.addressWindowContent}
          keyboardShouldPersistTaps="handled"
        >

          <Text style={styles.title}>
            {address.trim() ? "Adres vervangen?" : "Adres invullen"}
          </Text>

          <Text>Ingevuld: {address.trim() || "Nog geen adres"}</Text>

          <Text style={styles.label}>Gevonden (aanpasbaar)</Text>

          <TextInput
            style={styles.input}
            value={detectedAddressInput}
            onChangeText={setDetectedAddressInput}
            accessibilityLabel="Gevonden adres aanpassen"
            placeholder="Straat en huisnummer"
            maxLength={250}
            autoFocus
          />

          <Text>
            Controleer het gevonden adres en pas het indien nodig aan.
          </Text>

          <Button
            title="Dit adres gebruiken"
            color="#126B65"
            disabled={!detectedAddressInput.trim()}
            onPress={() =>
              closeAddressDialog(detectedAddressInput.trim())
            }
          />

          <Button
            title="Annuleren"
            color="#126B65"
            onPress={() => closeAddressDialog(undefined)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Saved location details, including the time and estimated accuracy
export function LocationDetails({ location }: { location?: PlaceLocation }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>Opgeslagen locatie</Text>

      {location ? (
        <>
          <Text style={styles.description}>
            Breedtegraad: {location.latitude.toFixed(6)}
          </Text>

          <Text style={styles.description}>
            Lengtegraad: {location.longitude.toFixed(6)}
          </Text>

          <Text style={styles.description}>
            {location.accuracy === null
              ? "Nauwkeurigheid onbekend."
              : `Geschatte nauwkeurigheid: ${Math.round(
                location.accuracy
              )} meter.`}
          </Text>

          <Text style={styles.description}>
            Vastgelegd op:{" "}
            {new Date(location.capturedAt).toLocaleString("nl-NL")}
          </Text>
        </>
      ) : (
        <Text style={styles.description}>
          Geen locatie toegevoegd.
        </Text>
      )}
    </View>
  );
}

// Styles for the location form, address dialog and details card
const styles = StyleSheet.create({
  form: { gap: 16 },
  title: { fontSize: 26, fontWeight: "bold", color: "#183B4E" },
  label: { fontSize: 16, fontWeight: "bold", color: "#183B4E" },
  description: { fontSize: 16, lineHeight: 24, color: "#485F69" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 20, gap: 10 },
  input: {
    backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#CDD9D6",
    borderRadius: 14, padding: 15, minHeight: 52, fontSize: 16, color: "#183B4E",
  },
  addressOverlay: {
    flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  addressWindow: {
    maxHeight: "85%", width: "100%", maxWidth: 420, alignSelf: "center",
    backgroundColor: "#FFFFFF", borderRadius: 18,
  },
  addressWindowContent: { padding: 20, gap: 16 },
});
