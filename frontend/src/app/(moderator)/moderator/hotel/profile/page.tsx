'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useReferenceData } from '@/hooks/useReferenceData';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import { photoUrl, stars } from '@/lib/hotelFormat';
import { useMyHotel } from '@/lib/moderator-hotel';
import type { MyHotel } from '@/types/moderator-hotel';

const MAX_PHOTOS = 5;

type Errors = Partial<Record<'name' | 'address' | 'cityId' | 'description' | 'photos', string>>;

// HTL-01: the moderator edits the profile of the hotel assigned to them
export default function HotelProfilePage() {
  const { hotel, setHotel, loading, error } = useMyHotel();
  if (loading) return <PageSkeleton label="Loading" />;
  if (error || !hotel) return <Card className="text-sm text-danger">{error || 'Hotel not found'}</Card>;
  return <ProfileForm hotel={hotel} onSaved={setHotel} />;
}

function ProfileForm({ hotel, onSaved }: { hotel: MyHotel; onSaved: (hotel: MyHotel) => void }) {
  const { show } = useToast();
  const { data: reference } = useReferenceData();

  const [name, setName] = useState(hotel.name);
  const [address, setAddress] = useState(hotel.address);
  const [cityId, setCityId] = useState(hotel.cityId);
  const [description, setDescription] = useState(hotel.description);
  const [starClass, setStarClass] = useState(String(hotel.starClass));
  const [amenities, setAmenities] = useState((hotel.amenities ?? []).join(', '));
  const [photos, setPhotos] = useState<string[]>(hotel.photos ?? []);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const city = reference?.cities.find((c) => c.city_id === cityId);
  const country = reference?.countries.find((c) => c.code === (city?.country_code ?? hotel?.countryCode));

  const validate = (): Errors => {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = 'Please enter the hotel name.';
    if (address.trim().length < 3) e.address = 'Please enter the street address.';
    if (!cityId) e.cityId = 'Please choose a city.';
    if (description.trim().length < 10) e.description = 'Please write at least a short description (10+ characters).';
    const cleaned = photos.map((p) => p.trim()).filter(Boolean);
    if (cleaned.some((p) => !/^(https?:\/\/|\/)\S+$/.test(p))) e.photos = 'Each photo must be a full URL (https://…) or a /api/uploads/… path.';
    return e;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      show('error', 'Please fix the highlighted fields.');
      return;
    }
    setBusy(true);
    try {
      const saved = await moderatorHotelApi.updateHotel(hotel._id, {
        name: name.trim(),
        address: address.trim(),
        cityId,
        // The backend checks that the city belongs to this country
        countryCode: city?.country_code ?? hotel.countryCode,
        description: description.trim(),
        starClass: Number(starClass),
        amenities: amenities
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
        photos: photos.map((p) => p.trim()).filter(Boolean),
      });
      onSaved({ ...hotel, ...saved });
      show('success', 'Hotel profile saved.');
    } catch (err) {
      show('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold text-text">Hotel profile</h1>
      <p className="mb-5 text-text-muted">The details travellers see on your hotel page.</p>
      <Card>
        <div className="mb-4 flex items-center gap-3">
          <span className="text-accent-500" aria-label={`${hotel.starClass} stars`}>
            {stars(hotel.starClass)}
          </span>
          <Badge tone={hotel.isActive === false ? 'danger' : 'success'}>
            {hotel.isActive === false ? 'Deactivated by admin' : 'Active'}
          </Badge>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Input
            label="Hotel name"
            name="name"
            value={name}
            error={errors.name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Address"
            name="address"
            value={address}
            error={errors.address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="City"
              name="cityId"
              value={cityId}
              error={errors.cityId}
              onChange={(e) => setCityId(e.target.value)}
            >
              {!reference && <option value={cityId}>{cityId}</option>}
              {reference?.cities
                .slice()
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((c) => (
                  <option key={c.city_id} value={c.city_id}>
                    {c.name}
                  </option>
                ))}
            </Select>
            <Input label="Country" name="country" value={country?.name ?? hotel.countryCode} disabled readOnly />
          </div>
          <Select label="Star class" name="starClass" value={starClass} onChange={(e) => setStarClass(e.target.value)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} star{n === 1 ? '' : 's'}
              </option>
            ))}
          </Select>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="description" className="text-sm font-medium text-text">
              Description
            </label>
            <textarea
              id="description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary-500"
              aria-invalid={!!errors.description}
            />
            {errors.description && <p className="text-xs text-danger">{errors.description}</p>}
          </div>
          <Input
            label="Amenities"
            name="amenities"
            hint="Separate with commas, e.g. Pool, Wi-Fi, Parking"
            value={amenities}
            onChange={(e) => setAmenities(e.target.value)}
          />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text">
              Photos ({photos.length}/{MAX_PHOTOS})
            </span>
            {photos.map((p, i) => (
              <div key={i} className="flex items-center gap-3">
                {p.trim() && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoUrl(p.trim())} alt="" className="h-11 w-16 rounded object-cover" />
                )}
                <div className="flex-1">
                  <Input
                    name={`photo-${i}`}
                    aria-label={`Photo ${i + 1} URL`}
                    placeholder="https://…"
                    value={p}
                    onChange={(e) => setPhotos((ps) => ps.map((x, idx) => (idx === i ? e.target.value : x)))}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => setPhotos((ps) => ps.filter((_, idx) => idx !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {errors.photos && <p className="text-xs text-danger">{errors.photos}</p>}
            {photos.length < MAX_PHOTOS && (
              <div>
                <Button type="button" variant="secondary" onClick={() => setPhotos((ps) => [...ps, ''])}>
                  <Plus className="h-4 w-4" /> Add photo
                </Button>
              </div>
            )}
          </div>

          <div>
            <Button type="submit" loading={busy}>
              {busy ? 'Saving...' : 'Save profile'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
