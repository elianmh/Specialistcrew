import type { ClientCompanyProfile } from "@workspace/api-client-react";
import { NETWORKS, VIDEO_OPTIONS, AD_PLATFORMS, SERVICES, label } from "../../lib/onboarding";
import styles from "../../styles/onboarding.module.css";

const Tags = ({ list, items, id }: { list: readonly (readonly [string, string])[]; items: string[]; id: string }) =>
  items.length ? <div className={styles.tags}>{items.map(i => <span key={i} className={styles.tag} data-testid={`tag-${id}-${i}`}>{label(list, i)}</span>)}</div> : <>Sin seleccion</>;

export default function ProfileDetails({ profile, id }: { profile: ClientCompanyProfile; id: string }) {
  const i = profile.information;
  const t = (v: string) => v.trim() || "No indicado";
  return (
    <dl className={styles.dl} data-testid={`profile-details-${id}`}>
      <dt>Empresa</dt><dd>{i.companyName}</dd>
      <dt>Contacto</dt><dd>{i.contactName}</dd>
      <dt>Telefono</dt><dd>{t(i.phone)}</dd>
      <dt>Industria</dt><dd>{t(i.industry)}</dd>
      <dt>Sitio web</dt><dd>{t(i.website)}</dd>
      <dt>Perfiles sociales</dt><dd>{t(i.socialLinks)}</dd>
      <dt>Redes actuales</dt><dd><Tags list={NETWORKS} items={i.currentNetworks} id={`${id}-current`} /></dd>
      <dt>Redes deseadas</dt><dd><Tags list={NETWORKS} items={i.targetNetworks} id={`${id}-target`} /></dd>
      <dt>Video</dt><dd>{label(VIDEO_OPTIONS, i.videoProduction)}</dd>
      <dt>Publicidad</dt><dd><Tags list={AD_PLATFORMS} items={i.advertisingPlatforms} id={`${id}-ads`} /></dd>
      <dt>Intereses</dt><dd><Tags list={SERVICES} items={i.services} id={`${id}-services`} /></dd>
      <dt>Objetivos</dt><dd>{t(i.goals)}</dd>
      <dt>Recibido</dt><dd>{new Date(profile.createdAt).toLocaleString()}</dd>
    </dl>
  );
}
