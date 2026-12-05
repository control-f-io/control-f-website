const portalOrigin = "https://control-f-customer-portal.rapid-silence-2113.workers.dev";
export const portalLogoId = "control-f-logo";

// Resolved page wash and foil from design-system/assets/css/tokens.css.
const pageWash = "linear-gradient(180deg,#CFCFD2 0%,#E1E4E7 43.90%,#F3F8F7 82.93%,#FFFFFF 100%)";
const foil = "linear-gradient(116.57deg,#FFFFFF 0%,#C5EBE2 17.07%,#B9E3EB 36.59%,#B8D7F1 56.10%,#B8CCF3 78.05%,#BEBFF0 100%)";

const messages = {
  de: {
    portal: "Kundenportal",
    validity: "Der Link ist einmalig und 10 Minuten gültig.",
    unsolicited: "Falls Sie diese E-Mail nicht angefordert haben, können Sie sie ignorieren.",
    magic: {
      title: "Im Kundenportal anmelden",
      subject: "Im Kundenportal anmelden",
      preview: "Ihr Anmeldelink ist einmalig und 10 Minuten gültig.",
      intro: "Über diesen Link melden Sie sich direkt in Ihrem Kundenportal an.",
      action: "Jetzt anmelden",
    },
    reset: {
      title: "Passwort festlegen",
      subject: "Passwort fürs Kundenportal festlegen",
      preview: "Legen Sie Ihr Passwort fest oder setzen Sie es zurück. Der Link ist 10 Minuten gültig.",
      intro: "Mit diesem Link können Sie Ihr Passwort festlegen oder zurücksetzen.",
      action: "Passwort festlegen",
    },
  },
  en: {
    portal: "Customer portal",
    validity: "This link can be used once and expires in 10 minutes.",
    unsolicited: "If you didn’t request this email, you can ignore it.",
    magic: {
      title: "Sign in to your customer portal",
      subject: "Sign in to your customer portal",
      preview: "Your sign-in link expires in 10 minutes.",
      intro: "Use this link to sign in to your Control-F customer portal.",
      action: "Sign in",
    },
    reset: {
      title: "Set your password",
      subject: "Set your customer portal password",
      preview: "Set or reset your password. This link expires in 10 minutes.",
      intro: "Use this link to set or reset your Control-F customer portal password.",
      action: "Set password",
    },
  },
};

// Delivery status also includes recent messages sent before the subject update.
export const portalSubjects = new Set([
  ...Object.values(messages).flatMap(({ magic, reset }) => [magic.subject, reset.subject]),
  "Control-F · Im Kundenportal anmelden",
  "Control-F · Passwort für das Kundenportal festlegen",
]);

// The caller validates the token and kind before using them in the URL.
export function portalEmail(kind, token, hasLogo, language = "de") {
  const { portal, validity, unsolicited, [kind]: message } = messages[language];
  const { title, subject, preview, intro, action } = message;
  const link = `${portalOrigin}/?lang=${language}#${kind}=${token}`;
  const brand = hasLogo
    ? `<img src="cid:${portalLogoId}" alt="Control-F" width="132" style="display:block;width:132px;max-width:100%;height:auto;border:0;color:#FFFFFF;font-size:20px;font-weight:bold;">`
    : `<span style="color:#FFFFFF;font-size:20px;font-weight:bold;">Control-F</span>`;
  const text = [title, intro, `${action}\n${link}`, validity, unsolicited, "Control-F GmbH"].join("\n\n");
  const html = `<!doctype html>
<html lang="${language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${title}</title>
  <style>
    @media (prefers-color-scheme: dark) {
      .cf-email-canvas, .cf-email-page { background-color: #171717 !important; }
      .cf-email-page {
        background-image: linear-gradient(180deg,#131322 0%,#111A22 43.90%,#1E2322 82.93%,#171717 100%) !important;
      }
      .cf-email-body { background-color: #222222 !important; }
      .cf-email-ink { color: #FFFFFF !important; }
      .cf-email-muted { color: #CFCFCF !important; }
    }
  </style>
</head>
<body class="cf-email-canvas" style="margin:0;padding:0;background-color:#FFFFFF;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${preview}</div>
  <table class="cf-email-page" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E1E4E7" style="background-color:#E1E4E7;background:${pageWash};">
    <tr><td align="center" style="padding:24px 12px 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
        <tr><td bgcolor="#000000" style="background-color:#000000;padding:18px 22px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td valign="middle">${brand}</td>
              <td align="right" valign="middle" style="color:#FFFFFF;font:12px/1.4 'Geist Mono','Courier New',monospace;">${portal}</td>
            </tr>
          </table>
        </td></tr>
        <tr><td class="cf-email-body cf-email-ink" bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#111111;padding:30px 22px 28px;">
          <h1 class="cf-email-ink" style="margin:0 0 14px;color:#111111;font-size:28px;line-height:1.15;font-weight:700;letter-spacing:-0.02em;">${title}</h1>
          <p class="cf-email-ink" style="margin:0 0 22px;color:#111111;font-size:16px;line-height:1.55;">${intro}</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0">
            <tr><td bgcolor="#D5E7F6" style="background-color:#D5E7F6;background:${foil};mso-padding-alt:13px 18px;">
              <a href="${link}" style="display:inline-block;padding:13px 18px;color:#000000;font:700 15px/20px Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;text-decoration:none;mso-padding-alt:0;">${action}</a>
            </td></tr>
          </table>
          <p class="cf-email-ink" style="margin:24px 0 6px;color:#111111;font-size:14px;line-height:1.5;font-weight:700;">${validity}</p>
          <p class="cf-email-muted" style="margin:0;color:#484848;font-size:14px;line-height:1.5;">${unsolicited}</p>
        </td></tr>
        <tr><td class="cf-email-muted" style="padding:16px 22px 0;color:#484848;font:12px/1.5 'Geist Mono','Courier New',monospace;">Control-F GmbH</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}
