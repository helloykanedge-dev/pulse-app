import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Platform } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { authClient } from "@/lib/auth-client";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Colors, Radius } from "@/lib/theme";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const router = useRouter();

  const handleSignIn = async () => {
    if (!email || !password) {
      if (Platform.OS !== "web") Alert.alert("Missing fields", "Enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await authClient.signIn.email({ email, password });
      if (error) {
        if (Platform.OS !== "web") Alert.alert("Error", error.message);
      } else {
        router.replace("/(tabs)");
      }
    } catch {
      if (Platform.OS !== "web") Alert.alert("Error", "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      await authClient.signIn.social({ provider: "google" });
    } catch (err) {
      console.error(err);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setAppleLoading(true);
    try {
      await authClient.signIn.social({ provider: "apple" });
    } catch (err) {
      console.error(err);
    } finally {
      setAppleLoading(false);
    }
  };

  const handleAnonymousSignIn = async () => {
    setLoading(true);
    try {
      await authClient.signIn.anonymous();
      router.replace("/(tabs)");
    } catch {
      if (Platform.OS !== "web") Alert.alert("Error", "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="close" size={22} color={Colors.textDim} />
        </TouchableOpacity>

        <View style={styles.heroSection}>
          <LinearGradient
            colors={["rgba(225,6,0,0.08)", "rgba(0,240,255,0.04)", "transparent"]}
            style={styles.heroGradient}
          />
          <Text style={styles.logo}>PULSE</Text>
          <View style={styles.heroLine} />
          <Text style={styles.subtitle}>SIGN IN TO CONTINUE</Text>
        </View>

        {/* Social Auth */}
        <View style={styles.socialSection}>
          <TouchableOpacity style={styles.appleButton} onPress={handleAppleSignIn} disabled={appleLoading}>
            {appleLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="logo-apple" size={18} color="#fff" />
                <Text style={styles.appleText}>Continue with Apple</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.googleButton} onPress={handleGoogleSignIn} disabled={googleLoading}>
            {googleLoading ? (
              <ActivityIndicator color="#000" size="small" />
            ) : (
              <>
                <Ionicons name="logo-google" size={16} color="#000" />
                <Text style={styles.googleText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.dividerRow}>
          <View style={styles.divider} />
          <Text style={styles.dividerText}>OR</Text>
          <View style={styles.divider} />
        </View>

        {/* Email */}
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={Colors.textDim}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={Colors.textDim}
          secureTextEntry
        />

        <TouchableOpacity style={styles.primaryButton} onPress={handleSignIn} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.primaryButtonText}>CONNECT</Text>
          )}
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New to Pulse? </Text>
          <TouchableOpacity onPress={() => router.push("/(auth)/sign-up")}>
            <Text style={styles.link}>Create account</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.guestButton} onPress={handleAnonymousSignIn}>
          <Text style={styles.guestText}>Browse as guest →</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  content: {
    flex: 1,
    padding: 24,
  },
  backButton: {
    alignSelf: "flex-end",
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.bgCard,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  heroSection: {
    alignItems: "center",
    marginTop: 28,
    marginBottom: 36,
    position: "relative",
  },
  heroGradient: {
    position: "absolute",
    top: -40,
    left: -60,
    right: -60,
    height: 160,
    borderRadius: 80,
  },
  logo: {
    fontSize: 36,
    fontWeight: "900",
    color: Colors.primary,
    letterSpacing: 8,
    marginBottom: 12,
    textShadowColor: Colors.primaryGlow,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  heroLine: {
    width: 40,
    height: 1,
    backgroundColor: Colors.borderHolo,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 11,
    color: Colors.textDim,
    letterSpacing: 3,
    fontWeight: "700",
  },
  socialSection: {
    gap: 10,
    marginBottom: 4,
  },
  appleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000",
    borderRadius: Radius.sm,
    height: 48,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(0,229,255,0.08)",
  },
  appleText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    borderRadius: Radius.sm,
    height: 48,
    gap: 8,
  },
  googleText: {
    color: "#000",
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 22,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    color: Colors.textDim,
    fontSize: 10,
    paddingHorizontal: 16,
    letterSpacing: 2,
    fontWeight: "700",
  },
  input: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.sm,
    padding: 15,
    color: Colors.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 2,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
  },
  footerText: {
    color: Colors.textDim,
    fontSize: 13,
  },
  link: {
    color: Colors.cyan,
    fontSize: 13,
    fontWeight: "700",
  },
  guestButton: {
    alignItems: "center",
    marginTop: 12,
    paddingVertical: 12,
  },
  guestText: {
    color: Colors.textDim,
    fontSize: 12,
    letterSpacing: 0.5,
  },
});
