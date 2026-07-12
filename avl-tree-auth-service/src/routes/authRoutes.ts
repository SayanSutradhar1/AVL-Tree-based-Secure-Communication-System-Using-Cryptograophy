import { Router } from "express";
import { register, login, verify, verifyOtp, revokeRegistration } from "../controllers/authController";
import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

router.post("/register", register);
router.post("/verify-otp", verifyOtp);
router.post("/revoke-registration", revokeRegistration);
router.post("/login", login);
router.get("/verify", authenticateToken as any, verify);

export default router;

