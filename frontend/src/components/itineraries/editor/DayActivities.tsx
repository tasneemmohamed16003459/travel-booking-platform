'use client';

import { useState } from 'react';
import { Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useReferenceData } from '@/hooks/useReferenceData';
import { itinerariesApi } from '@/lib/api/itineraries';
import { money } from '@/lib/itineraryFormat';
import type { Activity, ActivityInput, ItineraryDay } from '@/types/itineraries';
import { ActivityForm } from './ActivityForm';
import { ActivityImages } from './ActivityImages';
import { useEditor } from './EditorContext';

// ITN-10: activities of one day, earliest time first (untimed ones last)
export function DayActivities({ day }: { day: ItineraryDay }) {
  const { itinerary, apply } = useEditor();
  const { data: ref } = useReferenceData();
  const [adding, setAdding] = useState(false);

  // Default currency = the currency of the country this day's city is in
  const countryCode = ref?.cities.find((c) => c.city_id === day.cityId)?.country_code;
  const localCurrency = ref?.countries.find((c) => c.code === countryCode)?.currency;

  const activities = [...day.activities].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));

  return (
    <div className="space-y-2 border-t border-border-subtle pt-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-text">Activities</h4>
        {!adding && (
          <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add activity
          </Button>
        )}
      </div>

      {activities.length === 0 && !adding && <p className="text-sm text-text-subtle">No activities yet.</p>}

      <ul className="space-y-2">
        {activities.map((a) => (
          <ActivityItem key={a._id} activity={a} localCurrency={localCurrency} />
        ))}
      </ul>

      {adding && (
        <ActivityForm
          defaultCurrency={localCurrency}
          submitLabel="Add activity"
          onCancel={() => setAdding(false)}
          onSubmit={async (values) => {
            const ok = await apply(
              // On create the form only sends filled values, never null
              () => itinerariesApi.addActivity(itinerary._id, day._id, values as ActivityInput),
              'Activity added.',
            );
            if (ok) setAdding(false);
            return ok;
          }}
        />
      )}
    </div>
  );
}

function ActivityItem({ activity, localCurrency }: { activity: Activity; localCurrency?: string }) {
  const { apply } = useEditor();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setDeleting(true);
    const ok = await apply(() => itinerariesApi.removeActivity(activity._id), 'Activity deleted.');
    if (!ok) {
      setDeleting(false);
      setConfirming(false);
    }
  }

  if (editing) {
    return (
      <li>
        <ActivityForm
          initial={activity}
          defaultCurrency={localCurrency}
          submitLabel="Save activity"
          onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            const ok = await apply(() => itinerariesApi.updateActivity(activity._id, values), 'Activity saved.');
            if (ok) setEditing(false);
            return ok;
          }}
        />
      </li>
    );
  }

  return (
    <li className="space-y-2 rounded border border-border-subtle p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-text">
            {activity.time && (
              <span className="mr-2 inline-flex items-center gap-1 text-sm text-primary-700">
                <Clock className="h-3.5 w-3.5" />{activity.time}
              </span>
            )}
            {activity.name}
          </p>
          <p className="whitespace-pre-line text-sm text-text-muted">{activity.description}</p>
        </div>
        <div className="flex items-center gap-1">
          {activity.cost !== undefined && activity.cost !== null && activity.currency && (
            <span className="mr-1 text-sm text-text-muted">{money(activity.cost, activity.currency)}</span>
          )}
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit ${activity.name}`}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Delete ${activity.name}`}>
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        </div>
      </div>
      <ActivityImages activity={activity} />
      <Modal
        open={confirming}
        danger
        title={`Delete “${activity.name}”?`}
        description={`The activity${activity.images.length ? ` and its ${activity.images.length} image(s)` : ''} will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete activity"
        loading={deleting}
        onConfirm={remove}
        onCancel={() => !deleting && setConfirming(false)}
      />
    </li>
  );
}
