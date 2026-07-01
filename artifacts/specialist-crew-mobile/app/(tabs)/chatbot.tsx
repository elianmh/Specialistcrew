import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const AGENCY_RESPONSES: Record<string, string> = {
  default:
    "That's a great question! Specialist Crew specialises in digital strategy, brand engineering, and full-stack product development. Want to tell me more about your project?",
  hello:
    "Hey! I'm the Specialist Crew AI assistant. Ask me anything about our services, your project, or digital strategy.",
  services:
    "We offer three core services:\n\n• **Digital Strategy** — market analysis, product roadmaps, go-to-market planning\n• **Design & Brand** — identity, UX/UI design, design systems\n• **Engineering** — full-stack development, mobile apps, API architecture",
  pricing:
    "Our engagements are scoped per project. Drop us a message through the portal and we'll put together a proposal tailored to your goals.",
  timeline:
    "Timelines depend on scope — a brand sprint might take 2 weeks while a full product build takes 3–6 months. We'll map this out together during discovery.",
  contact:
    "You can reach the team directly through your client portal, or email us at hello@specialistcrew.com. We respond within one business day.",
  project:
    "Check the Dashboard tab to see your active project progress and task list. Your dedicated project manager keeps it updated daily.",
};

function getResponse(input: string): string {
  const lower = input.toLowerCase();
  if (lower.match(/\b(hi|hello|hey|howdy)\b/)) return AGENCY_RESPONSES.hello;
  if (lower.match(/\b(service|offer|do you|speciali[sz]e)\b/)) return AGENCY_RESPONSES.services;
  if (lower.match(/\b(price|cost|pricing|rate|budget)\b/)) return AGENCY_RESPONSES.pricing;
  if (lower.match(/\b(time|timeline|long|duration|when)\b/)) return AGENCY_RESPONSES.timeline;
  if (lower.match(/\b(contact|email|reach|talk|speak)\b/)) return AGENCY_RESPONSES.contact;
  if (lower.match(/\b(project|progress|task|status|update)\b/)) return AGENCY_RESPONSES.project;
  return AGENCY_RESPONSES.default;
}

function ChatBubble({ message, colors }: { message: Message; colors: any }) {
  const isUser = message.role === "user";
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowBot]}>
      {!isUser && (
        <View style={[styles.botAvatar, { backgroundColor: colors.primary }]}>
          <Feather name="zap" size={12} color="#fff" />
        </View>
      )}
      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isUser ? colors.primary : colors.card,
            borderColor: colors.border,
            borderWidth: isUser ? 0 : StyleSheet.hairlineWidth,
          },
        ]}
      >
        <Text
          style={[
            styles.bubbleText,
            { color: isUser ? colors.primaryForeground : colors.foreground },
          ]}
        >
          {message.content}
        </Text>
      </View>
    </View>
  );
}

export default function ChatbotScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "intro",
      role: "assistant",
      content: "Hi there! I'm the Specialist Crew AI. Ask me about our services, your project timeline, or anything else.",
    },
  ]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const listRef = useRef<FlatList>(null);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || thinking) return;
    setInput("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: text,
    };
    setMessages((prev) => [userMsg, ...prev]);

    setThinking(true);
    await new Promise((r) => setTimeout(r, 600 + Math.random() * 600));
    const reply: Message = {
      id: (Date.now() + 1).toString(),
      role: "assistant",
      content: getResponse(text),
    };
    setThinking(false);
    setMessages((prev) => [reply, ...prev]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [input, thinking]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <View style={[styles.headerIcon, { backgroundColor: colors.primary }]}>
          <Feather name="zap" size={16} color="#fff" />
        </View>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>SC Assistant</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>Agency AI</Text>
        </View>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        inverted
        contentContainerStyle={[styles.messageList, { paddingBottom: 16 }]}
        renderItem={({ item }) => <ChatBubble message={item} colors={colors} />}
        ListHeaderComponent={
          thinking ? (
            <View style={[styles.bubbleRow, styles.bubbleRowBot]}>
              <View style={[styles.botAvatar, { backgroundColor: colors.primary }]}>
                <Feather name="zap" size={12} color="#fff" />
              </View>
              <View style={[styles.bubble, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth }]}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            </View>
          ) : null
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      />

      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: Platform.OS === "web" ? 34 + 8 : bottomPad + 8,
          },
        ]}
      >
        <View style={[styles.inputWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput
            style={[styles.textInput, { color: colors.foreground }]}
            value={input}
            onChangeText={setInput}
            placeholder="Ask anything…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={send}
          />
          <TouchableOpacity
            onPress={send}
            disabled={!input.trim() || thinking}
            style={[
              styles.sendBtn,
              { backgroundColor: input.trim() && !thinking ? colors.primary : colors.muted },
            ]}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-up" size={18} color={input.trim() && !thinking ? "#fff" : colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  headerSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  messageList: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  bubbleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginVertical: 4,
  },
  bubbleRowUser: {
    justifyContent: "flex-end",
  },
  bubbleRowBot: {
    justifyContent: "flex-start",
  },
  botAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bubble: {
    maxWidth: "78%",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  inputBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
    paddingTop: 0,
    paddingBottom: 0,
  },
  sendBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
