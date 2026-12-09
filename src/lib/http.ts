import { NextResponse } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import { ApiError } from './errors';

export function json<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return json({ error: { code: err.code, message: err.message } }, err.status);
  }
  if (err instanceof ZodError) {
    const issues = err.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    }));
    return json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request', issues } }, 400);
  }
  console.error(err);
  return json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } }, 500);
}

/** Runs a route handler body and turns thrown errors into JSON error responses. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    return errorResponse(err);
  }
}

export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON');
  }
  return schema.parse(body);
}
