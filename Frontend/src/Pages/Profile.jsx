import React, { useContext, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import AccountCircle from "@mui/icons-material/AccountCircle";
import Navbar from "../Components/Navbar.jsx";
import Footer from "../Components/Footer.jsx";
import UserInfo from "../Components/UserInfo.jsx";
import { UserContext } from "../Context/UserContext.js";
import "../styles/client.css";

function Profile() {
  const [err, setErr] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();
  const { user, logout } = useContext(UserContext);

  const handleClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      setErr(error?.message || "An error occurred");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="rewear-page rewear-profile-page">
        <div className="rewear-profile-container">
          <section className="rewear-profile-card">
            <div className="rewear-profile-cover" />
            <div className="rewear-profile-body">
              <div className="rewear-profile-avatar">
                <AccountCircle sx={{ fontSize: 82, color: "#244C3B" }} />
              </div>
              <div className="rewear-profile-identity">
                <p>ReWear member</p>
                <h1>{user?.username || "User Name"}</h1>
                <span>{user?.email || "user@example.com"}</span>
              </div>
              <div className="rewear-profile-details">
                <UserInfo />
              </div>
              <div className="rewear-profile-actions">
                <NavLink to="/history"><button type="button">View history</button></NavLink>
                <NavLink to="/my-chats"><button type="button" className="rewear-profile-secondary">My chats</button></NavLink>
                <button type="button" onClick={handleClick} disabled={loggingOut} className="rewear-profile-danger">
                  {loggingOut ? "Logging out..." : "Logout"}
                </button>
              </div>
              {err && <p role="alert" className="rewear-profile-error">{err}</p>}
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default Profile;
