import { useState } from "react";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com";

const ForgotPassword = ({ onClose }) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await axios.post(`${API_URL}/api/auth/forgotPassword`, { email });
      setSubmitted(true);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "The recovery request could not be recorded. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-[90%] max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <h2 className="mb-3 text-center text-xl font-medium text-slate-800">
          Forgot password
        </h2>
        {submitted ? (
          <p className="mb-6 text-center text-sm text-slate-600">
            If the account is eligible, ReWear support can verify the request and provide a secure reset link.
          </p>
        ) : (
          <>
            <p className="mb-6 text-center text-sm text-slate-500">
              Enter your registered email to request a secure password reset.
            </p>
            <form onSubmit={handleSubmit}>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mb-4 w-full rounded-xl border px-4 py-3 text-sm text-slate-700 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-100"
              />
              {error && <p className="mb-4 text-center text-sm text-red-500">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-green-600 py-3 font-medium text-white transition hover:bg-green-700 disabled:opacity-50"
              >
                {loading ? "Submitting..." : "Request reset link"}
              </button>
            </form>
          </>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-4 block w-full text-center text-sm text-slate-400 transition hover:text-slate-600"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export default ForgotPassword;
