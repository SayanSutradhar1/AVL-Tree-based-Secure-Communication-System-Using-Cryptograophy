import { Router } from "express";
import { createUser, loginUser, listUsers, getUser, deleteUser } from "../controllers/userController";

/** User routes — mounted at `/api/users` */
const router = Router();

router.post("/", createUser);
router.post("/login", loginUser);
router.get("/", listUsers);
router.get("/:userId", getUser);
router.delete("/:userId", deleteUser);

export default router;
