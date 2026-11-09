import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { requestOtp } from "./forgotPasswordApi.js";
import "./ForgotPassword.css";
import AuthLayout from "../AuthLayout.jsx";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await requestOtp(email);
      navigate("/verify-otp", { state: { email, message: data.message } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-heading">
        <p className="eyebrow">PASSWORD RECOVERY</p>
        <h2>Forgot your password?</h2>
        <p className="muted">Enter your registered email to receive a verification code.</p>
      </div>
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
      <form className="form" onSubmit={submit}>
        <label>
          Email ID
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <button disabled={loading}>{loading ? "Please wait..." : "Send OTP"}</button>
      </form>
      <div className="links">
        <Link className="text-link" to="/login">
          Back to login
        </Link>
      </div>
    </AuthLayout>
  );
}
