import dns from "dns";
import net from "net";
import nodemailer from "nodemailer";

const NETWORK_ERROR_CODES = new Set([
  "ETIMEDOUT",
  "ENETUNREACH",
  "ECONNREFUSED",
  "EHOSTUNREACH",
  "ESOCKET",
  "ECONNRESET",
]);

/**
 * Reads email credentials and sender metadata at call time (after dotenv loads).
 */
const getEmailConfig = () => {
  const emailUser = (process.env.EMAIL_USER || process.env.SMTP_EMAIL || "").trim();
  const emailPassword = (
    process.env.EMAIL_PASSWORD ||
    process.env.SMTP_PASSWORD ||
    ""
  ).trim();
  const fromEmail = (process.env.EMAIL_FROM_EMAIL || emailUser).trim();
  const fromName = (process.env.EMAIL_FROM_NAME || "MedCare").trim();
  const fromHeader = (
    process.env.EMAIL_FROM || (fromEmail ? `"${fromName}" <${fromEmail}>` : "")
  ).trim();

  return { emailUser, emailPassword, fromEmail, fromName, fromHeader };
};

/**
 * Performs a JSON POST over HTTPS with a strict timeout.
 */
const postJson = async (url, headers, body, providerName, timeoutMs = 10000) => {
  const response = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data?.message ||
      data?.error?.message ||
      data?.errors?.[0]?.message ||
      text ||
      `HTTP ${response.status}`;
    throw new Error(`${providerName} email failed (${response.status}): ${detail}`);
  }

  return data;
};

/**
 * Sends transactional email via Brevo HTTPS API (port 443).
 */
const sendViaBrevo = async ({ to, subject, html, config }) => {
  const apiKey = process.env.BREVO_API_KEY.trim();
  const senderEmail = (
    process.env.BREVO_SENDER_EMAIL || config.fromEmail
  ).trim();

  if (!senderEmail) {
    throw new Error(
      "EMAIL_USER or BREVO_SENDER_EMAIL must be configured to send via Brevo."
    );
  }

  await postJson(
    "https://api.brevo.com/v3/smtp/email",
    { accept: "application/json", "api-key": apiKey },
    {
      sender: { name: config.fromName, email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    },
    "Brevo"
  );
};

/**
 * Sends transactional email via Resend HTTPS API (port 443).
 */
const sendViaResend = async ({ to, subject, html, config }) => {
  const apiKey = process.env.RESEND_API_KEY.trim();
  const isConsumerMailbox = /@(gmail|googlemail|yahoo|outlook|hotmail)\.com$/i.test(
    config.fromEmail
  );
  const from = (
    process.env.RESEND_FROM ||
    process.env.EMAIL_FROM ||
    (config.fromEmail && !isConsumerMailbox
      ? `${config.fromName} <${config.fromEmail}>`
      : "MedCare <onboarding@resend.dev>")
  ).trim();

  await postJson(
    "https://api.resend.com/emails",
    { Authorization: `Bearer ${apiKey}` },
    { from, to: [to], subject, html },
    "Resend"
  );
};

/**
 * Sends transactional email via SendGrid HTTPS API (port 443).
 */
const sendViaSendGrid = async ({ to, subject, html, config }) => {
  const apiKey = process.env.SENDGRID_API_KEY.trim();
  const senderEmail = (
    process.env.SENDGRID_FROM_EMAIL || config.fromEmail
  ).trim();

  if (!senderEmail) {
    throw new Error(
      "EMAIL_USER or SENDGRID_FROM_EMAIL must be configured to send via SendGrid."
    );
  }

  await postJson(
    "https://api.sendgrid.com/v3/mail/send",
    { Authorization: `Bearer ${apiKey}` },
    {
      personalizations: [{ to: [{ email: to }] }],
      from: { email: senderEmail, name: config.fromName },
      subject,
      content: [{ type: "text/html", value: html }],
    },
    "SendGrid"
  );
};

/**
 * Sends email via Gmail REST API over HTTPS using OAuth2 refresh token.
 */
const sendViaGmailOAuth = async ({ to, subject, html, config }) => {
  const clientId = process.env.GMAIL_CLIENT_ID.trim();
  const clientSecret = process.env.GMAIL_CLIENT_SECRET.trim();
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN.trim();

  const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  });

  const tokenData = await tokenResp.json().catch(() => ({}));
  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(
      `Gmail OAuth token error: ${tokenData.error_description || tokenResp.status}`
    );
  }

  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
  const fromLine = config.fromHeader || config.emailUser;
  const mime = [
    ...(fromLine ? [`From: ${fromLine}`] : []),
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=UTF-8",
    "",
    html,
  ].join("\r\n");

  const raw = Buffer.from(mime, "utf8").toString("base64url");
  await postJson(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    { Authorization: `Bearer ${tokenData.access_token}` },
    { raw },
    "Gmail API"
  );
};

/**
 * Sends email via a custom HTTPS webhook (e.g. Google Apps Script Web App).
 */
const sendViaWebhook = async ({ to, subject, html, config }) => {
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL.trim();
  const secret = process.env.EMAIL_WEBHOOK_SECRET?.trim();

  const data = await postJson(
    webhookUrl,
    {},
    {
      to,
      subject,
      html,
      from: config.fromEmail,
      fromName: config.fromName,
      ...(secret ? { secret } : {}),
    },
    "Email webhook",
    12000
  );

  if (data && (data.success === false || data.ok === false)) {
    throw new Error(`Email webhook rejected request: ${data.message || "unknown error"}`);
  }
};

