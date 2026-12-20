// Sends emails ("Forgot password?") with Brevo's HTTPS API. An HTTPS API is
// used instead of SMTP because free hosting (Render) blocks the SMTP ports.
// Settings in .env: BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME.
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

const isEmailConfigured = () =>
  Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);

// to: { email, name }. Throws when Brevo refuses the email (the error never
// contains the API key).
const sendEmail = async ({ to, subject, text, html }) => {
  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: {
        email: process.env.EMAIL_FROM,
        name: process.env.EMAIL_FROM_NAME || "ChatGPT Clone",
      },
      to: [{ email: to.email, name: to.name }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const details = await response.text().catch(() => "");
    throw new Error(`Brevo answered ${response.status}: ${details.slice(0, 300)}`);
  }
};

module.exports = { isEmailConfigured, sendEmail };
