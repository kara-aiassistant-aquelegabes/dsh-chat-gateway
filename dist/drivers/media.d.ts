import type { InboundMedia, InboundRecord } from '../types.js';
/** Largest image payload accepted from WhatsApp, from config.json. */
export declare const MAX_IMAGE_BYTES: number;
/** File extensions sent as an inline image instead of a document. */
export declare const IMAGE_EXTENSIONS: ReadonlySet<string>;
/** Whether a local path should be sent as an image rather than a document. */
export declare function isImagePath(path: string): boolean;
/**
 * Download the image of one inbound record and enforce the size limit.
 * @returns the media payload, or null when the download failed or the image is too large.
 */
export declare function downloadInboundImage(record: InboundRecord, log: (text: string) => void): Promise<InboundMedia | null>;
