import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius } from "@/lib/theme";

interface ActionItem {
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
  onPress: () => void;
}

export interface ScreenHeaderProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
  actions?: ActionItem[];
  style?: ViewStyle;
}

export function ScreenHeader({ title, showBack = true, onBack, right, actions, style }: ScreenHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  return (
    <View style={[styles.header, style]}>
      {showBack ? (
        <TouchableOpacity onPress={handleBack} style={styles.backBtn} activeOpacity={0.8}>
          <Ionicons name="chevron-back" size={20} color={Colors.text} />
        </TouchableOpacity>
      ) : (
        <View style={styles.backBtnSpacer} />
      )}
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      {actions ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {actions.map((action, i) => (
            <TouchableOpacity key={i} onPress={action.onPress} style={styles.backBtn} activeOpacity={0.8}>
              <Ionicons name={action.icon} size={18} color={action.color || Colors.text} />
            </TouchableOpacity>
          ))}
        </View>
      ) : right ? right : <View style={styles.backBtnSpacer} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: Colors.bgCard,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.borderHolo,
  },
  backBtnSpacer: {
    width: 36,
    height: 36,
  },
  title: {
    flex: 1,
    textAlign: "center",
    color: Colors.text,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginHorizontal: 12,
  },
});
