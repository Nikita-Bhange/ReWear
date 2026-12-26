import React, { useContext, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { Menu, ShoppingBag, UserRound, X } from "lucide-react";
import axios from "axios";
import { UserContext } from "../Context/UserContext.js";
import "../styles/client.css";

const Navbar = () => {
  const { user } = useContext(UserContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const storedToken = localStorage.getItem("token");
  const token = storedToken && storedToken !== "undefined" ? storedToken : null;

  useEffect(() => {
    let intervalId = null;
    const fetchCartCount = async () => {
      if (!user?.id) {
        setCartCount(0);
        return;
      }
      try {
        const response = await axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/cart/${user.id}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          withCredentials: true,
        });
        setCartCount(Array.isArray(response.data) ? response.data.length : 0);
      } catch {
        setCartCount(0);
      }
    };
    fetchCartCount();
    window.addEventListener("cart-updated", fetchCartCount);
    if (user?.id) intervalId = setInterval(fetchCartCount, 5000);
    return () => {
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener("cart-updated", fetchCartCount);
    };
  }, [token, user?.id]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="rewear-navbar">
      <div className="rewear-navbar-inner">
        <NavLink to="/home" className="rewear-brand" onClick={closeMenu} aria-label="ReWear home">
          <span className="rewear-brand-mark">R</span>
          <span>ReWear</span>
        </NavLink>

        <nav className={`rewear-nav ${menuOpen ? "rewear-nav--open" : ""}`} aria-label="Primary navigation">
          <NavLink to="/home" onClick={closeMenu}>Home</NavLink>
          <NavLink to="/home#categories" onClick={closeMenu}>Categories</NavLink>
          <NavLink to="/aboutus" onClick={closeMenu}>About</NavLink>
          <NavLink to="/sellproduct" className="rewear-nav-mobile-action" onClick={closeMenu}>Sell an item</NavLink>
        </nav>

        <div className="rewear-nav-actions">
          <NavLink to="/sellproduct" className="rewear-sell-button">Sell an item</NavLink>
          <NavLink to="/cart" className="rewear-icon-link" aria-label={`Cart, ${cartCount} items`}>
            <ShoppingBag size={20} />
            {cartCount > 0 && <span className="rewear-cart-count">{cartCount > 9 ? "9+" : cartCount}</span>}
          </NavLink>
          <NavLink to="/profile" className="rewear-profile-link" aria-label="Profile">
            <span className="rewear-profile-icon"><UserRound size={19} /></span>
            {user?.username && <span className="rewear-profile-name">{user.username}</span>}
          </NavLink>
          <button className="rewear-menu-button" type="button" onClick={() => setMenuOpen((open) => !open)} aria-label="Toggle menu">
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
