import React from "react";
import "../styles/client.css";

const AuthLayout = ({
  title,
  subtitle,
  eyebrow,
  sideTitle,
  sideText,
  children,
}) => {
  return (
    <div className="rewear-auth-page">
      <div className="rewear-auth-shell">
        <aside className="rewear-auth-aside">
          <div className="rewear-auth-aside-pattern" />
          <div className="relative">
            <p className="rewear-auth-brand">
              ReWear Marketplace
            </p>
            <h1 className="rewear-auth-side-title">
              {sideTitle || "Give pre-loved items a better next chapter."}
            </h1>
            <p className="rewear-auth-side-text">
              {sideText || "Buy thoughtfully, sell easily, and keep quality pieces in circulation."}
            </p>
          </div>

          <div className="rewear-auth-promise">
            <p>
              Why ReWear?
            </p>
            <div>
              <p>Create an account and start buying or selling today.</p>
              <p>Turn Clutter into Cash, and Deals into Discoveries.</p>
              <p>Connecting Buyers and Sellers for a Greener Future.</p>
            </div>
          </div>
        </aside>

        <main className="rewear-auth-main">
          <div className="rewear-auth-content">
            {eyebrow ? (
              <p className="rewear-auth-eyebrow">
                {eyebrow}
              </p>
            ) : null}
            <h2 className="rewear-auth-title">
              {title}
            </h2>
            {subtitle ? <p className="rewear-auth-subtitle">{subtitle}</p> : null}
            <div className="rewear-auth-card">
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AuthLayout;
