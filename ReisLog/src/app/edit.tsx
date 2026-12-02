import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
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
  Image,
} from "react-native";
import {
  placeTypes,
  visitOptions,
  type Place,
  type PlacePhoto,
  type PlaceType,
  type VisitStatus,
  type PlaceLocation,
} from "../lib/model";

import { usePlaces } from "../lib/store";

import {
  getPhotoUri,
  removePhotoFile,
  savePhotoFile,
} from "../lib/photos";

import { checkAddressLocation } from "../lib/location";

export default function EditScreen() {
    const { id } = useLocalSearchParams<{ id?: string }>();
const { places, savePlace } = usePlaces();

const original = places.find((place) => place.id === id);
const saving = useRef(false);

const [name, setName] = useState(original?.name ?? "");
const [country, setCountry] = useState(original?.country ?? "");
const [city, setCity] = useState(original?.city ?? "");
const [address, setAddress] = useState(original?.address ?? "");

const [location, setLocation] = useState<PlaceLocation | undefined>(
  original?.location
);

const [locating, setLocating] = useState(false);
const locationBusy = useRef(false);

const [kind, setKind] = useState<PlaceType>(
  original?.kind ?? "Bezienswaardigheid"
);

const [status, setStatus] = useState<VisitStatus>(
  original?.status ?? "planned"
);

const [note, setNote] = useState(original?.note ?? "");

const [savedPhotos, setSavedPhotos] = useState<PlacePhoto[]>(
  original?.photos ?? []
);

const [selectedPhotos, setSelectedPhotos] = useState<
  ImagePicker.ImagePickerAsset[]
>([]);

const [pickingPhotos, setPickingPhotos] = useState(false);
const [isSaving, setIsSaving] = useState(false);
const pickerBusy = useRef(false);

function confirmRemovePhoto(onConfirm: () => void) {
  if (saving.current || pickerBusy.current) return;

  Alert.alert(
    "Foto weghalen?",
    "Wil je deze foto weghalen? Bewaar de wijziging daarna met Plek opslaan.",
    [
      {
        text: "Annuleren",
        style: "cancel",
      },
      {
        text: "Weghalen",
        style: "destructive",
        onPress: () => {
          if (saving.current || pickerBusy.current) return;

          onConfirm();
        },
      },
    ]
  );
}

async function pickPhotos() {
  if (pickerBusy.current || saving.current) return;

  pickerBusy.current = true;
  setPickingPhotos(true);

  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 0.8,
    });

    if (result.canceled) return;

    setSelectedPhotos((current) => [
      ...current,
      ...result.assets,
    ]);
  } catch {
    Alert.alert(
      "Foto's kiezen mislukt",
      "De fotobibliotheek kon niet worden geopend. Probeer opnieuw."
    );
  } finally {
    pickerBusy.current = false;
    setPickingPhotos(false);
  }
}

