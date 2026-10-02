import type { ClientCompanyProfile, ClientCoreFieldKey } from "@workspace/api-client-react";
import { NETWORKS, VIDEO_OPTIONS, AD_PLATFORMS, SERVICES, label } from "../../lib/onboarding";
import { CORE_LABELS, CORE_ORDER } from "../../lib/clientForm";
import styles from "../../styles/onboarding.module.css";

const Tags = ({ list, items, id }: { list: readonly (readonly [string, string])[]; items: string[]; id: string }) =>
  items.length ? <div className={styles.tags}>{items.map(i => <span key={i} className={styles.tag} data-testid={`tag-${id}-${i}`}>{label(list, i)}</span>)}</div> : <>Sin seleccion</>;

const LISTS: Partial<Record<ClientCoreFieldKey, [readonly (readonly [string, string])[], string]>> = {
  currentNetworks: [NETWORKS, "current"], targetNetworks: [NETWORKS, "target"], advertisingPlatforms: [AD_PLATFORMS, "ads"], services: [SERVICES, "services"],
};

export default function ProfileDetails({ profile, id }: { profile: ClientCompanyProfile; id: string }) {
  const info = profile.information as unknown as Record<string, unknown>;
  const t = (v: unknown) => (typeof v === "string" && v.trim()) || "No indicado";
  const order = profile.form ? profile.form.coreFields : CORE_ORDER.map(key => ({ key, label: CORE_LABELS[key], enabled: true }));
  const known = new Set(profile.form?.customFields.map(f => f.id));
  const answers = profile.answers ?? {};
  const extraVal = (v: unknown) => {
    if (typeof v === "boolean") return v ? "Si" : "No";
    if (Array.isArray(v)) return v.length ? <div className={styles.tags}>{v.map(x => <span key={String(x)} className={styles.tag}>{String(x)}</span>)}</div> : "Sin seleccion";
    if (v === undefined || v === null || v === "") return "No indicado";
    return String(v);
  };
  const coreVal = (k: ClientCoreFieldKey) => {
    const v = info[k];
    const l = LISTS[k];
    if (l) return <Tags list={l[0]} items={(v as string[]) ?? []} id={`${id}-${l[1]}`} />;
    if (k === "videoProduction") return label(VIDEO_OPTIONS, String(v));
    return t(v);
  };
  const hasValue = (k: ClientCoreFieldKey) => { const v = info[k]; return Array.isArray(v) ? v.length > 0 : k === "videoProduction" ? v !== "undecided" : typeof v === "string" && v.trim() !== ""; };
  return (
    <dl className={styles.dl} data-testid={`profile-details-${id}`}>
      {order.filter(c => c.enabled || hasValue(c.key)).map(c => (
        <div key={c.key} data-testid={`detail-core-${id}-${c.key}`}><dt>{c.label}</dt><dd>{coreVal(c.key)}</dd></div>
      ))}
      {(profile.form?.customFields ?? []).map(f => (
        <div key={f.id} data-testid={`detail-extra-${id}-${f.id}`}><dt>{f.label}</dt><dd>{extraVal(answers[f.id])}</dd></div>
      ))}
      {Object.keys(answers).filter(k => !known.has(k)).map(k => (
        <div key={k} data-testid={`detail-extra-${id}-${k}`}><dt>{k}</dt><dd>{extraVal(answers[k])}</dd></div>
      ))}
      <dt>Recibido</dt><dd>{new Date(profile.createdAt).toLocaleString()}</dd>
      {profile.updatedAt && <><dt>Ultima edicion</dt><dd data-testid={`text-updated-${id}`}>{new Date(profile.updatedAt).toLocaleString()}</dd></>}
    </dl>
  );
}
