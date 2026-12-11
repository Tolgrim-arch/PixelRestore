import {Locale, translate} from '../i18n';

/**
 * PixelRestore — Human-readable document naming service.
 * Detects technical hashes, UUIDs, and opaque strings to replace them with
 * clean sequential names in the active locale while guaranteeing uniqueness.
 */

export type DocumentSourceKind =
  | 'file'
  | 'clipboard'
  | 'sample'
  | 'sprite'
  | 'project';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PURE_HEX_LONG_REGEX = /^[0-9a-f]{16,}$/i;
const EMBEDDED_HEX_RUN_REGEX = /[0-9a-f]{16,}/i;
const TIMESTAMP_HASH_REGEX = /^(?:img|image|file|asset|blob|upload|download|photo|pic|screenshot|capture)?[-_.]?\d{10,}(?:[-_.][0-9a-z]{4,})*$/i;
const OPAQUE_TOKEN_REGEX = /^[a-z0-9_-]{20,}$/i;
const GENERIC_CLIPBOARD_NAMES = new Set([
  '',
  'image',
  'img',
  'paste',
  'pasted',
  'clipboard',
  'portapapeles',
  'blob',
  'untitled',
  'sin_titulo',
  'download',
  'capture',
  'screenshot',
]);

function stripPathPrefix(raw: string): string {
  const normalized = raw.replace(/\\/g, '/').trim();
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(idx + 1).trim() : normalized;
}

function splitNameAndExtension(fileName: string): {base: string; ext: string} {
  if (/\.pxr\.json$/i.test(fileName)) {
    return {
      base: fileName.replace(/\.pxr\.json$/i, ''),
      ext: '.pxr.json',
    };
  }
  const dot = fileName.lastIndexOf('.');
  if (dot > 0 && dot < fileName.length - 1) {
    const ext = fileName.slice(dot);
    if (/^\.[a-z0-9]{2,5}$/i.test(ext)) {
      return {base: fileName.slice(0, dot), ext};
    }
  }
  return {base: fileName, ext: ''};
}

/**
 * Heurística robusta para identificar nombres opacos (UUID, hashes MD5/SHA/hex,
 * tokens base64url o nombres técnicos sin palabras legibles).
 */
export function isOpaqueHashOrTechnicalName(rawName: string): boolean {
  const leaf = stripPathPrefix(rawName);
  const {base} = splitNameAndExtension(leaf);
  const trimmed = base.trim();
  if (!trimmed) return true;

  const compact = trimmed.replace(/[-_.\s]+/g, '');
  if (!compact) return true;

  if (UUID_REGEX.test(trimmed)) return true;
  if (PURE_HEX_LONG_REGEX.test(compact)) return true;
  if (EMBEDDED_HEX_RUN_REGEX.test(trimmed)) {
    // Allow readable words only if the non-hex part has clear alphabetic words >= 4 chars
    const withoutHex = trimmed.replace(/[0-9a-f]{16,}/gi, ' ').trim();
    const matches = withoutHex.match(/[a-zA-ZáéíóúÁÉÍÓÚñÑ]{4,}/g);
    const readableWords: string[] = matches ? Array.from(matches) : [];
    const meaningfulWords = readableWords.filter(
      (w: string) =>
        !['img', 'image', 'file', 'asset', 'blob', 'upload', 'media', 'temp', 'tmp', 'data'].includes(
          w.toLowerCase(),
        ),
    );
    if (meaningfulWords.length === 0) return true;
  }

  if (TIMESTAMP_HASH_REGEX.test(trimmed)) return true;

  // Long uninterrupted alphanumeric token with mixed digits/letters and no spaces (e.g. base64/nanoid)
  if (OPAQUE_TOKEN_REGEX.test(trimmed) && !/\s/.test(trimmed)) {
    const digitCount = (trimmed.match(/\d/g) ?? []).length;
    const letterCount = (trimmed.match(/[a-zA-Z]/g) ?? []).length;
    const hexCount = (trimmed.match(/[0-9a-fA-F]/g) ?? []).length;
    if (hexCount / trimmed.length >= 0.85 && trimmed.length >= 16) return true;
    if (digitCount >= 5 && letterCount >= 5) {
      // Check if it lacks normal syllable/separator structure
      const parts = trimmed.split(/[-_]+/).filter(Boolean);
      const hasReadableWord = parts.some(
        (p) =>
          p.length >= 4 &&
          p.length <= 14 &&
          /^[a-zA-Z]+$/.test(p) &&
          /[aeiouyAEIOUY]/.test(p) &&
          !/^[0-9a-fA-F]+$/.test(p),
      );
      if (!hasReadableWord) return true;
    }
  }

  // UUID embedded with generic prefix like "img_550e8400-e29b-41d4-a716-446655440000"
  if (
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(trimmed)
  ) {
    return true;
  }

  return false;
}

