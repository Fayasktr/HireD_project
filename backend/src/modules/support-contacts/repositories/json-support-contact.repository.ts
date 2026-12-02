import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NotFoundError } from '../../../shared/errors/app.error.js';
import type { SupportContact } from '../types/support-contact.types.js';
import { supportContactSchema } from '../validations/support-contact.validation.js';

export interface SupportContactRepository {
  get(): Promise<SupportContact>;
  save(contact: SupportContact): Promise<void>;
}

const backendRoot = fileURLToPath(new URL('../../../../', import.meta.url));

export class JsonSupportContactRepository implements SupportContactRepository {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(filePath = resolve(backendRoot, 'config/support-contact.json')) {
    this.filePath = isAbsolute(filePath) ? filePath : resolve(backendRoot, filePath);
  }

  private readonly filePath: string;

  async get(): Promise<SupportContact> {
    let fileContents: string;
    try {
      fileContents = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundError('Support contacts are not configured');
      }
      throw error;
    }

    const parsed = supportContactSchema.safeParse(JSON.parse(fileContents));
    if (!parsed.success) throw new Error('Support contact configuration is invalid');
    return parsed.data;
  }

  async save(contact: SupportContact): Promise<void> {
    const saveOperation = this.writeQueue.then(async () => {
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      await mkdir(dirname(this.filePath), { recursive: true });
      try {
        await writeFile(temporaryPath, `${JSON.stringify(contact, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
        await rename(temporaryPath, this.filePath);
      } catch (error) {
        await unlink(temporaryPath).catch(() => undefined);
        throw error;
      }
    });

    this.writeQueue = saveOperation.catch(() => undefined);
    await saveOperation;
  }
}
