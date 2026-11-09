import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { resetPassword } from "./forgotPasswordApi.js";
import "./ForgotPassword.css";
import AuthLayout from "../AuthLayout.jsx";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { email, resetToken } = location.state || {};
  async function submit(event) {
    event.preventDefault();
    if (password !== confirmPassword)
      return setError("Passwords do not match.");
    setLoading(true);
    setError("");
    try {
      const data = await resetPassword({
        email,
        resetToken,
        newPassword: password,
        confirmPassword,
      });
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  if (!email || !resetToken) navigate("/forgot-password");
  return (
    <AuthLayout>
      <div className="auth-heading">
        <p className="eyebrow">CREATE NEW PASSWORD</p>
        <h2>Reset your password</h2>
        <p className="muted">
          Choose a strong password to keep your account secure.
        </p>
      </div>
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
      {message && <p className="message success">{message}</p>}
      {message ? (
        <button className="primary-button" onClick={() => navigate("/login")}>
          Continue to login
        </button>
      ) : (
        <form className="form" onSubmit={submit}>
          <label>
            New Password
            <input
              required
              minLength="8"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label>
            Confirm Password
            <input
              required
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </label>
          <button disabled={loading}>
            {loading ? "Please wait..." : "Reset password"}
          </button>
        </form>
      )}
      {!message && (
        <div className="links">
          <Link className="text-link" to="/login">
            ← Back to login
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
