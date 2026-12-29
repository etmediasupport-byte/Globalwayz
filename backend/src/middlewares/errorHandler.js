import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found'));
}

// Database errors caused by the request, by Prisma error code.
function fromPrisma(code, isDelete) {
  switch (code) {
    case 'P2002':
      return new AppError(409, 'DUPLICATE', 'This already exists, possibly in the archive');
    case 'P2003':
      return isDelete
        ? new AppError(409, 'IN_USE', 'This is still used by something else. Keep it archived instead.')
        : new AppError(422, 'INVALID_REFERENCE', 'An item you selected no longer exists');
    case 'P2025':
      return new AppError(404, 'NOT_FOUND', 'This item no longer exists');
    default:
      return null;
  }
}

function toAppError(error, req) {
  if (error instanceof AppError) return error;
  if (error?.name === 'PrismaClientKnownRequestError') {
    return fromPrisma(error.code, req.method === 'DELETE');
  }
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return new AppError(status, error.code, error.message);
  }
  if (error?.status === 404) {
    return new AppError(404, 'NOT_FOUND', 'The requested resource was not found');
  }
  // Errors raised by Express and its body parsers, e.g. malformed JSON.
  if (error?.expose && error.status >= 400 && error.status < 500) {
    return new AppError(error.status, 'BAD_REQUEST', 'The request could not be processed');
  }
  return null;
}

// Express identifies error handlers by their four parameters.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const known = toAppError(error, req);
  if (!known) console.error(error);

  const { statusCode, code, message, details } =
    known ?? new AppError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again later.');

  res.status(statusCode).json({ success: false, code, message, ...(details && { details }) });
}
