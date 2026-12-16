// components/vendor/steps/AddressStep.tsx
import React, { useEffect, useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import LocationMegaMenu, { type LocationSelection } from './LocationMegaMenu';

export interface AddressFormData {
  detailsAddress: string;
  city: string;
  zone: string;
  area: string;
}

export interface SelectedLocation {
  city: string;
  zone: string;
  area: string;
}

interface ExistingAddress {
  detailsAddress?: string;
  city?: string;
  zone?: string;
  area?: string;
}

interface AddressStepProps {
  form: UseFormReturn<AddressFormData>;
  onSubmit: (data: AddressFormData) => void;
  isSubmitting?: boolean;
  onBack: () => void;
  showBackButton?: boolean;
  onClearError: (field: string) => void;
  onLocationSelected?: (loc: SelectedLocation) => void;
  selectedLocation?: SelectedLocation | null;
  existingAddress?: ExistingAddress | null;
}

/* ── Small SVG helpers ── */
const EditIcon = () => (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);

const SpinnerIcon = () => (
  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
  </svg>
);

const PinIcon = () => (
  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

/* ── Shared input style (matches StoreInfoStep) ── */
const inputCls = (hasError?: boolean) =>
  `w-full rounded-md border text-[13px] font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors ${
    hasError
      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
      : 'border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/20'
  }`;

/* ── Info row for read-only view ── */
const InfoRow = ({ label, value }: { label: string; value?: string }) => (
  <div>
    <p className="text-[10px] font-semibold  text-slate-400 mb-0.5">{label}</p>
    <p className="text-sm font-semibold text-slate-900">{value || '—'}</p>
  </div>
);

/* ── Section card wrapper (matches StoreInfoStep/BankInfoStep pattern) ──
   FIX: removed `overflow-hidden` from the outer wrapper — that was clipping
   the absolutely-positioned location dropdown whenever it extended past the
   card's bounds (very common on mobile / smaller viewports). Rounded
   corners are preserved by rounding the header (`rounded-t-2xl`) and the
   bottom content block (`rounded-b-2xl`) individually instead of relying on
   overflow-hidden on the parent. */
const SectionCard = ({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
    <div
      className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-slate-100 rounded-t-2xl"
      
    >
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: '' }}
      >
        {icon}
      </div>
      <h3 className="text-sm font-semibold r text-slate-700">{title}</h3>
    </div>
    <div className="p-4 sm:p-6 space-y-5 rounded-b-2xl">{children}</div>
  </div>
);

/* ════════════════════════════════════════════════
   MAIN COMPONENT
════════════════════════════════════════════════ */
const AddressStep: React.FC<AddressStepProps> = ({
  form,
  onSubmit,
  isSubmitting = false,
  onBack,
  showBackButton = true,
  onClearError,
  onLocationSelected,
  selectedLocation,
  existingAddress,
}) => {
  const { register, handleSubmit, formState: { errors, isValid }, watch, setValue, getValues, trigger } = form;
  const watchedFields = watch();

  const [isEditMode, setIsEditMode] = useState(false);

  const [locationOpen, setLocationOpen] = useState(false);
  const [pickedNames, setPickedNames] = useState<{
    city: string;
    zone: string;
    area: string;
  } | null>(null);

  const hasExistingAddress = !!(existingAddress?.detailsAddress && existingAddress?.city);

  useEffect(() => { onClearError('submit'); }, [watchedFields, onClearError]);

  // Pre-fill form when existing address is present (and not editing)
  useEffect(() => {
    if (existingAddress && !isEditMode) {
      setValue('detailsAddress', existingAddress.detailsAddress || '');
      setValue('city', existingAddress.city || '');
      setValue('zone', existingAddress.zone || '');
      setValue('area', existingAddress.area || '');
    }
  }, [existingAddress, isEditMode, setValue]);

  const getLocationDisplay = () => {
    const v = getValues();
    if (v.area && v.zone && v.city) return `${v.area} / ${v.zone} / ${v.city}`;
    if (pickedNames) {
      return `${pickedNames.area} / ${pickedNames.zone} / ${pickedNames.city}`;
    }
    return 'Select area, district, division';
  };

  const handleLocationSelect = (sel: LocationSelection) => {
    setPickedNames({ city: sel.city, zone: sel.zone, area: sel.area });
    setValue('city', sel.city);
    setValue('zone', sel.zone);
    setValue('area', sel.area);
    onLocationSelected?.({ city: sel.city, zone: sel.zone, area: sel.area });
    setLocationOpen(false);
    trigger(['city', 'zone', 'area']);
  };

 const isFormValid = () => {
  const v = getValues();
  return !!(
    v.detailsAddress &&
    v.detailsAddress.trim().length >= 10 && 
    v.city &&
    v.zone &&
    v.area
  );
};

  const handleFormSubmit = async (data: AddressFormData) => {
    const valid = await trigger();
    if (!valid || !data.city || !data.zone || !data.area) return;
    onSubmit(data);
  };

  const handleEditClick = () => {
    setIsEditMode(true);
    setValue('detailsAddress', existingAddress?.detailsAddress || '');
  };

  /* ─── VIEW MODE (address already saved) ─── */
  if (hasExistingAddress && !isEditMode) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-0">
        <div
          className="rounded-xl border border-slate-100 shadow-sm overflow-hidden"
          
        >
          <div className="bg-[#16A36A] px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <span className="text-white font-semibold text-sm tracking-wide uppercase">Vendor Address Saved</span>
            </div>
            <button
              type="button"
              onClick={handleEditClick}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white text-sm font-semibold rounded-lg transition-all"
            >
              <EditIcon />
              Edit
            </button>
          </div>

          <div className="p-5 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-xl bg-white flex items-center justify-center shadow-md flex-shrink-0">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 min-w-0">
                <div className="sm:col-span-2">
                  <InfoRow label="Street Address" value={existingAddress?.detailsAddress} />
                </div>
                <InfoRow label="Area" value={existingAddress?.area} />
                <InfoRow label="District / Region" value={`${existingAddress?.zone || '—'} / ${existingAddress?.city || '—'}`} />
              </div>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-4 font-medium">
          Click <span className="text-primary font-semibold">Edit</span> to modify your address, or continue to the next step
        </p>

        <div className="flex justify-between pt-6">
          {showBackButton ? (
            <button type="button" onClick={onBack} className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 transition-all">
              Back
            </button>
          ) : <div />}
          <button
            type="button"
            onClick={() => onSubmit(getValues())}
            disabled={isSubmitting}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-primary bg-primary px-4 text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && <SpinnerIcon />}
            Continue
            {!isSubmitting && (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            )}
          </button>
        </div>
      </div>
    );
  }

  /* ─── FORM MODE ─── */
  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="max-w-2xl mx-auto space-y-8 px-4 sm:px-0">
      {/* Title */}
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Vendor Address</h2>
        <p className="text-slate-500 mt-1 text-sm">Where should we reach you and pick up your products?</p>
      </div>

      <SectionCard title="Vendor Address" icon={<PinIcon />}>
        {/* Street Address */}
        <div className="space-y-1.5">
          <label htmlFor="detailsAddress" className="block text-xs font-semibold  text-slate-500">
            Street Address <span className="text-rose-500 normal-case">*</span>
          </label>
          <input
            id="detailsAddress"
            type="text"
            {...register('detailsAddress', { required: 'Address is required', minLength: { value: 10, message: 'Minimum 10 characters' } })}
            className={inputCls(!!errors.detailsAddress)}
            placeholder="Building number, street, landmark…"
            
          />
          {errors.detailsAddress ? (
            <p className="text-xs text-rose-500 font-semibold">{errors.detailsAddress.message as string}</p>
          ) : existingAddress?.detailsAddress ? (
            <p className="text-xs text-primary font-semibold">✓ Current: {existingAddress.detailsAddress}</p>
          ) : null}
        </div>

        {/* Location mega-menu */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold  text-slate-500">
            Region / District / Area <span className="text-rose-500 normal-case">*</span>
          </label>
          <LocationMegaMenu
            display={getLocationDisplay()}
            open={locationOpen}
            onToggle={() => setLocationOpen(p => !p)}
            onSelect={handleLocationSelect}
          />
        </div>
      </SectionCard>

      {/* Hidden fields registered for validation */}
      <input type="hidden" {...register('city', { required: true })} />
      <input type="hidden" {...register('zone', { required: true })} />
      <input type="hidden" {...register('area', { required: true })} />

      {/* Navigation */}
      <div className="flex justify-between pt-2 flex-wrap gap-3">
        <div className="flex gap-3">
          {showBackButton && !isEditMode && (
            <button type="button" onClick={onBack} disabled={isSubmitting} className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 transition-all">
              Back
            </button>
          )}
          {isEditMode && (
            <button type="button" onClick={() => setIsEditMode(false)} disabled={isSubmitting} className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 transition-all">
              Cancel
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !isFormValid()}
          className="flex items-center gap-2 px-6 sm:inline-flex h-10 items-center gap-2 rounded-md border border-primary bg-primary px-4 text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting && <SpinnerIcon />}
          {isSubmitting ? 'Saving…' : isEditMode ? 'Update Address' : 'Save & Continue'}
          {!isSubmitting && (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          )}
        </button>
      </div>
    </form>
  );
};

export default AddressStep;