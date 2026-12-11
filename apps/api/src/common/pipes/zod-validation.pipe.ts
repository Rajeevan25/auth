import { ArgumentMetadata, PipeTransform, Injectable } from '@nestjs/common';
import { ZodSchema, z } from 'zod';
import { BadRequestError } from '../../utils/errors';

export interface ZodDtoClass<T = unknown> {
  new (): T;
  schema: ZodSchema<T>;
}

/**
 * Creates a NestJS-compatible DTO class backed by a Zod schema.
 * Works seamlessly with GlobalZodValidationPipe registered via APP_PIPE.
 */
export function createZodDto<T extends ZodSchema>(schema: T): ZodDtoClass<z.infer<T>> {
  class AugmentedDto {
    static schema = schema;
  }
  return AugmentedDto as unknown as ZodDtoClass<z.infer<T>>;
}

function parseWithSchema(schema: ZodSchema, value: unknown) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new BadRequestError('Validation failed', details);
  }
  return result.data;
}

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown) {
    return parseWithSchema(this.schema, value);
  }
}

@Injectable()
export class GlobalZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    const metatype = metadata.metatype as (Function & { schema?: ZodSchema }) | undefined;
    if (metatype?.schema) {
      return parseWithSchema(metatype.schema, value);
    }
    return value;
  }
}
