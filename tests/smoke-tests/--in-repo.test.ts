import fs from 'node:fs/promises';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createAddon, createTmp } from '../helpers.js';

describe('--in-repo', () => {
  let tmpDir = '';

  beforeAll(async () => {
    tmpDir = await createTmp();
  });

  afterAll(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('is rejected with a pointer to the monorepo alternative', async () => {
    let { result } = await createAddon({
      args: ['--in-repo', '--pnpm'],
      options: { cwd: tmpDir, reject: false, all: true },
    });

    expect(result.exitCode).not.toEqual(0);
    expect(result.all).toContain('does not support --in-repo');
    expect(result.all).toContain('monorepo');
  });
});
