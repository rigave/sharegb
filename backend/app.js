import express from "express";
import cors from "cors";
import AppError from "./middlewares/appError.js";
import errorController from "./controllers/errorControllers.js";
import fileRoutes from "./routes/fileRoutes.js";
import linkRoutes from "./routes/linkRoutes.js";
import shareRoutes from "./routes/shareRoutes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "success" });
});

app.use("/api/files", fileRoutes);
app.use("/api/links", linkRoutes);
app.use("/api/share", shareRoutes);

app.all("/{*splat}", (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server`, 404));
});

app.use(errorController);

export default app;
