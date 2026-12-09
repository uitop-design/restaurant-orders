export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'NOT_FOUND'
  | 'ITEM_UNAVAILABLE'
  | 'INVALID_OPTION'
  | 'OPTION_REQUIRED'
  | 'TOO_MANY_OPTIONS'
  | 'INVALID_TRANSITION'
  | 'STATUS_CONFLICT'
  | 'INTERNAL_ERROR';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const notFound = (what: string) => new ApiError(404, 'NOT_FOUND', `${what} not found`);
