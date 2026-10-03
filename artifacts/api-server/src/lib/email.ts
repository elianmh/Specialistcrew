import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.hostinger.com",
  port: Number(process.env.SMTP_PORT) || 465,
  secure: (Number(process.env.SMTP_PORT) || 465) === 465,
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const FROM = process.env.SMTP_FROM || "Specialist Crew <main@myspecialistcrew.com>";
const NOTIFY = process.env.NOTIFY_EMAIL || "main@myspecialistcrew.com";

/* ── Shared layout ── */
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character] || character);
}

function layout(body: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  body { margin:0; padding:0; background:#f4f4f5; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; }
  .wrap { max-width:560px; margin:40px auto; background:#fff; border-radius:12px; overflow:hidden; box-shadow:0 4px 20px rgba(0,0,0,0.07); }
  .header { background:#0a0a0a; padding:28px 36px; }
  .header img { height:32px; }
  .header-text { color:#fff; font-size:1.15rem; font-weight:700; letter-spacing:-0.02em; margin-top:6px; }
  .body { padding:32px 36px; color:#374151; font-size:0.95rem; line-height:1.7; }
  .body h2 { margin:0 0 12px; color:#0a0a0a; font-size:1.25rem; font-weight:700; letter-spacing:-0.02em; }
  .body p { margin:0 0 14px; }
  .highlight { background:#fdf2f0; border-left:3px solid #f84125; padding:14px 18px; border-radius:0 8px 8px 0; margin:18px 0; font-size:0.9rem; }
  .field { display:block; margin-bottom:6px; }
  .field strong { color:#111; }
  .btn { display:inline-block; margin-top:18px; padding:12px 26px; background:#f84125; color:#fff !important; text-decoration:none; border-radius:8px; font-weight:600; font-size:0.9rem; }
  .footer { padding:20px 36px; border-top:1px solid #f3f4f6; color:#9ca3af; font-size:0.78rem; line-height:1.6; }
</style>
</head>
<body>
<div class="wrap">
  <div class="header">
    <div class="header-text">SC — Specialist Crew</div>
  </div>
  <div class="body">${body}</div>
  <div class="footer">
    Specialist Crew LLC · Fort Myers, Florida, USA<br />
    <a href="https://myspecialistcrew.com" style="color:#f84125;">myspecialistcrew.com</a> ·
    <a href="mailto:main@myspecialistcrew.com" style="color:#f84125;">main@myspecialistcrew.com</a>
  </div>
</div>
</body>
</html>`;
}

/* ── 1. Client confirmation — new lead from funnel ── */
export async function sendLeadConfirmation(lead: {
  name: string;
  email: string | null;
  phone?: string | null;
  service?: string | null;
  budget?: string | null;
  timeframe?: string | null;
}) {
  if (!lead.email) return;
  const body = `
    <h2>We got your request, ${lead.name.split(" ")[0]}! 🚀</h2>
    <p>Thanks for reaching out to <strong>Specialist Crew</strong>. We've received your information and one of our specialists will contact you within <strong>24 hours</strong> to discuss next steps.</p>
    <div class="highlight">
      ${lead.service ? `<span class="field"><strong>Service:</strong> ${lead.service}</span>` : ""}
      ${lead.budget ? `<span class="field"><strong>Budget:</strong> ${lead.budget}</span>` : ""}
      ${lead.timeframe ? `<span class="field"><strong>Timeline:</strong> ${lead.timeframe}</span>` : ""}
    </div>
    <p>In the meantime, feel free to reply to this email or reach us directly:</p>
    <p>📞 <strong>+1 (239) 710-5099</strong> &nbsp;|&nbsp; 💬 <a href="https://wa.me/12397105099" style="color:#f84125;">WhatsApp</a></p>
    <a href="https://myspecialistcrew.com" class="btn">Visit our website →</a>
  `;
  await transporter.sendMail({
    from: FROM,
    to: lead.email,
    subject: `We received your request — Specialist Crew`,
    html: layout(body),
  });
}

/* ── 2. Internal admin notification — new lead ── */
export async function sendLeadNotification(lead: {
  name: string;
  email: string | null;
  phone?: string | null;
  company?: string | null;
  service?: string | null;
  budget?: string | null;
  timeframe?: string | null;
  source?: string | null;
  notes?: string | null;
}) {
  const body = `
    <h2>🔔 New lead: ${lead.name}</h2>
    <p>A new lead just came in through the website.</p>
    <div class="highlight">
      <span class="field"><strong>Name:</strong> ${lead.name}</span>
      ${lead.email ? `<span class="field"><strong>Email:</strong> ${lead.email}</span>` : ""}
      ${lead.phone ? `<span class="field"><strong>Phone:</strong> ${lead.phone}</span>` : ""}
      ${lead.company ? `<span class="field"><strong>Company:</strong> ${lead.company}</span>` : ""}
      ${lead.service ? `<span class="field"><strong>Service:</strong> ${lead.service}</span>` : ""}
      ${lead.budget ? `<span class="field"><strong>Budget:</strong> ${lead.budget}</span>` : ""}
      ${lead.timeframe ? `<span class="field"><strong>Timeline:</strong> ${lead.timeframe}</span>` : ""}
      ${lead.source ? `<span class="field"><strong>Source:</strong> ${lead.source}</span>` : ""}
      ${lead.notes ? `<span class="field"><strong>Notes:</strong> ${lead.notes}</span>` : ""}
    </div>
    <a href="https://myspecialistcrew.com/admin" class="btn">Open Admin Panel →</a>
  `;
  await transporter.sendMail({
    from: FROM,
    to: NOTIFY,
    subject: `New lead: ${lead.name}`,
    html: layout(body),
  });
}

/* ── 3. Client portal — request received confirmation ── */
export async function sendRequestConfirmation(user: {
  name: string;
  email: string | null;
}, request: {
  title: string;
  description?: string | null;
}) {
  if (!user.email) return;
  const body = `
    <h2>Request received, ${user.name.split(" ")[0]}!</h2>
    <p>We've received your project request and our team will review it shortly.</p>
    <div class="highlight">
      <span class="field"><strong>Request:</strong> ${request.title}</span>
      ${request.description ? `<span class="field"><strong>Details:</strong> ${request.description}</span>` : ""}
    </div>
    <p>You can track the status of your request any time from your <strong>Client Portal</strong>.</p>
    <a href="https://myspecialistcrew.com/portal" class="btn">Go to Client Portal →</a>
  `;
  await transporter.sendMail({
    from: FROM,
    to: user.email,
    subject: `Request received — Specialist Crew`,
    html: layout(body),
  });
}

/* ── 4. Invoice notification ── */
export async function sendInvoiceNotification(client: {
  name: string;
  email: string | null;
}, invoice: {
  title: string;
  amount: string | number;
  currency: string;
  dueDate?: string | null;
}) {
  if (!client.email) return;
  const amount = `${invoice.currency} ${Number(invoice.amount).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  const body = `
    <h2>Invoice from Specialist Crew</h2>
    <p>Hi ${client.name.split(" ")[0]}, you have a new invoice ready for review.</p>
    <div class="highlight">
      <span class="field"><strong>Project:</strong> ${invoice.title}</span>
      <span class="field"><strong>Amount:</strong> ${amount}</span>
      ${invoice.dueDate ? `<span class="field"><strong>Due:</strong> ${invoice.dueDate}</span>` : ""}
    </div>
    <p>Please log in to your Client Portal to view and pay your invoice.</p>
    <a href="https://myspecialistcrew.com/portal" class="btn">View Invoice →</a>
  `;
  await transporter.sendMail({
    from: FROM,
    to: client.email,
    subject: `Invoice: ${invoice.title} — Specialist Crew`,
    html: layout(body),
  });
}

/* ── 5. Team member welcome email ── */
export async function sendTeamUserWelcome(user: {
  name: string;
  email: string;
  password?: string;
}) {
  const safeName = escapeHtml(user.name);
  const safeEmail = escapeHtml(user.email);
  const firstName = safeName.split(" ")[0] || safeName;
  const credentials = user.password
    ? `<span class="field"><strong>Temporary password:</strong> ${escapeHtml(user.password)}</span>`
    : `<span class="field"><strong>Password:</strong> Your existing Specialist Crew password was not changed.</span>`;
  const body = `
    <h2>Welcome to Specialist Crew, ${firstName}!</h2>
    <p>Your team administrator created an account for you in the Specialist Crew admin panel.</p>
    <div class="highlight">
      <span class="field"><strong>Login email:</strong> ${safeEmail}</span>
      ${credentials}
    </div>
    <p>Use these details to sign in. If a temporary password was provided, change it after your first login and do not share it with anyone.</p>
    <a href="https://myspecialistcrew.com/sign-in" class="btn">Sign in to Specialist Crew →</a>
  `;
  await transporter.sendMail({
    from: FROM,
    to: user.email,
    subject: "Your Specialist Crew team account",
    html: layout(body),
  });
}

/* ── 6. Admin — new user signed up ── */
export async function sendSignupNotification(
  user:  { name: string; email: string },
  adminEmail: string,
) {
  const body = `
    <h2>👤 New sign-up: ${user.name}</h2>
    <p>A new user just created an account on <strong>Specialist Crew</strong>.</p>
    <div class="highlight">
      <span class="field"><strong>Name:</strong> ${user.name}</span>
      <span class="field"><strong>Email:</strong> ${user.email}</span>
      <span class="field"><strong>Time:</strong> ${new Date().toLocaleString("en-US", { timeZone: "America/New_York" })} ET</span>
    </div>
    <a href="https://myspecialistcrew.com/admin#clients" class="btn">View in Admin Panel →</a>
  `;
  await transporter.sendMail({
    from: FROM,
    to: adminEmail,
    subject: `New sign-up: ${user.name} (${user.email})`,
    html: layout(body),
  });
}

/* ── 7. Admin — existing user signed in ── */
export async function sendSigninNotification(
  user:  { name: string; email: string },
  adminEmail: string,
) {
  const body = `
    <h2>🔑 Sign-in: ${user.name}</h2>
    <p>A user just signed in to <strong>Specialist Crew</strong>.</p>
    <div class="highlight">
      <span class="field"><strong>Name:</strong> ${user.name}</span>
      <span class="field"><strong>Email:</strong> ${user.email}</span>
      <span class="field"><strong>Time:</strong> ${new Date().toLocaleString("en-US", { timeZone: "America/New_York" })} ET</span>
    </div>
    <a href="https://myspecialistcrew.com/admin#clients" class="btn">View in Admin Panel →</a>
  `;
  await transporter.sendMail({
    from: FROM,
    to: adminEmail,
    subject: `Sign-in: ${user.name} (${user.email})`,
    html: layout(body),
  });
}

export async function sendClientFormEmail(job: { id: string; recipient: string; subject: string; body: string; reviewUrl: string | null }) {
  const review = job.reviewUrl ? `<p><a href="${escapeHtml(job.reviewUrl)}">Revisar en Formularios</a></p>` : "";
  await transporter.sendMail({
    from: FROM, to: job.recipient, subject: job.subject,
    messageId: `<form-${job.id.replace(/[^a-zA-Z0-9-]/g, "-")}@myspecialistcrew.com>`,
    text: job.body + (job.reviewUrl ? `\n\nRevisar: ${job.reviewUrl}` : ""),
    html: layout(`<div style="white-space:pre-wrap">${escapeHtml(job.body)}</div>${review}`),
  });
}

export function clientFormNotificationAddress() { return NOTIFY; }

export { transporter };
