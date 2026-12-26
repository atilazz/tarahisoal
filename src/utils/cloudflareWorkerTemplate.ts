import fcmWorkerSource from '../../cloudflare/fcm-worker.js?raw';

export const CLOUDFLARE_WORKER_SOURCE = fcmWorkerSource;

export function downloadCloudflareWorkerScript(): void {
  const blob = new Blob([CLOUDFLARE_WORKER_SOURCE], { type: 'application/javascript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tarahsoal-fcm-worker.js';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
