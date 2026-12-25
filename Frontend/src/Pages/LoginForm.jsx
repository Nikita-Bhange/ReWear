import React, { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { UserContext } from "../Context/UserContext.js";
import AuthLayout from "../Components/AuthLayout";
import ForgotPassword from "../Components/ForgotPassword";
import { OtpVerification } from "../Components/OtpVerification"

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Please enter your password"),
});

const LoginForm = () => {
  const navigate = useNavigate();
  const { login } = useContext(UserContext);
  const [serverError, setServerError] = useState("");

  const { register, handleSubmit, formState: { errors, isSubmitting }, } = useForm({
    resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" },
  });

  //forgotpassword
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showOtpVerification, setShowOtpVerification] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");

  const onSubmit = async (formData) => {
    setServerError("");

    try {
      const result = await login(formData);
      if (result.token) localStorage.setItem("token", result.token);
      console.log("Login result:", result);
      if (result.success) {
        navigate(result.user?.role === "admin" ? "/admin/dashboard" : "/home");
        return;
      }

      const message =
        result.error?.response?.data?.message ||
        result.error?.response?.data?.error ||
        "Login failed";

      setServerError(message);
    } catch (err) {
      console.error("Login error:", err);
      setServerError("Network error. Please try again.");
    }
  };

  const inputClass =
    "rewear-auth-input";
  return (
    <AuthLayout
      eyebrow="Sign in"
      title="Welcome back"
      subtitle="Use your registered email and password to open your account."
      sideTitle="Pick up where you left off."

    >
      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
        {serverError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {serverError}
          </div>
        ) : null}
        <div>
          <label className="text-sm font-medium text-slate-700">Email</label>
          <input
            {...register("email")}
            type="email"
            placeholder="you@example.com"
            className={inputClass}
          />
          {errors.email ? (
            <p className="mt-2 text-sm text-rose-600">{errors.email.message}</p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <label className="text-sm font-medium text-slate-700">Password</label>
            <span className="text-xs text-slate-400">Protected with bcrypt</span>
          </div>
          <input
            {...register("password")}
            type="password"
            placeholder="Enter your password"
            className={inputClass}
          />
          {errors.password ? (
            <p className="mt-2 text-sm text-rose-600">{errors.password.message}</p>
          ) : null}
        </div>

        <button
          className="rewear-auth-submit"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>

        <button
          type="button"
          onClick={() => setShowForgotPassword(true)}
          className="rewear-auth-link"
        >
          Forgot Password?
        </button>

      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        Don't have an account?{" "}
        <Link
          to="/register"
          className="rewear-auth-link"
        >
          Create one
        </Link>
      </p>
      {
showForgotPassword && (
    <ForgotPassword
        onClose={() => setShowForgotPassword(false)}
        onOtpSent={(email)=>{
            setForgotEmail(email);
            setShowForgotPassword(false);
            setShowOtpVerification(true);
        }}
    />
)
}
{
showOtpVerification && (
    <OtpVerification
        email={forgotEmail}
        type="forgot"
        onClose={() => setShowOtpVerification(false)}
    />
)
}
    </AuthLayout>
  );
};

export default LoginForm;
