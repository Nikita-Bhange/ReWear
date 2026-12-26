import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowUpRight } from "lucide-react";
import "../styles/client.css";
import { imageUrl } from "../utils/imageUrl.js";

const Categories = () => {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/category`)
      .then((response) => setCategories(Array.isArray(response.data) ? response.data : []))
      .catch((error) => console.error("Could not load categories:", error))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="rewear-categories">
      <div className="rewear-section-heading">
        <div>
          <p>Curated for every wardrobe</p>
          <h2>Explore categories</h2>
        </div>
        <span>{categories.length} collections</span>
      </div>

      {loading ? (
        <div className="rewear-category-grid">
          {[0,1,2].map((item) => <div className="rewear-category-skeleton" key={item} />)}
        </div>
      ) : categories.length ? (
        <div className="rewear-category-grid">
          {categories.map((item) => {
            const src = imageUrl(item.image);
            return (
              <button
                type="button"
                className="rewear-category-card"
                key={item.id}
                onClick={() => navigate(`/category/${encodeURIComponent(item.name)}`, { state: { name: item.name, categoryId: item.id } })}
              >
                <div className="rewear-category-image">
                  {src ? <img src={src} alt={item.name} /> : <span>{item.name?.charAt(0)?.toUpperCase()}</span>}
                </div>
                <div className="rewear-category-content">
                  <div>
                    <h3>{item.name}</h3>
                    {item.description ? <p>{item.description}</p> : <p>Explore pre-loved pieces</p>}
                  </div>
                  <span className="rewear-category-arrow"><ArrowUpRight size={19} /></span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rewear-empty">No active categories are available.</div>
      )}
    </section>
  );
};

export default Categories;
