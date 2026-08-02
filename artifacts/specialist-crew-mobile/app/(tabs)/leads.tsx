import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Modal,
  Pressable,
  Switch,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api, Lead, LeadStage, LEAD_STAGES } from "@/lib/api";

const FIELD_PREFS_KEY = "sc_mobile_col_layout";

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

type FieldId = "value" | "company" | "email" | "phone";

const ALL_FIELDS: { id: FieldId; label: string; icon: string }[] = [
  { id: "value", label: "Value", icon: "dollar-sign" },
  { id: "company", label: "Company / Opportunity", icon: "briefcase" },
  { id: "email", label: "Email", icon: "mail" },
  { id: "phone", label: "Phone", icon: "phone" },
];

const DEFAULT_VISIBLE: FieldId[] = ["value", "company", "email", "phone"];

async function loadFieldPrefs(): Promise<FieldId[]> {
  try {
    const raw = await AsyncStorage.getItem(FIELD_PREFS_KEY);
    if (!raw) return DEFAULT_VISIBLE;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as FieldId[];
    return DEFAULT_VISIBLE;
  } catch {
    return DEFAULT_VISIBLE;
  }
}

async function saveFieldPrefs(fields: FieldId[]): Promise<void> {
  try {
    await AsyncStorage.setItem(FIELD_PREFS_KEY, JSON.stringify(fields));
  } catch {
    // silently ignore storage errors
  }
}

