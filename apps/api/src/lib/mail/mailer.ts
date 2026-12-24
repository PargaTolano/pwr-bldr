import nodemailer, { type Transporter } from "nodemailer";
import type { Message } from "./messages";

let transport: Transporter | undefined;

function smtp(): Transporter {
  const port = Number(process.env.SMTP_PORT ?? 1025);
  const user = process.env.SMTP_USER;
  return (transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "mail",
    port,
    secure: port === 465,
    auth: user ? { user, pass: process.env.SMTP_PASSWORD } : undefined,
  }));
}

export async function sendMail(to: string, message: Message): Promise<void> {
  await smtp().sendMail({ from: process.env.MAIL_FROM ?? "pwr-bldr <no-reply@pwr-bldr.local>", to, ...message });
}

/** An alert that cannot be sent is logged and never undoes the change (FR-083). */
export async function sendAlert(to: string, message: Message): Promise<void> {
  try {
    await sendMail(to, message);
  } catch (error) {
    console.error(`Could not send the alert "${message.subject}": ${(error as Error).message}`);
  }
}
