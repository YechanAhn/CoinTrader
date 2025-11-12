import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { ExchangeError, InsufficientBalanceError, InvalidSignalError } from '../types';

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
  logger.error('Error handler caught error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
  });

  if (err instanceof ExchangeError) {
    return res.status(500).json({
      error: 'Exchange error',
      message: err.message,
      exchange: err.exchange,
      code: err.code,
    });
  }

  if (err instanceof InsufficientBalanceError) {
    return res.status(400).json({
      error: 'Insufficient balance',
      message: err.message,
      required: err.required,
      available: err.available,
    });
  }

  if (err instanceof InvalidSignalError) {
    return res.status(400).json({
      error: 'Invalid signal',
      message: err.message,
    });
  }

  // Default error response
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
  });
}
