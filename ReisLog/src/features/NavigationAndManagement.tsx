// Imports
import type { ReactNode } from "react";
import { router, usePathname } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
    <View style={styles.screen}>
      <View style={styles.content}>{children}</View>
      <BottomNavigation />
    </View>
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
