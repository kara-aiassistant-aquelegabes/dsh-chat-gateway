/**
 * Image payload helpers of the WhatsApp driver.
 *
 * Keeps the size limit, the image extension table and the download step out of
 * the socket lifecycle, so the transport and the media policy stay separate.
 */
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import type { WAMessage } from '@whiskeysockets/baileys';
import { extname } from 'node:path';
import { tunables } from '../config-loader.js';
import type { InboundMedia, InboundRecord } from '../types.js';

/** Largest image payload accepted from WhatsApp, from config.json. */
export const MAX_IMAGE_BYTES: number = tunables.whatsapp.maxImageBytes;

/** File extensions sent as an inline image instead of a document. */
export const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);

/** Whether a local path should be sent as an image rather than a document. */
export function isImagePath(path: string): boolean {
  return IMAGE_EXTENSIONS.has(extname(path).toLowerCase());
}

/**
 * Download the image of one inbound record and enforce the size limit.
 * @returns the media payload, or null when the download failed or the image is too large.
 */
export async function downloadInboundImage(record: InboundRecord, log: (text: string) => void): Promise<InboundMedia | null> {
  if (!record.image) return null;
  try {
    const buffer = await downloadMediaMessage(record.raw as WAMessage, 'buffer', {});
    if (buffer.length > MAX_IMAGE_BYTES) {
      log(`image dropped: ${buffer.length} bytes over the limit`);
      return null;
    }
    return { kind: 'image', data: buffer, mime: record.image.mime };
  } catch (error) {
    log(`image download failed: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
