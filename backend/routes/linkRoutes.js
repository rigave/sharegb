import express from "express";
import {
  createLink,
  getLinks,
  getLink,
  deleteLink,
} from "../controllers/linkControllers.js";

const router = express.Router();

router.post("/", createLink);
router.get("/", getLinks);
router.get("/:id", getLink);
router.delete("/:id", deleteLink);

export default router;
