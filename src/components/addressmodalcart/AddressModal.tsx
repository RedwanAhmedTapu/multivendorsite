// components/cart/AddressModal.tsx
//
// Delivery-address picker for checkout. Theme-token styled (bg-card,
// border-border, primary accents) so it follows the active palette. Wide
// responsive modal (≈94vw mobile / 80vw up to ~1150px desktop), internal
// scrolling, body scroll locked and Escape-to-close while open.
import React, { useEffect, useState } from 'react';
import { X, Plus, Check, MapPin, Loader2 } from 'lucide-react';
import {
  useGetAddressesQuery,
  useGetAddressCountQuery,
  UserAddress,
} from '@/features/userAddressApi';
import AddressForm from './AddressForm';

interface AddressModalProps {
  onClose: () => void;
  onSelectAddress: (addressId: string) => void;
  selectedAddressId?: string;
}

const AddressModal: React.FC<AddressModalProps> = ({
  onClose,
  onSelectAddress,
  selectedAddressId,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);

  const { data: addressesData, isLoading } = useGetAddressesQuery();
  const { data: countData } = useGetAddressCountQuery();

  const addresses = addressesData?.data || [];
  const canAddMore = countData?.data.canAddMore ?? true;

  // Lock background scroll + close on Escape while the modal is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const handleFormSuccess = () => {
    setShowAddForm(false);
    // Address list auto-refreshes via RTK Query cache invalidation.
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={showAddForm ? 'Add delivery address' : 'Select delivery address'}
      onClick={onClose}
    >
      <div
        className="flex h-[92vh] w-[94vw] max-w-[1150px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:h-[88vh] sm:w-[80vw]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-primary-tint/40 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground" aria-hidden="true">
              <MapPin className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                {showAddForm ? 'Add delivery address' : 'Select delivery address'}
              </h2>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {showAddForm ? 'Fill in the details below — pick Division, District and Thana.' : `${addresses.length} saved ${addresses.length === 1 ? 'address' : 'addresses'}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {showAddForm ? (
            <AddressForm
              onSuccess={handleFormSuccess}
              onCancel={() => setShowAddForm(false)}
            />
          ) : (
            <>
              {/* Add New Address Button */}
              {canAddMore && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="mb-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:bg-primary-tint/50 hover:text-primary"
                >
                  <Plus className="h-5 w-5" />
                  Add new address
                </button>
              )}

              {/* Loading State */}
              {isLoading && (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" aria-label="Loading addresses" />
                </div>
              )}

              {/* Empty State */}
              {!isLoading && addresses.length === 0 && (
                <div className="rounded-xl bg-muted/50 py-12 text-center">
                  <MapPin className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden="true" />
                  <p className="mb-4 text-sm text-muted-foreground">No addresses saved yet</p>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
                  >
                    <Plus className="h-4 w-4" />
                    Add your first address
                  </button>
                </div>
              )}

              {/* Address List — two columns on wider screens */}
              {!isLoading && addresses.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {addresses.map((address) => (
                    <AddressCard
                      key={address.id}
                      address={address}
                      selected={selectedAddressId === address.id}
                      onSelect={() => onSelectAddress(address.id)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer - Only show when not in add form mode */}
        {!showAddForm && addresses.length > 0 && (
          <div className="border-t border-border bg-muted/40 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              disabled={!selectedAddressId}
              className="h-11 w-full cursor-pointer rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              {selectedAddressId ? 'Confirm address' : 'Select an address'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

function AddressCard({ address, selected, onSelect }: { address: UserAddress; selected: boolean; onSelect: () => void }) {
  const place = [address.locations?.name, address.locations?.city].filter(Boolean).join(', ');
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`relative cursor-pointer rounded-xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover ${
        selected
          ? 'border-primary-hover bg-primary-tint/50 ring-1 ring-primary-hover'
          : 'border-border bg-card hover:border-primary/50 hover:shadow-sm'
      }`}
    >
      {selected && (
        <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden="true">
          <Check className="h-3 w-3" />
        </span>
      )}
      <span className="flex flex-wrap items-center gap-1.5 pr-7">
        {address.isDefault && (
          <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">Default</span>
        )}
        {address.addressType && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {address.addressType}
          </span>
        )}
      </span>
      <span className="mt-2 block text-sm font-semibold text-foreground">{address.fullName}</span>
      <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
        {address.addressLine1}
        {address.addressLine2 ? `, ${address.addressLine2}` : ''}
        {place ? `, ${place}` : ''}
      </span>
      {address.landmark && (
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">Landmark: {address.landmark}</span>
      )}
      <span className="mt-1 block text-xs text-muted-foreground">{address.phone}</span>
    </button>
  );
}

export default AddressModal;