async function takePhoto() {
  if (pickerBusy.current || saving.current) return;

  pickerBusy.current = true;
  setPickingPhotos(true);

  try {
    const permission =
      await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Geen toegang tot de camera",
        permission.canAskAgain
          ? "Geef toestemming om een foto te maken."
          : "Geef Expo Go toegang tot de camera via de instellingen van je telefoon."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });

    if (result.canceled) return;

    setSelectedPhotos((current) => [
      ...current,
      ...result.assets,
    ]);
  } catch {
    Alert.alert(
      "Foto maken mislukt",
      "De camera kon niet worden gebruikt. Probeer opnieuw."
    );
  } finally {
    pickerBusy.current = false;
    setPickingPhotos(false);
  }
}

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
      `${message}\n\nIngevoerd: ${
        enteredLocation || "Geen adres ingevuld"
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

const accepted = await confirmLocationAddress(
  candidate,
  address,
  city,
  country
);

if (accepted) {
  setLocation(candidate);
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
  const newPhotos: PlacePhoto[] = [];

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
    for (const selectedPhoto of selectedPhotos) {
      const photo = await savePhotoFile(selectedPhoto.uri);
      newPhotos.push(photo);
    }

    savePlace({
      ...place,
      photos: [...savedPhotos, ...newPhotos],
    });
  } catch {
    for (const photo of newPhotos) {
      try {
        removePhotoFile(photo);
      } catch (error) {
        console.warn("Tijdelijk fotobestand opruimen mislukt.", error);
      }
    }

    saving.current = false;
    setIsSaving(false);

    Alert.alert(
      "Opslaan mislukt",
      "De plek kon niet worden opgeslagen. Je invoer blijft staan. Probeer opnieuw."
    );
    return;
  }

  const removedPhotos = (original?.photos ?? []).filter(
  (photo) => !savedPhotos.some((item) => item.id === photo.id)
);

for (const photo of removedPhotos) {
  try {
    removePhotoFile(photo);
  } catch (error) {
    console.warn("Fotobestand opruimen mislukt.", error);
  }
}

  router.dismissTo("/");
}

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

<Text style={styles.label}>Locatie</Text>

<Button
  title={
    locating
      ? "Locatie ophalen..."
      : "Huidige locatie bewaren"
  }
  color="#126B65"
  disabled={locating || isSaving || pickingPhotos}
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
      Het ingevulde adres blijft staan. Bij ophalen en opslaan
vergelijken we het adres met de locatie. Deze controle
is een schatting.
    </Text>
  </View>
) : (
  <Text>Nog geen locatie toegevoegd.</Text>
)}

{location && (
  <Button
    title="Locatie verwijderen"
    color="#9F3E37"
    disabled={locating || isSaving || pickingPhotos}
    onPress={confirmRemoveLocation}
  />
)}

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

<Text style={styles.label}>Foto's</Text>

{savedPhotos.length > 0 && (
  <View style={styles.photoList}>
    {savedPhotos.map((photo, index) => (
      <View key={photo.id} style={styles.photoItem}>
        <Image
          source={{ uri: getPhotoUri(photo) }}
          style={styles.photoPreview}
          accessibilityLabel={`Opgeslagen foto ${index + 1}`}
        />

        <Button
          title="Weghalen"
          color="#9F3E37"
          disabled={isSaving || pickingPhotos}
          onPress={() =>
            confirmRemovePhoto(() => {
              setSavedPhotos((current) =>
                current.filter((item) => item.id !== photo.id)
              );
            })
          }
        />
      </View>
    ))}
  </View>
)}

<Button
  title={pickingPhotos ? "Even wachten..." : "Foto's kiezen"}
  color="#126B65"
  disabled={pickingPhotos || isSaving}
  onPress={pickPhotos}
/>

<Button
  title="Foto maken"
  color="#126B65"
  disabled={pickingPhotos || isSaving}
  onPress={takePhoto}
/>

{selectedPhotos.length === 0 && savedPhotos.length === 0 && (
  <Text>Nog geen foto's gekozen.</Text>
)}

{selectedPhotos.length > 0 && (
  <View style={styles.photoList}>
    {selectedPhotos.map((photo, index) => (
      <View
        key={`${photo.uri}-${index}`}
        style={styles.photoItem}
      >
        <Image
          source={{ uri: photo.uri }}
          style={styles.photoPreview}
          accessibilityLabel={`Gekozen foto ${index + 1}`}
        />

        <Button
          title="Weghalen"
          color="#9F3E37"
          disabled={isSaving || pickingPhotos}
          onPress={() =>
            confirmRemovePhoto(() => {
              setSelectedPhotos((current) =>
                current.filter((item) => item !== photo)
              );
            })
          }
        />
      </View>
    ))}
  </View>
)}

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
    </KeyboardAvoidingView>
  );
}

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
photoList: {
  flexDirection: "row",
  flexWrap: "wrap",
  gap: 12,
},
photoPreview: {
  width: 120,
  height: 120,
  borderRadius: 12,
  resizeMode: "cover",
},

photoItem: {
  width: 120,
  gap: 6,
},

});