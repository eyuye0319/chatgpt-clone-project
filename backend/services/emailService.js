// Sends emails ("Forgot password?") with an HTTPS API: EmailJS (sends from
// your own Gmail) or Brevo. An HTTPS API is used instead of SMTP because free
// hosting (Render) blocks the SMTP ports. EmailJS is used when its settings
// are in .env, otherwise Brevo. See docs/DEPLOY.md, section 5.
const EMAILJS_URL = "https://api.emailjs.com/api/v1.0/email/send";
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

const env = (name) => (process.env[name] || "").trim();

const isEmailJsConfigured = () =>
  Boolean(
    env("EMAILJS_SERVICE_ID") &&
      env("EMAILJS_TEMPLATE_ID") &&
      env("EMAILJS_PUBLIC_KEY") &&
      env("EMAILJS_PRIVATE_KEY")
  );

const isBrevoConfigured = () => Boolean(env("BREVO_API_KEY") && env("EMAIL_FROM"));

const isEmailConfigured = () => isEmailJsConfigured() || isBrevoConfigured();

// Throws with the service's answer (which never contains our keys)
const checkResponse = async (response, service) => {
  if (!response.ok) {
    const details = await response.text().catch(() => "");
    throw new Error(`${service} answered ${response.status}: ${details.slice(0, 300)}`);
  }
};

// The EmailJS template only places these values: its "To Email" is
// {{to_email}}, its subject {{subject}} and its content {{{message_html}}}
// (three braces: the HTML is used as it is).
const sendWithEmailJs = async ({ to, subject, html }) => {
  const response = await fetch(EMAILJS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: env("EMAILJS_SERVICE_ID"),
      template_id: env("EMAILJS_TEMPLATE_ID"),
      user_id: env("EMAILJS_PUBLIC_KEY"),
      accessToken: env("EMAILJS_PRIVATE_KEY"),
      template_params: {
        to_email: to.email,
        to_name: to.name,
        subject,
        message_html: html,
      },
    }),
    signal: AbortSignal.timeout(15000),
  });
  await checkResponse(response, "EmailJS");
};

const sendWithBrevo = async ({ to, subject, text, html }) => {
  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": env("BREVO_API_KEY"),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: env("EMAIL_FROM"), name: env("EMAIL_FROM_NAME") || "ChatGPT Clone" },
      to: [{ email: to.email, name: to.name }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(15000),
  });
  await checkResponse(response, "Brevo");
};

// to: { email, name }. Throws when the email service refuses the email.
const sendEmail = (email) =>
  isEmailJsConfigured() ? sendWithEmailJs(email) : sendWithBrevo(email);

module.exports = { isEmailConfigured, sendEmail };
