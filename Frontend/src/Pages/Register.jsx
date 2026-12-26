import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import * as z from "zod";
import AuthLayout from "../Components/AuthLayout";
import {OtpVerification} from "../Components/OtpVerification";

const registerSchema = z.object({
  username: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[0-9]/, "Include at least one number"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

function Register() {
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState(""); // BUG FIX: replaces missing `formData`
 const [isLoading, setIsLoading] = useState(false);

  const [serverError, setServerError] = useState("");
  const { register, handleSubmit, formState: { errors } } =
     useForm({ resolver: zodResolver(registerSchema), defaultValues: {username: "", email: "", password: "", confirmPassword: "" }});

// 3. onSubmit stays the same — just sets these two states
const onSubmit = async (formData) => {
  setServerError("");
  try {
    setIsLoading(true);
    await axios.post(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/auth/register`, {
      username: formData.username,
      email: formData.email,
      password: formData.password,
    }, { withCredentials: true });

    setRegisteredEmail(formData.email);
    setShowOtpModal(true);
  } catch (err) {
    setServerError(
      err.response?.data?.message ||
      err.response?.data?.error ||
      "Registration failed. Please try again."
    );
  } finally {
    setIsLoading(false);
  }
};


  const inputClass =
    "rewear-auth-input";
  return (
    <AuthLayout
      eyebrow="Create account"
      title="Start with a secure account"
      subtitle="Join ReWear and give quality second-hand items a new chapter."
      sideTitle="Buy less. Discover more."
    >
      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
        {serverError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {serverError}
          </div>
        ) : null}

        <div>
          <label className="text-sm font-medium text-slate-700">Full name</label>
          <input
            {...register("username")}
            type="text"
            placeholder="Enter your name"
            className={inputClass}
          />
          {errors.username ? (
            <p className="mt-2 text-sm text-rose-600">{errors.username.message}</p>
          ) : null}
        </div>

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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-slate-700">Password</label>
            <input
              {...register("password")}
              type="password"
              placeholder="Create a password"
              className={inputClass}
            />
            {errors.password ? (
              <p className="mt-2 text-sm text-rose-600">{errors.password.message}</p>
            ) : null}
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700">Confirm password</label>
            <input
              {...register("confirmPassword")}
              type="password"
              placeholder="Repeat password"
              className={inputClass}
            />
            {errors.confirmPassword ? (
              <p className="mt-2 text-sm text-rose-600">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>
        </div>

        <button
          className="rewear-auth-submit"
          type="submit"
          disabled={isLoading}
        >
          {isLoading ? "Sending OTP..." : "Register"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          to="/login"
          className="rewear-auth-link"
        >
          Sign in
        </Link>
      </p>

      {showOtpModal && (
  
         <OtpVerification
    email={registeredEmail}
    type="register"
    onClose={() => setShowOtpModal(false)}
  />
)}

    </AuthLayout>
  );
}

export default Register;
