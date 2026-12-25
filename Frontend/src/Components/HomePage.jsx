import React from "react";
import { ArrowRight, Leaf, Recycle, ShieldCheck } from "lucide-react";
import { NavLink } from "react-router-dom";
import "../styles/client.css";

export default function HomePage() {
  const scrollToCategories = () => {
    document.getElementById("categories")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="rewear-home-hero">
      <div className="rewear-home-hero-inner">
        <div className="rewear-home-copy">
          <p className="rewear-home-eyebrow"><Leaf size={15} /> Mindful marketplace</p>
          <h1>Good style deserves <em>a second story.</em></h1>
          <p className="rewear-home-lede">
            Discover distinctive pre-loved pieces, or give your own wardrobe a smarter next chapter.
          </p>
          <div className="rewear-home-actions">
            <button type="button" className="rewear-home-primary" onClick={scrollToCategories}>
              Explore pieces <ArrowRight size={18} />
            </button>
            <NavLink className="rewear-home-secondary" to="/sellproduct">Sell your item</NavLink>
          </div>
          <div className="rewear-home-trust">
            <span><Recycle size={18} /> Circular by nature</span>
            <span><ShieldCheck size={18} /> Secure marketplace</span>
          </div>
        </div>

        <div className="rewear-home-visual">
          <div className="rewear-home-image">
            <img src="/heroimage.jpg" alt="Second-hand marketplace" />
          </div>
          <div className="rewear-home-note">
            <span>01</span>
            <p>Thoughtfully chosen.<br />Ready for more.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
