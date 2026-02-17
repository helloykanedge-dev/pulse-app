import React, { useState } from "react";
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, Image } from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
// import { Colors } from "@/lib/theme";
// import StreamCard from "@/components/StreamCard";

interface SearchResult {
  _id: string;
  title?: string;
  name?: string;
  image?: string;
  creator?: {
    name?: string;
    image?: string;
  } | null;
  username?: string | null;
  status?: string;
}

export default function SearchScreen() {
  const [query, setQuery] = useState("");
  const router = useRouter();
  
  // We'll use a simple client-side filter for now as Convex search requires index setup which I can't do easily without schema changes and re-indexing
  // But I can use the existing list queries and filter
  const allStreams = useQuery(api.streams.listLive) || [];
  const allCreators = useQuery(api.users.listCreators) || []; // Using featured as a base for now

  const filteredStreams = query && allStreams ? allStreams.filter(s => (s.title || "").toLowerCase().includes(query.toLowerCase()) || (s.creator?.name || "").toLowerCase().includes(query.toLowerCase())) : [];
  const filteredCreators = query && allCreators ? allCreators.filter(c => (c.name || "").toLowerCase().includes(query.toLowerCase())) : [];

  const results: SearchResult[] = query.length > 0 ? [...filteredCreators, ...filteredStreams] : [];

  const renderStreamItem = ({ item }: { item: SearchResult }) => {
    const isStream = !!item.title;
    const imageUri = isStream ? (item.creator?.image || "https://via.placeholder.com/100") : (item.image || "https://via.placeholder.com/100");
    const title = isStream ? item.title : item.name;
    const subtitle = isStream ? (item.creator?.name || "Unknown Creator") : (item.username || "Creator");

    return (
      <TouchableOpacity 
        style={styles.resultItem}
        onPress={() => {
          if (isStream) {
            router.push(`/stream/${item._id}`);
          } else {
            router.push(`/user/${item._id}`);
          }
        }}
      >
        <Image 
          source={{ uri: imageUri }} 
          style={styles.resultImage} 
        />
        <View style={styles.resultInfo}>
          <Text style={styles.resultTitle}>{title}</Text>
          <Text style={styles.resultSubtitle}>{subtitle}</Text>
          {isStream && item.status === "live" && (
            <View style={styles.liveTag}>
              <Text style={styles.liveTagText}>LIVE</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search creators, streams..."
            placeholderTextColor="#666"
            value={query}
            onChangeText={setQuery}
            autoFocus
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery("")}>
              <Ionicons name="close-circle" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={results}
        renderItem={renderStreamItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {query.length > 0 ? (
              <Text style={styles.emptyText}>No results found for "{query}"</Text>
            ) : (
              <>
                <Ionicons name="search-outline" size={48} color="#333" />
                <Text style={styles.emptyText}>Search for creators or streams</Text>
              </>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#222",
  },
  backButton: {
    marginRight: 16,
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1a1a1a",
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: "#fff",
    fontSize: 16,
  },
  listContent: {
    padding: 16,
  },
  resultItem: {
    flexDirection: "row",
    marginBottom: 16,
    backgroundColor: "#111",
    borderRadius: 8,
    overflow: "hidden",
  },
  resultImage: {
    width: 100,
    height: 56,
    backgroundColor: "#333",
  },
  resultInfo: {
    flex: 1,
    padding: 8,
    justifyContent: "center",
  },
  resultTitle: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 4,
  },
  resultSubtitle: {
    color: "#aaa",
    fontSize: 12,
  },
  liveTag: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#E10600",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  liveTagText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
  },
  emptyText: {
    color: "#666",
    marginTop: 16,
    fontSize: 16,
  },
});
