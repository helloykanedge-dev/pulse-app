import React from "react";
import { Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

export default function TermsOfServiceScreen() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Terms of Service" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.updated}>Last updated: January 2025</Text>

        <Text style={styles.heading}>1. Acceptance of Terms</Text>
        <Text style={styles.body}>
          By accessing or using Pulse, you agree to be bound by these Terms of
          Service. If you do not agree to these terms, do not use the platform.
        </Text>

        <Text style={styles.heading}>2. Account Registration</Text>
        <Text style={styles.body}>
          You must provide accurate, current, and complete information during
          registration. You are responsible for maintaining the confidentiality
          of your account credentials and for all activities that occur under
          your account.
        </Text>

        <Text style={styles.heading}>3. Content and Conduct</Text>
        <Text style={styles.body}>
          Users are responsible for all content they post. Content must comply
          with applicable laws and our Community Guidelines. Pulse reserves the
          right to remove any content that violates these terms.
        </Text>

        <Text style={styles.heading}>4. Creator Monetization</Text>
        <Text style={styles.body}>
          Creators who meet eligibility requirements may participate in
          monetization features including subscriptions, tips, and brand
          promotions. Pulse retains a platform fee as outlined in the Creator
          Agreement.
        </Text>

        <Text style={styles.heading}>5. Subscriptions & Payments</Text>
        <Text style={styles.body}>
          Subscriptions are billed through Apple App Store or Google Play Store.
          Refund policies follow the respective store guidelines. You may cancel
          subscriptions at any time through your device settings.
        </Text>

        <Text style={styles.heading}>6. Termination</Text>
        <Text style={styles.body}>
          Pulse may suspend or terminate accounts that violate these terms.
          Users may delete their accounts at any time. Termination does not
          relieve users of obligations incurred prior to termination.
        </Text>

        <Text style={styles.heading}>7. Limitation of Liability</Text>
        <Text style={styles.body}>
          Pulse is provided "as is" without warranties. Pulse is not liable for
          indirect, incidental, or consequential damages arising from use of
          the platform.
        </Text>

        <Text style={styles.heading}>8. Contact</Text>
        <Text style={styles.body}>
          For questions about these terms, contact us at support@pulsecreators.com.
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
