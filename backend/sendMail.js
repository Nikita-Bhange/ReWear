import dotenv from "dotenv";

dotenv.config();

const getEmailSetting = (name, fallback = "") =>
  process.env[name]?.trim() || fallback;

export const sendMail = async (email, subject, otp, type = "register") => {
  const apiKey = getEmailSetting("RESEND_API_KEY");
  if (!apiKey) {
    const error = new Error("RESEND_API_KEY is not configured");
    error.code = "EMAIL_API_CONFIG_MISSING";
    throw error;
  }
  if (!email) {
    throw new Error("Email recipient is required");
  }

  const normalizedOtp = String(otp).trim();
  if (!/^\d{6}$/.test(normalizedOtp)) {
    throw new Error("A 6-digit OTP is required");
  }

  let heading = "ReWear Verification";
  let subHeading = "Verify Your Email";
  let description = "Please use the OTP below to verify your ReWear account.";

  if (type === "forgot") {
    heading = "Reset Your Password";
    subHeading = "Password Recovery";
    description =
      "We received a request to reset your ReWear account password. Use the OTP below to continue.";
  }

  const from = getEmailSetting(
    "RESEND_FROM",
    getEmailSetting("EMAIL_FROM", "ReWear Security <onboarding@resend.dev>")
  );
  const text = `Your OTP is ${normalizedOtp}. This OTP is valid for 10 minutes.`;
  const html = `
    <div style="font-family:Arial,sans-serif;padding:25px;background:#f4f4f4;">
      <div style="max-width:600px;margin:auto;background:white;padding:30px;border-radius:10px;">
        <h2 style="color:#16a34a;">${heading}</h2>
        <h3>${subHeading}</h3>
        <p>${description}</p>
        <div style="text-align:center;font-size:34px;font-weight:bold;letter-spacing:8px;color:#16a34a;border:2px dashed #16a34a;border-radius:8px;padding:20px;margin:25px 0;">
          ${normalizedOtp}
        </div>
        <p><b>This OTP is valid for 10 minutes.</b></p>
        <p>Please do not share this OTP with anyone.</p>
        <hr>
        <p style="color:gray;font-size:13px;">
          If you did not request this email, you can safely ignore it.
        </p>
        <p>Regards,<br><b>ReWear Security Team</b></p>
      </div>
    </div>
  `;
  const requestBody = {
    from,
    to: [email],
    subject,
    text,
    html,
  };
  const redactSensitive = (value) =>
    String(value)
      .replaceAll(normalizedOtp, "[REDACTED_OTP]")
      .replaceAll(apiKey, "[REDACTED_API_KEY]");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const responseBody = await response.text();
    let payload;
    try {
      payload = responseBody ? JSON.parse(responseBody) : {};
    } catch {
      payload = {};
    }
    if (!response.ok) {
      console.error("Resend email request rejected", {
        status: response.status,
        responseBody: redactSensitive(responseBody),
        request: {
          from: redactSensitive(from),
          to: [redactSensitive(email)],
          subject: redactSensitive(subject),
          html: redactSensitive(html),
        },
      });
      const error = new Error(payload.message || "Email API rejected the request");
      error.code = payload.name || `RESEND_HTTP_${response.status}`;
      error.responseCode = response.status;
      error.response = redactSensitive(responseBody);
      throw error;
    }

    console.log("OTP email accepted by Resend", {
      recipient: email,
      messageId: payload.id,
      provider: "resend",
    });

    return {
      messageId: payload.id,
      accepted: [email],
      rejected: [],
      provider: "resend",
    };
  } catch (error) {
    if (error.name === "AbortError") {
      error.code = "EMAIL_API_TIMEOUT";
    }
    console.error("Failed to deliver OTP email", {
      recipient: email,
      code: error.code,
      responseCode: error.responseCode,
      message: error.message,
    });
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};
