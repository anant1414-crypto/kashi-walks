'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { supabase } from '@/lib/supabase';
import { MapPin, Clock, ShieldCheck, Star, Phone, CheckCircle2, X } from 'lucide-react';

type Tour = {
  id: string;
  title: string;
  zone: string;
  duration_hours: number;
  price_inr: number;
  max_guests: number;
  meeting_point: string;
  highlights: string[];
  inclusions: string[];
  cover_image?: string | null;
  guides: {
    full_name: string;
    phone: string;
    languages: string[];
    rating: number;
    verified: boolean;
  };
};

type ConfirmedPass = {
  booking_code: string;
  tour_date: string;
  time_slot: string;
  guests: number;
  tourTitle: string;
  meetingPoint: string;
  guideName: string;
  guidePhone: string;
};

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string | undefined;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; contact: string };
  theme: { color: string };
  handler: (response: RazorpayResponse) => Promise<void>;
};

export default function VaranasiToursMarketplace() {
  const [tours, setTours] = useState<Tour[]>([]);
  const [selectedZone, setSelectedZone] = useState<string>('All');
  const [activeTour, setActiveTour] = useState<Tour | null>(null);
  const [confirmedPass, setConfirmedPass] = useState<ConfirmedPass | null>(null);

  const [touristName, setTouristName] = useState('');
  const [touristPhone, setTouristPhone] = useState('');
  const [tourDate, setTourDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('05:30 AM (Sunrise)');
  const [guests, setGuests] = useState(2);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadTours() {
      const { data, error } = await supabase
        .from('tours')
        .select('*, guides(full_name, phone, languages, rating, verified)')
        .eq('is_active', true);

      if (error) {
        console.error('Supabase fetch error:', error);
        return;
      }
      if (data) setTours(data as unknown as Tour[]);
    }
    loadTours();
  }, []);

  const zones = ['All', 'Ghats', 'Kashi Vishwanath', 'Sarnath'];
  const filteredTours =
    selectedZone === 'All' ? tours : tours.filter((t) => t.zone === selectedZone);

  async function handleBookAndPay(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTour) return;
    setLoading(true);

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
      const text = await res.text();
      const orderData = text ? JSON.parse(text) : {};
      if (!res.ok) throw new Error(orderData.error || `Checkout failed (HTTP ${res.status})`);

      const options: RazorpayOptions = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Kashi Walks',
        description: activeTour.title,
        order_id: orderData.orderId,
        prefill: { name: touristName, contact: touristPhone },
        theme: { color: '#ea580c' },
        handler: async function (response: RazorpayResponse) {
          const verifyRes = await fetch('/api/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          const verifyText = await verifyRes.text();
          const verifyData = verifyText ? JSON.parse(verifyText) : {};
          if (verifyRes.ok && verifyData.verified) {
            setConfirmedPass({
              ...verifyData.booking,
              tourTitle: activeTour.title,
              meetingPoint: activeTour.meeting_point,
              guideName: activeTour.guides.full_name,
              guidePhone: activeTour.guides.phone,
            });
            setActiveTour(null);
          } else {
            alert(verifyData.error || 'Payment verification failed');
          }
        },
      };

      const RazorpayCtor = (
        window as unknown as { Razorpay: new (opts: RazorpayOptions) => { open: () => void } }
      ).Razorpay;
      const rzp = new RazorpayCtor(options);
      rzp.open();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not start checkout');
    } finally {
      setLoading(false);
    }
  }
  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 pb-20">
      <Script src="https://razorpay.com" />

      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-stone-200 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-orange-700">Kashi Walks</h1>
            <p className="text-xs text-stone-500">Verified Local Guides • Varanasi</p>
          </div>
          <span className="text-xs font-medium bg-orange-50 text-orange-700 px-2.5 py-1 rounded-full border border-orange-200">
            Varanasi
          </span>
        </div>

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
            <div className="mt-3 pt-3 border-t border-emerald-200 flex items-center justify-between">
              <span className="text-xs font-medium">Guide: {confirmedPass.guideName}</span>
              <a
                href={`https://wa.me{confirmedPass.guidePhone.replace(/\D/g, '')}?text=Hi%20${encodeURIComponent(
                  confirmedPass.guideName
                )},%20my%20booking%20code%20is%20${confirmedPass.booking_code}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-700 text-white px-3 py-1.5 rounded-lg"
              >
                <Phone className="w-3.5 h-3.5" /> WhatsApp Guide
              </a>
            </div>
          </div>
        </section>
      )}

      <section className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {filteredTours.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-sm text-stone-500">
            No active tours found in this zone.
          </div>
        ) : (
          filteredTours.map((tour) => (
            <article
              key={tour.id}
              className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3"
            >
              {tour.cover_image && (
                <div className="-mx-4 -mt-4 mb-3 h-44 overflow-hidden rounded-t-2xl bg-stone-100">
                  <img
                    src={tour.cover_image}
                    alt={tour.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-stone-500">
                <span className="font-semibold text-orange-700 uppercase tracking-wide">
                  {tour.zone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {tour.duration_hours} hrs
                </span>
              </div>

              <h2 className="text-base font-bold leading-snug">{tour.title}</h2>

              <ul className="text-xs text-stone-600 space-y-1">
                {tour.highlights.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>

              <div className="flex items-start gap-1.5 text-xs text-stone-500 bg-stone-50 p-2.5 rounded-xl">
                <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                <span>{tour.meeting_point}</span>
              </div>

              {tour.guides && (
                <div className="flex items-center justify-between pt-1 text-xs">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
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

              <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                <div>
                  <span className="text-lg font-bold">₹{tour.price_inr}</span>
                  <span className="text-xs text-stone-500"> / person</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTour(tour)}
                  className="bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl active:scale-95 transition"
                >
                  Select Slot
                </button>
              </div>
            </article>
          ))
        )}
      </section>
      {activeTour && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-semibold text-orange-600">{activeTour.zone}</span>
                <h3 className="font-bold text-base">{activeTour.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTour(null)}
                className="p-1.5 rounded-full bg-stone-100 text-stone-600"
                aria-label="Close booking modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBookAndPay} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Tour Date</label>
                <input
                  type="date"
                  required
                  value={tourDate}
                  onChange={(e) => setTourDate(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Time Slot</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 bg-white"
                  >
                    <option>05:30 AM (Sunrise)</option>
                    <option>09:00 AM (Morning)</option>
                    <option>04:30 PM (Evening Aarti)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">Guests</label>
                  <input
                    type="number"
                    min={1}
                    max={activeTour.max_guests}
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  placeholder="Full name"
                  value={touristName}
                  onChange={(e) => setTouristName(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  WhatsApp / Phone Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98XXXXXXXX"
                  value={touristPhone}
                  onChange={(e) => setTouristPhone(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-orange-600 hover:bg-orange-700 text-white font-semibold py-3 rounded-xl shadow-sm disabled:opacity-50"
              >
                {loading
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
