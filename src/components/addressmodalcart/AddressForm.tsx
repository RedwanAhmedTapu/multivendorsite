// components/cart/AddressForm.tsx
//
// Add-address form for the checkout AddressModal. Theme-token styled so it
// follows the active palette. Location selection is a three-level cascade —
// Division → District → Thana/Upazila — backed by the existing hierarchical
// locationApi queries; picking a higher level resets the levels below it.
import React, { useState } from 'react';
import { Check, Loader2, MapPin } from 'lucide-react';
import {
  useCreateAddressMutation,
  AddressType,
} from '@/features/userAddressApi';
import {
  useGetDivisionsQuery,
  useGetDistrictsQuery,
  useGetThanasQuery,
  Location,
} from '@/features/locationApi';
import { normalizeBdPhone, isValidBdPhone, digitsOnly } from '@/lib/phone';

interface AddressFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

const inputCls = (hasError?: string) =>
  `w-full rounded-lg border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary ${
    hasError ? 'border-destructive' : 'border-border focus:border-primary'
  }`;

const AddressForm: React.FC<AddressFormProps> = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    addressType: AddressType.HOME,
    isDefault: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Location selection state — thana is the leaf stored as locationId.
  const [selectedDivisionId, setSelectedDivisionId] = useState('');
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedThanaId, setSelectedThanaId] = useState('');

  // RTK Query hooks — same hierarchical endpoints the old dropdown used.
  const [createAddress, { isLoading: isSaving }] = useCreateAddressMutation();

  const { data: divisionsData, isLoading: divisionsLoading } = useGetDivisionsQuery();
  const { data: districtsData, isLoading: districtsLoading } = useGetDistrictsQuery(selectedDivisionId, {
    skip: !selectedDivisionId,
  });
  const { data: thanasData, isLoading: thanasLoading } = useGetThanasQuery(selectedDistrictId, {
    skip: !selectedDistrictId,
  });

  const divisions: Location[] = divisionsData?.data || [];
  const districts: Location[] = districtsData?.data || [];
  const thanas: Location[] = thanasData?.data || [];

  const clearLocationError = () => {
    setErrors((prev) => {
      if (!prev.locationId) return prev;
      const next = { ...prev };
      delete next.locationId;
      return next;
    });
  };

  const selectDivision = (id: string) => {
    setSelectedDivisionId((prev) => (prev === id ? '' : id));
    setSelectedDistrictId('');
    setSelectedThanaId('');
    clearLocationError();
  };

  const selectDistrict = (id: string) => {
    setSelectedDistrictId((prev) => (prev === id ? '' : id));
    setSelectedThanaId('');
    clearLocationError();
  };

  const selectThana = (id: string) => {
    setSelectedThanaId(id);
    clearLocationError();
  };

  const selectedPath = [
    thanas.find((t) => t.id === selectedThanaId)?.name,
    districts.find((d) => d.id === selectedDistrictId)?.name,
    divisions.find((d) => d.id === selectedDivisionId)?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.fullName) newErrors.fullName = 'Name is required';
    if (formData.fullName.length < 2) newErrors.fullName = 'Name must be at least 2 characters';

    if (!formData.phone) {
      newErrors.phone = 'Phone number is required';
    } else if (!isValidBdPhone(formData.phone)) {
      newErrors.phone = 'Enter a valid Bangladeshi mobile number (e.g. 01XXXXXXXXX)';
    }

    // Courier booking needs a complete address (Pathao: 10-220 chars on the
    // composed street address). Validate the same combined text the backend
    // snapshots, so "dhaka"-style one-word addresses are caught here.
    const combinedAddress = [formData.addressLine1, formData.addressLine2, formData.landmark]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
    if (!formData.addressLine1.trim()) {
      newErrors.addressLine1 = 'Address is required';
    } else if (combinedAddress.length < 10) {
      newErrors.addressLine1 = 'Enter a complete address — house, road and area (at least 10 characters)';
    } else if (combinedAddress.length > 220) {
      newErrors.addressLine1 = 'Address is too long (maximum 220 characters)';
    }

    if (!selectedThanaId) newErrors.locationId = 'Please select Division, District and Thana/Upazila';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData(prev => ({
      ...prev,
      // Phone keeps digits only so pasted "+880…"/separators normalize cleanly.
      [name]: name === 'phone' ? digitsOnly(value) : type === 'checkbox' ? checked : value,
    }));

    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    try {
      await createAddress({
        locationId: selectedThanaId,
        fullName: formData.fullName,
        phone: normalizeBdPhone(formData.phone) ?? formData.phone,
        addressLine1: formData.addressLine1,
        addressLine2: formData.addressLine2,
        landmark: formData.landmark,
        addressType: formData.addressType,
        isDefault: formData.isDefault,
      }).unwrap();

      onSuccess();
    } catch (error: any) {
      console.error('Failed to create address:', error);
      setErrors({ submit: error?.data?.message || 'Failed to save address' });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Contact Name */}
        <div>
          <label htmlFor="af-fullName" className="mb-1 block text-sm font-medium text-foreground">
            Contact name <span className="text-destructive">*</span>
          </label>
          <input
            id="af-fullName"
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleChange}
            className={inputCls(errors.fullName)}
            placeholder="Enter full name"
          />
          {errors.fullName && (
            <p className="mt-1 text-sm text-destructive">{errors.fullName}</p>
          )}
        </div>

        {/* Mobile Number */}
        <div>
          <label htmlFor="af-phone" className="mb-1 block text-sm font-medium text-foreground">
            Mobile number <span className="text-destructive">*</span>
          </label>
          <div className="flex gap-2">
            <div className="flex items-center rounded-lg border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
              +880
            </div>
            <input
              id="af-phone"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className={`flex-1 ${inputCls(errors.phone)}`}
              placeholder="1XXXXXXXXX"
              inputMode="numeric"
            />
          </div>
          {errors.phone && (
            <p className="mt-1 text-sm text-destructive">{errors.phone}</p>
          )}
        </div>
      </div>

      {/* Location Selection — Division → District → Thana/Upazila */}
      <div>
        <span className="mb-1 block text-sm font-medium text-foreground">
          Choose my location <span className="text-destructive">*</span>
        </span>
        <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Location selection">
          <LocationColumn
            title="Division"
            items={divisions}
            selectedId={selectedDivisionId}
            onSelect={selectDivision}
            loading={divisionsLoading}
            disabled={false}
            disabledHint={null}
          />
          <LocationColumn
            title="District"
            items={districts}
            selectedId={selectedDistrictId}
            onSelect={selectDistrict}
            loading={districtsLoading}
            disabled={!selectedDivisionId}
            disabledHint="Select a division first"
          />
          <LocationColumn
            title="Thana / Upazila"
            items={thanas}
            selectedId={selectedThanaId}
            onSelect={selectThana}
            loading={thanasLoading}
            disabled={!selectedDistrictId}
            disabledHint="Select a district first"
          />
        </div>
        {selectedPath && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-primary">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {selectedPath}
          </p>
        )}
        {errors.locationId && (
          <p className="mt-1 text-sm text-destructive">{errors.locationId}</p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          If the location above is incomplete, please enter house no, road name and area name below.
        </p>
      </div>

      {/* Street/House/Apartment */}
      <div>
        <label htmlFor="af-addressLine1" className="mb-1 block text-sm font-medium text-foreground">
          Street, house/apartment/unit <span className="text-destructive">*</span>
        </label>
        <textarea
          id="af-addressLine1"
          name="addressLine1"
          value={formData.addressLine1}
          onChange={handleChange}
          rows={2}
          className={inputCls(errors.addressLine1)}
          placeholder="House no, building name, street name"
        />
        {errors.addressLine1 && (
          <p className="mt-1 text-sm text-destructive">{errors.addressLine1}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Landmark */}
        <div>
          <label htmlFor="af-landmark" className="mb-1 block text-sm font-medium text-foreground">
            Landmark
          </label>
          <input
            id="af-landmark"
            type="text"
            name="landmark"
            value={formData.landmark}
            onChange={handleChange}
            className={inputCls()}
            placeholder="e.g. nearby landmarks or direction"
          />
        </div>

        {/* Address Category */}
        <div>
          <span className="mb-1 block text-sm font-medium text-foreground">Address category</span>
          <div className="flex gap-2">
            {[AddressType.HOME, AddressType.WORK, AddressType.OTHER].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, addressType: type }))}
                className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  formData.addressType === type
                    ? 'border-primary bg-primary-tint text-primary'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Default Delivery Address */}
      <label className="flex cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          name="isDefault"
          checked={formData.isDefault}
          onChange={handleChange}
          className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
          id="af-isDefault"
        />
        <span className="text-sm text-foreground">Set as default delivery address</span>
      </label>

      {/* Submit Error */}
      {errors.submit && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3">
          <p className="text-sm text-destructive">{errors.submit}</p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 cursor-pointer rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSaving ? 'Saving…' : 'Save address'}
        </button>
      </div>
    </form>
  );
};

/* One column of the cascading location selector. */
function LocationColumn({
  title,
  items,
  selectedId,
  onSelect,
  loading,
  disabled,
  disabledHint,
}: {
  title: string;
  items: Location[];
  selectedId: string;
  onSelect: (id: string) => void;
  loading: boolean;
  disabled: boolean;
  disabledHint: string | null;
}) {
  return (
    <div className={`flex min-w-0 flex-col rounded-xl border border-border bg-card ${disabled ? 'opacity-60' : ''}`}>
      <p className="border-b border-border bg-muted/50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="max-h-44 min-h-32 flex-1 overflow-y-auto overscroll-contain">
        {disabled ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">{disabledHint}</p>
        ) : loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label={`Loading ${title}`} />
          </div>
        ) : items.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">No options</p>
        ) : (
          <ul>
            {items.map((item) => {
              const selected = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    aria-pressed={selected}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${
                      selected
                        ? 'bg-primary-tint font-semibold text-primary'
                        : 'text-foreground hover:bg-muted'
                    }`}
                  >
                    <span className="truncate">{item.name}</span>
                    {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default AddressForm;
