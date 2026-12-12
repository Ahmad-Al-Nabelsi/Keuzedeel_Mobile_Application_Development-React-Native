// Imports
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { router, usePathname } from "expo-router";
import { Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { usePlaces } from "../lib/store";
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
type ManagementActions = { openPlaceMenu: (id: string) => void };
const ManagementContext = createContext<ManagementActions | null>(null);

export function useManagement() {
  const context = useContext(ManagementContext);
  if (!context) throw new Error("ManagementProvider ontbreekt.");
  return context;
}

function ManagementProvider({ children }: { children: ReactNode }) {
  const { places, removePlace } = usePlaces();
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
    <ManagementContext.Provider value={{ openPlaceMenu }}>
      {children}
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
