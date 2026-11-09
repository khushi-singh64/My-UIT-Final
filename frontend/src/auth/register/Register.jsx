import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "./registerApi.js";
import "./Register.css";
import AuthLayout from "../AuthLayout.jsx";
import { getCollegeIdPattern } from "../../../../shared/collegeIdConfig.mjs";
export default function Register() {
  const [accountType, setAccountType] = useState("COLLEGE");
  const [form, setForm] = useState({
    name: "",
    email: "",
    collegeId: "",
    password: "",
    confirmPassword: "",
  });
  const [status, setStatus] = useState({ error: "", success: "" });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const update = (event) =>
    setForm({ ...form, [event.target.name]: event.target.value });
  async function submit(event) {
    event.preventDefault();
    setStatus({ error: "", success: "" });
    if (form.password !== form.confirmPassword)
      return setStatus({ error: "Passwords do not match.", success: "" });
    setLoading(true);
    try {
      await registerUser({ ...form, role: accountType });
      setStatus({
        error: "",
        success: "Registration successful. Redirecting to login...",
      });
      setTimeout(() => navigate("/login"), 900);
    } catch (error) {
      setStatus({ error: error.message, success: "" });
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthLayout>
      <div className="auth-heading">
        <h2>Create your account</h2>
      </div>
      <div className="switcher">
        <button
          type="button"
          className={accountType === "COLLEGE" ? "active" : ""}
          onClick={() => setAccountType("COLLEGE")}
        >
          Student / Teacher
        </button>
        <button
          type="button"
          className={accountType === "PUBLIC" ? "active" : ""}
          onClick={() => setAccountType("PUBLIC")}
        >
          Public
        </button>
      </div>
      {status.error && (
        <p className="message" role="alert">
          {status.error}
        </p>
      )}
      {status.success && <p className="message success">{status.success}</p>}
      <form className="form" onSubmit={submit}>
        <label>
          Name
          <input name="name" required value={form.name} onChange={update} />
        </label>
        <label>
          Email
          <input
            name="email"
            required
            type="email"
            value={form.email}
            onChange={update}
          />
        </label>
        {accountType === "COLLEGE" && (
          <label>
            College ID
            <input
              name="collegeId"
              required
              value={form.collegeId}
              onChange={update}
              placeholder="Enter your College ID"
              inputMode="numeric"
              maxLength={8}
              pattern={getCollegeIdPattern()}
              title="Enter a valid 8-digit student or teacher College ID."
            />
          </label>
        )}
        <label>
          Password
          <input
            name="password"
            required
            minLength="8"
            type="password"
            value={form.password}
            onChange={update}
          />
        </label>
        <label>
          Confirm Password
          <input
            name="confirmPassword"
            required
            type="password"
            value={form.confirmPassword}
            onChange={update}
          />
        </label>
        <button disabled={loading}>
          {loading ? "Creating..." : "Register"}
        </button>
      </form>
      <div className="links">
        <span>
          Already registered?{" "}
          <Link className="text-link" to="/login">
            Log in
          </Link>
        </span>
      </div>
    </AuthLayout>
  );
}
