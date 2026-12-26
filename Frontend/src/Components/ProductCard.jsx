import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart, Check, MapPin } from "lucide-react";
import axios from "axios";
import { useContext } from "react";
import { UserContext } from "../Context/UserContext.js";
import "../styles/client.css";
import { imageUrl } from "../utils/imageUrl.js";

const ProductCard = ({ items }) => {
  const { user } = useContext(UserContext);
  const [added, setAdded] = useState(false);
  const isOwnListing = Number(user?.id) === Number(items.seller_id);
  const isUnavailable = items.status && items.status !== "available";

  const handleCart = async (e, p_id) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/cart/add/${p_id}`,
        {},
        {
          headers: (() => {
            const token = localStorage.getItem("token");
            return token && token !== "undefined" ? { Authorization: `Bearer ${token}` } : {};
          })(),
          withCredentials: true,
        }
      );
      if (response.status === 200) {
        setAdded(true);
        window.dispatchEvent(new Event("cart-updated"));
      }
    } catch (error) {
      console.error("Cart error:", error);
      if (error.response?.status === 401) {
        alert("Please log in to add items to your cart.");
      } else if (error.response?.status === 400) {
        alert(error.response?.data?.error || "This product cannot be added to your cart.");
      } else {
        alert("Failed to add to cart. Please try again.");
      }
    }
  };

  // Parse images - handle both string JSON and array from database
  let images = [];
  try {
    if (items.image) {
      if (typeof items.image === "string") {
        const trimmed = items.image.trim();
        if (trimmed && trimmed !== "[]") {
          try {
            const parsed = JSON.parse(trimmed);
            images = Array.isArray(parsed) ? parsed : [parsed];
          } catch {
            images = [trimmed];
          }
        }
      } else if (Array.isArray(items.image)) {
        images = items.image;
      }
      images = images.filter((img) => typeof img === "string" && img.trim() !== "");
    }
  } catch (error) {
    console.error("Error parsing images:", error);
    images = [];
  }

  const fallbackImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23e5e7eb'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-family='sans-serif' font-size='18'%3ENo Image%3C/text%3E%3C/svg%3E";

  return (
    <div className="rewear-product-card">
      {/* Product Image */}
      <div className="relative">
        <Link to={`/product/${items.id}`} state={{ productId: items.id }} className="rewear-product-image-link">
          <img
            src={images.length > 0 ? imageUrl(images[0]) : fallbackImage}
            alt={items.p_name || "Product"}
            className="rewear-product-image"
          />
        </Link>

        <button
          type="button"
          disabled={added || isOwnListing || isUnavailable}
          aria-label={added ? "Added to cart" : "Add to cart"}
          className="rewear-card-cart-action"
          onClick={(e) => handleCart(e, items.id)}
        >
          {added ? <Check size={15} /> : <ShoppingCart size={15} />}
          <span>{added ? "Added" : isOwnListing || isUnavailable ? "Unavailable" : "Add to cart"}</span>
        </button>

        {/* Negotiable/Fixed Badge - Bottom Left */}
        <span className={`rewear-product-badge ${
          items.negotiable === "Yes" ? "rewear-product-badge--yes" : "rewear-product-badge--no"
        }`}>
          {items.negotiable === "Yes" ? "Negotiable" : "Fixed"}
        </span>
      </div>

      {/* Product Info */}
      <div className="rewear-product-info">
        {/* Product Name */}
        <h3>{items.p_name}</h3>

        {/* Location */}
        <div className="rewear-product-location">
          <MapPin size={14} />
          <span className="text-xs truncate">
            {[items.seller_city, items.seller_state].filter(Boolean).join(", ") || items.category || "Location"}
          </span>
        </div>

        {/* Price and Cart Button */}
        <div className="rewear-product-footer">
          <p>₹ {items.price}</p>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
