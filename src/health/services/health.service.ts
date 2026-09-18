import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { DataSource } from 'typeorm';

export class DatabaseHealthDto {
  @ApiProperty({ example: true })
  connected: boolean;
}

export class HealthStatusDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'API is healthy' })
  message: string;

  @ApiProperty({ example: '2026-09-02T14:44:36.929Z' })
  timestamp: string;

  @ApiProperty({ type: DatabaseHealthDto })
  database: DatabaseHealthDto;
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async getHealth(): Promise<HealthStatusDto> {
    try {
      const result = await this.dataSource.query('SELECT NOW()');

      return {
        success: true,
        message: 'API is healthy',
        timestamp: new Date().toISOString(),
        database: { connected: !!result[0] },
      };
    } catch (error) {
      this.logger.error('Health check failed', error instanceof Error ? error.stack : error);

      // A health endpoint that answers 200 while the database is down is
      // useless to a load balancer, so surface it as 503.
      throw new ServiceUnavailableException({
        success: false,
        message: 'Database connection failed',
        timestamp: new Date().toISOString(),
        database: { connected: false },
      });
    }
  }
}
