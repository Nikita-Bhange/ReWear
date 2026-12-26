import React, { useEffect, useState } from "react";
import Header from "../Components/Navbar";
import Footer from "../Components/Footer";
import Search from "@mui/icons-material/Search";
import ProductCard from "../Components/ProductCard";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import "../styles/client.css";

const usageMap = {
  "none": "None",
  "less-than-6-months": "Less than 6 Months",
  "6-months-1-year": "6 Months - 1 Year",
  "1-year-2-years": "1 Year - 2 Years",
  "2-years-4-years": "2 Years - 4 Years",
  "more-than-4-years": "More than 4 Years",
};

const CategoryProduct = () => {
  const [used, setUsed] = useState("none");
  const [minPrice, setMinPrice] = useState(100);
  const [maxPrice, setMaxPrice] = useState(100000);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [items, setItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [searchCriteria, setSearchCriteria] = useState(null);

  const navigate = useNavigate();
  const { id: categoryName } = useParams();

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const url = categoryName 
          ? `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/product/getProducts/${encodeURIComponent(categoryName)}`
          : `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/product/all`; 
        const token = localStorage.getItem("token");
        const response = await axios.get(url, {
          withCredentials: true,
          headers: token && token !== "undefined" ? { Authorization: `Bearer ${token}` } : {},
        });
        const products = Array.isArray(response.data) ? response.data : (response.data.products || []);
        setItems(products);
        setSearchResults(null);
      } catch {
        setError("Failed to load products.");
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [categoryName]);

  useEffect(() => {
    let temp = [...(searchResults ?? items)];

    if (used !== "none") {
      temp = temp.filter((item) => item.used_duration === usageMap[used]);
    }

    temp = temp.filter((item) => Number(item.price) >= minPrice && Number(item.price) <= maxPrice);

    if (searchResults === null && search.trim()) {
      const term = search.trim().toLowerCase();
      temp = temp.filter((item) => [item.p_name, item.p_desc, item.category]
        .filter(Boolean).some((field) => field.toLowerCase().includes(term)));
    }

    if (location) {
        temp = temp.filter(item => item.seller_city && item.seller_city.toLowerCase().includes(location.toLowerCase()));
    }

    setFilteredItems(temp);
  }, [used, minPrice, maxPrice, items, search, location, searchResults]);


  const handleAISearch = async () => {
  if (searchLoading) return;
  if (!search.trim()) {
    setSearchResults(null);
    setSearchCriteria(null);
    setError("");
    return;
  }
  setSearchLoading(true);
  setError("");
  try {
    const token = localStorage.getItem("token");
    const response = await axios.post(
      `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/product/ai-search`,
      {
        query: search,
        category: categoryName || null,
      },
      {
        withCredentials: true,
        headers: token && token !== "undefined" ? { Authorization: `Bearer ${token}` } : {},
      }
    );

    setSearchResults(response.data.products || []);
    setSearchCriteria(response.data.searchCriteria || null);

  } catch (error) {
    console.error("AI Search Error:", error);
    setError(error.response?.data?.error || "Search is temporarily unavailable. Please try again.");
  } finally {
    setSearchLoading(false);
  }
};

  return (
    <>
      <Header />
      <main className="rewear-products-page">
      <div className="rewear-products-heading">
        <p>ReWear marketplace</p>
        <h1>{categoryName || "All Products"}</h1>
      </div>

      <div className="rewear-products-toolbar">
        <button onClick={() => setFiltersOpen(!filtersOpen)} className="rewear-filter-button">Filters</button>
        <div className="rewear-ai-search">

          <input
    type="text"
    placeholder="Describe what you need, e.g. black jacket under ₹2,000"
    className="border-none outline-none text-sm text-gray-800 w-full bg-transparent placeholder-gray-400"
    value={search}
    onChange={(e) => { setSearch(e.target.value); setSearchResults(null); setSearchCriteria(null); setError(""); }}
    onKeyDown={(e) => { if (e.key === "Enter") handleAISearch(); }}
  />

  <button onClick={handleAISearch} disabled={searchLoading} aria-label="Search products" className="text-gray-400 hover:text-blue-700 disabled:opacity-50">
    {searchLoading ? <span className="text-xs">Searching…</span> : <Search />}
  </button>
        </div>
      </div>

      <div className={`rewear-products-layout ${filtersOpen ? "rewear-products-layout--filters" : ""}`}>
        {filtersOpen && (
          <aside className="rewear-filter-panel">
            <h3 className="font-bold text-lg mb-3">Used</h3>
            <ul>
              {Object.entries(usageMap).map(([id, label]) => (
                <li key={id}><input type="radio" name="usage" id={id} className="mr-2" checked={used === id} onChange={() => setUsed(id)} /> <label htmlFor={id}>{label}</label></li>
              ))}
            </ul>
            <h3 className="font-bold text-lg mt-6 mb-3">Price range (₹100–₹1,00,000)</h3>
            <label className="mb-2 block text-sm">Minimum price
              <input type="number" min="100" max="100000" step="100" value={minPrice} onChange={(e) => setMinPrice(Math.min(maxPrice, Math.max(100, Math.min(100000, Number(e.target.value) || 100))))} className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-2" />
            </label>
            <label className="block text-sm">Maximum price
              <input type="number" min="100" max="100000" step="100" value={maxPrice} onChange={(e) => setMaxPrice(Math.max(minPrice, Math.min(100000, Number(e.target.value) || 100000)))} className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-2" />
            </label>
            <h3 className="font-bold text-lg mt-6 mb-2">Seller city</h3>
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Enter a city" className="w-full rounded border border-gray-300 bg-white px-3 py-2" />
          </aside>
        )}
        <div className="rewear-products-grid">
          {error && <p className="w-full text-center text-red-600">{error}</p>}
          {searchCriteria && <p className="w-full text-center text-sm text-gray-600">AI understood: {[searchCriteria.keywords?.join(" "), searchCriteria.location, searchCriteria.maxPrice ? `up to ₹${searchCriteria.maxPrice}` : null].filter(Boolean).join(" · ")}</p>}
          {!loading && !searchLoading && filteredItems.length === 0 && <p className="w-full py-12 text-center text-gray-500">No products match these filters. Try changing your search or price range.</p>}
          {filteredItems.map(item => <div key={item.id} onClick={() => navigate('/product', { state: { productId: item.id } })}><ProductCard items={item} /></div>)}
        </div>
      </div>
      </main>
      <Footer />
    </>
  );
};
export default CategoryProduct;
