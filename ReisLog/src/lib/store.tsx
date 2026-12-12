import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ActivityIndicator, Button, StyleSheet, Text, View } from "react-native";
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { normalizeName, type Place } from "./model";

type PlaceContextValue = {
  places: Place[];
  savePlace: (place: Place) => void;
  removePlace: (id: string) => void;
  renameCity: (country: string, city: string, newName: string) => void;
  removeCity: (country: string, city: string) => void;
  renameCountry: (country: string, newName: string) => void;
  removeCountry: (country: string) => void;
};

const PlacesContext = createContext<PlaceContextValue | null>(null);

export function PlacesProvider({ children }: { children: ReactNode }) {
  const database = useRef<SQLiteDatabase | null>(null);
  const currentPlaces = useRef<Place[]>([]);

  const [places, setPlaces] = useState<Place[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);

  async function loadPlaces() {
    try {
      const db = database.current ?? openDatabaseSync("reislog.db");
      database.current = db;

      db.execSync(
        "CREATE TABLE IF NOT EXISTS places (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL)"
      );

      const rows = await db.getAllAsync<{ data: string }>(
        "SELECT data FROM places ORDER BY rowid DESC"
      );

      const savedPlaces = rows.map((row) => JSON.parse(row.data) as Place);

      currentPlaces.current = savedPlaces;
      setPlaces(savedPlaces);
      setReady(true);
    } catch {
      setError(true);
    }
  }

  useEffect(() => {
    void loadPlaces();
  }, []);

  function savePlace(place: Place) {
    const db = database.current;

    if (!db) throw new Error("Opslag is niet beschikbaar.");

    db.runSync(
      "INSERT INTO places (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data",
      place.id,
      JSON.stringify(place)
    );

    const exists = currentPlaces.current.some((item) => item.id === place.id);

    const nextPlaces = exists
      ? currentPlaces.current.map((item) =>
          item.id === place.id ? place : item
        )
      : [place, ...currentPlaces.current];

    currentPlaces.current = nextPlaces;
    setPlaces(nextPlaces);
  }

  function removePlace(id: string) {
    const db = database.current;

    if (!db) throw new Error("Opslag is niet beschikbaar.");

    db.runSync("DELETE FROM places WHERE id = ?", id);

    const nextPlaces = currentPlaces.current.filter((item) => item.id !== id);

    currentPlaces.current = nextPlaces;
    setPlaces(nextPlaces);
  }

  // Save a city change as one transaction before updating the screen
  function renameCity(country: string, city: string, newName: string) {
    const name = newName.trim().replace(/\s+/g, " ");
    if (!name) throw new Error("Vul een stadsnaam in.");
    const db = database.current;
    if (!db) throw new Error("Opslag is niet beschikbaar.");
    const sameCountry = (place: Place) => normalizeName(place.country) === normalizeName(country);
    const belongsToCity = (place: Place) => sameCountry(place) && normalizeName(place.city) === normalizeName(city);
    if (!currentPlaces.current.some(belongsToCity)) throw new Error("Deze stad bestaat niet meer.");
    const duplicate = currentPlaces.current.some(place => sameCountry(place) &&
      normalizeName(place.city) === normalizeName(name) && !belongsToCity(place));
    if (duplicate) throw new Error("Deze stadsnaam bestaat al in dit land. Kies een andere naam.");
    const changed = currentPlaces.current.filter(belongsToCity).map(place => ({ ...place, city: name }));
    db.withTransactionSync(() => {
      for (const place of changed) {
        db.runSync("UPDATE places SET data = ? WHERE id = ?", JSON.stringify(place), place.id);
      }
    });
    const next = currentPlaces.current.map(place => belongsToCity(place) ? { ...place, city: name } : place);
    currentPlaces.current = next;
    setPlaces(next);
  }

  // Delete only the selected city within the selected country
  function removeCity(country: string, city: string) {
    const db = database.current;
    if (!db) throw new Error("Opslag is niet beschikbaar.");
    const removed = currentPlaces.current.filter(place =>
      normalizeName(place.country) === normalizeName(country) && normalizeName(place.city) === normalizeName(city));
    if (!removed.length) throw new Error("Deze stad bestaat niet meer.");
    db.withTransactionSync(() => {
      for (const place of removed) db.runSync("DELETE FROM places WHERE id = ?", place.id);
    });
    const removedIds = new Set(removed.map(place => place.id));
    const next = currentPlaces.current.filter(place => !removedIds.has(place.id));
    currentPlaces.current = next;
    setPlaces(next);
  }

  // Rename every place in a country while preserving cities and other data
  function renameCountry(country: string, newName: string) {
    const name = newName.trim().replace(/\s+/g, " ");
    if (!name) throw new Error("Vul een landsnaam in.");
    const db = database.current;
    if (!db) throw new Error("Opslag is niet beschikbaar.");
    const belongsToCountry = (place: Place) => normalizeName(place.country) === normalizeName(country);
    if (!currentPlaces.current.some(belongsToCountry)) throw new Error("Dit land bestaat niet meer.");
    const duplicate = currentPlaces.current.some(place =>
      normalizeName(place.country) === normalizeName(name) && !belongsToCountry(place));
    if (duplicate) throw new Error("Deze landsnaam bestaat al. Kies een andere naam.");
    const changed = currentPlaces.current.filter(belongsToCountry).map(place => ({ ...place, country: name }));
    db.withTransactionSync(() => {
      for (const place of changed) {
        db.runSync("UPDATE places SET data = ? WHERE id = ?", JSON.stringify(place), place.id);
      }
    });
    const next = currentPlaces.current.map(place => belongsToCountry(place) ? { ...place, country: name } : place);
    currentPlaces.current = next;
    setPlaces(next);
  }

  // Remove a country and its places together, or roll back the whole action
  function removeCountry(country: string) {
    const db = database.current;
    if (!db) throw new Error("Opslag is niet beschikbaar.");
    const removed = currentPlaces.current.filter(place => normalizeName(place.country) === normalizeName(country));
    if (!removed.length) throw new Error("Dit land bestaat niet meer.");
    db.withTransactionSync(() => {
      for (const place of removed) db.runSync("DELETE FROM places WHERE id = ?", place.id);
    });
    const removedIds = new Set(removed.map(place => place.id));
    const next = currentPlaces.current.filter(place => !removedIds.has(place.id));
    currentPlaces.current = next;
    setPlaces(next);
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Opslag niet beschikbaar</Text>

        <Text style={styles.message}>
          De gegevens konden niet worden geladen.
        </Text>

        <Button
          title="Opnieuw proberen"
          color="#126B65"
          onPress={() => {
            setError(false);
            void loadPlaces();
          }}
        />
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#126B65" />
      </View>
    );
  }

  return (
    <PlacesContext.Provider value={{ places, savePlace, removePlace, renameCity, removeCity, renameCountry, removeCountry }}>
      {children}
    </PlacesContext.Provider>
  );
}

export function usePlaces() {
  const context = useContext(PlacesContext);

  if (!context) throw new Error("PlacesProvider ontbreekt.");

  return context;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    padding: 24,
    gap: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F6F4EF",
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#183B4E",
  },
  message: {
    fontSize: 16,
    color: "#485F69",
    textAlign: "center",
  },
});