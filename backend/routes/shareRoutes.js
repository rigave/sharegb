import express from "express";
import { getSharedItem } from "../controllers/shareControllers.js";

const router = express.Router();

router.get("/:id", getSharedItem);

export default router;
