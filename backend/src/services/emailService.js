import nodemailer from "nodemailer";

const transporter = () =>
  nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD },
  });

export async function sendPasswordOtp(email, otp) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD)
    throw new Error("Email service is not configured.");
  await transporter().sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: "Campus Platform password reset code",
    text: `Your password reset code is ${otp}. It expires in 10 minutes.`,
  });
}
