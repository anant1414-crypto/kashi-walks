'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { supabase } from '@/lib/supabase';
import {
  MapPin,
  Clock,
  ShieldCheck,
  Star,
  Phone,
  CheckCircle2,
  X,
  Users,
  Calendar,
} from 'lucide-react';

type Tour = {
  id: string;
  title: string;
  zone: string;
  duration_hours: number;
  price_inr: number;
  max_guests: number;
  meeting_point: string;
  meeting_map_url?: string | null;
  highlights: string[];
  inclusions: string[];
  guides: {
    full_name: string;
    phone: string;
    languages: string[];
    rating: number;
    verified: boolean;
  } | null;
};

type ConfirmedPass = {
  booking_code: string;
  tour_date: string;
  time_slot: string;
  guests: number;
  total_amount_inr: number;
  tourTitle: string;
  meetingPoint: string;
  guideName: string;
  guidePhone: string;
};

export default function VaranasiToursMarketplace() {
  const [tours, setTours] = useState<Tour[]>([]);
  const [loadingTours, setLoadingTours] = useState(true);
  const [selectedZone, setSelectedZone] = useState<string>('All');
  const [activeTour, setActiveTour] = useState<Tour | null>(null);
  const [confirmedPass, setConfirmedPass] = useState<ConfirmedPass | null>(null);

  const [touristName, setTouristName] = useState('');
  const [touristPhone, setTouristPhone] = useState('');
  const [tourDate, setTourDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('05:30 AM (Sunrise)');
  const [guests, setGuests] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadTours() {
      setLoadingTours(true);
      const { data, error } = await supabase
        .from('tours')
        .select('*, guides(full_name, phone, languages, rating, verified)')
        .eq('is_active', true)
        .order('created_at', { ascending: true });
      
      if (!error && data) {
        setTours(data as unknown as Tour[]);
      }
      
      setLoadingTours(false);
      if (error) {
        console.error('Supabase fetch error:', error);
        //alert(`Supabase Error: ${error.message}`);
      }
    }
    loadTours();
  }, []);

  const zones = ['All', 'Ghats', 'Kashi Vishwanath', 'Sarnath'];
  const filteredTours =
    selectedZone === 'All'
      ? tours
      : tours.filter((t) => t.zone.toLowerCase() === selectedZone.toLowerCase());

  async function handleBookAndPay(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTour) return;
    setSubmitting(true);

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tourId: activeTour.id,
          touristName,
          touristPhone,
          tourDate,
          timeSlot,
          guests,
        }),
      });

      const orderData = await res.json();
      if (!res.ok) {
        throw new Error(orderData.error || 'Failed to create booking order');
      }

      const RazorpayConstructor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;

      if (!RazorpayConstructor) {
        throw new Error('Razorpay checkout script failed to load. Please refresh and try again.');
      }

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Kashi Walks',
        description: activeTour.title,
        order_id: orderData.orderId,
        prefill: {
          name: touristName,
          contact: touristPhone,
        },
        theme: { color: '#ea580c' },
        handler: async function (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) {
          const verifyRes = await fetch('/api/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json();

          if (verifyData.verified) {
            setConfirmedPass({
              booking_code: verifyData.booking.booking_code,
              tour_date: verifyData.booking.tour_date,
              time_slot: verifyData.booking.time_slot,
              guests: verifyData.booking.guests,
              total_amount_inr: verifyData.booking.total_amount_inr,
              tourTitle: activeTour.title,
              meetingPoint: activeTour.meeting_point,
              guideName: activeTour.guides?.full_name || 'Assigned Local Guide',
              guidePhone: activeTour.guides?.phone || '',
            });
            setActiveTour(null);
          } else {
            alert(verifyData.error || 'Payment verification failed');
          }
        },
      };

      const rzp = new RazorpayConstructor(options);
      rzp.open();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not start checkout';
      alert(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 pb-24">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {/* Mobile Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-stone-200 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-orange-700">Kashi Walks</h1>
            <p className="text-xs text-stone-500">Verified Local Guides • Varanasi</p>
          </div>
          <span className="text-xs font-medium bg-orange-50 text-orange-700 px-2.5 py-1 rounded-full border border-orange-200">
            Instant Booking
          </span>
        </div>

        {/* Zone Filter Pills */}
        <div className="max-w-lg mx-auto flex gap-2 overflow-x-auto pt-3 pb-1">
          {zones.map((zone) => (
            <button
              key={zone}
              type="button"
              onClick={() => setSelectedZone(zone)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                selectedZone === zone
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {zone}
            </button>
          ))}
        </div>
      </header>

      {/* Confirmed Digital Ticket Banner */}
      {confirmedPass && (
        <section className="max-w-lg mx-auto px-4 pt-4">
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase">
                <CheckCircle2 className="w-4 h-4" /> Booking Confirmed
              </span>
              <span className="font-mono text-xs font-bold bg-white px-2 py-0.5 rounded border border-emerald-200">
                {confirmedPass.booking_code}
              </span>
            </div>
            <h2 className="font-bold text-base mt-2">{confirmedPass.tourTitle}</h2>
            <p className="text-xs text-stone-700 mt-1">
              {confirmedPass.tour_date} • {confirmedPass.time_slot} • {confirmedPass.guests} Guest(s)
            </p>
            <p className="text-xs text-stone-600 mt-2">
              <strong>Meet at:</strong> {confirmedPass.meetingPoint}
            </p>
            <div className="mt-3 pt-3 border-t border-emerald-200 flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Guide: {confirmedPass.guideName}</span>
              {confirmedPass.guidePhone && (
                <a
                  href={`https://wa.me/${confirmedPass.guidePhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                    `Hi ${confirmedPass.guideName}, my Kashi Walks booking code is ${confirmedPass.booking_code} for ${confirmedPass.tourTitle} on ${confirmedPass.tour_date} (${confirmedPass.time_slot}).`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-700 text-white px-3 py-1.5 rounded-lg"
                >
                  <Phone className="w-3.5 h-3.5" /> WhatsApp Guide
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Tour Feed */}
      <section className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {loadingTours ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-sm text-stone-500">
            Loading Varanasi sightseeing tours...
          </div>
        ) : filteredTours.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-sm text-stone-500">
            No active tours found in this zone.
          </div>
        ) : (
          filteredTours.map((tour) => (
            <article
              key={tour.id}
              className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span className="font-semibold text-orange-700 uppercase tracking-wide">
                  {tour.zone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {tour.duration_hours} hrs
                </span>
              </div>

              <h2 className="text-base font-bold leading-snug">{tour.title}</h2>

              {tour.highlights && tour.highlights.length > 0 && (
                <ul className="text-xs text-stone-600 space-y-1">
                  {tour.highlights.map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              )}

              {tour.inclusions && tour.inclusions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tour.inclusions.map((inc, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] bg-stone-100 text-stone-700 px-2 py-0.5 rounded-md"
                    >
                      ✓ {inc}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-start gap-1.5 text-xs text-stone-500 bg-stone-50 p-2.5 rounded-xl">
                <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                <span>{tour.meeting_point}</span>
              </div>

              {/* Guide Strip */}
              {tour.guides && (
                <div className="flex items-center justify-between pt-1 text-xs">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-medium">{tour.guides.full_name}</span>
                    <span className="text-stone-400">
                      ({tour.guides.languages.join(', ')})
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-0.5 font-semibold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {tour.guides.rating}
                  </span>
                </div>
              )}

              {/* Price & CTA */}
              <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                <div>
                  <span className="text-lg font-bold">₹{tour.price_inr}</span>
                  <span className="text-xs text-stone-500"> / person</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGuests(Math.min(2, tour.max_guests || 1));
                    setActiveTour(tour);
                  }}
                  className="bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl active:scale-95 transition"
                >
                  Select Slot
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Bottom Sheet Booking Modal */}
      {activeTour && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-orange-600 uppercase">
                  {activeTour.zone}
                </span>
                <h3 className="text-base font-bold text-stone-900 mt-0.5">{activeTour.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close booking modal"
                onClick={() => setActiveTour(null)}
                className="p-1.5 rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBookAndPay} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-xs font-medium text-stone-700 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-orange-600" /> Tour Date
                  </label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={tourDate}
                    onChange={(e) => setTourDate(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-xs font-medium text-stone-700 mb-1">
                    <Clock className="w-3.5 h-3.5 text-orange-600" /> Time Slot
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="05:30 AM (Sunrise)">05:30 AM (Sunrise)</option>
                    <option value="09:00 AM (Morning)">09:00 AM (Morning)</option>
                    <option value="04:30 PM (Evening Aarti)">04:30 PM (Evening Aarti)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-medium text-stone-700 mb-1">
                  <Users className="w-3.5 h-3.5 text-orange-600" /> Guests (Max {activeTour.max_guests})
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={activeTour.max_guests}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Your Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your name"
                  value={touristName}
                  onChange={(e) => setTouristName(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  WhatsApp / Phone Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98XXXXXXXX"
                  value={touristPhone}
                  onChange={(e) => setTouristPhone(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="bg-stone-50 rounded-xl p-3 flex items-center justify-between text-xs text-stone-600">
                <span>
                  ₹{activeTour.price_inr} × {guests} guest(s)
                </span>
                <span className="text-base font-bold text-stone-900">
                  ₹{activeTour.price_inr * guests}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-semibold py-3 rounded-xl shadow-sm transition"
              >
                {submitting
                  ? 'Opening Razorpay...'
                  : `Pay ₹${activeTour.price_inr * guests} via UPI / Card`}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
