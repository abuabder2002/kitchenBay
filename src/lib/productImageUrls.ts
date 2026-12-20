/**
 * Some product images are stored in the database as base64 data URLs
 * (written by the admin upload form). Sending those inline in the JSON made
 * /api/products several MB and kept every image out of the CDN / image
 * optimizer. These helpers swap an embedded image for a small cacheable URL
 * served by /api/product-image/[id]/[v]/[slot]; the database is untouched.
 */

/** True when the value is image data embedded in the DB (not a URL / path). */
export function isEmbeddedImage(v: unknown): v is string {
  if (typeof v !== 'string' || v.length === 0) return false;
  if (v.startsWith('data:image')) return true;
  // Legacy rows hold raw base64 with no header (ProductCard prepends one).
  return !v.startsWith('http') && !v.startsWith('/') && !v.startsWith('data:') && v.length > 500;
}

/** Splits an embedded image into content type + bytes. */
export function decodeEmbeddedImage(v: string): { contentType: string; bytes: Buffer } | null {
  const m = /^data:(image\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,([\s\S]*)$/i.exec(v);
  if (m) return { contentType: m[1].toLowerCase(), bytes: Buffer.from(m[2], 'base64') };
  if (v.startsWith('data:')) return null;
  return { contentType: 'image/jpeg', bytes: Buffer.from(v, 'base64') };
}

/** `version` busts the CDN cache when the product (and so its image) changes. */
export function productImageUrl(id: string, version: Date | string | number | null | undefined, slot: string): string {
  const v = version ? new Date(version).getTime() : 0;
  return `/api/product-image/${encodeURIComponent(id)}/${v}/${encodeURIComponent(slot)}`;
}

/** Variant map -> same map with embedded variant images replaced by URLs. */
export function hostVariantImages<T extends Record<string, any> | null | undefined>(
  variants: T,
  id: string,
  version: Date | string | number | null | undefined
): T {
  if (!variants || typeof variants !== 'object') return variants;
  const out: Record<string, any> = {};
  for (const [size, data] of Object.entries(variants)) {
    out[size] =
      data && isEmbeddedImage(data.image)
        ? { ...data, image: productImageUrl(id, version, `v:${size}`) }
        : data;
  }
  return out as T;
}

export function hostSubImages(
  subImages: string[] | null | undefined,
  id: string,
  version: Date | string | number | null | undefined
): string[] {
  return (subImages || []).map((img, i) => (isEmbeddedImage(img) ? productImageUrl(id, version, `s:${i}`) : img));
}
