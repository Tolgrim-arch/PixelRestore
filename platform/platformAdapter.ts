/**
 * PixelRestore — Platform Abstraction Layer (Zero External Dependencies).
 * Cleanly separates Platform Services (storage, file I/O, clipboard, window)
 * from Frontend UI and the Processing Engine.
 *
 * Works 100% locally in standard Web browsers & GitHub Pages, while automatically
 * delegating to an optional native desktop bridge (`__PIXELRESTORE_NATIVE__` /
 * Tauri runtime) when packaged as a desktop executable in the future.
 */

import {translate} from '../i18n';

export type PlatformKind = 'web' | 'desktop';

export interface PlatformResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface FileValidationResult {
  ok: boolean;
  format?: 'PNG' | 'JPEG' | 'WEBP' | 'BMP' | 'GIF' | 'PROJECT';
  isProject?: boolean;
  error?: string;
}

export interface PlatformStorageService {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PlatformFileService {
  saveBlob(
    blob: Blob,
    filename: string,
    mimeType?: string,
  ): Promise<PlatformResult>;
  readFileAsArrayBuffer(file: File): Promise<PlatformResult<ArrayBuffer>>;
  readFileAsText(file: File): Promise<PlatformResult<string>>;
  validateImageFile(file: File): FileValidationResult;
  validateImageBytes(bytes: Uint8Array, fileName: string): FileValidationResult;
}

export interface PlatformClipboardService {
  writePngBlob(blob: Blob): Promise<PlatformResult>;
  readImageBlob(): Promise<PlatformResult<{blob: Blob; mimeType: string}>>;
  writeText(text: string): Promise<PlatformResult>;
}

export interface PlatformWindowService {
  isFullscreen(): boolean;
  toggleFullscreen(): Promise<PlatformResult<{fullscreen: boolean}>>;
  subscribeFullscreen(cb: (fullscreen: boolean) => void): () => void;
}

export interface PlatformAdapter {
  readonly kind: PlatformKind;
  readonly storage: PlatformStorageService;
  readonly files: PlatformFileService;
  readonly clipboard: PlatformClipboardService;
  readonly window: PlatformWindowService;
}

interface NativeBridge {
  storage?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
  };
  files?: {
    saveBlob?: (
      blob: Blob,
      filename: string,
      mimeType?: string,
    ) => Promise<{ok: boolean; error?: string}> | {ok: boolean; error?: string};
  };
  clipboard?: {
    writePngBlob?: (blob: Blob) => Promise<{ok: boolean; error?: string}>;
    readImageBlob?: () => Promise<{
      ok: boolean;
      blob?: Blob;
      mimeType?: string;
      error?: string;
    }>;
    writeText?: (text: string) => Promise<{ok: boolean; error?: string}>;
  };
  window?: {
    isFullscreen?: () => boolean;
    toggleFullscreen?: () => Promise<boolean> | boolean;
  };
}

const MAX_IMAGE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB safety cap
const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'bmp',
  'gif',
]);
const SUPPORTED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/bmp',
  'image/x-ms-bmp',
  'image/gif',
]);

function getNativeBridge(): NativeBridge | null {
  try {
    const g = globalThis as Record<string, unknown>;
    const bridge = g.__PIXELRESTORE_NATIVE__ as NativeBridge | undefined;
    if (bridge && typeof bridge === 'object') return bridge;
  } catch {
    // Ignore restricted globalThis lookup
  }
  return null;
}

function detectPlatformKind(): PlatformKind {
  try {
    const g = globalThis as Record<string, unknown>;
    if (g.__PIXELRESTORE_NATIVE__ || g.__TAURI_INTERNALS__ || g.__TAURI__) {
      return 'desktop';
    }
  } catch {
    // Ignore
  }
  return 'web';
}

