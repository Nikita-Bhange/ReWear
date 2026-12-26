import React, { useState, useEffect, useContext } from "react";
import { useParams, useLocation, Link, useNavigate } from "react-router-dom";
import axios from "axios";
import ShoppingCartOutlined from "@mui/icons-material/ShoppingCartOutlined";
import ImageSlider from "../Components/ImageSlider";
import Navbar from "../Components/Navbar.jsx";
import { UserContext } from "../Context/UserContext.js";
import "../styles/client.css";
const parseImages = (rawImage) => {
  if (!rawImage) return [];
  if (Array.isArray(rawImage)) return rawImage;

  if (typeof rawImage === "string") {
    const trimmed = rawImage.trim();

    if (!trimmed) return [];
    if (!trimmed.startsWith("[")) return [trimmed];

    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error("Error parsing images:", error);
      return [];
    }
  }

  return [];
};

const ProductPage = () => {


  const [product, setProduct] = useState({});
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const { user } = useContext(UserContext);
  const productId = id || location.state?.productId;
  const [seller, setSeller] = useState({});
  const [chatLoading, setChatLoading] = useState(false);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartAdded, setCartAdded] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const isOwnListing = Number(user?.id) === Number(product.seller_id);
// const user = JSON.parse(localStorage.getItem("user"));
// const currentUserId = user ? user.id : null;
  useEffect(() => {
    const getProduct = async () => {
      if (!productId) return;
      try {
        const response = await axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/product/${productId}`);
        if (response.data.product && response.data.product.length > 0) {
          setProduct(response.data.product[0]);
          console.log("Fetched Product:", response.data.product[0]);
        }
      } catch (error) {
        console.log("Error fetching product:", error);
      }
    };

    getProduct();
  }, [productId]);

  useEffect(() => {
    if (product.seller_id) {
      axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/profile/address/${product.seller_id}`, { withCredentials: true })
        .then((response) => setSeller(response.data.address || {}))
        .catch(() => setSeller({}));
    }
  }, [product.seller_id]);

  const images = parseImages(product.image).filter(
    (img) => typeof img === "string" && img.trim() !== ""
  );

  const handleAddToCart = async () => {
    if (!product.id || cartLoading || cartAdded || isOwnListing || product.status !== "available") return;
    setCartLoading(true);
    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/cart/add/${product.id}`,
        {},
        {
          headers: token && token !== "undefined" ? { Authorization: `Bearer ${token}` } : {},
          withCredentials: true,
        }
      );
      setCartAdded(true);
      window.dispatchEvent(new Event("cart-updated"));
    } catch (error) {
      console.error("Cart error:", error);
      if (error.response?.status === 401) alert("Please log in to add items to your cart.");
      else if (error.response?.status === 400) alert(error.response?.data?.error || "This product cannot be added to your cart.");
      else alert("Failed to add to cart. Please try again.");
    } finally {
      setCartLoading(false);
    }
  };

 const handleOpenChat = async () => {
  if (!product?.id || chatLoading) return;
  setChatLoading(true);
  try {
    const response = await axios.post(
      `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/chat/create`,
      { productId: product.id },
      {
        withCredentials: true,
      }
    );

    console.log("Chat created/found:", response.data);

    if (!response.data?.chatId) throw new Error("Chat could not be opened");
    navigate(`/chat/${response.data.chatId}`);

  } catch (error) {
    console.error(
      "Error creating chat:",
      error.response?.data || error.message
    );
    alert(error.response?.data?.message || "Could not start a chat. Please try again.");
  } finally {
    setChatLoading(false);
  }
};
  return (
    <>
      <Navbar />
      {showPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="relative w-[350px] rounded-2xl bg-white p-8 text-center shadow-xl">
            <button
              onClick={() => setShowPopup(false)}
              className="absolute right-4 top-3 text-xl"
            >
              x
            </button>
            <h2 className="mb-4 text-2xl font-bold text-red-500">Login Required</h2>
            <p className="text-gray-600">Please login to continue.</p>
          </div>
        </div>
      )}
      <div className="rewear-page rewear-product-detail">
        <div className="rewear-product-detail-container">
          <div className="flex flex-col gap-6 lg:flex-row">
            <div className="lg:w-2/3">
              <ImageSlider images={images} />
            </div>

            <div className="lg:w-1/3">
              <div className="sticky top-6 rounded bg-white p-6 shadow">
                <span className="text-xs font-semibold text-green-600">
                  {product.category || "PRODUCT"} • {product.used_duration || "N/A"}
                </span>

                <h1 className="mt-1 text-xl font-bold">{product.p_name}</h1>

                <p className="mt-1 text-sm text-gray-500">
                  {seller.address || seller.city || "Seller location not available"} • Posted{" "}

                  {new Date(product.posting_date).toLocaleDateString("en-IN") || "Recently"}
                </p>

                <p className="mt-4 text-3xl font-bold text-blue-600">
                  Rs. {product.price || "0.00"}
                </p>

                <div className="mt-4 flex gap-3">
                  <button
                    onClick={handleOpenChat}
                    disabled={chatLoading || !product.id || isOwnListing}
                    className="flex-1 rounded bg-teal-500 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                    {chatLoading ? "Opening chat..." : "Chat with Seller"}
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-3 text-center text-sm text-gray-600">

                  <p>Schedule a visit</p>
                  <p>Negotiate price</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded bg-white p-6 shadow">
            <div className="mb-6 flex border-b">
              <button className="border-b-2 border-blue-600 pb-2 font-medium text-blue-600">
                Ad Details
              </button>
            </div>

            <h2 className="mb-4 text-lg font-semibold">Ad Details</h2>

            <div className="grid grid-cols-1 gap-y-4 text-sm md:grid-cols-2">
              <div>
                <p className="text-gray-500">Ad ID</p>

                <p className="font-medium">{product.id || "N/A"}</p>
              </div>
              <div>
                <p className="text-gray-500">Condition</p>
                <p className="font-medium">{product.used_duration || "Not specified"}</p>
              </div>
              <div>
                <p className="text-gray-500">Category</p>
                <p className="font-medium">{product.category || "Not specified"}</p>
              </div>
              <div>
                <p className="text-gray-500">Negotiable</p>
                <p className="font-medium">{product.negotiable || "No"}</p>
              </div>
            </div>

            <div className="mt-8">
              <h2 className="mb-2 text-lg font-semibold">Description</h2>
              <p className="text-gray-600">{product.p_desc || "No description available"}</p>
            </div>

            <div className="flex flex-row">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={cartLoading || cartAdded || isOwnListing || product.status !== "available"}
                className="rewear-detail-add-cart mr-4 mb-6 h-11 cursor-pointer"
                style={{
                  border: "1px solid #244C3B",
                  borderRadius: "12px",
                  background: "#244C3B",
                  color: "#FFFFFF",
                }}
              >
                <ShoppingCartOutlined /> {cartLoading ? "Adding..." : cartAdded ? "Added to cart" : "Add to cart"}
              </button>
              <Link to={`/payment/${product.id}/${product.seller_id}`}>
                <button className="h-11 w-[20vw] cursor-pointer bg-cyan-500 font-semibold text-white hover:bg-cyan-600">
                  Buy Now
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>

    </>
  );
};

export default ProductPage;
