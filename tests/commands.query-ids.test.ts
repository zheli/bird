import { Command } from 'commander';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CliContext } from '../src/cli/shared.js';
import { registerQueryIdsCommand } from '../src/commands/query-ids.js';
import * as runtimeFeatures from '../src/lib/runtime-features.js';
import { runtimeQueryIds } from '../src/lib/runtime-query-ids.js';

describe('query-ids command', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = undefined;
  });

  it('reports a failed --fresh refresh instead of crashing', async () => {
    vi.spyOn(runtimeQueryIds, 'refresh').mockRejectedValue(new Error('No client bundles discovered'));
    vi.spyOn(runtimeQueryIds, 'getSnapshotInfo').mockResolvedValue(null);
    vi.spyOn(runtimeFeatures, 'refreshFeatureOverridesCache').mockResolvedValue({
      cachePath: '/tmp/features.json',
      overrides: {},
    });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    const program = new Command();
    registerQueryIdsCommand(program, { p: () => '' } as unknown as CliContext);
    await program.parseAsync(['node', 'bird', 'query-ids', '--fresh']);

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Could not refresh GraphQL query IDs'));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('using the built-in IDs'));
    expect(logSpy).not.toHaveBeenCalledWith(expect.stringContaining('Run: bird query-ids --fresh'));
    expect(process.exitCode).toBe(1);
  });
});
