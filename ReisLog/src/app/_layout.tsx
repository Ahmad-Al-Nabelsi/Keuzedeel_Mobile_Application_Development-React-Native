import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { PlacesProvider } from "../lib/store";
// The feature owns the bottom navigation and its layout
import { AppNavigation } from "../features/NavigationAndManagement";

export default function RootLayout() {
  return (
    <PlacesProvider>
      <StatusBar style="dark" />

      <AppNavigation>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: "#F6F4EF" },
            headerTintColor: "#183B4E",
            headerBackTitle: "Terug",
            contentStyle: { backgroundColor: "#F6F4EF" },
          }}
        >
          <Stack.Screen name="index" options={{ title: "ReisLog" }} />
          {/* Register the route; the feature file contains the screen */}
          <Stack.Screen name="favorites" options={{ title: "Favorieten" }} />
          {/* Search UI and behavior are defined in the feature file */}
          <Stack.Screen name="search" options={{ title: "Zoeken" }} />
          <Stack.Screen name="edit" options={{ title: "Nieuwe plek" }} />
          <Stack.Screen name="country" options={{ title: "Steden" }} />
          <Stack.Screen name="places" options={{ title: "Plekken" }} />
          <Stack.Screen name="place" options={{ title: "Reisplek" }} />
        </Stack>
      </AppNavigation>
    </PlacesProvider>
  );
}