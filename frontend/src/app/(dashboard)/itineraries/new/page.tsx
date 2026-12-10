/**
 * ITN-01: create an itinerary (private by default).
 * Rendering: a static page shell + one Client Component form. There is no per-user data to
 * load on the server, and the form needs browser interactivity (state, validation, submit).
 */
import type { Metadata } from 'next';
import { NewItineraryForm } from '@/components/itineraries/NewItineraryForm';

export const metadata: Metadata = { title: 'New itinerary' };

export default function NewItineraryPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">New itinerary</h1>
        <p className="text-sm text-text-muted">
          It starts private. You can add days next and make it public whenever you like.
        </p>
      </div>
      <NewItineraryForm />
    </div>
  );
}
