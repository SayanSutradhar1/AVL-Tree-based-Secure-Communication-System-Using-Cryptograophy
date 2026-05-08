import { Router } from "express";
import { createUser, listUsers, getUser, deleteUser } from "../controllers/userController";

/** User routes — mounted at `/api/users` */
const router = Router();

router.post("/", createUser);
router.get("/", listUsers);
router.get("/:userId", getUser);
router.delete("/:userId", deleteUser);

export default router;
