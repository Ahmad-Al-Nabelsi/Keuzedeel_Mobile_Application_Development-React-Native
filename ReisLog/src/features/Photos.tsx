// Imports
import * as ImagePicker from "expo-image-picker";
import { Directory, File, Paths } from "expo-file-system";
import { useState, type RefObject } from "react";
import { Alert, Button, Image, StyleSheet, Text, View } from "react-native";
import type { PlacePhoto } from "../lib/model";
// Types shared by the photo feature and the edit screen
type PhotoOptions = {
  pickerBusy: RefObject<boolean>;
  saving: RefObject<boolean>;
  locationBusy: RefObject<boolean>;
  isSaving: boolean;
  locating: boolean;
};
export type PreparedPhotos = {
  photos: PlacePhoto[];
  rollback: () => void;
  cleanupRemoved: () => void;
};
// Local photo storage: keep the existing folder and file names
function getPhotoDirectory() {
  return new Directory(Paths.document, "reislog-photos");
}
export async function savePhotoFile(uri: string): Promise<PlacePhoto> {
  const directory = getPhotoDirectory();
  directory.create({ idempotent: true, intermediates: true });
  const source = new File(uri);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const fileName = `${id}${source.extension || ".jpg"}`;
  const destination = new File(directory, fileName);
  await source.copy(destination);
  return { id, fileName };
}
export function getPhotoUri(photo: PlacePhoto): string {
  return new File(getPhotoDirectory(), photo.fileName).uri;
}
export function removePhotoFile(photo: PlacePhoto): void {
  const file = new File(getPhotoDirectory(), photo.fileName);
  if (file.exists)
    file.delete();
}
// Cleanup failures must not undo a successful database update
function cleanupPhotoFiles(photos: PlacePhoto[]) {
  for (const photo of photos) {
    try {
      removePhotoFile(photo);
    }
    catch (error) {
      console.warn("Fotobestand opruimen mislukt.", error);
    }
  }
}
// Photo state and actions: call this hook at the top level of EditScreen
export function usePlacePhotos(initialPhotos: PlacePhoto[], {
  saving: savingRef,
  locationBusy: locationBusyRef,
  pickerBusy: pickerBusyRef,
  isSaving,
  locating,
}: PhotoOptions) {
  const [savedPhotos, setSavedPhotos] = useState(initialPhotos);
  const [selectedPhotos, setSelectedPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [pickingPhotos, setPickingPhotos] = useState(false);

  function isBusy() {
    return (savingRef.current ||
      locationBusyRef.current ||
      pickerBusyRef.current);
  }
  // Select photos from the phone's library
  async function pickPhotos() {
    if (isBusy())
      return;
    pickerBusyRef.current = true;
    setPickingPhotos(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.8,
      });
      if (result.canceled)
        return;
      setSelectedPhotos((current) => [...current, ...result.assets]);
    }
    catch {
      Alert.alert("Foto's kiezen mislukt", "De fotobibliotheek kon niet worden geopend. Probeer opnieuw.");
    }
    finally {
      pickerBusyRef.current = false;
      setPickingPhotos(false);
    }
  }
  // Request camera permission before taking a photo
  async function takePhoto() {
    if (isBusy())
      return;
    pickerBusyRef.current = true;
    setPickingPhotos(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Geen toegang tot de camera", permission.canAskAgain
          ? "Geef toestemming om een foto te maken."
          : "Geef Expo Go toegang tot de camera via de instellingen van je telefoon.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled)
        return;
      setSelectedPhotos((current) => [...current, ...result.assets]);
    }
    catch {
      Alert.alert("Foto maken mislukt", "De camera kon niet worden gebruikt. Probeer opnieuw.");
    }
    finally {
      pickerBusyRef.current = false;
      setPickingPhotos(false);
    }
  }
  // Removing a preview changes the draft; saving the place makes it permanent
  function confirmRemovePhoto(onConfirm: () => void) {
    if (isBusy())
      return;
    Alert.alert("Foto weghalen?", "Wil je deze foto weghalen? Bewaar de wijziging daarna met Plek opslaan.", [
      { text: "Annuleren", style: "cancel" },
      {
        text: "Weghalen",
        style: "destructive",
        onPress: () => {
          if (!isBusy())
            onConfirm();
        },
      },
    ]);
  }
  function removeSavedPhoto(photo: PlacePhoto) {
    confirmRemovePhoto(() => {
      setSavedPhotos((current) => current.filter((item) => item.id !== photo.id));
    });
  }
  function removeSelectedPhoto(photo: ImagePicker.ImagePickerAsset) {
    confirmRemovePhoto(() => {
      setSelectedPhotos((current) => current.filter((item) => item !== photo));
    });
  }
  // Prepare files before the screen writes the place to SQLite
  async function prepareSave(): Promise<PreparedPhotos> {
    const newPhotos: PlacePhoto[] = [];
    try {
      for (const selectedPhoto of selectedPhotos) {
        newPhotos.push(await savePhotoFile(selectedPhoto.uri));
      }
    }
    catch (error) {
      cleanupPhotoFiles(newPhotos);
      throw error;
    }
    const removedPhotos = initialPhotos.filter((photo) => !savedPhotos.some((item) => item.id === photo.id));
    return {
      photos: [...savedPhotos, ...newPhotos],
      // Remove new copies only when saving the place fails
      rollback: () => cleanupPhotoFiles(newPhotos),
      // Remove old files only after saving the place succeeds
      cleanupRemoved: () => cleanupPhotoFiles(removedPhotos),
    };
  }
  return {
    savedPhotos,
    selectedPhotos,
    pickingPhotos,
    disabled: pickingPhotos || isSaving || locating,
    pickPhotos,
    takePhoto,
    removeSavedPhoto,
    removeSelectedPhoto,
    prepareSave,
  };
}
type PhotoController = ReturnType<typeof usePlacePhotos>;
// Photo controls and previews used by the edit screen
export function PhotoForm({ photos }: { photos: PhotoController }) {
  return (
    <View style={styles.form}>
      <Text style={styles.label}>{"Foto's"}</Text>

      {photos.savedPhotos.length > 0 && (
        <View style={styles.photoList}>
          {photos.savedPhotos.map((photo, index) => (
            <View key={photo.id} style={styles.photoItem}>
              <Image
                source={{ uri: getPhotoUri(photo) }}
                style={styles.photoPreview}
                accessibilityLabel={`Opgeslagen foto ${index + 1}`}
              />
              <Button
                title="Weghalen"
                color="#9F3E37"
                disabled={photos.disabled}
                onPress={() => photos.removeSavedPhoto(photo)}
              />
            </View>
          ))}
        </View>
      )}

      <Button
        title={photos.pickingPhotos ? "Even wachten..." : "Foto's kiezen"}
        color="#126B65"
        disabled={photos.disabled}
        onPress={photos.pickPhotos}
      />
      <Button
        title="Foto maken"
        color="#126B65"
        disabled={photos.disabled}
        onPress={photos.takePhoto}
      />

      {photos.savedPhotos.length === 0 && photos.selectedPhotos.length === 0 && (
        <Text>{"Nog geen foto's gekozen."}</Text>
      )}

      {photos.selectedPhotos.length > 0 && (
        <View style={styles.photoList}>
          {photos.selectedPhotos.map((photo, index) => (
            <View key={`${photo.uri}-${index}`} style={styles.photoItem}>
              <Image
                source={{ uri: photo.uri }}
                style={styles.photoPreview}
                accessibilityLabel={`Gekozen foto ${index + 1}`}
              />
              <Button
                title="Weghalen"
                color="#9F3E37"
                disabled={photos.disabled}
                onPress={() => photos.removeSelectedPhoto(photo)}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
// Saved photo gallery used by the details screen
export function PhotoGallery({ photos = [], placeName }: {
  photos?: PlacePhoto[];
  placeName: string;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{"Foto's"}</Text>
      {photos.length === 0 ? (
        <Text style={styles.description}>{"Geen foto's toegevoegd."}</Text>
      ) : (
        <View style={styles.photoGallery}>
          {photos.map((photo, index) => (
            <Image
              key={photo.id}
              source={{ uri: getPhotoUri(photo) }}
              style={styles.photo}
              accessibilityLabel={`Foto ${index + 1} van ${placeName}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}
// Styles for the photo form and gallery
const styles = StyleSheet.create({
  form: { gap: 16 },
  label: { fontSize: 16, fontWeight: "bold", color: "#183B4E" },
  description: { fontSize: 16, lineHeight: 24, color: "#485F69" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 20, gap: 10 },
  photoList: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  photoItem: { width: 120, gap: 6 },
  photoPreview: { width: 120, height: 120, borderRadius: 12, resizeMode: "cover" },
  photoGallery: { gap: 12 },
  photo: { width: "100%", height: 220, borderRadius: 12, resizeMode: "cover" },
});
