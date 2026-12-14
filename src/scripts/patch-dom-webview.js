const fs = require('fs');
const path = require('path');

const targetFile = path.join(
  __dirname,
  '..',
  'node_modules',
  'expo',
  'node_modules',
  '@expo',
  'dom-webview',
  'android',
  'src',
  'main',
  'java',
  'expo',
  'modules',
  'webview',
  'DomWebView.kt'
);

if (!fs.existsSync(targetFile)) {
  process.exit(0);
}

let content = fs.readFileSync(targetFile, 'utf8');

const importLine = 'import android.content.pm.ApplicationInfo';
if (!content.includes(importLine)) {
  content = content.replace(
    'import android.content.Context\n',
    `import android.content.Context\n${importLine}\n`
  );
  // Handle CRLF if present
  if (!content.includes(importLine)) {
    content = content.replace(
      'import android.content.Context\r\n',
      `import android.content.Context\r\n${importLine}\r\n`
    );
  }
}

const unguardedPattern =
  /([ \t]*)WebView\.setWebContentsDebuggingEnabled\(value\)/;

if (
  unguardedPattern.test(content) &&
  !content.includes('ApplicationInfo.FLAG_DEBUGGABLE')
) {
  content = content.replace(
    unguardedPattern,
    '$1if (0 != (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE)) {\n$1  WebView.setWebContentsDebuggingEnabled(value)\n$1}'
  );
}

fs.writeFileSync(targetFile, content, 'utf8');
