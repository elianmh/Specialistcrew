import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { api, Lead, LeadStage, LEAD_STAGES } from "@/lib/api";

const STAGE_LABELS: Record<LeadStage, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  WON: "Won",
  LOST: "Lost",
};

const STAGE_COLORS: Record<LeadStage, string> = {
  NEW: "#6366f1",
  CONTACTED: "#f59e0b",
  QUALIFIED: "#3b82f6",
  WON: "#22c55e",
  LOST: "#ef4444",
};

function DetailRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={styles.detailRow}>
      <Feather name={icon as any} size={14} color={colors.mutedForeground} style={styles.detailIcon} />
      <View style={styles.detailContent}>
        <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>{label}</Text>
        <Text style={[styles.detailValue, { color: colors.foreground }]}>{value}</Text>
      </View>
    </View>
  );
}

export default function LeadDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; data: string }>();

  const [lead, setLead] = useState<Lead>(() => {
    try {
      return JSON.parse(params.data ?? "{}") as Lead;
    } catch {
      return {} as Lead;
    }
  });
  const [saving, setSaving] = useState(false);

  const handleStageChange = async (newStage: LeadStage) => {
    if (newStage === lead.stage) return;
    setSaving(true);
    const res = await api.updateLead(lead.id, { stage: newStage });
    setSaving(false);
    if (res.ok && res.data?.lead) {
      setLead(res.data.lead);
    } else {
      Alert.alert("Error", "Couldn't update stage. Please try again.");
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const stageColor = STAGE_COLORS[lead.stage] ?? colors.primary;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.container,
        { paddingTop: topPad + 16, paddingBottom: 40 },
      ]}
    >
      {/* Back button */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => router.back()}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Feather name="arrow-left" size={20} color={colors.foreground} />
        <Text style={[styles.backText, { color: colors.foreground }]}>Leads</Text>
      </TouchableOpacity>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={[styles.leadName, { color: colors.foreground }]}>{lead.name}</Text>
          {saving && <ActivityIndicator size="small" color={colors.primary} />}
        </View>
        {!!lead.opportunityName && (
          <Text style={[styles.opportunityName, { color: colors.mutedForeground }]}>
            {lead.opportunityName}
          </Text>
        )}
        <View style={[styles.currentStage, { backgroundColor: stageColor + "18" }]}>
          <View style={[styles.stageDot, { backgroundColor: stageColor }]} />
          <Text style={[styles.currentStageText, { color: stageColor }]}>
            {STAGE_LABELS[lead.stage]}
          </Text>
        </View>
      </View>

      {/* Contact details */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>CONTACT</Text>
        {!!lead.email && <DetailRow icon="mail" label="Email" value={lead.email} />}
        {!!lead.phone && <DetailRow icon="phone" label="Phone" value={lead.phone} />}
        {!!lead.company && <DetailRow icon="briefcase" label="Company" value={lead.company} />}
        {!lead.email && !lead.phone && !lead.company && (
          <Text style={[styles.noData, { color: colors.mutedForeground }]}>No contact details</Text>
        )}
      </View>

      {/* Deal details */}
      {(!!lead.value && lead.value !== "0" || !!lead.service || !!lead.budget || !!lead.timeframe) && (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>DEAL</Text>
          {!!lead.value && lead.value !== "0" && (
            <DetailRow icon="dollar-sign" label="Value" value={`$${Number(lead.value).toLocaleString()}`} />
          )}
          {!!lead.service && <DetailRow icon="tool" label="Service" value={lead.service} />}
          {!!lead.budget && <DetailRow icon="credit-card" label="Budget" value={lead.budget} />}
          {!!lead.timeframe && <DetailRow icon="clock" label="Timeframe" value={lead.timeframe} />}
        </View>
      )}

      {/* Notes */}
      {!!lead.notes && !lead.notes.startsWith("__request:") && (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>NOTES</Text>
          <Text style={[styles.notesText, { color: colors.foreground }]}>
            {lead.notes.replace(/^__request:[^\n]*\n?/, "")}
          </Text>
        </View>
      )}

      {/* Move stage */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>MOVE TO STAGE</Text>
        <View style={styles.stageGrid}>
          {LEAD_STAGES.map((stage) => {
            const active = lead.stage === stage;
            const color = STAGE_COLORS[stage];
            return (
              <TouchableOpacity
                key={stage}
                style={[
                  styles.stageBtn,
                  {
                    backgroundColor: active ? color : colors.muted,
                    borderColor: active ? color : colors.border,
                  },
                ]}
                onPress={() => handleStageChange(stage)}
                disabled={saving}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.stageBtnText,
                    { color: active ? "#fff" : colors.foreground },
                  ]}
                >
                  {STAGE_LABELS[stage]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Meta */}
      <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
        Source: {lead.source ?? "—"} · Added {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : "—"}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 16,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  backText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  header: {
    gap: 6,
    marginBottom: 4,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  leadName: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    flex: 1,
  },
  opportunityName: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  currentStage: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  stageDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  currentStageText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  detailIcon: {
    marginTop: 2,
  },
  detailContent: {
    flex: 1,
    gap: 1,
  },
  detailLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  detailValue: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  noData: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  notesText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  stageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  stageBtn: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  stageBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  metaText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
