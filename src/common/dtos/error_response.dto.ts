import { ApiProperty } from '@nestjs/swagger';

/** Mirrors the envelope produced by AllExceptionsFilter. */
export class ErrorResponseDto {
  @ApiProperty({ example: false })
  success: false;

  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['phone_number must match +998XXXXXXXXX'],
    description: 'Validatsiya xatolarida massiv, aks holda matn',
  })
  message: string | string[];

  @ApiProperty({ example: '/api/education_centers' })
  path: string;

  @ApiProperty({ example: '2026-09-02T14:44:37.477Z' })
  timestamp: string;
}

export class MessageResponseDto {
  @ApiProperty({ example: true })
  success: true;

  @ApiProperty({ example: 'Tariff deleted' })
  message: string;
}
