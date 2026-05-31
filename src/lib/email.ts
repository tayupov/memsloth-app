import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

function inviteEmailHtml({
  inviterName,
  workspaceName,
  inviteUrl,
}: {
  inviterName: string;
  workspaceName: string;
  inviteUrl: string;
}) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Join ${workspaceName} on Memsloth</title>
</head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111827;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;border:1px solid #e5e7eb;padding:40px;">
          <tr>
            <td>
              <p style="margin:0 0 8px;font-size:13px;color:#6b7280;letter-spacing:0.05em;text-transform:uppercase;">You've been invited</p>
              <h1 style="margin:0 0 24px;font-size:22px;font-weight:600;line-height:1.3;">Join <strong>${workspaceName}</strong> on Memsloth</h1>
              <p style="margin:0 0 32px;font-size:15px;line-height:1.6;color:#374151;">
                ${inviterName} has invited you to collaborate in their Memsloth workspace.
              </p>
              <a href="${inviteUrl}" style="display:inline-block;padding:12px 28px;background:#111827;color:#fff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:500;">
                Accept invite
              </a>
              <p style="margin:32px 0 0;font-size:13px;color:#9ca3af;">
                This invite expires in 2 days.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendInviteEmail({
  to,
  inviterName,
  workspaceName,
  inviteUrl,
}: {
  to: string;
  inviterName: string;
  workspaceName: string;
  inviteUrl: string;
}) {
  await resend.emails.send({
    from: "Memsloth <invites@memsloth.com>",
    to,
    subject: `${inviterName} invited you to ${workspaceName} on Memsloth`,
    html: inviteEmailHtml({ inviterName, workspaceName, inviteUrl }),
  });
}
