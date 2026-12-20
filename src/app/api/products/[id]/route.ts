/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { variantsToPaise, variantsToRupees } from '@/lib/pricing';
import { hostSubImages, hostVariantImages, isEmbeddedImage, productImageUrl } from '@/lib/productImageUrls';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const data = await req.json();
    const { id } = await params;
    
    const priceInPaise = data.price !== undefined ? Math.round(data.price * 100) : undefined;
    const originalPriceInPaise = data.originalPrice !== undefined ? Math.round(data.originalPrice * 100) : undefined;
    const shippingFeeInPaise = data.shippingFee !== undefined ? Math.round(data.shippingFee * 100) : undefined;

    const updateData: any = { ...data };
    delete updateData.id;
    delete updateData.originalPrice;
    delete updateData.finalPrice;
    delete updateData.isFromDb;
    delete updateData.discount;

    if (updateData.height !== undefined) updateData.height = updateData.height ? parseFloat(updateData.height) : null;
    if (updateData.width !== undefined) updateData.width = updateData.width ? parseFloat(updateData.width) : null;
    if (updateData.length !== undefined) updateData.length = updateData.length ? parseFloat(updateData.length) : null;
    if (updateData.diameter !== undefined) updateData.diameter = updateData.diameter ? parseFloat(updateData.diameter) : null;
    if (updateData.weight !== undefined) updateData.weight = updateData.weight ? parseFloat(updateData.weight) : null;
    
    if (priceInPaise !== undefined) updateData.price = priceInPaise;
    if (originalPriceInPaise !== undefined) updateData.discountPrice = originalPriceInPaise;
    if (shippingFeeInPaise !== undefined) updateData.shippingFee = shippingFeeInPaise;
    if (updateData.variants) updateData.variants = variantsToPaise(updateData.variants);

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: updateData
    });

    return NextResponse.json(updatedProduct);
  } catch (error) {
    console.error('Error updating/upserting product:', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Product not found in database' }, { status: 404 });
    }

    await prisma.product.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting product:', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Product not found in database' }, { status: 404 });
    }

    const basePrice = existing.price / 100;
    const originalPrice = existing.discountPrice ? existing.discountPrice / 100 : basePrice;
    const shippingFee = existing.shippingFee !== null ? existing.shippingFee / 100 : null;
    const discount = originalPrice > basePrice ? Math.round(((originalPrice - basePrice) / originalPrice) * 100) : 0;

    // Storefront callers pass ?view=public and get inline base64 images swapped for
    // cacheable URLs. The default (admin edit form) keeps the raw stored values so
    // saving a product never overwrites image data with a URL.
    const isPublicView = new URL(req.url).searchParams.get('view') === 'public';
    const images = isPublicView
      ? {
          image: isEmbeddedImage(existing.image) ? productImageUrl(existing.id, existing.updatedAt, 'main') : existing.image,
          subImages: hostSubImages(existing.subImages, existing.id, existing.updatedAt),
        }
      : {};
    const variantsRupees = variantsToRupees(existing.variants as Record<string, any> | null);

    const formattedProduct = {
      ...existing,
      ...images,
      price: basePrice,
      originalPrice,
      finalPrice: basePrice,
      shippingFee,
      discount,
      variants: isPublicView ? hostVariantImages(variantsRupees, existing.id, existing.updatedAt) : variantsRupees,
    };

    const res = NextResponse.json(formattedProduct);
    if (isPublicView) res.headers.set('Cache-Control', 'public, s-maxage=60');
    return res;
  } catch (error) {
    console.error('Error fetching product:', error);
    return NextResponse.json({ error: 'Failed to fetch product', details: (error as Error)?.message || String(error) }, { status: 500 });
  }
}
