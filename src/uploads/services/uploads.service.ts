import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { promises as fs } from 'fs';
import * as path from 'path';
import { DataSource, ILike, QueryFailedError, Repository } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { getUploadRoot } from '../config/upload.config';
import {
  InvalidStoredPathError,
  buildStoredPath,
  computeFileHash,
  ensureDirectory,
  normaliseExtension,
  resolveAbsolutePath,
  toPublicUrl,
} from '../config/upload_path.util';
import { UploadEntity } from '../entities/upload.entity';
import { ListUploadsDto } from '../dtos/list_uploads.dto';
import { FileExistsDto, UploadResultDto, UploadedFileDto } from '../dtos/upload_response.dto';

/** Postgres unique-violation SQLSTATE. */
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor(
    @InjectRepository(UploadEntity)
    private readonly upload_repository: Repository<UploadEntity>,
    private readonly data_source: DataSource,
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
      const existing = await this.findByHash(hash);

      if (existing) {
        // A previously deleted file coming back is a restore, not an insert:
        // the unique constraint on `hash` would reject a second row anyway.
        if (existing.deleted_at) {
          await this.upload_repository.restore(existing.id);
          existing.deleted_at = null;
          await this.restoreFileOnDisk(existing, temp_path);
        }

        return this.asResult(existing, true);
      }

      const extension = normaliseExtension(file.originalname);
      const stored_path = buildStoredPath(hash, extension);
      const absolute = this.assertValidPath(stored_path);

      await ensureDirectory(path.dirname(absolute));
      await fs.rename(temp_path, absolute);

      try {
        const saved = await this.upload_repository.save(
          this.upload_repository.create({
            filename: `${hash}${extension}`,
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
        if (this.isUniqueViolation(error)) {
          const winner = await this.findByHash(hash);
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
      await this.discardTempFile(temp_path);
    }
  }

  async findAll(query: ListUploadsDto): Promise<PaginatedResult<UploadedFileDto>> {
    const where: Record<string, unknown> = {};

    if (query.search) {
      where.original_name = ILike(`%${query.search}%`);
    }
    if (query.mime_type) {
      where.mime_type = query.mime_type;
    }
    if (query.uploaded_by_id) {
      where.uploaded_by_id = query.uploaded_by_id;
    }

    const [data, count] = await this.upload_repository.findAndCount({
      where,
      take: query.limit,
      skip: query.offset,
      order: { created_at: 'DESC' },
    });

    return paginated(data, count, query);
  }

  async findOne(id: string): Promise<UploadedFileDto> {
    const upload = await this.upload_repository.findOne({ where: { id } });

    if (!upload) {
      throw new NotFoundException(`Upload with id ${id} not found`);
    }

    return upload;
  }

  /** Includes soft-deleted rows: the unique `hash` constraint covers those too. */
  findByHash(hash: string): Promise<UploadEntity | null> {
    return this.upload_repository.findOne({ where: { hash }, withDeleted: true });
  }

  async findByPath(stored_path: string): Promise<UploadEntity | null> {
    this.assertValidPath(stored_path);

    return this.upload_repository.findOne({ where: { path: stored_path } });
  }

  /**
   * Reports the database row and the file on disk separately, so a mismatch
   * between the two is visible instead of silently reported as "missing".
   */
  async checkExists(stored_path: string): Promise<FileExistsDto> {
    const registered = (await this.findByPath(stored_path)) !== null;
    let on_disk = true;

    try {
      await fs.access(this.assertValidPath(stored_path));
    } catch {
      on_disk = false;
    }

    return {
      path: stored_path,
      url: toPublicUrl(stored_path),
      exists: registered && on_disk,
      registered,
      on_disk,
    };
  }

  async removeByPath(stored_path: string): Promise<void> {
    const upload = await this.findByPath(stored_path);

    if (upload) {
      await this.assertNotReferenced(upload.id);
    }

    await this.deleteFromDisk(stored_path);

    if (upload) {
      await this.upload_repository.softRemove(upload);
    }
  }

  async removeById(id: string): Promise<void> {
    const upload = await this.upload_repository.findOne({ where: { id } });

    if (!upload) {
      throw new NotFoundException(`Upload with id ${id} not found`);
    }

    await this.assertNotReferenced(id);
    await this.deleteFromDisk(upload.path);
    await this.upload_repository.softRemove(upload);
  }

  /** Throws 404 unless the upload exists; used before storing an avatar/logo id. */
  async assertExists(id: string): Promise<void> {
    const exists = await this.upload_repository.exist({ where: { id } });

    if (!exists) {
      throw new NotFoundException(`Upload with id ${id} not found`);
    }
  }

  /**
   * Blocks deleting a file that an avatar or logo still points at.
   *
   * Deduplication means one row can back several entities, and the FK is
   * ON DELETE SET NULL — but rows here are only ever soft deleted, so the FK
   * never fires and the reference would survive with its bytes gone. Refusing
   * the delete is what keeps the two in step.
   */
  private async assertNotReferenced(id: string): Promise<void> {
    const referrers = this.findReferencingColumns();

    for (const { table, column } of referrers) {
      const [{ count }] = await this.data_source.query(
        `SELECT COUNT(*)::int AS count FROM "${table}" WHERE "${column}" = $1`,
        [id],
      );

      if (count > 0) {
        throw new ConflictException(
          `Fayl ishlatilmoqda: ${table}.${column} (${count} ta yozuv). Avval bogliqlikni uzing.`,
        );
      }
    }
  }

  /**
   * Discovered from TypeORM metadata rather than hardcoded, so a new entity
   * that references uploads is covered without touching this file.
   */
  private findReferencingColumns(): Array<{ table: string; column: string }> {
    return this.data_source.entityMetadatas.flatMap((metadata) =>
      metadata.foreignKeys
        .filter((fk) => fk.referencedEntityMetadata.tableName === 'uploads')
        .map((fk) => ({ table: metadata.tableName, column: fk.columnNames[0] })),
    );
  }

  /** Mutates rather than spreads: spreading would drop the entity's methods. */
  private asResult(upload: UploadEntity, is_duplicate: boolean): UploadResultDto {
    return Object.assign(upload as UploadResultDto, { is_duplicate });
  }

  /**
   * The row was soft deleted, so the bytes are gone from disk too. The staged
   * copy is identical by definition, so it is promoted back into place.
   */
  private async restoreFileOnDisk(upload: UploadEntity, temp_path: string): Promise<void> {
    const absolute = this.assertValidPath(upload.path);

    try {
      await fs.access(absolute);
    } catch {
      await ensureDirectory(path.dirname(absolute));
      await fs.copyFile(temp_path, absolute).catch((error: Error) => {
        this.logger.error(`Could not restore ${upload.path}: ${error.message}`);
      });
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string })?.code === UNIQUE_VIOLATION
    );
  }

  private async discardTempFile(temp_path: string): Promise<void> {
    await fs.unlink(temp_path).catch(() => undefined);
  }

  private async deleteFromDisk(stored_path: string): Promise<void> {
    const absolute = this.assertValidPath(stored_path);

    try {
      await fs.unlink(absolute);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundException('File not found');
      }
      throw error;
    }

    await this.pruneEmptyDirectories(path.dirname(absolute));
  }

  /** Translates the util's error into the HTTP status the client should see. */
  private assertValidPath(stored_path: string): string {
    try {
      return resolveAbsolutePath(stored_path);
    } catch (error) {
      if (error instanceof InvalidStoredPathError) {
        throw new BadRequestException('Invalid file path');
      }
      throw error;
    }
  }

  /** Removes the now-empty per-file directories, stopping at the upload root. */
  private async pruneEmptyDirectories(directory: string): Promise<void> {
    const root = getUploadRoot();
    let current = directory;

    while (current.startsWith(root + path.sep)) {
      try {
        const entries = await fs.readdir(current);
        if (entries.length > 0) {
          return;
        }
        await fs.rmdir(current);
      } catch (error) {
        this.logger.debug(`Could not prune ${current}: ${(error as Error).message}`);
        return;
      }
      current = path.dirname(current);
    }
  }
}
