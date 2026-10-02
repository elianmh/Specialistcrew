import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ClientCompanyInformation } from "@workspace/api-client-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NETWORKS, VIDEO_OPTIONS, AD_PLATFORMS, SERVICES } from "../../lib/onboarding";
import styles from "../../styles/onboarding.module.css";

const net = z.enum(["facebook", "instagram", "tiktok", "youtube", "linkedin", "pinterest", "x", "whatsapp", "other"]);
export const schema = z.object({
  companyName: z.string().trim().min(1, "Indica el nombre de la empresa").max(200),
  contactName: z.string().trim().min(1, "Indica quien sera el contacto").max(200),
  phone: z.string().max(80),
  industry: z.string().max(200),
  website: z.string().max(500),
  socialLinks: z.string().max(4000),
  goals: z.string().max(6000),
  currentNetworks: z.array(net).max(10),
  targetNetworks: z.array(net).max(10),
  videoProduction: z.enum(["client", "crew", "both", "none", "undecided"]),
  advertisingPlatforms: z.array(z.enum(["meta", "google", "pinterest", "tiktok", "linkedin", "other"])).max(10),
  services: z.array(z.enum(["social_media", "video", "advertising", "website", "whatsapp_ai", "email_automation", "social_automation", "blog", "seo", "crm", "other"])).max(12),
});

function Chips({ form, name, options, testid }: { form: ReturnType<typeof useForm<ClientCompanyInformation>>; name: "currentNetworks" | "targetNetworks" | "advertisingPlatforms" | "services"; options: readonly (readonly [string, string])[]; testid: string }) {
  return (
    <FormField control={form.control} name={name} render={({ field }) => (
      <FormItem>
        <div className={styles.chips}>
          {options.map(([v, l]) => {
            const arr = field.value as string[];
            const on = arr.includes(v);
            return (
              <label key={v} className={`${styles.chip} ${on ? styles.chipOn : ""}`}>
                <input type="checkbox" checked={on} data-testid={`checkbox-${testid}-${v}`}
                  onChange={() => field.onChange(on ? arr.filter(x => x !== v) : [...arr, v])} />
                {l}
              </label>
            );
          })}
        </div>
        <FormMessage />
      </FormItem>
    )} />
  );
}

export default function CompanyProfileForm({ defaultCompany, submitting, error, onSubmit }: {
  defaultCompany: string; submitting: boolean; error: string | null; onSubmit: (v: ClientCompanyInformation) => void;
}) {
  const form = useForm<ClientCompanyInformation>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyName: defaultCompany, contactName: "", phone: "", industry: "", website: "", socialLinks: "", goals: "",
      currentNetworks: [], targetNetworks: [], videoProduction: "undecided", advertisingPlatforms: [], services: [],
    },
  });
  const text = (name: "companyName" | "contactName" | "phone" | "industry" | "website", lbl: string, ph = "", type = "text") => (
    <FormField control={form.control} name={name} render={({ field }) => (
      <FormItem>
        <FormLabel>{lbl}</FormLabel>
        <FormControl><Input {...field} type={type} placeholder={ph} data-testid={`input-${name}`} /></FormControl>
        <FormMessage />
      </FormItem>
    )} />
  );
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} data-testid="form-company-profile" noValidate>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Tu empresa</h2>
          <div className={`${styles.grid} ${styles.grid2}`}>
            {text("companyName", "Nombre de la empresa *")}
            {text("contactName", "Persona de contacto *")}
            {text("phone", "Telefono", "+1 ...", "tel")}
            {text("industry", "Industria o productos", "Ej. restaurante, ropa, servicios")}
          </div>
          <div className={styles.grid} style={{ marginTop: 12 }}>
            {text("website", "Sitio web", "https://")}
            <FormField control={form.control} name="goals" render={({ field }) => (
              <FormItem>
                <FormLabel>Que vendes y que quieres lograr</FormLabel>
                <FormControl><Textarea {...field} rows={5} placeholder="Productos, clientes ideales, metas de los proximos meses" data-testid="input-goals" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Redes que ya tienes</h2>
          <Chips form={form} name="currentNetworks" options={NETWORKS} testid="current-network" />
          <FormField control={form.control} name="socialLinks" render={({ field }) => (
            <FormItem style={{ marginTop: 12 }}>
              <FormLabel>Enlaces a tus perfiles</FormLabel>
              <FormControl><Textarea {...field} rows={3} placeholder="Un enlace por linea" data-testid="input-socialLinks" /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Redes que quieres tener</h2>
          <Chips form={form} name="targetNetworks" options={NETWORKS} testid="target-network" />
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Video</h2>
          <FormField control={form.control} name="videoProduction" render={({ field }) => (
            <FormItem>
              <div className={styles.grid}>
                {VIDEO_OPTIONS.map(([v, l]) => (
                  <label key={v} className={styles.radio}>
                    <input type="radio" name="videoProduction" value={v} checked={field.value === v}
                      onChange={() => field.onChange(v)} data-testid={`radio-video-${v}`} />
                    {l}
                  </label>
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )} />
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Plataformas de publicidad de interes</h2>
          <Chips form={form} name="advertisingPlatforms" options={AD_PLATFORMS} testid="ad-platform" />
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Servicios que te interesan</h2>
          <Chips form={form} name="services" options={SERVICES} testid="service" />
          <p className={styles.note} style={{ marginTop: 10 }}>
            Es una lista de intereses. No contrata ningun servicio: el Crew confirmara contigo el alcance.
          </p>
        </section>

        {error && <p className={styles.err} role="alert" data-testid="text-submit-error">{error}</p>}
        <button type="submit" className={styles.btn} disabled={submitting} data-testid="button-submit-profile" style={{ width: "100%" }}>
          {submitting ? "Guardando..." : "Enviar perfil y entrar al portal"}
        </button>
      </form>
    </Form>
  );
}
