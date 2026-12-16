import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(req: Request) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSignature !== razorpay_signature) {
    return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data: booking, error } = await db
    .from('bookings')
    .update({
      razorpay_payment_id,
      status: 'PAID',
    })
    .eq('razorpay_order_id', razorpay_order_id)
    .select('*, tours(title, meeting_point, duration_hours), guides:tours(guides(full_name, phone))')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ verified: true, booking });
}
