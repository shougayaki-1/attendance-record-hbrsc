import { readFileSync, writeFileSync, renameSync, unlinkSync, openSync, closeSync, fsyncSync } from 'node:fs';
import type { WorkspaceStorage } from './workspace-store';

/** Node-only synthetic adapter used exclusively by the isolated test runner. */
export function fileWorkspaceStorage(file: string): WorkspaceStorage {
  return {
    read() {
      try { return readFileSync(file, 'utf8'); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    write(json) {
      const staging = file + '.next';
      // One writer, caller-owned synthetic directory, replace only after a complete write.
      const descriptor = openSync(staging, 'wx', 0o600);
      try {
        try { writeFileSync(descriptor, json, 'utf8'); fsyncSync(descriptor); }
        finally { closeSync(descriptor); }
        renameSync(staging, file);
      } catch (error) {
        try { unlinkSync(staging); } catch { /* Preserve confirmed file. */ }
        throw error;
      }
    },
  };
}
