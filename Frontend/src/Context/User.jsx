import React, { useEffect, useState } from "react";
import axios from "axios";
import { UserContext } from "./UserContext";

export const UserContextProvider = ({children}) =>{
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const login = async (inputs) => {
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/auth/login`,
        inputs,
        { withCredentials: true }
      );

        // refresh full user details from /me (login response may be minimal)
        try {
          const me = await axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/auth/me`, { withCredentials: true });
          if (me.data?.user) setUser(me.data.user);
        } catch {
          // fallback to login response
          setUser(res.data.user);
        }

        return { success: true, user: res.data.user, token: res.data.user?.token };
    } catch (error) {
      const status = error?.response?.status;
      if (status !== 401 && status !== 403) {
        console.error("Login error:", error);
      }
      return { success: false, error };
    }
  };

  const logout = async () => {
    try {
      await axios.post(
        `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/auth/logout`,
        {},
        { withCredentials: true }
      );
      setUser(null);
      localStorage.removeItem("token");
      return { success: true };
    } catch (error) {
      console.error("Logout error:", error);
      localStorage.removeItem("token");
      setUser(null);
      return { success: false, error };
    }
  };

  // Check if user is already logged in when component mounts
  useEffect(() => {
    const verifyUser = async () => {
      try {
        const res = await axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/auth/me`, { withCredentials: true });
        if (res.data?.user) {
          setUser(res.data.user);
        } else {
          setUser(null);
        }
      } catch (error) {
        const status = error?.response?.status;
        if (status !== 401) {
          console.error("Session check failed:", error);
        }
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    verifyUser();
  }, []);

  // Axios global response interceptor for 401/403 errors (token expired/invalid)
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && (error.response.status === 401 || error.response.status === 403)) {
          // Avoid intercepting during login or initial session validation
          if (
            error.config &&
            !error.config.url.includes("/api/auth/login") &&
            !error.config.url.includes("/api/auth/me")
          ) {
            setUser(null);
            localStorage.removeItem("token");
            window.location.href = "/login";
          }
        }
        return Promise.reject(error);
      }
    );
    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  const uploadProfilePhoto = async (file) => {
    try {
      const formData = new FormData();
      formData.append("profile_photo", file);

      const res = await axios.post(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/profile/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        withCredentials: true,
      });

      // refresh user after successful upload
      try {
        const me = await axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/auth/me`, { withCredentials: true });
        if (me.data?.user) setUser(me.data.user);
      } catch {
        // If /me fails, try to update profile_photo locally
        if (res.data?.fileUrl) setUser((u) => ({ ...(u || {}), profile_photo: res.data.fileUrl }));
      }

      return { success: true, fileUrl: res.data?.fileUrl };
    } catch (err) {
      console.error("Upload failed", err);
      return { success: false, error: err };
    }
  };

  return (
    <UserContext.Provider value={{ user, setUser, login, logout, uploadProfilePhoto, loading }}>
      {children}
    </UserContext.Provider>
  );
};

