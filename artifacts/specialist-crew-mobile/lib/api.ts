import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem("sc_token");
}

async function apiFetch(
  path: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: any }> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export const api = {
  getPortalData: () => apiFetch("/api/portal/data"),
  getLeads: () => apiFetch("/api/admin/leads"),
  updateLead: (id: string, body: Partial<Lead>) =>
    apiFetch(`/api/admin/leads/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  getMetaAdsResults: () => apiFetch("/api/portfolio/meta-ads-results"),
};

export type MetaAdsResult = {
  id: string;
  sector: string;
  reach: string | null;
  impressions: string | null;
  clicks: string | null;
  ctr: string | null;
  conversions: string | null;
  spend: string | null;
  imageUrl: string | null;
  sortOrder: string | null;
  createdAt: string;
};

export type Task = { id: string; title: string; completed: boolean };
export type Project = { id: string; title: string; tasks: Task[] };
export type Chat = { id: string; title: string; createdAt: string };
export type PortalData = { projects: Project[]; chats: Chat[] };

export type LeadStage = "NEW" | "CONTACTED" | "QUALIFIED" | "WON" | "LOST";
export const LEAD_STAGES: LeadStage[] = ["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"];

export type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  opportunityName: string;
  value: string;
  status: string;
  source: string;
  stage: LeadStage;
  notes: string;
  service: string;
  budget: string;
  timeframe: string;
  tags: string;
  createdAt: string;
  updatedAt: string;
};
