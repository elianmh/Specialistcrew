import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { api, MetaAdsResult } from "@/lib/api";
import { useFocusEffect } from "expo-router";

function fmt(value: string | null, prefix = "", suffix = "") {
  if (value === null || value === undefined || value === "") return "—";
  return `${prefix}${value}${suffix}`;
}

function StatPill({
  label,
  value,
  colors,
}: {
  label: string;
  value: string | null;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.statPill, { backgroundColor: colors.muted }]}>
      <Text style={[styles.statValue, { color: colors.foreground }]}>
        {fmt(value)}
      </Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
        {label}
      </Text>
    </View>
  );
}

function MetaAdsCard({
  item,
  colors,
}: {
  item: MetaAdsResult;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {/* Header: logo + sector */}
      <View style={styles.cardHeader}>
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.logo}
            resizeMode="contain"
          />
        ) : (
          <View
            style={[styles.logoPlaceholder, { backgroundColor: colors.muted }]}
          >
            <Text style={{ color: colors.mutedForeground, fontSize: 18 }}>
              📊
            </Text>
          </View>
        )}
        <Text style={[styles.sector, { color: colors.foreground }]}>
          {item.sector}
        </Text>
      </View>

      {/* Stats grid */}
      <View style={styles.statsGrid}>
        <StatPill label="Reach" value={item.reach} colors={colors} />
        <StatPill label="Impressions" value={item.impressions} colors={colors} />
        <StatPill label="Clicks" value={item.clicks} colors={colors} />
        <StatPill label="CTR" value={item.ctr} colors={colors} />
        <StatPill label="Conversions" value={item.conversions} colors={colors} />
        <StatPill label="Spend" value={item.spend} colors={colors} />
      </View>
    </View>
  );
}

export default function MetaAdsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [rows, setRows] = useState<MetaAdsResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.getMetaAdsResults();
      if (res.ok && Array.isArray(res.data?.rows)) {
        setRows(res.data.rows);
        setError(null);
      } else {
        setError("Failed to load campaign results.");
      }
    } catch {
      setError("Network error. Please try again.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load().finally(() => setLoading(false));
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
    >
      {/* Header */}
      <Text style={[styles.title, { color: colors.foreground }]}>
        Meta Ads Results
      </Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Campaign performance across sectors
      </Text>

      {/* Loading */}
      {loading && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      )}

      {/* Error */}
      {!loading && error && (
        <View
          style={[
            styles.emptyBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={{ fontSize: 32, marginBottom: 8 }}>⚠️</Text>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            Couldn't load results
          </Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            {error}
          </Text>
        </View>
      )}

      {/* Empty state */}
      {!loading && !error && rows.length === 0 && (
        <View
          style={[
            styles.emptyBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={{ fontSize: 32, marginBottom: 8 }}>📊</Text>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            No results yet
          </Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Campaign results will appear here once they're added.
          </Text>
        </View>
      )}

      {/* Results */}
      {!loading &&
        !error &&
        rows.map((item) => (
          <MetaAdsCard key={item.id} item={item} colors={colors} />
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16 },
  title: { fontSize: 26, fontWeight: "700", marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 20 },
  center: { marginTop: 60, alignItems: "center" },
  emptyBox: {
    marginTop: 40,
    borderRadius: 14,
    borderWidth: 1,
    padding: 32,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "600", marginBottom: 6 },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 12,
  },
  logo: { width: 44, height: 44, borderRadius: 8 },
  logoPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  sector: { fontSize: 17, fontWeight: "700", flexShrink: 1 },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statPill: {
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
    minWidth: 80,
  },
  statValue: { fontSize: 15, fontWeight: "600" },
  statLabel: { fontSize: 11, marginTop: 2 },
});
