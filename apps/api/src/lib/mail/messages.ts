// Every email has one plain layout. Alerts say what changed, when, and what to do if it was not the
// reader, and never carry passwords, codes or a full phone number (FR-083).

export interface Message {
  subject: string;
  text: string;
  html: string;
}

const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const appUrl = () => process.env.APP_URL ?? "http://localhost:5173";

function layout(subject: string, lines: string[], link?: { url: string; label: string }): Message {
  const text = [...lines, ...(link ? [`${link.label}: ${link.url}`] : []), "pwr-bldr"].join("\n\n");
  const html = [
    ...lines.map((line) => `<p>${escape(line)}</p>`),
    ...(link ? [`<p><a href="${escape(link.url)}">${escape(link.label)}</a></p>`] : []),
    "<p>pwr-bldr</p>",
  ].join("\n");
  return { subject, text, html };
}

export function confirmEmail(token: string): Message {
  return layout(
    "Confirm your email",
    ["Confirm your email to finish creating your account.", "The link works once. If you did not register, ignore this email."],
    { url: `${appUrl()}/confirm-email?token=${encodeURIComponent(token)}`, label: "Confirm email" },
  );
}

export function resetEmail(token: string): Message {
  return layout(
    "Reset your password",
    ["Set a new password for your account. The link works once and expires after 1 hour.", "Didn't ask for this? Ignore the link: your password stays the same."],
    { url: `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`, label: "Set a new password" },
  );
}

export function emailCode(code: string): Message {
  return layout("Your code to change your email", [
    `Enter this code to use this address for your account: ${code}`,
    "It works once and expires after 1 hour. If you did not ask for it, ignore this email.",
  ]);
}

export function removalConfirmEmail(token: string): Message {
  return layout(
    "Confirm removing two-factor",
    [
      "Someone who passed the first step of signing in asked to remove two-factor authentication.",
      "Confirm to start a 7-day wait. The link works once and expires after 1 hour.",
      `If it was not you, ignore this email and reset your password at ${appUrl()}/forgot-password.`,
    ],
    { url: `${appUrl()}/two-factor-removal?token=${encodeURIComponent(token)}`, label: "Confirm removal" },
  );
}

export function removalStartedEmail(removeAt: Date, cancelToken: string): Message {
  return layout(
    "Two-factor will be removed",
    [
      `Two-factor authentication will be removed from your account on ${when(removeAt)}.`,
      "If you did not ask for this, cancel it now and reset your password.",
    ],
    { url: `${appUrl()}/two-factor-removal/cancel?token=${encodeURIComponent(cancelToken)}`, label: "Cancel the removal" },
  );
}

const when = (date: Date) => `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;

const resetAdvice = () =>
  `If it was not you, reset your password now at ${appUrl()}/forgot-password and check your account settings.`;

export function alert(what: string, date: Date = new Date(), advice: string = resetAdvice()): Message {
  return layout(what, [`${what} on ${when(date)}.`, "If this was you, you do not need to do anything.", advice]);
}
