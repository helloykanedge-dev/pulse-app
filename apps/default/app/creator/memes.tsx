import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Alert,
  Platform,
  SafeAreaView,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";

const MAX_MEMES = 10;

export default function CreatorMemesScreen() {
  const router = useRouter();
  const [newMeme, setNewMeme] = useState("");

  const memes = useQuery(api.memes.getMyMemes);
  const addMemeMut = useMutation(api.memes.addMeme);
  const deleteMemeMut = useMutation(api.memes.deleteMeme);

  const handleAdd = async () => {
    const trimmed = newMeme.trim();
    if (!trimmed) return;
    if (trimmed.length > 40) {
      if (Platform.OS !== "web") Alert.alert("Too long", "Max 40 characters.");
      return;
    }
    if ((memes?.length ?? 0) >= MAX_MEMES) {
      if (Platform.OS !== "web") Alert.alert("Limit reached", `Max ${MAX_MEMES} custom memes.`);
      return;
    }
    try {
      await addMemeMut({ word: trimmed.toUpperCase() });
      setNewMeme("");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to add meme";
      if (Platform.OS !== "web") Alert.alert("Error", msg);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await deleteMemeMut({ memeId: id as any });
    } catch {
      // ignore
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Custom Memes</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.description}>
          Add up to {MAX_MEMES} custom text memes for your subscribers. These appear in the Creator Pack tab during your streams.
        </Text>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={newMeme}
            onChangeText={setNewMeme}
            placeholder='e.g. "Omo Pulse!"'
            placeholderTextColor="#666"
            maxLength={40}
          />
          <TouchableOpacity
            style={[styles.addBtn, !newMeme.trim() && styles.addBtnDisabled]}
            onPress={handleAdd}
            disabled={!newMeme.trim()}
          >
            <Ionicons name="add" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        <Text style={styles.countLabel}>
          {memes?.length ?? 0}/{MAX_MEMES} memes
        </Text>

        {memes === undefined ? (
          <Text style={styles.loadingText}>Loading...</Text>
        ) : memes.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="chatbubble-ellipses-outline" size={48} color="#333" />
            <Text style={styles.emptyTitle}>No custom memes yet</Text>
            <Text style={styles.emptyDesc}>
              Add memes your subscribers can use in chat
            </Text>
          </View>
        ) : (
          <FlatList
            data={memes}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => (
              <View style={styles.memeRow}>
                <Text style={styles.memeText}>"{item.text}"</Text>
                <TouchableOpacity
                  onPress={() => handleRemove(item._id)}
                  style={styles.removeBtn}
                >
                  <Ionicons name="close-circle" size={22} color="#E10600" />
                </TouchableOpacity>
              </View>
            )}
            contentContainerStyle={{ paddingBottom: 20 }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0e0e10" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1e",
  },
  backBtn: { width: 40, alignItems: "flex-start" },
  headerTitle: { color: "#fff", fontSize: 17, fontWeight: "700" },
  content: { flex: 1, padding: 20 },
  description: { color: "#888", fontSize: 13, lineHeight: 20, marginBottom: 20 },
  inputRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  input: {
    flex: 1,
    backgroundColor: "#1a1a1e",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: "#fff",
    fontSize: 15,
    borderWidth: 1,
    borderColor: "#222",
  },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#E10600",
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnDisabled: { opacity: 0.4 },
  countLabel: { color: "#666", fontSize: 12, marginBottom: 16 },
  loadingText: { color: "#666", fontSize: 14, textAlign: "center", marginTop: 40 },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 8 },
  emptyTitle: { color: "#aaa", fontSize: 16, fontWeight: "600" },
  emptyDesc: { color: "#555", fontSize: 13 },
  memeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1a1a1e",
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#222",
  },
  memeText: { color: "#FFB703", fontSize: 15, fontWeight: "600", flex: 1 },
  removeBtn: { padding: 4 },
});