/**
 * Resolves an SMTP hostname strictly to an IPv4 address so Nodemailer v9+
 * cannot pick or fall back to an unreachable IPv6 address (ENETUNREACH).
 */
const resolveIPv4 = async (hostname) => {
  if (net.isIPv4(hostname)) return hostname;
  if (net.isIPv6(hostname)) {
    throw new Error(`IPv6 SMTP host (${hostname}) is not supported.`);
  }

  try {
    const addresses = await dns.promises.resolve4(hostname);
    if (addresses?.length) return addresses[0];
  } catch {
    // Fall back to OS IPv4 lookup when direct DNS resolve4 is unavailable
  }

  const { address } = await dns.promises.lookup(hostname, { family: 4 });
  return address;
};

/**
 * Determines whether an SMTP failure was caused by blocked/unreachable sockets.
 */
const isNetworkUnreachableError = (err) => {
  if (!err) return false;
  if (NETWORK_ERROR_CODES.has(err.code)) return true;
  const msg = String(err.message || "");
  return /ENETUNREACH|ETIMEDOUT|ECONNREFUSED|EHOSTUNREACH|Connection timeout/i.test(
    msg
  );
};

/**
 * Sends email over IPv4-only SMTP (Gmail by default), trying configured or standard ports.
 */
const sendViaSmtp = async ({ to, subject, html, config }) => {
  if (!config.emailUser || !config.emailPassword) {
    throw new Error(
      "Email credentials are not configured. Set BREVO_API_KEY / RESEND_API_KEY / EMAIL_WEBHOOK_URL (recommended for Render), or EMAIL_USER and EMAIL_PASSWORD for SMTP."
    );
  }

  const smtpHost = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const ipv4Host = await resolveIPv4(smtpHost);

  const configuredPort = process.env.SMTP_PORT
    ? Number(process.env.SMTP_PORT)
    : null;
  const portAttempts = configuredPort
    ? [
        {
          port: configuredPort,
          secure:
            process.env.SMTP_SECURE !== undefined
              ? process.env.SMTP_SECURE === "true"
              : configuredPort === 465,
        },
      ]
    : [
        { port: 465, secure: true },
        { port: 587, secure: false },
      ];

  let lastError = null;
  for (const { port, secure } of portAttempts) {
    const transporter = nodemailer.createTransport({
      host: ipv4Host,
      port,
      secure,
      servername: smtpHost,
      auth: {
        user: config.emailUser,
        pass: config.emailPassword,
      },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 7000,
      tls: {
        servername: smtpHost,
        rejectUnauthorized: false,
      },
    });

    try {
      await transporter.sendMail({
        from: config.fromHeader || `"MedCare" <${config.emailUser}>`,
        to,
        subject,
        html,
      });
      return;
    } catch (err) {
      lastError = err;
      if (!isNetworkUnreachableError(err)) {
        throw err;
      }
    }
  }

  if (isNetworkUnreachableError(lastError)) {
    throw new Error(
      "Unable to send verification email: outbound SMTP ports (465/587) are blocked or unreachable on this server. Configure BREVO_API_KEY, RESEND_API_KEY, SENDGRID_API_KEY, or EMAIL_WEBHOOK_URL (HTTPS port 443) in your environment."
    );
  }

  throw lastError;
};

/**
 * Returns which email provider is currently selected from environment variables.
 */
export const getActiveEmailProvider = () => {
  if (process.env.BREVO_API_KEY?.trim()) return "brevo";
  if (process.env.RESEND_API_KEY?.trim()) return "resend";
  if (process.env.SENDGRID_API_KEY?.trim()) return "sendgrid";
  if (
    process.env.GMAIL_CLIENT_ID?.trim() &&
    process.env.GMAIL_CLIENT_SECRET?.trim() &&
    process.env.GMAIL_REFRESH_TOKEN?.trim()
  ) {
    return "gmail-oauth";
  }
  if (process.env.EMAIL_WEBHOOK_URL?.trim()) return "webhook";
  const { emailUser, emailPassword } = getEmailConfig();
  return emailUser && emailPassword ? "smtp" : "none";
};

/**
 * Sends an email using configured HTTPS providers first (Render-safe), falling back to IPv4 SMTP.
 */
export const sendEmail = async ({ to, subject, html }) => {
  const config = getEmailConfig();
  const provider = getActiveEmailProvider();

  try {
    switch (provider) {
      case "brevo":
        await sendViaBrevo({ to, subject, html, config });
        break;
      case "resend":
        await sendViaResend({ to, subject, html, config });
        break;
      case "sendgrid":
        await sendViaSendGrid({ to, subject, html, config });
        break;
      case "gmail-oauth":
        await sendViaGmailOAuth({ to, subject, html, config });
        break;
      case "webhook":
        await sendViaWebhook({ to, subject, html, config });
        break;
      default:
        await sendViaSmtp({ to, subject, html, config });
    }

    console.log(`✅ Email sent to ${to} via ${provider}`);
  } catch (err) {
    console.error(`❌ Email sending failed (${provider}):`, err);
    throw err;
  }
};