function detectFormatFromMagicBytes(
  bytes: Uint8Array,
): 'PNG' | 'JPEG' | 'WEBP' | 'BMP' | 'GIF' | null {
  if (bytes.length < 4) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'PNG';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  // GIF: GIF87a / GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'GIF';
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'BMP';
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'WEBP';
  }
  return null;
}

function createPlatformAdapter(): PlatformAdapter {
  const memoryStore = new Map<string, string>();
  const kind = detectPlatformKind();

  const storage: PlatformStorageService = {
    getItem(key: string): string | null {
      const bridge = getNativeBridge();
      if (bridge?.storage?.getItem) {
        try {
          return bridge.storage.getItem(key);
        } catch {
          // Fall through to browser storage
        }
      }
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const val = window.localStorage.getItem(key);
          if (val !== null) return val;
        }
      } catch {
        // Fallback to in-memory store in sandboxed environments
      }
      return memoryStore.get(key) ?? null;
    },

    setItem(key: string, value: string): void {
      memoryStore.set(key, value);
      const bridge = getNativeBridge();
      if (bridge?.storage?.setItem) {
        try {
          bridge.storage.setItem(key, value);
          return;
        } catch {
          // Fall through
        }
      }
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore quota / privacy mode errors cleanly
      }
    },

    removeItem(key: string): void {
      memoryStore.delete(key);
      const bridge = getNativeBridge();
      if (bridge?.storage?.removeItem) {
        try {
          bridge.storage.removeItem(key);
          return;
        } catch {
          // Fall through
        }
      }
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore storage restrictions
      }
    },
  };

  const files: PlatformFileService = {
    async saveBlob(
      blob: Blob,
      filename: string,
      mimeType?: string,
    ): Promise<PlatformResult> {
      const bridge = getNativeBridge();
      if (bridge?.files?.saveBlob) {
        try {
          const res = await bridge.files.saveBlob(
            blob,
            filename,
            mimeType ?? blob.type,
          );
          return res.ok
            ? {ok: true}
            : {
                ok: false,
                error: res.error ?? translate('platform.nativeSaveFailed'),
              };
        } catch (err) {
          return {
            ok: false,
            error:
              err instanceof Error
                ? translate('platform.saveError', {msg: err.message})
                : translate('platform.saveDiskFailed'),
          };
        }
      }

      if (typeof document === 'undefined' || typeof URL === 'undefined') {
        return {
          ok: false,
          error: translate('platform.downloadUnavailable'),
        };
      }

      let url: string | null = null;
      try {
        const finalBlob =
          mimeType && blob.type !== mimeType
            ? new Blob([blob], {type: mimeType})
            : blob;
        url = URL.createObjectURL(finalBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.rel = 'noopener';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        const capturedUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(capturedUrl), 1000);
        return {ok: true};
      } catch (err) {
        if (url) {
          try {
            URL.revokeObjectURL(url);
          } catch {
            // Ignore cleanup failure
          }
        }
        return {
          ok: false,
          error:
            err instanceof Error
              ? translate('platform.downloadError', {
                  name: filename,
                  msg: err.message,
                })
              : translate('platform.downloadFailed', {name: filename}),
        };
      }
    },

    async readFileAsArrayBuffer(
      file: File,
    ): Promise<PlatformResult<ArrayBuffer>> {
      try {
        if (typeof file.arrayBuffer === 'function') {
          const buf = await file.arrayBuffer();
          return {ok: true, data: buf};
        }
        const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (reader.result instanceof ArrayBuffer) {
              resolve(reader.result);
            } else {
              reject(new Error('Unexpected binary content.'));
            }
          };
          reader.onerror = () => reject(new Error('File read error.'));
          reader.readAsArrayBuffer(file);
        });
        return {ok: true, data: buf};
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? translate('platform.readError', {
                  name: file.name,
                  msg: err.message,
                })
              : translate('platform.readGeneric', {name: file.name}),
        };
      }
    },

    async readFileAsText(file: File): Promise<PlatformResult<string>> {
      try {
        if (typeof file.text === 'function') {
          const txt = await file.text();
          return {ok: true, data: txt};
        }
        const txt = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('Text read error.'));
          reader.readAsText(file);
        });
        return {ok: true, data: txt};
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? translate('platform.readTextError', {
                  name: file.name,
                  msg: err.message,
                })
              : translate('platform.readGeneric', {name: file.name}),
        };
      }
    },

    validateImageFile(file: File): FileValidationResult {
      if (!file) {
        return {ok: false, error: translate('platform.noFile')};
      }
      if (file.size === 0) {
        return {
          ok: false,
          error: translate('platform.emptyFile', {
            name: file.name || translate('platform.unnamed'),
          }),
        };
      }
      if (file.size > MAX_IMAGE_FILE_BYTES) {
        const mb = (file.size / (1024 * 1024)).toFixed(1);
        return {
          ok: false,
          error: translate('platform.tooLarge', {name: file.name, mb}),
        };
      }

      const lowerName = (file.name || '').toLowerCase();
      if (lowerName.endsWith('.pxr.json') || lowerName.endsWith('.json')) {
        return {ok: true, format: 'PROJECT', isProject: true};
      }

      const ext = lowerName.includes('.')
        ? lowerName.split('.').pop() ?? ''
        : '';
      const mime = (file.type || '').toLowerCase();

      const validExt = SUPPORTED_IMAGE_EXTENSIONS.has(ext);
      const validMime = SUPPORTED_IMAGE_MIMES.has(mime);

      if (!validExt && !validMime) {
        return {
          ok: false,
          error: translate('platform.unsupportedFmt', {
            fmt: ext
              ? `.${ext.toUpperCase()}`
              : mime || translate('platform.unknownFmt'),
          }),
        };
      }

      const fmt =
        ext === 'jpg' || ext === 'jpeg' || mime === 'image/jpeg'
          ? 'JPEG'
          : ext === 'webp' || mime === 'image/webp'
            ? 'WEBP'
            : ext === 'bmp' || mime.includes('bmp')
              ? 'BMP'
              : ext === 'gif' || mime === 'image/gif'
                ? 'GIF'
                : 'PNG';

      return {ok: true, format: fmt, isProject: false};
    },

    validateImageBytes(
      bytes: Uint8Array,
      fileName: string,
    ): FileValidationResult {
      if (!bytes || bytes.length < 4) {
        return {
          ok: false,
          error: translate('platform.incompleteFile', {name: fileName}),
        };
      }
      const detected = detectFormatFromMagicBytes(bytes);
      if (!detected) {
        return {
          ok: false,
          error: translate('platform.badHeader', {name: fileName}),
        };
      }
      return {ok: true, format: detected, isProject: false};
    },
  };

  const clipboard: PlatformClipboardService = {
    async writePngBlob(blob: Blob): Promise<PlatformResult> {
      const bridge = getNativeBridge();
      if (bridge?.clipboard?.writePngBlob) {
        try {
          const res = await bridge.clipboard.writePngBlob(blob);
          return res.ok
            ? {ok: true}
            : {
                ok: false,
                error: res.error ?? translate('platform.nativeClipboardWrite'),
              };
        } catch (err) {
          return {
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : translate('platform.clipboardWriteErr'),
          };
        }
      }

      const ClipItemCtor = (
        globalThis as unknown as {
          ClipboardItem?: new (items: Record<string, Blob>) => ClipboardItem;
        }
      ).ClipboardItem;

      if (
        typeof navigator === 'undefined' ||
        !navigator.clipboard?.write ||
        !ClipItemCtor
      ) {
        return {
          ok: false,
          error: translate('platform.clipboardNoWrite'),
        };
      }

      try {
        await navigator.clipboard.write([new ClipItemCtor({'image/png': blob})]);
        return {ok: true};
      } catch {
        return {
          ok: false,
          error: translate('platform.clipboardDenied'),
        };
      }
    },

    async readImageBlob(): Promise<
      PlatformResult<{blob: Blob; mimeType: string}>
    > {
      const bridge = getNativeBridge();
      if (bridge?.clipboard?.readImageBlob) {
        try {
          const res = await bridge.clipboard.readImageBlob();
          if (res.ok && res.blob) {
            return {
              ok: true,
              data: {
                blob: res.blob,
                mimeType: res.mimeType ?? res.blob.type ?? 'image/png',
              },
            };
          }
          return {
            ok: false,
            error: res.error ?? translate('platform.clipboardNoImage'),
          };
        } catch {
          return {
            ok: false,
            error: translate('platform.clipboardSysReadErr'),
          };
        }
      }

      if (typeof navigator === 'undefined' || !navigator.clipboard?.read) {
        return {
          ok: false,
          error: translate('platform.clipboardNoRead'),
        };
      }

      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            return {ok: true, data: {blob, mimeType: imgType}};
          }
        }
        return {
          ok: false,
          error: translate('platform.clipboardNoCompat'),
        };
      } catch {
        return {
          ok: false,
          error: translate('platform.clipboardReadDenied'),
        };
      }
    },

    async writeText(text: string): Promise<PlatformResult> {
      const bridge = getNativeBridge();
      if (bridge?.clipboard?.writeText) {
        try {
          const res = await bridge.clipboard.writeText(text);
          return res.ok
            ? {ok: true}
            : {ok: false, error: res.error ?? translate('platform.copyTextFailed')};
        } catch {
          return {ok: false, error: translate('platform.copyTextErr')};
        }
      }

      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        return {
          ok: false,
          error: translate('platform.copyTextUnavailable'),
        };
      }

      try {
        await navigator.clipboard.writeText(text);
        return {ok: true};
      } catch {
        return {
          ok: false,
          error: translate('platform.copyTextDenied'),
        };
      }
    },
  };

  const windowService: PlatformWindowService = {
    isFullscreen(): boolean {
      const bridge = getNativeBridge();
      if (bridge?.window?.isFullscreen) {
        try {
          return Boolean(bridge.window.isFullscreen());
        } catch {
          // Fallback to DOM fullscreen
        }
      }
      if (typeof document === 'undefined') return false;
      return Boolean(document.fullscreenElement);
    },

    async toggleFullscreen(): Promise<PlatformResult<{fullscreen: boolean}>> {
      const bridge = getNativeBridge();
      if (bridge?.window?.toggleFullscreen) {
        try {
          const next = Boolean(await bridge.window.toggleFullscreen());
          return {ok: true, data: {fullscreen: next}};
        } catch {
          return {
            ok: false,
            error: translate('platform.fullscreenToggleErr'),
          };
        }
      }

      if (typeof document === 'undefined') {
        return {
          ok: false,
          error: translate('platform.fullscreenUnavailable'),
        };
      }

      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen?.();
          return {ok: true, data: {fullscreen: true}};
        }
        await document.exitFullscreen?.();
        return {ok: true, data: {fullscreen: false}};
      } catch {
        return {
          ok: false,
          error: translate('platform.fullscreenBlocked'),
        };
      }
    },

    subscribeFullscreen(cb: (fullscreen: boolean) => void): () => void {
      if (typeof document === 'undefined') return () => {};
      const handler = () => cb(windowService.isFullscreen());
      document.addEventListener('fullscreenchange', handler);
      return () => document.removeEventListener('fullscreenchange', handler);
    },
  };

  return {
    kind,
    storage,
    files,
    clipboard,
    window: windowService,
  };
}

let singletonAdapter: PlatformAdapter | null = null;

export function getPlatformAdapter(): PlatformAdapter {
  if (!singletonAdapter) {
    singletonAdapter = createPlatformAdapter();
  }
  return singletonAdapter;
}
