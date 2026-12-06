# Layla: Phase 5 hotel moderator dashboard

Scope: HTL-01, HTL-03, HTL-04, HTL-05, HTL-06, HTL-08, HTL-09, HTL-10 and HTL-22.
Hotel Moderators can now fully manage their own hotel from the browser: profile,
rooms, prices, bookable dates, blocked dates, policies and reservations.

Salma's airline dashboard (`/moderator/airline/*`) and this one use disjoint
routes and the same design system (`Button`, `Input`, `Select`, `Card`, `Modal`,
`Badge`, `Pagination`, `EmptyState`, `Toast`, `Skeleton`). Both sit inside the
Phase 1 `(moderator)` shell.

## Pages

| Route | Requirement | What the moderator can do |
| --- | --- | --- |
| `/moderator/hotel` | | Redirects to Rooms (login already sends Hotel Moderators here) |
| `/moderator/hotel/profile` | HTL-01 | Edit name, address, city (country follows the city), description, star class, amenities and up to 5 photo URLs |
| `/moderator/hotel/rooms` | HTL-03, HTL-06 | List rooms (paginated), deactivate, reactivate and delete, each with a warning before it runs |
| `/moderator/hotel/rooms/new` | HTL-03, HTL-04 | Create a room and, optionally, its first bookable date range |
| `/moderator/hotel/rooms/[id]/edit` | HTL-05 | Change beds, max guests and price (room number and type are fixed by the API); see the room's ranges |
| `/moderator/hotel/availability` | HTL-04, HTL-05, HTL-06, HTL-08 | Month calendar per room plus an all-rooms month grid. Select nights, then Open, Close, Block or Unblock them |
| `/moderator/hotel/reservations` | HTL-22 | All reservations of the hotel with guest, rooms, dates, total and status, filtered by status and dates, paginated |
| `/moderator/hotel/policies` | HTL-09, HTL-10 | Check-in/check-out times and refund tiers, with a plain-language preview of what guests will see |

### Availability calendar (HTL-08)

The calendar is a small custom component (`components/moderator-hotel/AvailabilityCalendar.tsx`)
built from the design-system tokens rather than `react-day-picker`. That kept the
dependency list unchanged and let every cell show the night's state and
reservation reference. Each cell is one night (the date the night starts), in UTC like the backend.

The backend reports each night as `Available`, `Booked` or `Blocked`. The page
splits `Blocked` into its cause using the room's own ranges, so the moderator can
see what to do about it:

| Colour | Meaning | Source |
| --- | --- | --- |
| Green | Open for booking | `Available` |
| Blue, with reference | Booked | `Booked` + `reservationReference` |
| Red, striped | Blocked by the moderator | night is inside `blockedDates` |
| Grey | Not open | outside every `availability` range |
| Grey | Room inactive | `isActive: false` |

Click a first and a last night, or type them, then:

- **Open** (HTL-04): a separate range is added with `POST …/availability`. A range
  that overlaps or touches an existing one is merged and saved with `PATCH`,
  because the schema refuses overlapping ranges.
- **Close** (HTL-05): removes those nights from the open ranges, splitting a range when needed.
- **Block** / **Unblock** (HTL-06): adds or removes the nights in `blockedDates` (merged the same way).

### Overlap warnings (HTL-06)

Before any action that the backend would refuse because of reservations, the page
asks the new conflicts endpoint and shows the reservations involved (reference and
dates). The Confirm or action button stays disabled while a conflict exists:

- Blocking or closing nights that hold a Confirmed or Pending Payment reservation.
- Removing a whole open range that contains reservations.
- Deactivating a room with upcoming reservations.
- Deleting a room that has ever been reserved. The dialog explains why and suggests deactivating instead.

The write endpoints still enforce all of these rules. The warning is only a preview, so a race cannot slip past it.

## Backend changes (hotel module)

