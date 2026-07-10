import { Request, Response, NextFunction } from "express";

export interface CustomError extends Error {
  status?: number;
}

/**
 * Express error middleware to handle all uncaught router errors.
 */
export const errorHandler = (
  err: CustomError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const status = err.status || 500;
  const message = err.message || "Internal Server Error";

  console.error(`[Error] ${req.method} ${req.url} - Status ${status}:`, err);

  res.status(status).json({
    error: message,
    status,
  });
};
