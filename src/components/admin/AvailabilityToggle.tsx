'use client';

import { useState } from 'react';

export function AvailabilityToggle({ itemId, initial }: { itemId: string; initial: boolean }) {
  const [available, setAvailable] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const toggle = async () => {
    const next = !available;
    setSaving(true);
    setFailed(false);
    setAvailable(next);
    try {
      const res = await fetch(`/api/admin/menu-items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ available: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      setAvailable(!next);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center justify-end gap-3">
      {failed && <span className="text-xs text-rose-600">Not saved</span>}
      <span className={`text-xs ${available ? 'text-emerald-700' : 'text-stone-400'}`}>
        {available ? 'Available' : 'Sold out'}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={available}
        disabled={saving}
        onClick={toggle}
        className={`relative h-6 w-11 rounded-full transition disabled:opacity-60 ${
          available ? 'bg-emerald-500' : 'bg-stone-300'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            available ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  );
}
