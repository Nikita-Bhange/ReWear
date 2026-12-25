import express from "express";
import { getProduct,getProducts,aiSearchProducts} from "../controllers/products.js";
import { protect } from "../middleware/authmiddleware.js";
const router = express.Router();


router.post("/ai-search", protect, aiSearchProducts);
router.get("/:id",getProduct);
router.get("/getProducts/:category",protect,getProducts);


export default router;