| Endpoint | Why |
| --- | --- |
| `GET /api/hotels/mine` | The dashboard needs the logged-in moderator's hotel id. Returns 404 "You are not assigned to a hotel yet" when the admin has not assigned one. Declared before `GET /api/hotels/:id`. |
| `GET /api/hotels/:id/rooms` | Paginated list (GEN-05, max 10) of every room of my hotel, active or not, with its `availability` and `blockedDates`. The public endpoint only returns bookable rooms. |
| `GET /api/hotels/:id/rooms/:roomId/conflicts` | Optional `startDate`/`endDate`. Returns `{ reservations: [{ reference, checkIn, checkOut }], canDelete }`. Powers the warnings above. |

All three need the Hotel Moderator role and ownership of the hotel (`getManagedHotel`), like the existing room endpoints.

There is deliberately **no** `GET /api/hotels/:id/rooms/:roomId`. `HotelModule` is
registered before `HotelBookingsModule`, so that route would catch the public
`GET /api/hotels/:id/rooms/available` and fail it with 400. The edit page finds the room in the list instead.
The same reason is written as a comment in `room.controller.ts`.

## Other frontend changes

- The old placeholders lived at `app/(moderator)/hotel/*`, which served `/hotel/...`,
  while the sidebar and the login redirect pointed to `/moderator/hotel/...` (a 404).
  They were replaced by the pages above under `app/(moderator)/moderator/hotel/`.
- `moderator/hotel/layout.tsx` sends Airline Moderators to their own dashboard. The
  shared moderator layout lets both moderator roles in.
- Sidebar: Profile, Rooms, Availability, Reservations, Policies.
- `Modal` has a new optional `confirmDisabled` prop. Existing callers are unaffected.
- New files: `types/moderator-hotel.ts`, `lib/api/moderator-hotel.ts` (every request),
  `lib/moderator-hotel.ts` (hotel loader, keyed loader, UTC date-range helpers),
  `components/moderator-hotel/{RoomForm,ConflictList,AvailabilityCalendar}.tsx`.

## Verification

- Backend: `npx tsc --noEmit` clean. `npm test -- src/modules/hotel` gives 34/34 passing,
  including the new `room.service.spec.ts` (list, ownership, conflicts ordering,
  `canDelete`, invalid ranges, 404 for another hotel's room). oxlint reports no new warnings.
- Frontend: `npx tsc --noEmit` clean, ESLint clean on all new files, and `npx next build`
  succeeds with all 8 hotel moderator routes.
- End-to-end: a scripted headless-Chrome walkthrough ran against the real backend and a
  throwaway in-memory MongoDB (TEST hotel, moderator, guest and one Confirmed reservation,
  created through the API). All 34 checks passed:
  - Login redirects to `/moderator/hotel/rooms`. `/moderator/hotel` redirects there too.
  - Deleting a reserved room and deactivating a room with a reservation both show the
    warning with the reservation reference, and Confirm stays disabled.
  - Deactivate/reactivate a free room. Create a room with a first range (client
    validation, and a duplicate room number refused by the API). Edit a price. Delete an unreserved room.
  - The calendar shows Booked (with reference), Open and Blocked nights. Selecting nights
    over the reservation shows the conflict and disables Block and Close. Block and unblock
    a free range. Opening a touching range merges it into one. Removing a range that holds
    a reservation is refused in the dialog.
  - Reservations show guest, email, room, dates, total and status. The status filter works.
  - Policies: the tier preview, invalid-percent validation, and times and tiers persisting after reload.
  - Profile: the country follows the city, and the save persists after reload.
- In `next dev`, the browser console shows the dev-only partial-prefetching insight
  "Could not validate that a segment in your UI has instant navigation". It shows on
  every existing route too (`/profile`, `/bookings/hotels`, `/itineraries`, `/admin`, ...),
  because the shared layouts are client components. It is not specific to these pages and
  was left alone, since fixing it means changing the shared shell.

## Known limits

- Photos are entered as URLs. There is no hotel image upload endpoint yet (GEN-08 uploads exist for posts, activities and airline logos).
- The calendar can go back no earlier than the current month, and past nights cannot be selected.
