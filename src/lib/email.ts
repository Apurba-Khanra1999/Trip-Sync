import { Resend } from "resend";

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

const resendClient = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function sendEmail({
  to,
  subject,
  html,
  text,
}: SendEmailInput): Promise<{ sent: boolean; id?: string }> {
  const from = process.env.EMAIL_FROM || "TripSync <noreply@tripsync.app>";

  if (!resendClient) {
    console.info("[TripSync Email Dev Fallback]", { to, subject, text });
    return { sent: false };
  }

  try {
    const result = await resendClient.emails.send({
      from,
      to,
      subject,
      html,
      text,
    });
    return { sent: true, id: result.data?.id };
  } catch (err) {
    console.error("[TripSync Email Error]", err);
    return { sent: false };
  }
}
