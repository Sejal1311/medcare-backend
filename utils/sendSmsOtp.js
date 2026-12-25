/**
 * SMS OTP Delivery Utility
 * Supports Fast2SMS (India) and Twilio via native fetch (zero extra dependencies).
 * Gracefully reports provider status when SMS API credentials are not yet configured.
 */

export const maskPhoneNumber = (phone = "") => {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length < 4) return "******";
  const last4 = digits.slice(-4);
  return `${"*".repeat(Math.max(6, digits.length - 4))}${last4}`;
};

export const maskEmailAddress = (email = "") => {
  const str = String(email).trim();
  const [local, domain] = str.split("@");
  if (!local || !domain) return str;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
};

/**
 * Send a 6-digit login security OTP to the user's mobile number.
 */
export const sendSmsOtp = async ({ phone, otp, fullName = "User" }) => {
  const rawDigits = String(phone || "").replace(/\D/g, "");
  if (!rawDigits || rawDigits.length < 10) {
    return { sent: false, provider: "none", error: "Invalid phone number" };
  }

  // Normalize Indian 10-digit number for Fast2SMS and E.164 for Twilio
  const tenDigit = rawDigits.slice(-10);
  const e164Phone = rawDigits.length === 10 ? `+91${tenDigit}` : `+${rawDigits}`;
  const smsBody = `MedCare Security Alert: Hello ${fullName}, your 6-digit OTP to sign in on a new device is ${otp}. Valid for 5 minutes. Do not share this code.`;

  // 1. Fast2SMS (if FAST2SMS_API_KEY is configured in environment)
  if (process.env.FAST2SMS_API_KEY) {
    try {
      const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: {
          authorization: process.env.FAST2SMS_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: process.env.FAST2SMS_ROUTE || "q",
          message: smsBody,
          language: "english",
          flash: 0,
          numbers: tenDigit,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data?.return !== false) {
        console.log(`📱 [SMS OTP] Sent via Fast2SMS to ${maskPhoneNumber(tenDigit)}`);
        return { sent: true, provider: "fast2sms" };
      }

      console.warn("⚠️ [SMS OTP] Fast2SMS failed:", data);
    } catch (err) {
      console.error("❌ [SMS OTP] Fast2SMS request error:", err.message);
    }
  }

  // 2. Twilio SMS (if TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER are configured)
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    try {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
      const params = new URLSearchParams({
        To: e164Phone,
        From: process.env.TWILIO_PHONE_NUMBER,
        Body: smsBody,
      });

      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        {
          method: "POST",
          signal: AbortSignal.timeout(5000),
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );

      const data = await response.json().catch(() => ({}));
      if (response.ok && data?.sid) {
        console.log(`📱 [SMS OTP] Sent via Twilio to ${maskPhoneNumber(e164Phone)}`);
        return { sent: true, provider: "twilio" };
      }

      console.warn("⚠️ [SMS OTP] Twilio failed:", data);
    } catch (err) {
      console.error("❌ [SMS OTP] Twilio request error:", err.message);
    }
  }

  // 3. No paid SMS gateway configured — log clearly; caller will also deliver via trusted device alert & email
  console.log(
    `📱 [SMS OTP] Gateway not configured. Security OTP for ${maskPhoneNumber(tenDigit)} (${fullName}): ${otp}`
  );
  return { sent: false, provider: "none" };
};
