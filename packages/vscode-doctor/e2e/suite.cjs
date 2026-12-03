// Runs inside the VS Code extension host. Opens a Vue file with a known
// violation and waits for the Doctor language server to publish it.
const path = require('node:path');
const vscode = require('vscode');

const EXPECTED_CODE = 'vue-doctor/security/no-v-html';
const TIMEOUT_MS = 60_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const codeOf = (diagnostic) =>
  typeof diagnostic.code === 'object' ? diagnostic.code.value : diagnostic.code;

exports.run = async () => {
  await vscode.workspace
    .getConfiguration('doctor')
    .update(
      'serverPath',
      process.env.DOCTOR_SERVER_PATH,
      vscode.ConfigurationTarget.Global,
    );

  const [folder] = vscode.workspace.workspaceFolders ?? [];
  if (!folder) throw new Error('fixture workspace is not open');
  const uri = vscode.Uri.file(
    path.join(folder.uri.fsPath, 'src', 'Unsafe.vue'),
  );
  const document = await vscode.workspace.openTextDocument(uri);
  await vscode.window.showTextDocument(document);

  const deadline = Date.now() + TIMEOUT_MS;
  let found;
  while (!found && Date.now() < deadline) {
    found = vscode.languages
      .getDiagnostics(uri)
      .find((d) => d.source === 'doctor' && codeOf(d) === EXPECTED_CODE);
    if (!found) await sleep(250);
  }

  const extension = vscode.extensions.getExtension('geoql.vscode-doctor');
  if (!extension?.isActive) throw new Error('vscode-doctor did not activate');
  if (!found) {
    const seen = vscode.languages.getDiagnostics(uri).map(codeOf);
    throw new Error(
      `expected ${EXPECTED_CODE} within ${TIMEOUT_MS}ms, saw ${JSON.stringify(seen)}`,
    );
  }
  if (found.range.start.line !== 5) {
    throw new Error(`expected line 6, got ${found.range.start.line + 1}`);
  }
  console.log(`[vscode-doctor e2e] ${codeOf(found)}: ${found.message}`);
};
