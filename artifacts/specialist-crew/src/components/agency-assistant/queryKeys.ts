import { useUser } from "@clerk/react";
import {
  getGetAgencyAssistantQueryKey,
  getListAssistantConversationsQueryKey,
  getGetAssistantConversationQueryKey,
  getGetAssistantNotificationsQueryKey,
  getListAssistantGuidesQueryKey,
  getSearchAssistantOpportunitiesQueryKey,
  getSearchCallTargetsQueryKey,
} from "@workspace/api-client-react";

// Identity here partitions local caches only. Server authorization and displayed
// identity still come exclusively from the authenticated API response.
export function useAssistantKeys() {
  const { user } = useUser();
  const scoped = (base: readonly unknown[]) => [...base, "assistant-user", user?.id ?? "signed-out"];
  return {
    getGetAgencyAssistantQueryKey: () => scoped(getGetAgencyAssistantQueryKey()),
    getListAssistantConversationsQueryKey: () => scoped(getListAssistantConversationsQueryKey()),
    getGetAssistantConversationQueryKey: (id: string) => scoped(getGetAssistantConversationQueryKey(id)),
    getGetAssistantNotificationsQueryKey: () => scoped(getGetAssistantNotificationsQueryKey()),
    getListAssistantGuidesQueryKey: () => scoped(getListAssistantGuidesQueryKey()),
    getSearchAssistantOpportunitiesQueryKey: (conversationId: string, q: string) =>
      [...scoped(getSearchAssistantOpportunitiesQueryKey({ q })), "conversation", conversationId],
    getSearchCallTargetsQueryKey: (conversationId: string, kind: "lead" | "contact", q: string) =>
      [...scoped(getSearchCallTargetsQueryKey({ kind, q })), "kind", kind, "conversation", conversationId],
  };
}
