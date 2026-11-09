import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { verifyOtp } from "./forgotPasswordApi.js";
import "./ForgotPassword.css";
import AuthLayout from "../AuthLayout.jsx";

export default function OtpVerification() {
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email;
  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await verifyOtp(email, otp);
      navigate("/reset-password", {
        state: { email, resetToken: data.resetToken, message: data.message },
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  if (!email) navigate("/forgot-password");
  return (
    <AuthLayout>
      <div className="auth-heading">
        <p className="eyebrow">VERIFY YOUR IDENTITY</p>
        <h2>Enter verification code</h2>
        <p className="muted">
          We sent a six-digit code to your registered email address.
        </p>
      </div>
      {location.state?.message && (
        <p className="message success">{location.state.message}</p>
      )}
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
      <form className="form" onSubmit={submit}>
        <label>
          OTP
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength="6"
            value={otp}
            onChange={(event) => setOtp(event.target.value)}
          />
        </label>
        <button disabled={loading}>
          {loading ? "Please wait..." : "Verify OTP"}
        </button>
      </form>
      <div className="links">
        <Link className="text-link" to="/forgot-password">
          ← Change email address
        </Link>
      </div>
    </AuthLayout>
  );
}
