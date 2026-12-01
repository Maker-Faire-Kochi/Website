import { sendMail } from './mailer'

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const LOGO_URL = 'https://makerfaire.in/img/logo/mf-kochi-long.png'
const SITE_URL = 'https://makerfaire.in/makewithmakey'

function sprintMailShell(subject: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F6F6F3;font-family:Inter,system-ui,sans-serif;color:#222222;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:2px solid #222222;">
          <tr><td style="height:6px;background:#2B19D9;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr>
            <td style="padding:24px 28px 16px;">
              <img src="${LOGO_URL}" alt="Maker Faire Kochi" width="180" style="display:block;height:auto;" />
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 28px;font-size:15px;line-height:1.6;color:#222222;">
              ${bodyHtml}
              <p style="margin:24px 0 0;font-size:13px;color:#555555;">
                Make with Makey · Maker Faire Kochi 2027<br />
                <a href="${SITE_URL}" style="color:#2B19D9;">${SITE_URL}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export async function sendSprintReviewMail(params: {
  to: string
  name: string
  projectTitle: string
  week: number
  decision: 'accepted' | 'requires_action' | 'rejected'
  note?: string
  passportHandle?: string
}): Promise<boolean> {
  const safeName = escapeHtml(params.name)
  const safeTitle = escapeHtml(params.projectTitle)
  const safeNote = params.note ? escapeHtml(params.note) : ''

  if (params.decision === 'accepted') {
    const subject = `Week ${params.week} build accepted — ${params.projectTitle}`
    const passportLink = params.passportHandle
      ? `${SITE_URL}/passport/${encodeURIComponent(params.passportHandle)}`
      : `${SITE_URL}/passport`
    const text = [
      `Hi ${params.name},`,
      '',
      `Your Week ${params.week} submission "${params.projectTitle}" has been accepted!`,
      'Your Maker Passport has been stamped.',
      `View your passport: ${passportLink}`,
      '',
      'Maker Faire Kochi Team',
    ].join('\n')

    const html = sprintMailShell(
      subject,
      `Your Week ${params.week} build has been accepted and stamped.`,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#2B19D9;">Week ${params.week} build accepted</h1>
       <p style="margin:0 0 12px;">Hi ${safeName},</p>
       <p style="margin:0 0 12px;">Your submission <strong>${safeTitle}</strong> for Week ${params.week} has been accepted. Your Maker Passport has been stamped.</p>
       ${safeNote ? `<p style="margin:0 0 16px;padding:12px;background:#F6F6F3;border-left:3px solid #2B19D9;"><strong>Reviewer note:</strong> ${safeNote}</p>` : ''}
       <p style="margin:18px 0 0;"><a href="${passportLink}" style="display:inline-block;padding:12px 18px;background:#C4121A;color:#FFFFFF;text-decoration:none;font-weight:700;text-transform:uppercase;font-size:13px;">Open Maker Passport</a></p>`,
    )

    return sendMail({ to: params.to, subject, text, html })
  }

  const subject = `Week ${params.week} build needs changes — ${params.projectTitle}`
  const submitLink = `${SITE_URL}/submit?week=${params.week}`
  const text = [
    `Hi ${params.name},`,
    '',
    `Your Week ${params.week} submission "${params.projectTitle}" needs a few changes before it can be stamped:`,
    '',
    params.note || 'Please review the documentation checklist and resubmit.',
    '',
    `Resubmit here: ${submitLink}`,
    '',
    'Maker Faire Kochi Team',
  ].join('\n')

  const html = sprintMailShell(
    subject,
    `Changes requested for your Week ${params.week} submission.`,
    `<h1 style="margin:0 0 12px;font-size:20px;color:#C4121A;">Changes requested for Week ${params.week}</h1>
     <p style="margin:0 0 12px;">Hi ${safeName},</p>
     <p style="margin:0 0 12px;">A reviewer checked <strong>${safeTitle}</strong> and requested the following updates:</p>
     <p style="margin:0 0 16px;padding:12px;background:#F6F6F3;border-left:3px solid #C4121A;">${safeNote}</p>
     <p style="margin:18px 0 0;"><a href="${submitLink}" style="display:inline-block;padding:12px 18px;background:#C4121A;color:#FFFFFF;text-decoration:none;font-weight:700;text-transform:uppercase;font-size:13px;">Update &amp; resubmit</a></p>`,
  )

  return sendMail({ to: params.to, subject, text, html })
}
