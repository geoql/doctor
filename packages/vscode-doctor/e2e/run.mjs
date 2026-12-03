// Launches a real VS Code extension host with the built extension and the
// built doctor-language-server. Needs a display: run under `xvfb-run -a` on Linux.
import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTests } from '@vscode/test-electron';

const here = (relative) => fileURLToPath(new URL(relative, import.meta.url));

// The suite writes files into the workspace, so it runs on a throwaway copy.
const workspace = mkdtempSync(join(tmpdir(), 'vsd-ws-'));
cpSync(here('./fixture'), workspace, { recursive: true });

await runTests({
  extensionDevelopmentPath: [here('..'), here('./vue-language')],
  extensionTestsPath: here('./suite.cjs'),
  extensionTestsEnv: {
    DOCTOR_SERVER_PATH: here(
      '../../doctor-language-server/bin/doctor-language-server.mjs',
    ),
  },
  launchArgs: [
    workspace,
    '--disable-extensions',
    '--disable-gpu',
    // A short path: the IPC socket lives here and macOS caps socket paths at 104 bytes.
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'vsd-'))}`,
  ],
});
