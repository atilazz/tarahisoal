import telegramServerlessSource from '../../telegram/serverless-fcm-bot.js?raw';

export const TELEGRAM_SERVERLESS_SOURCE = telegramServerlessSource;

export function downloadTelegramServerlessScript(): void {
  const blob = new Blob([TELEGRAM_SERVERLESS_SOURCE], { type: 'application/javascript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tarahsoal-telegram-serverless-bot.js';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
