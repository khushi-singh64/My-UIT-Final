import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser } from "./loginApi.js";
import "./Login.css";
import AuthLayout from "../AuthLayout.jsx";

export default function Login() {
  const [loginType, setLoginType] = useState("EMAIL");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await loginUser({ identifier, password, loginType });
      localStorage.setItem("token", data.token);
      navigate(data.user.role?.toLowerCase() === "admin" ? "/admin" : "/home");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthLayout>
      <div className="auth-heading">
        <p className="eyebrow">WELCOME BACK</p>
        <h2>Sign in to your account</h2>
      </div>
      <div className="switcher">
        <button
          type="button"
          className={loginType === "EMAIL" ? "active" : ""}
          onClick={() => setLoginType("EMAIL")}
        >
          Email ID
        </button>
        <button
          type="button"
          className={loginType === "COLLEGE_ID" ? "active" : ""}
          onClick={() => setLoginType("COLLEGE_ID")}
        >
          College ID
        </button>
      </div>
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
      <form className="form" onSubmit={submit}>
        <label>
          {loginType === "EMAIL" ? "Email ID" : "College ID"}
          <input
            required
            type={loginType === "EMAIL" ? "email" : "text"}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button disabled={loading}>
          {loading ? "Signing in..." : "Log in"}
        </button>
      </form>
      <div className="links">
        <Link className="text-link" to="/forgot-password">
          Forgot password?
        </Link>
        <span>
          New here?{" "}
          <Link className="text-link" to="/register">
            Create account
          </Link>
        </span>
      </div>
    </AuthLayout>
  );
}
