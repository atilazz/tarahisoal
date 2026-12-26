import JSZip from 'jszip';

export const ANDROID_APP_VERSION = 'v0.113.0';
export const ANDROID_PACKAGE_ID = 'com.blpsoftar.tarahsoal';

// Load all text files from the real /android project (single source of truth)
const androidTextModules = import.meta.glob(
  [
    '/android/**/*',
    '!/android/**/*.ttf',
    '!/android/**/*.otf',
    '!/android/**/*.png',
    '!/android/**/*.webp',
    '!/android/**/*.jks',
    '!/android/**/*.keystore',
  ],
  { query: '?raw', import: 'default', eager: true }
) as Record<string, string>;

// Load binary font assets from /android/app/src/main/res/font
const androidFontUrls = import.meta.glob('/android/app/src/main/res/font/*.ttf', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Load the GitHub Actions workflow so downloaded ZIPs also include CI automation
const workflowModules = import.meta.glob('/.github/workflows/build-android.yml', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export async function downloadAndroidKotlinProjectZip(): Promise<void> {
  const zip = new JSZip();

  for (const [absPath, content] of Object.entries(androidTextModules)) {
    const relPath = absPath.replace(/^\/+/, '');
    if (relPath && typeof content === 'string') {
      zip.file(relPath, content);
    }
  }

  for (const [absPath, content] of Object.entries(workflowModules)) {
    const relPath = absPath.replace(/^\/+/, '');
    if (relPath && typeof content === 'string') {
      zip.file(relPath, content);
    }
  }

  await Promise.all(
    Object.entries(androidFontUrls).map(async ([absPath, url]) => {
      const relPath = absPath.replace(/^\/+/, '');
      try {
        const res = await fetch(url);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          zip.file(relPath, buf);
        }
      } catch {
        // Ignore single-asset fetch errors gracefully
      }
    })
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = `tarrah-soal-android-kotlin-${ANDROID_APP_VERSION}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
