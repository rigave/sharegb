import AppError from "../middlewares/appError.js";

const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = (err) => {
  const value = Object.values(err.keyValue ?? {})[0];
  const message = `Duplicate field value: "${value}" Please use another Value`;
  return new AppError(message, 400);
};

const handleValidationErrorDB = (err) => {
  const value = Object.values(err.errors ?? {}).map((el) => el.message);
  const message = `Invalid input data: ${value}`;

  return new AppError(message, 400);
};

const handleJWTError = () => new AppError("Invalid token! Please login", 401);

const handleJWTExpiredError = () =>
  new AppError("Your token is expired! Please login again", 401);

const sendErrorDev = (err, res) => {
  res.status(err.statusCode || 500).json({
    status: err.status || "error",
    message: err.message,
    stack: err.stack,
  });
};

const sendErrorProd = (err, res) => {
  // Operational error
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
    });
  }

  // Programming / unknown error
  console.error("ERROR", err);

  res.status(500).json({
    status: "error",
    message: "Something went wrong. Please try again later.",
  });
};

export default (err, req, res, next) => {
  if (res.headersSent) return next(err);

  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";

  if (process.env.NODE_ENV === "production") {
    let error = { ...err };

    error.name = err.name;
    error.message = err.message;
    error.code = err.code;

    if (error.name === "CastError") error = handleCastErrorDB(error);
    if (error.code === 11000) error = handleDuplicateFieldsDB(error);
    if (error.name === "ValidationError")
      error = handleValidationErrorDB(error);
    if (error.name === "JsonWebTokenError") error = handleJWTError();
    if (error.name === "TokenExpiredError") error = handleJWTExpiredError();

    sendErrorProd(error, res);
  } else {
    // Safe default: always send a response, even if NODE_ENV is unset.
    sendErrorDev(err, res);
  }
};
