'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import { validateEmail, validateName, validatePassword } from '@/lib/validation';
import type { AdminProvider, ProviderType } from '@/types/admin';
import { TemporaryPasswordBox, generateTemporaryPassword } from './TemporaryPassword';

interface Props {
  open: boolean;
  onClose: () => void;
  // Called after a moderator was created, so the accounts list can reload
  onCreated: () => void;
}

const emptyForm = {
  name: '',
  email: '',
  temporaryPassword: '',
  providerType: 'Hotel' as ProviderType,
  providerId: '',
};

// ACC-13: create a hotel or airline moderator linked to exactly one provider,
// then show the temporary password once
export function CreateModeratorModal({ open, onClose, onCreated }: Props) {
  const { show } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  // After success: the password to show (the form is replaced by it)
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  // Provider picker: providers of the chosen type, filtered by the search text
  const [providerSearch, setProviderSearch] = useState('');
  const [providers, setProviders] = useState<{ key: string; items: AdminProvider[] } | null>(null);
  const providerKey = `${form.providerType}|${providerSearch}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    adminApi
      .listProviders({
        type: form.providerType === 'Hotel' ? 'hotel' : 'airline',
        search: providerSearch,
        status: 'active',
      })
      .then((res) => {
        if (!cancelled) setProviders({ key: providerKey, items: res.items });
      })
      .catch(() => {
        if (!cancelled) setProviders({ key: providerKey, items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [open, providerKey, form.providerType, providerSearch]);

  const loadingProviders = providers?.key !== providerKey;

  const update = (field: keyof typeof emptyForm, value: string) =>
    setForm((f) => ({ ...f, [field]: value }));

  const close = () => {
    setForm(emptyForm);
    setErrors({});
    setCreated(null);
    setProviderSearch('');
    onClose();
  };

  // GEN-02: field-level messages before anything is sent
  const validate = () => {
    const next: Record<string, string> = {};
    const nameErr = validateName(form.name);
    if (nameErr) next.name = nameErr;
    const emailErr = validateEmail(form.email);
    if (emailErr) next.email = emailErr;
    const pwErr = validatePassword(form.temporaryPassword);
    if (pwErr) next.temporaryPassword = pwErr;
    if (!form.providerId) next.providerId = `Choose the ${form.providerType.toLowerCase()} this moderator will manage.`;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await adminApi.createModerator({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
      });
      show('success', 'Moderator created.');
      setCreated({ email: form.email.trim(), password: form.temporaryPassword });
      onCreated();
    } catch (err) {
      // GEN-16: show the backend's reason (e.g. email taken, provider already has a moderator)
      show('error', err instanceof ApiError ? err.message : 'Could not create the moderator.');
    } finally {
      setSaving(false);
    }
  };

  // Step 2: the moderator exists, show the temporary password once
  if (created) {
    return (
      <Modal
        open={open}
        title="Moderator created"
        description={`Give these sign-in details to ${created.email}.`}
        confirmLabel="Done"
        cancelLabel="Close"
        onConfirm={close}
        onCancel={close}
      >
        <TemporaryPasswordBox password={created.password} />
      </Modal>
    );
  }

  // Step 1: the form
  return (
    <Modal
      open={open}
      title="Create moderator"
      description="The moderator manages exactly one hotel or airline and must change this password at first login."
      confirmLabel="Create moderator"
      onConfirm={submit}
      onCancel={close}
      loading={saving}
    >
      <div className="space-y-4">
        <Input
          label="Name"
          name="name"
          value={form.name}
          onChange={(e) => update('name', e.target.value)}
          error={errors.name}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          error={errors.email}
        />
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              label="Temporary password"
              name="temporaryPassword"
              value={form.temporaryPassword}
              onChange={(e) => update('temporaryPassword', e.target.value)}
              error={errors.temporaryPassword}
              hint="At least 8 characters, with a letter and a number."
              autoComplete="off"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => update('temporaryPassword', generateTemporaryPassword())}
            className="mb-6"
          >
            <RefreshCw className="h-4 w-4" />
            Generate
          </Button>
        </div>
        <Select
          label="Provider type"
          name="providerType"
          value={form.providerType}
          onChange={(e) => {
            setForm((f) => ({ ...f, providerType: e.target.value as ProviderType, providerId: '' }));
            setProviderSearch('');
          }}
        >
          <option value="Hotel">Hotel</option>
          <option value="Airline">Airline</option>
        </Select>
        <Input
          label={`Find ${form.providerType.toLowerCase()}`}
          name="providerSearch"
          placeholder="Type part of the name"
          value={providerSearch}
          onChange={(e) => setProviderSearch(e.target.value)}
        />
        <Select
          label={form.providerType}
          name="providerId"
          value={form.providerId}
          onChange={(e) => update('providerId', e.target.value)}
          error={errors.providerId}
          disabled={loadingProviders}
        >
          <option value="">
            {loadingProviders ? 'Loading…' : providers?.items.length ? 'Choose one' : 'Nothing found'}
          </option>
          {providers?.items.map((p) => (
            // A provider can have only one moderator, so taken ones cannot be chosen
            <option key={p._id} value={p._id} disabled={!!p.moderator}>
              {p.name}
              {p.code ? ` (${p.code})` : ''}
              {p.moderator ? ' — already has a moderator' : ''}
            </option>
          ))}
        </Select>
      </div>
    </Modal>
  );
}