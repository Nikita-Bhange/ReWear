import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import AuthLayout from "../Components/AuthLayout";

const API_URL = import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [token] = useState(
    () =>
      searchParams.get("token") ||
      new URLSearchParams(window.location.hash.slice(1)).get("token") ||
      ""
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("This reset link is missing or invalid.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await axios.post(`${API_URL}/api/auth/resetPassword`, { token, password });
      navigate("/login", { state: { message: "Password updated. Please sign in." } });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Password could not be reset."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Choose a new password"
      subtitle="Reset links expire after 30 minutes and can only be used once."
      sideTitle="Secure your ReWear account."
    >
      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        {!token && (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            This reset link is missing or invalid. Contact ReWear support for a new link.
          </p>
        )}
        <div>
          <label className="text-sm font-medium text-slate-700">New password</label>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="rewear-auth-input"
          />
          <p className="mt-1 text-xs text-slate-500">Use at least 8 characters, one uppercase letter, and one number.</p>
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700">Confirm new password</label>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="rewear-auth-input"
          />
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={loading || !token}
          className="rewear-auth-submit"
        >
          {loading ? "Updating password..." : "Reset password"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        <Link to="/login" className="rewear-auth-link">Return to sign in</Link>
      </p>
    </AuthLayout>
  );
};

export default ResetPassword;
