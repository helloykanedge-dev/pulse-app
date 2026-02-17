import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Switch,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import React, { useState, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Id } from "@/convex/_generated/dataModel";
import { Colors, Radius } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

export default function EditProfileScreen() {
  const user = useQuery(api.users.getCurrentUser);
  const updateProfile = useMutation(api.users.updateProfile);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const router = useRouter();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [localImageUri, setLocalImageUri] = useState<string | null>(null);

  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [twitter, setTwitter] = useState("");
  const [youtube, setYoutube] = useState("");
  const [website, setWebsite] = useState("");
  const [minBrandPrice, setMinBrandPrice] = useState("");
  const [acceptsBrandPlacements, setAcceptsBrandPlacements] = useState(true);

  const storageUrl = useQuery(
    api.files.getUrl,
    user?.image && !user.image.startsWith("http")
      ? { storageId: user.image as Id<"_storage"> }
      : "skip"
  );
  const displayImage = localImageUri || storageUrl || user?.image;

  const isCreator = user?.role === "creator" || user?.role === "admin";

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setUsername(user.username || "");
      setBio(user.bio || "");
      setInstagram(user.socialLinks?.instagram || "");
      setTiktok(user.socialLinks?.tiktok || "");
      setTwitter(user.socialLinks?.twitter || "");
      setYoutube(user.socialLinks?.youtube || "");
      setWebsite(user.socialLinks?.website || "");
      setMinBrandPrice(user.minBrandOffer ? String(Math.round(user.minBrandOffer / 100)) : "");
      setAcceptsBrandPlacements(user.acceptsBrandPlacements ?? true);
    }
  }, [user]);

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setLocalImageUri(asset.uri);
        setUploadingImage(true);

        try {
          const uploadUrl = await generateUploadUrl();
          const response = await fetch(asset.uri);
          const blob = await response.blob();

          const uploadResponse = await fetch(uploadUrl, {
            method: "POST",
            body: blob,
            headers: { "Content-Type": asset.mimeType || "image/jpeg" },
          });
          const { storageId } = await uploadResponse.json();
          await updateProfile({ image: storageId });
        } catch (err) {
          console.error("Upload failed:", err);
          if (Platform.OS !== "web") Alert.alert("Error", "Failed to upload image");
        } finally {
          setUploadingImage(false);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const usernameRegex = /^[a-z0-9_]{3,20}$/;
      if (username && !usernameRegex.test(username)) {
        throw new Error("Username: 3-20 chars, lowercase, numbers, or underscores.");
      }

      const socialLinks = isCreator
        ? {
            instagram: instagram.trim() || undefined,
            tiktok: tiktok.trim() || undefined,
            twitter: twitter.trim() || undefined,
            youtube: youtube.trim() || undefined,
            website: website.trim() || undefined,
          }
        : undefined;

      await updateProfile({
        name: name.trim() || undefined,
        username: username.trim() || undefined,
        bio: bio.trim() || undefined,
        socialLinks,
        minBrandOffer: minBrandPrice.trim() ? parseInt(minBrandPrice) * 100 : undefined,
        acceptsBrandPlacements: isCreator ? acceptsBrandPlacements : undefined,
      });
      router.back();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save";
      if (Platform.OS !== "web") Alert.alert("Error", message);
    } finally {
      setSaving(false);
    }
  };

  if (user === undefined) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        {/* Header: Back arrow + Title + Save */}
        <ScreenHeader
          title="Edit Profile"
          right={
            <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveText}>Save</Text>
              )}
            </TouchableOpacity>
          }
        />

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar — 80px circle with camera overlay */}
          <TouchableOpacity style={styles.avatarContainer} onPress={pickImage} disabled={uploadingImage}>
            {displayImage ? (
              <Image source={{ uri: displayImage }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={28} color="#3a3a4a" />
              </View>
            )}
            <View style={styles.avatarBadge}>
              {uploadingImage ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="camera" size={14} color="#fff" />
              )}
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHint}>Tap to change photo</Text>

          {/* Display Name */}
          <View style={styles.field}>
            <Text style={styles.label}>Display Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor="#3a3a4a"
              maxLength={30}
            />
          </View>

          {/* Username */}
          <View style={styles.field}>
            <Text style={styles.label}>Username</Text>
            <View style={styles.usernameRow}>
              <Text style={styles.atSign}>@</Text>
              <TextInput
                style={[styles.input, { flex: 1, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }]}
                value={username}
                onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="username"
                placeholderTextColor="#3a3a4a"
                autoCapitalize="none"
                maxLength={20}
              />
            </View>
          </View>

          {/* Bio */}
          <View style={styles.field}>
            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, { minHeight: 72, paddingTop: 12 }]}
              value={bio}
              onChangeText={setBio}
              placeholder="Tell viewers about yourself"
              placeholderTextColor="#3a3a4a"
              multiline
              maxLength={160}
              textAlignVertical="top"
            />
            <Text style={styles.charCount}>{bio.length}/160</Text>
          </View>

          {/* Social Links (Creator) */}
          {isCreator && (
            <>
              <View style={styles.divider} />
              <Text style={styles.sectionTitle}>Social Links</Text>
              {[
                { icon: "logo-instagram" as const, value: instagram, set: setInstagram, ph: "Instagram handle" },
                { icon: "logo-tiktok" as const, value: tiktok, set: setTiktok, ph: "TikTok handle" },
                { icon: "logo-twitter" as const, value: twitter, set: setTwitter, ph: "X / Twitter handle" },
                { icon: "logo-youtube" as const, value: youtube, set: setYoutube, ph: "YouTube channel" },
                { icon: "globe-outline" as const, value: website, set: setWebsite, ph: "Website URL" },
              ].map((s) => (
                <View style={styles.socialRow} key={s.icon}>
                  <View style={styles.socialIconWrap}>
                    <Ionicons name={s.icon} size={16} color="#6b6b7b" />
                  </View>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={s.value}
                    onChangeText={s.set}
                    placeholder={s.ph}
                    placeholderTextColor="#3a3a4a"
                    autoCapitalize="none"
                  />
                </View>
              ))}

              <View style={styles.divider} />
              <Text style={styles.sectionTitle}>Sponsor Settings</Text>

              <View style={styles.field}>
                <Text style={styles.label}>Minimum Sponsor Offer ($)</Text>
                <TextInput
                  style={styles.input}
                  value={minBrandPrice}
                  onChangeText={(t) => setMinBrandPrice(t.replace(/[^0-9]/g, ""))}
                  placeholder="e.g. 50"
                  placeholderTextColor="#3a3a4a"
                  keyboardType="number-pad"
                />
                <Text style={styles.hint}>Offers below this are flagged</Text>
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={styles.label}>Accept Sponsor Requests</Text>
                  <Text style={styles.hint}>Allow sponsors to send placement requests</Text>
                </View>
                <Switch
                  value={acceptsBrandPlacements}
                  onValueChange={setAcceptsBrandPlacements}
                  trackColor={{ false: "#333", true: Colors.primary }}
                  thumbColor="#fff"
                />
              </View>
            </>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    minWidth: 64,
    alignItems: "center",
  },
  saveText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 20,
    maxWidth: 500,
    alignSelf: "center",
    width: "100%",
  },
  avatarContainer: {
    alignSelf: "center",
    marginBottom: 6,
    position: "relative",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: Colors.borderHolo,
    backgroundColor: Colors.bgCard,
  },
  avatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  avatarBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2.5,
    borderColor: Colors.bg,
  },
  avatarHint: {
    color: Colors.textDim,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 20,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.md,
    padding: 12,
    color: Colors.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  usernameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  atSign: {
    color: Colors.textDim,
    fontSize: 14,
    fontWeight: "600",
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRightWidth: 0,
    borderTopLeftRadius: Radius.md,
    borderBottomLeftRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  charCount: {
    color: Colors.textDim,
    fontSize: 11,
    textAlign: "right",
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textSecondary,
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  socialRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 8,
  },
  socialIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: Colors.bgCard,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  hint: {
    color: Colors.textDim,
    fontSize: 11,
    marginTop: 4,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
});
