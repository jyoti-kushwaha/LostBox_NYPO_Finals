export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

const ENTITIES = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

/** Names come from users, so escape everything that goes into the HTML version. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ENTITIES.get(char) ?? char);
}

function render(parts: { heading: string; intro: string; action: string; url: string; outro: string }): string {
  const heading = escapeHtml(parts.heading);
  const intro = escapeHtml(parts.intro);
  const action = escapeHtml(parts.action);
  const url = escapeHtml(parts.url);
  const outro = escapeHtml(parts.outro);
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#eceef1;font-family:Arial,Helvetica,sans-serif;color:#15171b">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">
      <p style="margin:0 0 24px;font-size:20px;font-weight:800">Lostbox</p>
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">${heading}</h1>
      <p style="margin:0 0 24px;font-size:16px;line-height:1.5;color:#464b54">${intro}</p>
      <a href="${url}" style="display:inline-block;background:#15171b;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${action}</a>
      <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#6f7581">${outro}</p>
      <p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#6f7581">If the button doesn't work, paste this link into your browser:<br><span style="word-break:break-all">${url}</span></p>
    </div>
  </body>
</html>`;
}

export function verificationEmail({ name, url }: { name: string; url: string }): EmailContent {
  const parts = {
    heading: `Hi ${name}, confirm your email`,
    intro: "Confirm this is your email address to finish setting up your Lostbox account.",
    action: "Confirm email",
    url,
    outro: "The link works for 24 hours. If you didn't sign up for Lostbox, you can ignore this email.",
  };
  return {
    subject: "Confirm your email for Lostbox",
    text: `${parts.heading}\n\n${parts.intro}\n\n${url}\n\n${parts.outro}`,
    html: render(parts),
  };
}

export function resetPasswordEmail({ name, url }: { name: string; url: string }): EmailContent {
  const parts = {
    heading: "Reset your password",
    intro: `Hi ${name}, someone asked to reset the password for your Lostbox account. If it was you, choose a new password.`,
    action: "Choose a new password",
    url,
    outro: "The link works for 1 hour. If you didn't ask for this, ignore this email and your password won't change.",
  };
  return {
    subject: "Reset your Lostbox password",
    text: `${parts.heading}\n\n${parts.intro}\n\n${url}\n\n${parts.outro}`,
    html: render(parts),
  };
}
