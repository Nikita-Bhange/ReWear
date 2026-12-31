import nodemailer from "nodemailer";
import dotenv from "dotenv";
import dns from "node:dns";

dotenv.config();
dns.setDefaultResultOrder("ipv4first");

const sendWithResend = async ({ smtpUser, email, subject, text, html }) => {
  const apiKey = getSmtpSetting("RESEND_API_KEY", "");
  if (!apiKey) return null;

  const from = getSmtpSetting(
    "RESEND_FROM",
    getSmtpSetting("SMTP_FROM", `ReWear Security <${smtpUser}>`)
  );

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject,
        text,
        html,
      }),
      signal: controller.signal,
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.message || "Resend API rejected the email");
      error.code = payload.name || `RESEND_HTTP_${response.status}`;
      error.responseCode = response.status;
      error.response = payload;
      throw error;
    }

    return {
      messageId: payload.id,
      accepted: [email],
      rejected: [],
      provider: "resend",
    };
  } catch (error) {
    if (error.name === "AbortError") {
      error.code = "SMTP_TIMEOUT";
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};

const getSmtpSetting = (name, fallback) =>
  process.env[name]?.trim() || fallback;

const getSmtpUser = () =>
  getSmtpSetting("SMTP_USER", getSmtpSetting("EMAIL_USER", ""));

const getSmtpPassword = () =>
  getSmtpSetting("SMTP_PASS", getSmtpSetting("EMAIL_PASSWORD",
    getSmtpSetting("EMAIL_PASS", "")));

let transporter;

const createTransporter = (host, port, secure) =>
  nodemailer.createTransport({
    host,
    port,
    secure,
    family: 4,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    auth: {
      user: getSmtpUser(),
      pass: getSmtpPassword().replace(/\s+/g, ""),
    },
  });

const getTransporter = () => {
  if (!transporter) {
    const host = getSmtpSetting("SMTP_HOST", "smtp.gmail.com");
    const port = Number(getSmtpSetting("SMTP_PORT", "587"));
    const secure = getSmtpSetting("SMTP_SECURE", port === 465 ? "true" : "false") === "true";
    transporter = createTransporter(host, port, secure);
  }

  return transporter;
};

export const verifySmtp = async (portOverride) => {
  const smtpUser = getSmtpUser();
  const smtpPass = getSmtpPassword();

  if (!smtpUser || !smtpPass) {
    const error = new Error("SMTP credentials are missing");
    error.code = "SMTP_CONFIG_MISSING";
    throw error;
  }

  const host = getSmtpSetting("SMTP_HOST", "smtp.gmail.com");
  const configuredPort = Number(getSmtpSetting("SMTP_PORT", "587"));
  const port = portOverride === 587 || portOverride === 465
    ? portOverride
    : configuredPort;
  const secure = port === 465
    ? true
    : getSmtpSetting("SMTP_SECURE", "false") === "true";
  const smtp = createTransporter(host, port, secure);

  let timeout;
  const timeoutPromise = new Promise((_, reject) => {
    timeout = setTimeout(() => {
      const error = new Error("SMTP verify timed out");
      error.code = "SMTP_VERIFY_TIMEOUT";
      reject(error);
    }, 25000);
  });

  try {
    await Promise.race([smtp.verify(), timeoutPromise]);
  } finally {
    clearTimeout(timeout);
  }
};

export const sendMail = async (email, subject, otp, type = "register") => {
  const smtpUser = getSmtpUser();
  const smtpPass = getSmtpPassword();
  const resendApiKey = getSmtpSetting("RESEND_API_KEY", "");

  if (!resendApiKey && (!smtpUser || !smtpPass)) {
    const error = new Error("SMTP credentials are missing");
    error.code = "SMTP_CONFIG_MISSING";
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
  let description =
    "Please use the OTP below to verify your ReWear account.";

  if (type === "forgot") {
    heading = "Reset Your Password";
    subHeading = "Password Recovery";
    description =
      "We received a request to reset your ReWear account password. Use the OTP below to continue.";
  }

  const mailOptions = {
    from: getSmtpSetting("SMTP_FROM", `"ReWear Security" <${smtpUser}>`),
    to: email,
    subject,
    text: `Your OTP is ${normalizedOtp}. This OTP is valid for 10 minutes.`,
    html: `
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
      `,
  };

  const sendOnce = async (smtp) => {
    let deliveryTimeout;
    const deliveryTimeoutPromise = new Promise((_, reject) => {
      deliveryTimeout = setTimeout(() => {
        const error = new Error("SMTP delivery timed out");
        error.code = "SMTP_TIMEOUT";
        reject(error);
      }, 25000);
    });

    try {
      return await Promise.race([
        smtp.sendMail(mailOptions),
        deliveryTimeoutPromise,
      ]);
    } finally {
      clearTimeout(deliveryTimeout);
    }
  };

  try {
    if (resendApiKey) {
      const info = await sendWithResend({
        smtpUser,
        email,
        subject,
        text: `Your OTP is ${normalizedOtp}. This OTP is valid for 10 minutes.`,
        html: mailOptions.html,
      });

      console.log("OTP email accepted by email API", {
        recipient: email,
        provider: "resend",
        messageId: info.messageId,
      });
      return info;
    }

    const smtpTransporter = getTransporter();
    let info;
    try {
      info = await sendOnce(smtpTransporter);
    } catch (error) {
      const shouldTrySsl =
        Number(getSmtpSetting("SMTP_PORT", "587")) === 587 &&
        ["ESOCKET", "ETIMEDOUT", "ECONNECTION"].includes(error.code);
      if (!shouldTrySsl) throw error;

      console.warn("SMTP 587 connection failed; retrying with Gmail SMTP 465", {
        code: error.code,
      });
      transporter = createTransporter(
        getSmtpSetting("SMTP_HOST", "smtp.gmail.com"),
        465,
        true
      );
      info = await sendOnce(transporter);
    }

    console.log("OTP email accepted by SMTP", {
      recipient: email,
      messageId: info.messageId,
      response: info.response,
    });
    return info;
  } catch (error) {
    console.error("Failed to deliver OTP email", {
      recipient: email,
      code: error.code,
      response: error.response,
      message: error.message,
    });
    throw error;
  }
};
