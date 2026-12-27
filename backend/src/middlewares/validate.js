import { AppError } from '../utils/AppError.js';

/**
 * Validates request parts against Zod schemas: validate({ body, query, params }).
 * Handlers must read the parsed output from req.validated, not the raw request.
 */
export function validate(schemas) {
  return async (req, res, next) => {
    const validated = {};
    const details = [];

    for (const [part, schema] of Object.entries(schemas)) {
      const result = await schema.safeParseAsync(req[part]);
      if (result.success) {
        validated[part] = result.data;
      } else {
        details.push(
          ...result.error.issues.map((issue) => ({
            field: [part, ...issue.path].join('.'),
            message: issue.message,
          })),
        );
      }
    }

    if (details.length > 0) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Validation failed', details);
    }

    req.validated = validated;
    next();
  };
}
