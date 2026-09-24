import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import * as path from 'path';
import { QueryFailedError, Repository } from 'typeorm';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { buildStoredPath, ensureDirectory, toAbsolutePath } from '../config/upload.config';
import { UploadEntity } from '../entities/upload.entity';
import { UploadResultDto } from '../dtos/upload.dto';

/** Postgres unique-violation SQLSTATE. */
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class UploadsService {
  constructor(
    @InjectRepository(UploadEntity)
    private readonly upload_repository: Repository<UploadEntity>,
  ) {}

  /**
   * Hashes the staged file and stores it only if that content is new.
   *
   * Deduplication has a visible consequence: a repeat upload returns the
   * ORIGINAL row, so `original_name` and `uploaded_by_id` stay those of
   * whoever uploaded the bytes first. Callers are told which case they got
   * through `is_duplicate`.
   */
  async saveWithDedup(
    file: Express.Multer.File,
    uploader: AuthTokenPayload,
  ): Promise<UploadResultDto> {
    const temp_path = file.path;

    try {
      const hash = await computeFileHash(temp_path);
      const existing = await this.upload_repository.findOne({ where: { hash } });

      if (existing) {
        return this.asResult(existing, true);
      }

      const stored_path = buildStoredPath(hash, file.originalname);
      const absolute = toAbsolutePath(stored_path);

      await ensureDirectory(path.dirname(absolute));
      await fs.rename(temp_path, absolute);

      try {
        const saved = await this.upload_repository.save(
          this.upload_repository.create({
            filename: path.basename(stored_path),
            original_name: file.originalname,
            path: stored_path,
            hash,
            mime_type: file.mimetype,
            size: file.size,
            uploaded_by_id: uploader.id,
            uploaded_by_type: uploader.type,
          }),
        );

        return this.asResult(saved, false);
      } catch (error) {
        // Two identical files uploaded at the same moment both miss the lookup
        // above; the loser of the insert race reuses the winner's row and
        // leaves the (byte-identical) file in place.
        if (isUniqueViolation(error)) {
          const winner = await this.upload_repository.findOne({ where: { hash } });
          if (winner) {
            return this.asResult(winner, true);
          }
        }

        await fs.unlink(absolute).catch(() => undefined);
        throw error;
      }
    } finally {
      // Duplicate, failure, or a file already renamed into place — either way
      // nothing may be left behind in the staging directory.
      await fs.unlink(temp_path).catch(() => undefined);
    }
  }

  /** Throws 404 unless the upload exists; used before storing an avatar/logo id. */
  async assertExists(id: string): Promise<void> {
    const exists = await this.upload_repository.exists({ where: { id } });

    if (!exists) {
      throw new NotFoundException(`Upload with id ${id} not found`);
    }
  }

  /** Mutates rather than spreads: spreading would drop the entity's methods. */
  private asResult(upload: UploadEntity, is_duplicate: boolean): UploadResultDto {
    return Object.assign(upload as UploadResultDto, { is_duplicate });
  }
}

/** Streams the file so a 10 MB upload is never held in memory just to hash it. */
function computeFileHash(absolute_path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(absolute_path);

    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string })?.code === UNIQUE_VIOLATION
  );
}
