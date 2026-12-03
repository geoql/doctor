// Runs inside the VS Code extension host.
//
// 1. Activate the extension without opening a document, then wait for the
//    server's initial workspace scan to report Sentinel.vue.
// 2. Only then write Late.vue to disk and open it. The server has no file
//    watcher, so it learns about Late.vue only through the client's
//    textDocument/didOpen, which the documentSelector gates. A broken
//    selector therefore leaves Late.vue without diagnostics.
const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

const EXPECTED_CODE = 'vue-doctor/security/no-v-html';
const TIMEOUT_MS = 60_000;
const UNSAFE_VUE = `<script setup lang="ts">
const html = '<b>hi</b>';
</script>

<template>
  <div v-html="html" />
</template>
`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const codeOf = (diagnostic) =>
  typeof diagnostic.code === 'object' ? diagnostic.code.value : diagnostic.code;

const waitForDiagnostic = async (uri, label) => {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    const found = vscode.languages
      .getDiagnostics(uri)
      .find((d) => d.source === 'doctor' && codeOf(d) === EXPECTED_CODE);
    if (found) return found;
    await sleep(250);
  }
  const seen = vscode.languages.getDiagnostics(uri).map(codeOf);
  throw new Error(
    `${label}: expected ${EXPECTED_CODE} within ${TIMEOUT_MS}ms, saw ${JSON.stringify(seen)}`,
  );
};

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
  const src = path.join(folder.uri.fsPath, 'src');

  await vscode.commands.executeCommand('doctor.showOutput');
  const extension = vscode.extensions.getExtension('geoql.vscode-doctor');
  if (!extension?.isActive) throw new Error('vscode-doctor did not activate');

  await waitForDiagnostic(
    vscode.Uri.file(path.join(src, 'Sentinel.vue')),
    'initial workspace scan (Sentinel.vue)',
  );

  const latePath = path.join(src, 'Late.vue');
  fs.writeFileSync(latePath, UNSAFE_VUE);
  const lateUri = vscode.Uri.file(latePath);
  const document = await vscode.workspace.openTextDocument(lateUri);
  if (document.languageId !== 'vue') {
    throw new Error(`Late.vue opened as ${document.languageId}, not vue`);
  }
  await vscode.window.showTextDocument(document);

  const found = await waitForDiagnostic(lateUri, 'didOpen (Late.vue)');
  if (found.range.start.line !== 5) {
    throw new Error(`expected line 6, got ${found.range.start.line + 1}`);
  }
  console.log(`[vscode-doctor e2e] ${codeOf(found)}: ${found.message}`);
};
