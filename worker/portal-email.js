const portalOrigin = "https://control-f-customer-portal.rapid-silence-2113.workers.dev";
export const portalLogoId = "control-f-logo";

const messages = {
  magic: {
    title: "Im Kundenportal anmelden",
    subject: "Control-F · Im Kundenportal anmelden",
    intro: "Über diesen Link melden Sie sich direkt in Ihrem Kundenportal an.",
    action: "Kundenportal öffnen",
  },
  reset: {
    title: "Passwort festlegen",
    subject: "Control-F · Passwort für das Kundenportal festlegen",
    intro: "Über diesen Link können Sie ein Passwort für Ihr Kundenportal festlegen oder Ihr bisheriges Passwort ändern.",
    action: "Passwort festlegen",
  },
};

export const portalSubjects = new Set(Object.values(messages).map(({ subject }) => subject));

// The caller validates the token and kind before using them in the URL.
export function portalEmail(kind, token, hasLogo) {
  const { title, subject, intro, action } = messages[kind];
  const link = `${portalOrigin}/#${kind}=${token}`;
  const validity = "Der Link ist einmalig und 10 Minuten gültig.";
  const unsolicited = "Falls Sie diese E-Mail nicht angefordert haben, können Sie sie ignorieren.";
  const brand = hasLogo
    ? `<img src="cid:${portalLogoId}" alt="Control-F" width="132" style="display:block;width:132px;max-width:100%;height:auto;border:0;color:#FFFFFF;font-size:20px;font-weight:bold;">`
    : `<span style="color:#FFFFFF;font-size:20px;font-weight:bold;">Control-F</span>`;
  const text = [title, intro, `${action}\n${link}`, validity, unsolicited, "Control-F GmbH"].join("\n\n");
  const html = `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${title}</title>
  <style>
    @media (prefers-color-scheme: dark) {
      .cf-email-page { background-color: #171717 !important; }
      .cf-email-body { background-color: #222222 !important; }
      .cf-email-ink { color: #FFFFFF !important; }
      .cf-email-muted { color: #CFCFCF !important; }
    }
  </style>
</head>
<body class="cf-email-page" style="margin:0;padding:0;background-color:#EEEEEE;">
  <table class="cf-email-page" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EEEEEE" style="background-color:#EEEEEE;">
    <tr><td align="center" style="padding:24px 12px 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
        <tr><td bgcolor="#000000" style="background-color:#000000;padding:18px 22px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td valign="middle">${brand}</td>
              <td align="right" valign="middle" style="color:#FFFFFF;font:12px/1.4 'Geist Mono','Courier New',monospace;">Kundenportal</td>
            </tr>
          </table>
        </td></tr>
        <tr><td class="cf-email-body cf-email-ink" bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#111111;padding:30px 22px 28px;">
          <h1 class="cf-email-ink" style="margin:0 0 14px;color:#111111;font-size:28px;line-height:1.15;font-weight:700;letter-spacing:-0.02em;">${title}</h1>
          <p class="cf-email-ink" style="margin:0 0 22px;color:#111111;font-size:16px;line-height:1.55;">${intro}</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0">
            <tr><td bgcolor="#E1FF00" style="background-color:#E1FF00;mso-padding-alt:13px 18px;">
              <a href="${link}" style="display:inline-block;padding:13px 18px;color:#000000;background-color:#E1FF00;font:700 15px/20px Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;text-decoration:none;mso-padding-alt:0;">${action}</a>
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