function nextSequentialName(prefix: string, existingNames: string[]): string {
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  let idx = 1;
  while (taken.has(`${prefix} ${idx}`.toLowerCase())) {
    idx += 1;
  }
  return `${prefix} ${idx}`;
}

/**
 * Garantiza que un nombre de documento sea único entre las pestañas abiertas.
 */
export function ensureUniqueDocumentName(
  desiredName: string,
  existingNames: string[],
  locale?: Locale,
): string {
  const fallbackName = `${translate('naming.importedImage', undefined, locale)} 1`;
  const clean = desiredName.trim() || fallbackName;
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  if (!taken.has(clean.toLowerCase())) return clean;

  const {base, ext} = splitNameAndExtension(clean);
  // If name already ends with a space + integer (e.g., "Imagen importada 1"), bump cleanly
  const seqMatch = base.match(/^(.*)\s+(\d+)$/);
  if (seqMatch && !ext) {
    const stem = seqMatch[1].trim();
    let num = Math.max(2, parseInt(seqMatch[2], 10) + 1);
    while (taken.has(`${stem} ${num}`.toLowerCase())) {
      num += 1;
    }
    return `${stem} ${num}`;
  }

  let suffix = 2;
  while (taken.has(`${base} (${suffix})${ext}`.toLowerCase())) {
    suffix += 1;
  }
  return `${base} (${suffix})${ext}`;
}

/**
 * Formatea un nombre legible para mostrar en pestañas, menús, barra de historial y exportaciones.
 */
export function formatDocumentDisplayName(
  rawName: string,
  existingNames: string[],
  sourceKind: DocumentSourceKind = 'file',
  locale?: Locale,
): string {
  const leaf = stripPathPrefix(rawName || '');
  const {base, ext} = splitNameAndExtension(leaf);
  const lowerBase = base.trim().toLowerCase();

  if (
    sourceKind === 'clipboard' &&
    (GENERIC_CLIPBOARD_NAMES.has(lowerBase) || isOpaqueHashOrTechnicalName(leaf))
  ) {
    return nextSequentialName(
      translate('naming.clipboardCapture', undefined, locale),
      existingNames,
    );
  }

  if (
    sourceKind === 'sprite' &&
    (!lowerBase || isOpaqueHashOrTechnicalName(leaf))
  ) {
    return nextSequentialName(
      translate('naming.extractedSprite', undefined, locale),
      existingNames,
    );
  }

  if (isOpaqueHashOrTechnicalName(leaf)) {
    const prefix =
      sourceKind === 'clipboard'
        ? translate('naming.clipboardCapture', undefined, locale)
        : sourceKind === 'sprite'
          ? translate('naming.extractedSprite', undefined, locale)
          : sourceKind === 'project'
            ? translate('naming.importedProject', undefined, locale)
            : translate('naming.importedImage', undefined, locale);
    return nextSequentialName(prefix, existingNames);
  }

  // Clean project extension for tab display while keeping normal image extensions tidy
  const candidate =
    sourceKind === 'project' || ext.toLowerCase() === '.pxr.json'
      ? base.trim()
      : leaf.trim();

  return ensureUniqueDocumentName(candidate, existingNames, locale);
}

/**
 * Generates a clean unique name when duplicating an existing tab.
 */
export function formatDuplicateDocumentName(
  originalName: string,
  existingNames: string[],
  locale?: Locale,
): string {
  const {base, ext} = splitNameAndExtension(originalName.trim());
  const copyWord = translate('naming.copyWord', undefined, locale);
  const cleanBase =
    base.replace(/\s*\((?:copy|copia)(?:\s+\d+)?\)$/i, '').trim() ||
    translate('naming.document', undefined, locale);
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const firstCandidate = `${cleanBase} (${copyWord})${ext}`;
  if (!taken.has(firstCandidate.toLowerCase())) {
    return firstCandidate;
  }
  let n = 2;
  while (taken.has(`${cleanBase} (${copyWord} ${n})${ext}`.toLowerCase())) {
    n += 1;
  }
  return `${cleanBase} (${copyWord} ${n})${ext}`;
}

/**
 * Sanitiza un nombre visible para generar nombres de archivo de exportación limpios.
 */
export function sanitizeExportBaseName(displayName: string): string {
  const {base} = splitNameAndExtension(displayName.trim());
  const sanitized = base
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return sanitized || 'pixelrestore_sprite';
}
