import { Type, applyDecorators } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ErrorResponseDto } from '../dtos/error_response.dto';

interface DataResponseOptions {
  status?: number;
  description?: string;
}

/**
 * Every successful handler answers with `{ success: true, data: ... }`, so the
 * envelope is described once here instead of being retyped as an inline schema
 * on each of the ~30 operations.
 */
export const ApiDataResponse = <TModel extends Type<unknown>>(
  model: TModel,
  options: DataResponseOptions = {},
) =>
  applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status: options.status ?? 200,
      description: options.description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: getSchemaPath(model) },
        },
      },
    }),
  );

/** `{ success, data: [...], count, limit, offset }` — the list endpoints. */
export const ApiPaginatedResponse = <TModel extends Type<unknown>>(
  model: TModel,
  options: DataResponseOptions = {},
) =>
  applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status: options.status ?? 200,
      description: options.description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { type: 'array', items: { $ref: getSchemaPath(model) } },
          count: { type: 'integer', example: 42 },
          limit: { type: 'integer', example: 20 },
          offset: { type: 'integer', example: 0 },
        },
      },
    }),
  );

/** `{ success, data: [...] }` for endpoints that return an unpaged list. */
export const ApiArrayResponse = <TModel extends Type<unknown>>(
  model: TModel,
  options: DataResponseOptions = {},
) =>
  applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status: options.status ?? 200,
      description: options.description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { type: 'array', items: { $ref: getSchemaPath(model) } },
        },
      },
    }),
  );

/** Documents the error envelope for the status codes an operation can return. */
export const ApiErrorResponses = (...entries: Array<[number, string]>) =>
  applyDecorators(
    ...entries.map(([status, description]) =>
      ApiResponse({ status, description, type: ErrorResponseDto }),
    ),
  );

/** Shared by every guarded endpoint. */
export const ApiAuthErrors = () => ApiErrorResponses([401, 'Invalid or missing bearer token']);
