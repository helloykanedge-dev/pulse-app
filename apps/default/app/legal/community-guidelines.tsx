import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

function GuidelineItem({
  icon,
  title,
  desc,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
}) {
  return (
    <View style={styles.guideItem}>
      <Ionicons
        name={icon}
        size={22}
        color={Colors.teal}
        style={{ marginTop: 2 }}
      />
      <View style={{ flex: 1 }}>
        <Text style={styles.guideTitle}>{title}</Text>
        <Text style={styles.guideDesc}>{desc}</Text>
      </View>
    </View>
  );
}

export default function CommunityGuidelinesScreen() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Community Guidelines" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          These guidelines help keep Pulse a safe, respectful, and creative
          community. Violations may result in content removal or account
          suspension.
        </Text>

        <GuidelineItem
          icon="shield-checkmark"
          title="Be Respectful"
          desc="Treat all community members with respect. Harassment, hate speech, and bullying are not tolerated."
        />
        <GuidelineItem
          icon="eye-off"
          title="No Explicit Content"
          desc="Nudity, sexual content, and graphic violence are prohibited on all streams and profiles."
        />
        <GuidelineItem
          icon="ban"
          title="No Spam or Scams"
          desc="Do not post repetitive content, misleading links, or engage in fraudulent activity."
        />
        <GuidelineItem
          icon="people"
          title="Protect Minors"
          desc="Content involving or targeting minors in harmful ways is strictly prohibited."
        />
        <GuidelineItem
          icon="document-text"
          title="Respect Intellectual Property"
          desc="Only stream or share content you own or have permission to use."
        />
        <GuidelineItem
          icon="cash"
          title="Fair Monetization"
          desc="Do not manipulate tips, subscriptions, or brand promotions through deceptive practices."
        />
        <GuidelineItem
          icon="megaphone"
          title="Reporting"
          desc="Use the in-app report button to flag content that violates these guidelines. Reports are reviewed within 24 hours."
        />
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
  intro: {
    color: Colors.textDim,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 24,
  },
  guideItem: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 20,
  },
  guideTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  guideDesc: {
    color: Colors.textDim,
    fontSize: 13,
    lineHeight: 20,
  },
});
