import { Router } from "express";
import { register, login, verify } from "../controllers/authController";
import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/verify", authenticateToken as any, verify);

export default router;

