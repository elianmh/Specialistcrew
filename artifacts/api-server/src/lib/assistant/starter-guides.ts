import { guideInput } from "../call-guide-validation";
import type { GuideInput } from "../call-guide-validation";

const q = (id: string, label: string) => ({ id, label, type: "textarea" as const, required: false, options: [] });
const step = (id: string, title: string, instructions: string, questions: string[]) => ({
  id, title, instructions, questions: questions.map((label, index) => q(`${id}-q${index + 1}`, label)),
});
const base = [
  { id: "sc-starter-meta-ads", title: "Meta Ads — descubrimiento y propuesta", service: "Meta Ads",
    needs: ["¿Qué vende y a quién quiere llegar?", "¿En qué ciudades y en qué idioma atiende?", "¿Qué campañas, ofertas y activos tiene hoy?"],
    scope: ["¿Cómo recibe y responde los leads actualmente?", "¿Cuál es su capacidad de atender solicitudes?", "¿Qué inversión publicitaria y honorarios necesita evaluar por separado?"],
    instructions: "Revisar anuncios, oferta, landing y seguimiento como un sistema. No prometer volumen, costo por lead ni rentabilidad. Separar inversión publicitaria de honorarios." },
  { id: "sc-starter-web-design", title: "Web Design — diagnóstico y alcance", service: "Web Design",
    needs: ["¿Qué debe conseguir la web: solicitudes, citas o ventas?", "¿Tiene sitio, dominio, contenido y referencias?", "¿Qué público, ciudades e idiomas necesita atender?"],
    scope: ["¿Cuántas páginas y funciones necesita?", "¿Qué formularios, CRM, pagos o reservas habrá que integrar?", "¿Qué contenido entregará el cliente y quién aprueba el proyecto?"],
    instructions: "Distinguir lo incluido de funciones adicionales, hosting y mantenimiento. No asegurar posiciones en Google ni ventas garantizadas." },
  { id: "sc-starter-crm-ai", title: "CRM e IA — proceso, integraciones y permisos", service: "CRM + IA",
    needs: ["¿Dónde se pierden solicitudes o tareas hoy?", "¿Qué CRM, calendarios y canales usa?", "¿Cuántas personas participan y qué puede consultar cada una?"],
    scope: ["¿Qué tareas quiere automatizar y cuáles requieren confirmación?", "¿Qué integraciones y consentimientos están disponibles?", "¿Cuándo debe intervenir una persona y cómo se medirá el servicio?"],
    instructions: "Describir IA y automatizaciones según integraciones y permisos acordados. No prometer llamadas, mensajes o acceso a sistemas todavía no conectados." },
  { id: "sc-starter-follow-up", title: "Seguimiento — estimado, objeciones y próximo paso", service: "Seguimiento comercial",
    needs: ["¿Qué se acordó en la última llamada?", "¿Revisó el estimado y qué dudas tiene?", "¿Cambió la necesidad, el presupuesto o la fecha prevista?"],
    scope: ["¿Qué objeción concreta falta resolver?", "¿Quién decide y qué información necesita?", "¿Cuál será el próximo paso y cuándo volveremos a contactar?"],
    instructions: "Consultar el estimado y precios realmente registrados antes de hablar de importes. No inventar descuentos, exclusividad ni urgencia. Registrar decisión y siguiente paso." },
];
export const STARTER_GUIDES: Array<{ id: string; guide: GuideInput }> = base.map(item => ({
  id: item.id,
  guide: guideInput.parse({
    title: item.title, service: item.service, description: `${item.instructions} Plantilla reutilizable: el propietario puede editar pasos, preguntas y precios.`,
    archived: false, priceOptions: [],
    steps: [
      step(`${item.id}-intro`, "1. Apertura y permiso", "Presentarse, confirmar con quién hablamos y pedir unos minutos. No dar por hecha una contratación.", ["Nombre y cargo de la persona", "Empresa, teléfono e idioma preferido", "Motivo y objetivo de esta llamada"]),
      step(`${item.id}-needs`, "2. Necesidad y situación actual", item.instructions, item.needs),
      step(`${item.id}-scope`, "3. Alcance y condiciones", "Anotar respuestas gradualmente. Identificar lo pendiente de confirmar sin inventar información.", item.scope),
      step(`${item.id}-price`, "4. Presupuesto y propuesta", "Usar solo precios aprobados por el propietario. Si no existen opciones configuradas, registrar presupuesto y solicitar una cotización; no interpretar vacío como gratis.", ["Presupuesto indicado por el prospecto", "Servicio y alcance que se propondrán", "Precios revisados y condiciones pendientes de aprobación"]),
      step(`${item.id}-close`, "5. Cierre y nota de llamada", "Repetir lo entendido, acordar el próximo paso y guardar una nota revisada en la oportunidad.", ["Resumen de lo conversado y objeciones", "Resultado de la llamada", "Próximo paso, responsable y fecha acordada"]),
    ],
  }),
}));

export function promptForGuide(guide: Pick<GuideInput, "title" | "description" | "steps">) {
  return `Usa la guía "${guide.title}" para acompañarme durante esta llamada. ${guide.description}\n` +
    guide.steps.map(s => `${s.title}: ${s.instructions}\n${s.questions.map(q => `- ${q.label}`).join("\n")}`).join("\n\n") +
    "\nHaz una pregunta a la vez; conserva mis respuestas y distingue datos confirmados de pendientes. No inventes precios ni ejecutes cambios. Al terminar, prepara un resumen para revisar y guardar como nota en la oportunidad anclada; no copies todo el chat.";
}
