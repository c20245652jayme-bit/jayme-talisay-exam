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
