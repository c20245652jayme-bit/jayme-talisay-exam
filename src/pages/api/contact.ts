import type { APIRoute } from 'astro';

export const prerender = false;

const response = (status: number, body: { error?: string; success?: boolean }) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

export const POST: APIRoute = async ({ request }) => {
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return response(415, { error: 'Request body must be JSON.' });
  }

  if (Number(request.headers.get('content-length') ?? 0) > 10_000) {
    return response(413, { error: 'Message is too large.' });
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > 10_000) {
    return response(413, { error: 'Message is too large.' });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return response(400, { error: 'Request body must be valid JSON.' });
  }

  if (typeof payload !== 'object' || payload === null) {
    return response(400, { error: 'Contact details are required.' });
  }

  const fields = payload as Record<string, unknown>;
  const name = typeof fields.name === 'string' ? fields.name.trim() : '';
  const email = typeof fields.email === 'string' ? fields.email.trim() : '';
  const message = typeof fields.message === 'string' ? fields.message.trim() : '';
  const honeypot = typeof fields.website === 'string' ? fields.website.trim() : '';

  if (honeypot) {
    return response(400, { error: 'Submission was rejected.' });
  }
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 || !message || message.length > 5_000) {
    return response(400, { error: 'Check the name, email, and message fields.' });
  }

  const apiKey = import.meta.env.RESEND_API_KEY;
  const recipient = import.meta.env.CONTACT_TO_EMAIL;
  const sender =
    import.meta.env.CONTACT_FROM_EMAIL || 'Talisay Heritage <onboarding@resend.dev>';

  if (!apiKey || !recipient) {
    return response(503, { error: 'Email delivery is not configured on the server.' });
  }

  let resendResponse: Response;
  try {
    resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: email,
        subject: `Website message from ${name}`,
        text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
        html: `
          <div style="margin:0;padding:32px 16px;background:#f2dfbd;font-family:Arial,Helvetica,sans-serif;color:#3a281f;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;border-collapse:collapse;">
              <tr>
                <td style="padding:28px 32px;border-radius:16px 16px 0 0;background:#593a2e;color:#ffffff;">
                  <div style="font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:#ffad8b;">Minuluan Heritage Guide</div>
                  <h1 style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;">New website message</h1>
                </td>
              </tr>
              <tr>
                <td style="padding:32px;background:#fbf4e8;border:1px solid #e4d2b7;border-top:0;border-radius:0 0 16px 16px;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                    <tr>
                      <td style="padding:0 0 18px;width:70px;vertical-align:top;font-size:13px;font-weight:700;color:#755c4b;">Name</td>
                      <td style="padding:0 0 18px;font-size:15px;color:#3a281f;">${escapeHtml(name)}</td>
                    </tr>
                    <tr>
                      <td style="padding:0 0 22px;vertical-align:top;font-size:13px;font-weight:700;color:#755c4b;">Email</td>
                      <td style="padding:0 0 22px;font-size:15px;">
                        <a href="mailto:${escapeHtml(email)}" style="color:#593a2e;text-decoration:underline;">${escapeHtml(email)}</a>
                      </td>
                    </tr>
                  </table>
                  <div style="height:1px;background:#dfcdb1;"></div>
                  <p style="margin:22px 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#755c4b;">Message</p>
                  <div style="margin:0;padding:20px;border-radius:10px;background:#ffffff;border:1px solid #e4d2b7;font-size:15px;line-height:1.7;white-space:pre-wrap;">${escapeHtml(message)}</div>
                  <div style="margin-top:24px;padding-top:18px;border-top:1px solid #dfcdb1;font-size:12px;color:#755c4b;">
                    Sent from the Minuluan Heritage Guide contact form.
                  </div>
                </td>
              </tr>
            </table>
          </div>
        `,
      }),
    });
  } catch (error) {
    console.error('Could not reach the email service.', error);
    return response(502, { error: 'Could not reach the email service. Please try again.' });
  }

  if (!resendResponse.ok) {
    console.error('Email service rejected contact submission.', resendResponse.status);
    return response(502, {
      error: 'The email service could not send your message. Check the sender configuration.',
    });
  }

  return response(200, { success: true });
};
