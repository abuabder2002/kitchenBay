import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { sendOrderStatusEmail } from '@/lib/orderEmail';

/**
 * Admin-triggered order status email (shipped / delivered / cancelled ...).
 * Customer "order placed" emails are sent server-side from the order/payment
 * routes, so this endpoint is admin-only (it used to be open to anyone).
 */
export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { order?: unknown; status?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { order, status } = body;
  if (!order || typeof status !== 'string' || !status) {
    return NextResponse.json({ error: 'Order and status are required' }, { status: 400 });
  }

  const result = await sendOrderStatusEmail(order, status);
  if (result.success) {
    return NextResponse.json({ success: true });
  }
  return NextResponse.json(
    { error: result.error, message: result.message },
    { status: result.error === 'SMTP_NOT_CONFIGURED' || result.error === 'NO_RECIPIENT' ? 400 : 500 }
  );
}
