import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { supabaseAdmin } from '@/lib/supabase';

const razorpay = new Razorpay({
  key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { tourId, touristName, touristPhone, tourDate, timeSlot, guests } = body;

    const db = supabaseAdmin();
    const { data: tour, error: tourErr } = await db
      .from('tours')
      .select('id, title, price_inr, max_guests')
      .eq('id', tourId)
      .single();

    if (tourErr || !tour) {
      return NextResponse.json({ error: 'Tour not found' }, { status: 404 });
    }

    const totalAmountInr = tour.price_inr * Number(guests || 1);
    const bookingCode = `KASHI-${Math.floor(100000 + Math.random() * 900000)}`;

    const order = await razorpay.orders.create({
      amount: totalAmountInr * 100, // paise
      currency: 'INR',
      receipt: bookingCode,
    });

    const { data: booking, error: bookErr } = await db
      .from('bookings')
      .insert({
        booking_code: bookingCode,
        tour_id: tour.id,
        tourist_name: touristName,
        tourist_phone: touristPhone,
        tour_date: tourDate,
        time_slot: timeSlot,
        guests: Number(guests || 1),
        total_amount_inr: totalAmountInr,
        razorpay_order_id: order.id,
        status: 'PENDING',
      })
      .select()
      .single();

    if (bookErr) throw bookErr;

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      bookingCode: booking.booking_code,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
