// Imports
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { router, usePathname } from "expo-router";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { usePlaces } from "../lib/store";
import { normalizeName } from "../lib/model";
import { SafeAreaView } from "react-native-safe-area-context";

// Main destinations use the existing Expo Router routes
const navigationItems = [
  { href: "/", label: "Overzicht" },
  { href: "/favorites", label: "Favorieten" },
  { href: "/search", label: "Zoeken" },
] as const;

// Keep the navigation below the screen instead of covering its content
export function AppNavigation({ children }: { children: ReactNode }) {
  return (
    <ManagementProvider>
      <View style={styles.screen}>
        <View style={styles.content}>{children}</View>
        <BottomNavigation />
      </View>
    </ManagementProvider>
  );
}

// Hide the bar while adding or editing a place
export function BottomNavigation() {
  const pathname = usePathname();

  if (pathname === "/edit") return null;

  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={styles.safeArea}>
      <View style={styles.navigation}>
        {navigationItems.map((item) => {
          const selected = pathname === item.href;

          return (
            <Pressable
              key={item.href}
              accessibilityRole="tab"
              accessibilityLabel={`Ga naar ${item.label}`}
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) router.navigate(item.href);
              }}
              style={({ pressed }) => [
                styles.item,
                selected && styles.selectedItem,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.label, selected && styles.selectedLabel]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

// Share place actions with the screens inside AppNavigation
type ManagementActions = {
  openPlaceMenu: (id: string) => void;
  openCityMenu: (country: string, city: string) => void;
};
const ManagementContext = createContext<ManagementActions | null>(null);

export function useManagement() {
  const context = useContext(ManagementContext);
  if (!context) throw new Error("ManagementProvider ontbreekt.");
  return context;
}

function ManagementProvider({ children }: { children: ReactNode }) {
  const { places, removePlace } = usePlaces();
  const { openCityMenu, cityDialog } = useCityManagement();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState("");
  const pendingActionRef = useRef<(() => void) | null>(null);
  const deletingRef = useRef(false);
  const selectedPlace = places.find((place) => place.id === selectedId);

  function openPlaceMenu(id: string) {
    if (!places.some((place) => place.id === id)) return;
    Keyboard.dismiss();
    pendingActionRef.current = null;
    setConfirmingDelete(false);
    setError("");
    setSelectedId(id);
  }

  // On iOS, wait until the modal has closed before opening another screen
  function finishClosing() {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    action?.();
  }

  function closeMenu(afterClose?: () => void) {
    pendingActionRef.current = afterClose ?? null;
    setSelectedId(null);
    if (Platform.OS !== "ios") finishClosing();
  }

  function openScreen(pathname: "/place" | "/edit") {
    if (!selectedPlace) return;
    const id = selectedPlace.id;
    closeMenu(() => router.push({ pathname, params: { id } }));
  }

  // Use the existing database action only after explicit confirmation
  function confirmDelete() {
    if (!selectedPlace || !confirmingDelete || deletingRef.current) return;
    deletingRef.current = true;
    try {
      removePlace(selectedPlace.id);
      closeMenu();
    } catch {
      setError("De plek kon niet worden verwijderd. Probeer het opnieuw.");
    } finally {
      deletingRef.current = false;
    }
  }

  return (
    <ManagementContext.Provider value={{ openPlaceMenu, openCityMenu }}>
      {children}
      {cityDialog}
      <Modal
        visible={Boolean(selectedPlace)}
        transparent
        animationType="fade"
        onDismiss={finishClosing}
        onRequestClose={() => closeMenu()}
      >
        <SafeAreaView style={menuStyles.backdrop}>
          <View style={menuStyles.dialog} accessibilityViewIsModal>
            <ScrollView contentContainerStyle={menuStyles.content}>
              <Text accessibilityRole="header" style={menuStyles.title}>
                {confirmingDelete ? "Plek verwijderen?" : selectedPlace?.name}
              </Text>
              {confirmingDelete ? (
                <>
                  <Text style={menuStyles.description}>
                    Wil je “{selectedPlace?.name}” verwijderen? Dit kun je niet ongedaan maken.
                  </Text>
                  {Boolean(error) && <Text accessibilityRole="alert" style={menuStyles.error}>{error}</Text>}
                  <MenuButton title="Ja, verwijderen" destructive onPress={confirmDelete} />
                  <MenuButton title="Annuleren" onPress={() => closeMenu()} />
                </>
              ) : (
                <>
                  <MenuButton title="Details bekijken" onPress={() => openScreen("/place")} />
                  <MenuButton title="Bewerken" onPress={() => openScreen("/edit")} />
                  <MenuButton title="Verwijderen" destructive onPress={() => setConfirmingDelete(true)} />
                  <MenuButton title="Annuleren" onPress={() => closeMenu()} />
                </>
              )}
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </ManagementContext.Provider>
  );
}

// Keep city menu state, form validation and actions together
function useCityManagement() {
  const { places, renameCity, removeCity } = usePlaces();
  const [target, setTarget] = useState<{ country: string; city: string } | null>(null);
  const [mode, setMode] = useState<"menu" | "details" | "edit" | "delete">("menu");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const pendingActionRef = useRef<(() => void) | null>(null);
  const savingRef = useRef(false);
  const cityPlaces = target ? places.filter(place =>
    normalizeName(place.country) === normalizeName(target.country) &&
    normalizeName(place.city) === normalizeName(target.city)) : [];

  function openCityMenu(country: string, city: string) {
    Keyboard.dismiss();
    pendingActionRef.current = null;
    setMode("menu");
    setName(city);
    setError("");
    setTarget({ country, city });
  }

  function finishClosing() {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    action?.();
  }

  function closeMenu(afterClose?: () => void) {
    Keyboard.dismiss();
    pendingActionRef.current = afterClose ?? null;
    setTarget(null);
    if (Platform.OS !== "ios") finishClosing();
  }

  function changeMode(next: typeof mode) {
    setError("");
    setMode(next);
  }

  function openPlaces() {
    if (!target) return;
    const params = { ...target };
    closeMenu(() => router.push({ pathname: "/places", params }));
  }

  function saveChange() {
    if (!target || savingRef.current) return;
    savingRef.current = true;
    try {
      if (mode === "edit") renameCity(target.country, target.city, name);
      else if (mode === "delete") removeCity(target.country, target.city);
      else return;
      closeMenu();
    } catch (cause) {
      setError(cause instanceof Error && (cause.message.startsWith("Vul ") ||
        cause.message.startsWith("Deze stad")) ? cause.message :
        "De wijziging kon niet worden opgeslagen. Probeer het opnieuw.");
    } finally {
      savingRef.current = false;
    }
  }

  const titles = { menu: target?.city, details: "Stadsdetails", edit: "Stadsnaam wijzigen", delete: "Stad verwijderen?" };
  const cityDialog = (
    <Modal visible={Boolean(target)} transparent animationType="fade"
      onRequestClose={() => closeMenu()} onDismiss={finishClosing}>
      <SafeAreaView style={menuStyles.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={menuStyles.dialog}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={menuStyles.content}>
            <Text accessibilityRole="header" style={menuStyles.title}>{titles[mode]}</Text>
            {mode === "menu" && <>
              <Text style={menuStyles.description}>{target?.country}</Text>
              <MenuButton title="Details bekijken" onPress={() => changeMode("details")} />
              <MenuButton title="Bewerken" onPress={() => changeMode("edit")} />
              <MenuButton title="Verwijderen" destructive onPress={() => changeMode("delete")} />
            </>}
            {mode === "details" && <>
              <Text style={menuStyles.description}>{target?.city} · {target?.country}</Text>
              <Text style={menuStyles.description}>Opgeslagen plekken · {cityPlaces.length}</Text>
              <Text style={menuStyles.description}>Bezocht · {cityPlaces.filter(place => place.status === "visited").length}</Text>
              <Text style={menuStyles.description}>Favorieten · {cityPlaces.filter(place => place.favorite === true).length}</Text>
              <MenuButton title="Plekken bekijken" onPress={openPlaces} />
            </>}
            {mode === "edit" && <>
              <Text style={menuStyles.description}>De nieuwe stadsnaam geldt voor alle plekken in deze stad. Adressen en opgeslagen locaties blijven behouden.</Text>
              <Text style={menuStyles.description}>Stadsnaam</Text>
              <TextInput accessibilityLabel="Stadsnaam" value={name} onChangeText={setName}
                autoCapitalize="words" autoCorrect={false} returnKeyType="done"
                onSubmitEditing={saveChange} style={cityStyles.input} />
              <MenuButton title="Naam opslaan" onPress={saveChange} />
            </>}
            {mode === "delete" && <>
              <Text style={menuStyles.description}>Wil je “{target?.city}” in {target?.country} en alle {cityPlaces.length} bijbehorende plekken verwijderen? Dit kun je niet ongedaan maken.</Text>
              <MenuButton title="Ja, stad en plekken verwijderen" destructive onPress={saveChange} />
            </>}
            {Boolean(error) && <Text accessibilityRole="alert" style={menuStyles.error}>{error}</Text>}
            <MenuButton title="Annuleren" onPress={() => closeMenu()} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
  return { openCityMenu, cityDialog };
}

const cityStyles = StyleSheet.create({
  input: { borderWidth: 1, borderColor: "#CDD9D6", borderRadius: 12, padding: 14,
    fontSize: 16, minHeight: 48, color: "#183B4E", backgroundColor: "#FFFFFF" },
});

// Reuse accessible buttons for the menu and the delete confirmation
function MenuButton({ title, onPress, destructive = false }: {
  title: string; onPress: () => void; destructive?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [menuStyles.button, { opacity: pressed ? 0.7 : 1 }]}>
      <Text style={[menuStyles.buttonText, destructive && menuStyles.error]}>{title}</Text>
    </Pressable>
  );
}

const menuStyles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 440, maxHeight: "90%", backgroundColor: "#FFFFFF", borderRadius: 18, overflow: "hidden" },
  content: { padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: "bold", color: "#183B4E" },
  description: { fontSize: 16, lineHeight: 24, color: "#485F69" },
  button: { minHeight: 48, padding: 14, borderRadius: 12, backgroundColor: "#F6F4EF", justifyContent: "center" },
  buttonText: { fontSize: 16, fontWeight: "bold", color: "#126B65" },
  error: { fontSize: 16, color: "#B42318" },
});

// Allow room for the phone's bottom gesture area and system controls
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F4EF" },
  content: { flex: 1 },
  safeArea: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#CDD9D6",
  },
  navigation: { flexDirection: "row", gap: 8, padding: 8 },
  item: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingHorizontal: 8,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedItem: { backgroundColor: "#126B65" },
  label: { fontSize: 14, fontWeight: "bold", color: "#183B4E", textAlign: "center" },
  selectedLabel: { color: "#FFFFFF" },
});
