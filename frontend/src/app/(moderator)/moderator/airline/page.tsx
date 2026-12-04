import { redirect } from 'next/navigation';

export default function AirlineDashboardPage() {
  redirect('/moderator/airline/flights');
}