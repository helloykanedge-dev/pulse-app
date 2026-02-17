import React from "react";
import { Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

export default function PrivacyPolicyScreen() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Privacy Policy" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.updated}>Last updated: January 2025</Text>

        <Text style={styles.heading}>1. Information We Collect</Text>
        <Text style={styles.body}>
          We collect information you provide during account creation (name,
          email), usage data (viewing history, interactions), and device
          information (device type, OS version).
        </Text>

        <Text style={styles.heading}>2. How We Use Information</Text>
        <Text style={styles.body}>
          Your information is used to provide and improve the platform,
          personalize your experience, process payments, communicate updates,
          and ensure platform safety.
        </Text>

        <Text style={styles.heading}>3. Information Sharing</Text>
        <Text style={styles.body}>
          We do not sell personal data. We may share data with service providers
          who help operate the platform, or as required by law. Creator
          analytics data is shared in aggregate form with brand partners.
        </Text>

        <Text style={styles.heading}>4. Data Security</Text>
        <Text style={styles.body}>
          We implement industry-standard security measures to protect your
          information. However, no internet transmission is completely secure.
        </Text>

        <Text style={styles.heading}>5. Your Rights</Text>
        <Text style={styles.body}>
          You may access, update, or delete your personal data through your
          account settings. You may opt out of marketing communications at
          any time.
        </Text>

        <Text style={styles.heading}>6. Children's Privacy</Text>
        <Text style={styles.body}>
          Pulse is not intended for users under 13. We do not knowingly
          collect information from children under 13.
        </Text>

        <Text style={styles.heading}>7. Contact</Text>
        <Text style={styles.body}>
          For privacy inquiries, contact us at privacy@pulsecreators.com.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  updated: {
    color: Colors.textDim,
    fontSize: 12,
    marginBottom: 20,
  },
  heading: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 20,
    marginBottom: 8,
  },
  body: {
    color: Colors.textDim,
    fontSize: 14,
    lineHeight: 22,
  },
});
