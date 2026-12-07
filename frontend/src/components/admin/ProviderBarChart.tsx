'use client';

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '@/components/ui/Card';
import type { ProviderAnalytics } from '@/types/admin';

// Checked for colour-blind separation and 3:1 contrast on white
export const PROVIDER_COLORS: Record<ProviderAnalytics['type'], string> = {
  airline: '#007A99',
  hotel: '#C2571A',
};

const MAX_BARS = 8;
const ROW_HEIGHT = 40;
const shorten = (name: string) => (name.length > 18 ? `${name.slice(0, 17)}…` : name);

// BON-01: one horizontal bar per provider. The page's table lists the same numbers as text.
export function ProviderBarChart({
  title,
  measure,
  providers,
  format,
}: {
  title: string;
  measure: 'revenue' | 'bookings';
  providers: ProviderAnalytics[];
  format: (value: number) => string;
}) {
  const withData = providers.filter((p) => p[measure] > 0);
  const rows = withData
    .sort((a, b) => b[measure] - a[measure])
    .slice(0, MAX_BARS)
    // Two providers can share a name, so the axis uses a unique key
    .map((p) => ({ ...p, key: `${p.type}:${p.id}` }));
  const nameOf = (key: string) => rows.find((r) => r.key === key)?.name ?? '';

  return (
    <Card className="min-w-0">
      <h2 className="font-semibold text-text">{title}</h2>
      <p className="mb-3 text-xs text-text-muted">
        {withData.length > MAX_BARS ? `Top ${MAX_BARS} of ${withData.length} providers` : 'Highest first'}
      </p>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-text-muted">Nothing to show for this period.</p>
      ) : (
        <ResponsiveContainer width="100%" height={rows.length * ROW_HEIGHT + 8}>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 84, bottom: 0, left: 0 }}>
            <XAxis type="number" hide domain={[0, 'dataMax']} />
            <YAxis
              type="category"
              dataKey="key"
              width={128}
              interval={0}
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'var(--color-text)', fontSize: 12 }}
              tickFormatter={(key: string) => shorten(nameOf(key))}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-surface-subtle)' }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as ProviderAnalytics | undefined;
                if (!active || !row) return null;
                return (
                  <div className="rounded border border-border bg-surface px-3 py-2 text-xs text-text shadow-elevated">
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-text-muted">{row.type === 'airline' ? 'Airline' : 'Hotel'}</p>
                    <p>{format(row[measure])}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey={measure} barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {rows.map((row) => (
                <Cell key={row.key} fill={PROVIDER_COLORS[row.type]} />
              ))}
              <LabelList
                dataKey={measure}
                position="right"
                formatter={(value) => format(Number(value))}
                style={{ fill: 'var(--color-text)', fontSize: 12 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}