function LeadCard({
  lead,
  visibleFields,
  onPress,
}: {
  lead: Lead;
  visibleFields: Set<FieldId>;
  onPress: () => void;
}) {
  const colors = useColors();
  const stageColor = STAGE_COLORS[lead.stage] ?? colors.primary;
  const showCompany =
    visibleFields.has("company") && !!(lead.opportunityName || lead.company);
  const showEmail = visibleFields.has("email") && !!lead.email;
  const showPhone = visibleFields.has("phone") && !!lead.phone;
  const showMeta = showEmail || showPhone;

  return (
    <TouchableOpacity
      style={[styles.leadCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.leadCardTop}>
        <View style={styles.leadNameRow}>
          <Text style={[styles.leadName, { color: colors.foreground }]} numberOfLines={1}>
            {lead.name}
          </Text>
          {visibleFields.has("value") && !!lead.value && lead.value !== "0" && (
            <Text style={[styles.leadValue, { color: colors.primary }]}>
              ${Number(lead.value).toLocaleString()}
            </Text>
          )}
        </View>
        <View style={[styles.stagePill, { backgroundColor: stageColor + "22" }]}>
          <View style={[styles.stageDot, { backgroundColor: stageColor }]} />
          <Text style={[styles.stagePillText, { color: stageColor }]}>
            {STAGE_LABELS[lead.stage]}
          </Text>
        </View>
      </View>

      {showCompany && (
        <Text style={[styles.leadSub, { color: colors.mutedForeground }]} numberOfLines={1}>
          {lead.opportunityName || lead.company}
        </Text>
      )}

      {showMeta && (
        <View style={styles.leadMeta}>
          {showEmail && (
            <View style={styles.metaItem}>
              <Feather name="mail" size={11} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]} numberOfLines={1}>
                {lead.email}
              </Text>
            </View>
          )}
          {showPhone && (
            <View style={styles.metaItem}>
              <Feather name="phone" size={11} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                {lead.phone}
              </Text>
            </View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

function StageSection({
  stage,
  leads,
  visibleFields,
  onLeadPress,
}: {
  stage: LeadStage;
  leads: Lead[];
  visibleFields: Set<FieldId>;
  onLeadPress: (lead: Lead) => void;
}) {
  const colors = useColors();
  const stageColor = STAGE_COLORS[stage];

  if (leads.length === 0) return null;

  return (
    <View style={styles.stageSection}>
      <View style={styles.stageHeader}>
        <View style={[styles.stageHeaderDot, { backgroundColor: stageColor }]} />
        <Text style={[styles.stageHeaderText, { color: colors.foreground }]}>
          {STAGE_LABELS[stage]}
        </Text>
        <View style={[styles.stageCount, { backgroundColor: colors.muted }]}>
          <Text style={[styles.stageCountText, { color: colors.mutedForeground }]}>
            {leads.length}
          </Text>
        </View>
      </View>
      {leads.map((lead) => (
        <LeadCard
          key={lead.id}
          lead={lead}
          visibleFields={visibleFields}
          onPress={() => onLeadPress(lead)}
        />
      ))}
    </View>
  );
}

function FieldPickerModal({
  visible,
  visibleFields,
  onToggle,
  onClose,
}: {
  visible: boolean;
  visibleFields: Set<FieldId>;
  onToggle: (id: FieldId) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalOverlay} onPress={onClose} />
      <View
        style={[
          styles.modalSheet,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            paddingBottom: insets.bottom + 16,
          },
        ]}
      >
        <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
        <Text style={[styles.modalTitle, { color: colors.foreground }]}>
          Customize Fields
        </Text>
        <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>
          Choose which fields appear on lead cards
        </Text>

        {ALL_FIELDS.map((field) => (
          <TouchableOpacity
            key={field.id}
            style={[styles.fieldRow, { borderBottomColor: colors.border }]}
            onPress={() => onToggle(field.id)}
            activeOpacity={0.7}
          >
            <View style={styles.fieldRowLeft}>
              <Feather
                name={field.icon as any}
                size={16}
                color={colors.mutedForeground}
              />
              <Text style={[styles.fieldRowLabel, { color: colors.foreground }]}>
                {field.label}
              </Text>
            </View>
            <Switch
              value={visibleFields.has(field.id)}
              onValueChange={() => onToggle(field.id)}
              trackColor={{ false: colors.border, true: colors.primary + "88" }}
              thumbColor={visibleFields.has(field.id) ? colors.primary : colors.mutedForeground}
            />
          </TouchableOpacity>
        ))}
      </View>
    </Modal>
  );
}

export default function LeadsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [visibleFieldsList, setVisibleFieldsList] = useState<FieldId[]>(DEFAULT_VISIBLE);
  const [showPicker, setShowPicker] = useState(false);

  const visibleFields = new Set(visibleFieldsList);

  // Load field preferences from AsyncStorage on mount
  useEffect(() => {
    loadFieldPrefs().then((prefs) => {
      setVisibleFieldsList(prefs);
      setPrefsLoaded(true);
    });
  }, []);

  // Save field preferences whenever they change (after initial load)
  useEffect(() => {
    if (!prefsLoaded) return;
    saveFieldPrefs(visibleFieldsList);
  }, [visibleFieldsList, prefsLoaded]);

  const toggleField = useCallback((id: FieldId) => {
    setVisibleFieldsList((prev) => {
      if (prev.includes(id)) {
        return prev.filter((f) => f !== id);
      }
      // Restore in canonical order
      const next = ALL_FIELDS.map((f) => f.id).filter(
        (f) => prev.includes(f) || f === id
      );
      return next;
    });
  }, []);

  const fetchLeads = useCallback(async () => {
    const res = await api.getLeads();
    if (res.ok && res.data?.leads) {
      setLeads(res.data.leads);
      setError(false);
    } else {
      setError(true);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") {
      fetchLeads().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user, fetchLeads]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchLeads();
    setRefreshing(false);
  }, [fetchLeads]);

  const handleLeadPress = (lead: Lead) => {
    router.push({ pathname: "/lead-detail", params: { id: lead.id, data: JSON.stringify(lead) } });
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  if (user?.role !== "ADMIN") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Feather name="lock" size={40} color={colors.mutedForeground} />
        <Text style={[styles.accessTitle, { color: colors.foreground }]}>Admin Access Only</Text>
        <Text style={[styles.accessSub, { color: colors.mutedForeground }]}>
          You need admin privileges to view leads.
        </Text>
      </View>
    );
  }

  const grouped = LEAD_STAGES.reduce<Record<LeadStage, Lead[]>>(
    (acc, stage) => {
      acc[stage] = leads.filter((l) => l.stage === stage);
      return acc;
    },
    { NEW: [], CONTACTED: [], QUALIFIED: [], WON: [], LOST: [] }
  );

  const totalValue = leads
    .filter((l) => l.stage !== "LOST")
    .reduce((sum, l) => sum + (Number(l.value) || 0), 0);

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: topPad + 16,
            paddingBottom: Platform.OS === "web" ? 34 + 80 : 80,
          },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        <View style={styles.topRow}>
          <View>
            <Text style={[styles.screenTitle, { color: colors.foreground }]}>Leads</Text>
            <Text style={[styles.screenSub, { color: colors.mutedForeground }]}>
              {leads.length} lead{leads.length !== 1 ? "s" : ""} in pipeline
            </Text>
          </View>
          <View style={styles.topRowRight}>
            {totalValue > 0 && (
              <View style={[styles.valueBadge, { backgroundColor: colors.primary + "18" }]}>
                <Text style={[styles.valueBadgeLabel, { color: colors.mutedForeground }]}>Pipeline</Text>
                <Text style={[styles.valueBadgeAmount, { color: colors.primary }]}>
                  ${totalValue.toLocaleString()}
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={[styles.customizeBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
              onPress={() => setShowPicker(true)}
              activeOpacity={0.7}
            >
              <Feather name="sliders" size={15} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Feather name="alert-circle" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Couldn't load leads</Text>
            <TouchableOpacity
              onPress={onRefresh}
              style={[styles.retryBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.retryText, { color: colors.foreground }]}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : leads.length === 0 ? (
          <View style={styles.centerState}>
            <Feather name="users" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No leads yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
              Leads added from the web app will appear here.
            </Text>
          </View>
        ) : (
          LEAD_STAGES.map((stage) => (
            <StageSection
              key={stage}
              stage={stage}
              leads={grouped[stage]}
              visibleFields={visibleFields}
              onLeadPress={handleLeadPress}
            />
          ))
        )}
      </ScrollView>

      <FieldPickerModal
        visible={showPicker}
        visibleFields={visibleFields}
        onToggle={toggleField}
        onClose={() => setShowPicker(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 4,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  topRowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  screenSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  valueBadge: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "flex-end",
  },
  valueBadgeLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  valueBadgeAmount: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  customizeBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  centerState: {
    paddingVertical: 64,
    alignItems: "center",
    gap: 12,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  accessTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
  },
  accessSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  emptyTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  retryBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 4,
  },
  retryText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  stageSection: {
    gap: 8,
    marginBottom: 12,
  },
  stageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  stageHeaderDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stageHeaderText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    flex: 1,
  },
  stageCount: {
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  stageCountText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  leadCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  leadCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  leadNameRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  leadName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  leadValue: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  stagePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  stageDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  stagePillText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  leadSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  leadMeta: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  metaText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginBottom: 16,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fieldRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  fieldRowLabel: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
});
