import nodemailer from "nodemailer";

// const host = process.env.SMTP_HOST;
const port = parseInt(process.env.SMTP_PORT || "587", 10);
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;

// if (!user || !pass) {
//   console.log(`[MAIL SERVICE] SMTP credentials not fully configured. Falling back to console log.`);
//   return;
// }

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com", // host,
  port,
  secure: port === 465,
  auth: {
    user,
    pass,
  },
});

export const sendOtpEmail = async (
  email: string,
  username: string,
  otp: string,
): Promise<void> => {
  console.log(`\n======================================================`);
  console.log(`[MAIL SERVICE] Verification OTP for ${username} (${email})`);
  console.log(`[MAIL SERVICE] CODE: ${otp}`);
  console.log(`======================================================\n`);

  const mailOptions = {
    from: `"Secure Chat" <${user}>`,
    to: email,
    subject: "Secure chat Verification Code",
    text: `Hello ${username},\n\nYour OTP verification code for Secure Chat is: ${otp}\n\nThis code is valid for 10 minutes. If you did not request this, please disregard this email.\n\nBest regards,\nSecure Chat Team`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #7c3aed; text-align: center;">Secure Chat</h2>
        <p>Hello <strong>${username}</strong>,</p>
        <p>Your OTP verification code for the Secure Chat is:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 5px; color: #7c3aed; background: #f3e8ff; padding: 10px 20px; border-radius: 8px; border: 1px dashed #c084fc;">
            ${otp}
          </span>
        </div>
        <p>This code is valid for <strong>10 minutes</strong>.</p>
        <p style="color: #666; font-size: 12px; margin-top: 40px; border-top: 1px solid #eee; padding-top: 20px;">
          If you did not request this code, please ignore this message.
        </p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`[MAIL SERVICE] OTP email sent successfully to ${email}`);
  } catch (error) {
    console.error(`[MAIL SERVICE] Failed to send OTP email to ${email}:`, error);
  }
};
