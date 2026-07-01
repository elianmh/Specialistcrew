import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Ionicons, Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api, type PortalData } from "@/lib/api";

function ProgressBar({ percent, color, bg }: { percent: number; color: string; bg: string }) {
  const progress = useSharedValue(0);
  React.useEffect(() => {
    progress.value = withTiming(percent / 100, { duration: 800 });
  }, [percent]);
  const animStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%` as any,
  }));
  return (
    <View style={[styles.progressTrack, { backgroundColor: bg }]}>
      <Animated.View style={[styles.progressFill, { backgroundColor: color }, animStyle]} />
    </View>
  );
}

function TaskItem({ title, completed, color, muted }: { title: string; completed: boolean; color: string; muted: string }) {
  return (
    <View style={styles.taskRow}>
      <View
        style={[
          styles.taskCheck,
          {
            backgroundColor: completed ? color : "transparent",
            borderColor: completed ? color : muted,
          },
        ]}
      >
        {completed && <Ionicons name="checkmark" size={12} color="#fff" />}
      </View>
      <Text style={[styles.taskText, { color: completed ? muted : color, textDecorationLine: completed ? "line-through" : "none" }]}>
        {title}
      </Text>
    </View>
  );
}

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const { data, isLoading, isError, refetch, isRefetching } = useQuery<PortalData>({
    queryKey: ["portalData"],
    queryFn: async () => {
      const res = await api.getPortalData();
      if (!res.ok) throw new Error(res.data?.error || "Failed to load");
      return res.data;
    },
    enabled: !!user,
  });

  const onRefresh = useCallback(() => { refetch(); }, [refetch]);

  const mainProject = data?.projects?.[0];
  const totalTasks = mainProject?.tasks?.length ?? 0;
  const completedTasks = mainProject?.tasks?.filter((t) => t.completed).length ?? 0;
  const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, { paddingTop: topPad + 16, paddingBottom: Platform.OS === "web" ? 34 + 80 : 80 }]}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <View style={styles.topRow}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
            Good to see you,
          </Text>
          <Text style={[styles.userName, { color: colors.foreground }]}>{user?.name ?? "Client"}</Text>
        </View>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Text style={[styles.avatarText, { color: colors.primaryForeground }]}>
            {user?.name?.charAt(0)?.toUpperCase() ?? "?"}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : isError ? (
        <View style={styles.centerState}>
          <Feather name="alert-circle" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Couldn't load data</Text>
          <TouchableOpacity
            onPress={() => refetch()}
            style={[styles.retryBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.retryText, { color: colors.foreground }]}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>ACTIVE PROJECT</Text>
              {mainProject && (
                <View style={[styles.badge, { backgroundColor: colors.primary + "22" }]}>
                  <Text style={[styles.badgeText, { color: colors.primary }]}>{progress}%</Text>
                </View>
              )}
            </View>

            {!mainProject ? (
              <View style={styles.emptyProject}>
                <Feather name="box" size={32} color={colors.mutedForeground} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No active projects</Text>
                <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
                  Your project will appear here once it's kicked off.
                </Text>
              </View>
            ) : (
              <>
                <Text style={[styles.projectTitle, { color: colors.foreground }]}>
                  {mainProject.title || "Main Project"}
                </Text>
                <View style={styles.progressRow}>
                  <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
                    {completedTasks} / {totalTasks} tasks
                  </Text>
                  <Text style={[styles.progressPct, { color: colors.foreground }]}>{progress}%</Text>
                </View>
                <ProgressBar percent={progress} color={colors.primary} bg={colors.muted} />

                <View style={styles.taskList}>
                  {mainProject.tasks.map((task) => (
                    <TaskItem
                      key={task.id}
                      title={task.title}
                      completed={task.completed}
                      color={colors.foreground}
                      muted={colors.mutedForeground}
                    />
                  ))}
                </View>
              </>
            )}
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>SAVED IDEAS</Text>
            </View>
            {!data?.chats?.length ? (
              <View style={styles.emptyIdeas}>
                <Feather name="message-square" size={28} color={colors.mutedForeground} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No ideas yet</Text>
                <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
                  Use the chat to brainstorm and your ideas will show up here.
                </Text>
              </View>
            ) : (
              <View style={styles.chatList}>
                {data.chats.map((chat) => (
                  <View key={chat.id} style={[styles.chatRow, { borderBottomColor: colors.border }]}>
                    <Feather name="file-text" size={14} color={colors.mutedForeground} />
                    <Text style={[styles.chatTitle, { color: colors.foreground }]} numberOfLines={1}>
                      {chat.title}
                    </Text>
                    <Text style={[styles.chatDate, { color: colors.mutedForeground }]}>
                      {new Date(chat.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 16,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  greeting: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    letterSpacing: 0.2,
  },
  userName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    marginTop: 2,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  centerState: {
    paddingVertical: 64,
    alignItems: "center",
    gap: 12,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
  },
  badge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  projectTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: -0.3,
  },
  progressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressLabel: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  progressPct: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  taskList: {
    gap: 10,
    marginTop: 4,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  taskCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  taskText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  emptyProject: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
  emptyIdeas: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 8,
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
  chatList: {
    gap: 0,
  },
  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chatTitle: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  chatDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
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
});
