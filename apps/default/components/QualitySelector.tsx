import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";

interface QualityOption {
  value: string;
  label: string;
  sublabel: string;
  locked: boolean;
}

interface QualitySelectorProps {
  visible: boolean;
  currentQuality: string;
  availableQualities: string[];
  hdLocked: boolean;
  isSubscriber: boolean;
  onSelect: (quality: string) => void;
  onSubscribe: () => void;
  onClose: () => void;
}

export default function QualitySelector({
  visible,
  currentQuality,
  availableQualities,
  hdLocked,
  isSubscriber,
  onSelect,
  onSubscribe,
  onClose,
}: QualitySelectorProps) {
  const allOptions: QualityOption[] = [
    { value: "360p", label: "360p", sublabel: "Data Saver", locked: false },
    { value: "480p", label: "480p", sublabel: "Standard", locked: false },
    { value: "720p", label: "720p HD", sublabel: "High Definition", locked: hdLocked },
  ];

  const handleSelect = (option: QualityOption) => {
    if (option.locked) {
      onSubscribe();
      return;
    }
    onSelect(option.value);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>Video Quality</Text>

          {allOptions.map((option) => {
            const isActive = currentQuality === option.value;
            const isAvailable = availableQualities.includes(option.value);
            const isHDLocked = option.value === "720p" && hdLocked;

            return (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.optionRow,
                  isActive && styles.optionRowActive,
                  !isAvailable && !isHDLocked && styles.optionRowHidden,
                ]}
                onPress={() => handleSelect(option)}
                disabled={!isAvailable && !isHDLocked}
              >
                <View style={styles.optionLeft}>
                  <View style={[styles.radio, isActive && styles.radioActive]}>
                    {isActive && <View style={styles.radioInner} />}
                  </View>
                  <View>
                    <View style={styles.optionLabelRow}>
                      <Text style={[styles.optionLabel, isActive && styles.optionLabelActive]}>
                        {option.label}
                      </Text>
                      {option.value === "360p" && (
                        <View style={styles.dataSaverTag}>
                          <Ionicons name="leaf" size={10} color={Colors.accent} />
                          <Text style={styles.dataSaverText}>Saves data</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.optionSub}>{option.sublabel}</Text>
                  </View>
                </View>
                {isHDLocked && (
                  <View style={styles.lockBadge}>
                    <Ionicons name="lock-closed" size={12} color={Colors.accent} />
                    <Text style={styles.lockText}>Sub</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {/* HD Upsell */}
          {hdLocked && (
            <TouchableOpacity style={styles.upsell} onPress={onSubscribe}>
              <View style={styles.upsellIcon}>
                <Ionicons name="star" size={18} color={Colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.upsellTitle}>Unlock HD 720p</Text>
                <Text style={styles.upsellSub}>Subscribe to watch in HD + Pulse Pack emotes + badge</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.accent} />
            </TouchableOpacity>
          )}

          {isSubscriber && (
            <View style={styles.subscriberNote}>
              <Ionicons name="checkmark-circle" size={14} color="#4CAF50" />
              <Text style={styles.subscriberNoteText}>All qualities unlocked with your subscription</Text>
            </View>
          )}

          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#141417", borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingBottom: 34, paddingHorizontal: 16,
  },
  handle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: "#333",
    alignSelf: "center", marginTop: 8, marginBottom: 16,
  },
  title: { color: "#efeff1", fontSize: 16, fontWeight: "700", marginBottom: 14 },
  optionRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: "#0e0e10", borderRadius: 12, padding: 14, marginBottom: 6,
    borderWidth: 1, borderColor: "#1a1a1e",
  },
  optionRowActive: { borderColor: "rgba(225,6,0,0.3)", backgroundColor: "rgba(225,6,0,0.05)" },
  optionRowHidden: { opacity: 0.3 },
  optionLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  radio: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: "#333",
    justifyContent: "center", alignItems: "center",
  },
  radioActive: { borderColor: Colors.primary },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  optionLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  optionLabel: { color: "#efeff1", fontSize: 14, fontWeight: "600" },
  optionLabelActive: { color: Colors.primary },
  optionSub: { color: "#6b6b7b", fontSize: 11, marginTop: 1 },
  dataSaverTag: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: "rgba(255,183,3,0.1)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
  },
  dataSaverText: { color: Colors.accent, fontSize: 9, fontWeight: "600" },
  lockBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(255,183,3,0.1)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  lockText: { color: Colors.accent, fontSize: 11, fontWeight: "700" },
  upsell: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: "rgba(255,183,3,0.06)", borderRadius: 12, padding: 14, marginTop: 8,
    borderWidth: 1, borderColor: "rgba(255,183,3,0.12)",
  },
  upsellIcon: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,183,3,0.12)",
    justifyContent: "center", alignItems: "center",
  },
  upsellTitle: { color: Colors.accent, fontSize: 13, fontWeight: "700" },
  upsellSub: { color: "#6b6b7b", fontSize: 11, marginTop: 2 },
  subscriberNote: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingVertical: 10, paddingHorizontal: 4,
  },
  subscriberNoteText: { color: "#4CAF50", fontSize: 12 },
  closeBtn: {
    backgroundColor: "#1f1f23", borderRadius: 12, paddingVertical: 14,
    alignItems: "center", marginTop: 12,
  },
  closeBtnText: { color: "#efeff1", fontSize: 14, fontWeight: "600" },
});
