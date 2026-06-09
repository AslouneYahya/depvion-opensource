import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { escapeHtml } from "./html";

// ─── Email Configuration ─────────────────────────────────────────────
// Set these env vars for production SMTP:
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
//
// If not set, we use Nodemailer's built-in Ethereal test account
// (emails are captured at https://ethereal.email — not actually delivered).

let _transporter: Transporter | null = null;

async function getTransporter(): Promise<Transporter> {
  if (_transporter) return _transporter;

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    // Production SMTP
    _transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  } else {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP_HOST, SMTP_USER, and SMTP_PASS are required in production.");
    }
    // Dev fallback: Ethereal test account (emails viewable at ethereal.email)
    const testAccount = await nodemailer.createTestAccount();
    _transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log(
      `[email] Using Ethereal test account: ${testAccount.user} — view sent emails at https://ethereal.email`
    );
  }

  return _transporter;
}

const FROM = process.env.SMTP_FROM || "Depvion <noreply@depvion.com>";

// ─── Send Email ──────────────────────────────────────────────────────

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ ok: boolean; messageId?: string; previewUrl?: string }> {
  try {
    const transporter = await getTransporter();
    const info = await transporter.sendMail({
      from: FROM,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
    });

    // For Ethereal, get the preview URL
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    if (previewUrl) {
      console.log(`[email] Preview: ${previewUrl}`);
    }

    return { ok: true, messageId: info.messageId, previewUrl };
  } catch (err) {
    console.error("[email] Send failed:", err);
    return { ok: false };
  }
}

// ─── Email Templates ─────────────────────────────────────────────────

export async function sendVerificationEmail(
  to: string,
  name: string,
  verifyUrl: string
) {
  const safeName = escapeHtml(name);
  const safeVerifyUrl = escapeHtml(verifyUrl);
  return sendEmail({
    to,
    subject: "Verify your Depvion account",
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
        <h2 style="color: #1a1a2e;">Welcome to Depvion, ${safeName}!</h2>
        <p style="color: #555; line-height: 1.6;">
          Please verify your email address to activate your account.
        </p>
        <a href="${safeVerifyUrl}" style="display: inline-block; background: #7c5cff; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500; margin: 16px 0;">
          Verify Email
        </a>
        <p style="color: #888; font-size: 13px; margin-top: 24px;">
          If you didn't create an account, you can safely ignore this email.
        </p>
        <p style="color: #888; font-size: 13px;">
          Or copy this link: ${safeVerifyUrl}
        </p>
      </div>
    `,
    text: `Welcome to Depvion, ${safeName}! Verify your email: ${verifyUrl}`,
  });
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  resetUrl: string
) {
  const safeName = escapeHtml(name);
  const safeResetUrl = escapeHtml(resetUrl);
  return sendEmail({
    to,
    subject: "Reset your Depvion password",
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
        <h2 style="color: #1a1a2e;">Password Reset</h2>
        <p style="color: #555; line-height: 1.6;">
          Hi ${safeName}, we received a request to reset your password.
        </p>
        <a href="${safeResetUrl}" style="display: inline-block; background: #7c5cff; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500; margin: 16px 0;">
          Reset Password
        </a>
        <p style="color: #888; font-size: 13px; margin-top: 24px;">
          This link expires in 1 hour. If you didn't request this, ignore this email.
        </p>
        <p style="color: #888; font-size: 13px;">
          Or copy this link: ${safeResetUrl}
        </p>
      </div>
    `,
    text: `Reset your Depvion password: ${resetUrl}`,
  });
}

export async function sendTeamInviteEmail(
  to: string,
  inviterName: string,
  workspaceName: string,
  inviteUrl: string
) {
  const safeInviterName = escapeHtml(inviterName);
  const safeWorkspaceName = escapeHtml(workspaceName);
  const safeInviteUrl = escapeHtml(inviteUrl);
  return sendEmail({
    to,
    subject: `${inviterName} invited you to ${workspaceName} on Depvion`,
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
        <h2 style="color: #1a1a2e;">You're invited!</h2>
        <p style="color: #555; line-height: 1.6;">
          ${safeInviterName} invited you to join <strong>${safeWorkspaceName}</strong> on Depvion — the dependency security scanner.
        </p>
        <a href="${safeInviteUrl}" style="display: inline-block; background: #7c5cff; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500; margin: 16px 0;">
          Accept Invitation
        </a>
        <p style="color: #888; font-size: 13px; margin-top: 24px;">
          Or copy this link: ${safeInviteUrl}
        </p>
      </div>
    `,
    text: `${inviterName} invited you to ${workspaceName} on Depvion. Join: ${inviteUrl}`,
  });
}
