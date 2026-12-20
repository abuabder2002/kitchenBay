import { prisma } from '@/lib/prisma';
import { decodeEmbeddedImage, isEmbeddedImage } from '@/lib/productImageUrls';

// Serves an image that is stored inline (base64) in the Product row as a real
// image response. The [v] segment is the product's updatedAt, so the URL
// changes whenever the product is edited and the response can be cached forever.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; v: string; slot: string }> }
) {
  const { id, slot: rawSlot } = await params;
  const slot = decodeURIComponent(rawSlot);

  let value: unknown = null;
  if (slot === 'main') {
    value = (await prisma.product.findUnique({ where: { id }, select: { image: true } }))?.image;
  } else if (slot.startsWith('s:')) {
    const subImages = (await prisma.product.findUnique({ where: { id }, select: { subImages: true } }))?.subImages;
    value = subImages?.[Number(slot.slice(2))];
  } else if (slot.startsWith('v:')) {
    const variants = (await prisma.product.findUnique({ where: { id }, select: { variants: true } }))
      ?.variants as Record<string, { image?: string }> | null | undefined;
    value = variants?.[slot.slice(2)]?.image;
  }

  if (!isEmbeddedImage(value)) {
    return new Response('Not found', { status: 404 });
  }
  const decoded = decodeEmbeddedImage(value);
  if (!decoded || decoded.bytes.length === 0) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(new Uint8Array(decoded.bytes), {
    headers: {
      'Content-Type': decoded.contentType,
      'Content-Length': String(decoded.bytes.length),
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
    },
  });
}
