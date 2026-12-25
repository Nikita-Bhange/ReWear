import React from "react";
import { NavLink } from "react-router-dom";
import "../styles/client.css";

const Footer = () => (
  <footer className="rewear-footer">
    <div className="rewear-footer-inner">
      <div className="rewear-footer-brand">
        <div className="rewear-brand-mark">R</div>
        <div>
          <strong>ReWear</strong>
          <p>A thoughtful marketplace for pre-loved pieces and a lighter footprint.</p>
        </div>
      </div>
      <nav aria-label="Footer navigation">
        <strong>Explore</strong>
        <NavLink to="/home">Home</NavLink>
        <NavLink to="/home#categories">Categories</NavLink>
        <NavLink to="/sellproduct">Sell now</NavLink>
        <NavLink to="/aboutus">About us</NavLink>
      </nav>
      <div className="rewear-footer-note">
        <strong>Our promise</strong>
        <p>Buy thoughtfully. Sell easily. Keep good things in use.</p>
      </div>
    </div>
  </footer>
);

export default Footer;
