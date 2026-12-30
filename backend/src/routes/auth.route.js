import express from "express";
import multer from "multer";
import { checkAuth, updateProfile } from "../controllers/auth.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

// /api/auth/check
router.get("/check", protectRoute, checkAuth);

// /api/auth/profile
router.put("/profile", protectRoute, upload.single("profilePic"), updateProfile);

export default router;
