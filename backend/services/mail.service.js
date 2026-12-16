// backend/services/mail.service.js
const nodemailer = require('nodemailer');

const getEmailApiKey = () => String(process.env.EMAIL_API_KEY || process.env.RESEND_API_KEY || process.env.BREVO_API_KEY || process.env.SENDGRID_API_KEY || '').trim();

const isSmtpConfigured = () => {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
};

const isEmailConfigured = () => {
  return Boolean(getEmailApiKey() || isSmtpConfigured());
};

const detectProvider = (apiKey) => {
  const explicit = String(process.env.EMAIL_PROVIDER || '').toLowerCase().trim();
  if (explicit) return explicit;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(apiKey)) return 'web3forms';
  if (apiKey.startsWith('re_')) return 'resend';
  if (apiKey.startsWith('xkeysib-')) return 'brevo';
  if (apiKey.startsWith('SG.')) return 'sendgrid';
  return 'resend';
};

const sendViaApiKey = async ({ apiKey, to, subject, text, html, replyTo }) => {
  const provider = detectProvider(apiKey);
  const fromAddr = process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || 'onboarding@resend.dev';
  const htmlBody = html || `<div style="font-family:sans-serif;line-height:1.5;color:#172B4D;">${String(text || '').replace(/\n/g, '<br/>')}</div>`;

  if (provider === 'web3forms') {
    return {
      sent: false,
      notConfigured: true,
      error: 'Web3Forms is a browser-side API; sending from frontend.'
    };
  }

  if (provider === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [String(to).trim()],
        reply_to: replyTo || undefined,
        subject: subject || 'HRMS Mail Notification',
        text: text || '',
        html: htmlBody
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { sent: false, error: data.message || `Resend API error (${res.status})` };
    }
    return { sent: true, messageId: data.id || 'resend-ok' };
  }

  if (provider === 'brevo') {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        sender: { email: fromAddr },
        to: [{ email: String(to).trim() }],
        subject: subject || 'HRMS Mail Notification',
        textContent: text || '',
        htmlContent: htmlBody
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { sent: false, error: data.message || `Brevo API error (${res.status})` };
    }
    return { sent: true, messageId: data.messageId || 'brevo-ok' };
  }

  if (provider === 'sendgrid') {
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: String(to).trim() }] }],
        from: { email: fromAddr },
        subject: subject || 'HRMS Mail Notification',
        content: [
          { type: 'text/plain', value: text || '' },
          { type: 'text/html', value: htmlBody }
        ]
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { sent: false, error: errText || `SendGrid API error (${res.status})` };
    }
    return { sent: true, messageId: res.headers.get('x-message-id') || 'sendgrid-ok' };
  }

  return { sent: false, error: `Unsupported EMAIL_PROVIDER: ${provider}` };
};

const createTransporter = () => {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
};

/**
 * Send a real email via Email Access Key (Resend/Brevo/SendGrid) OR Nodemailer SMTP.
 * Returns { sent: boolean, messageId?: string, error?: string }
 */
const sendEmail = async ({ to, subject, text, html, replyTo }) => {
  if (!to || !String(to).includes('@')) {
    return { sent: false, error: 'Valid recipient email address is required.' };
  }

  const apiKey = getEmailApiKey();
  if (apiKey) {
    try {
      return await sendViaApiKey({ apiKey, to, subject, text, html, replyTo });
    } catch (err) {
      return { sent: false, error: err.message || 'Email API delivery failed.' };
    }
  }

  if (!isSmtpConfigured()) {
    return {
      sent: false,
      notConfigured: true,
      error: 'Email access key (EMAIL_API_KEY) or SMTP credentials are not configured in backend/.env'
    };
  }

  try {
    const transporter = createTransporter();
    const fromAddr = process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER;
    const info = await transporter.sendMail({
      from: fromAddr,
      to: String(to).trim(),
      replyTo: replyTo || undefined,
      subject: subject || 'HRMS Mail Notification',
      text: text || '',
      html: html || `<div style="font-family:sans-serif;line-height:1.5;color:#172B4D;">${String(text || '').replace(/\n/g, '<br/>')}</div>`
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    return { sent: false, error: err.message || 'SMTP delivery failed.' };
  }
};

module.exports = {
  isSmtpConfigured,
  isEmailConfigured,
  sendEmail
};
