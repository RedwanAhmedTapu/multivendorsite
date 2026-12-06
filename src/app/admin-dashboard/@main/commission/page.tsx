import CommissionPage from "@/components/commission/CommissionPage";
import { SettingsPageHeader } from "@/components/admin/settings-hub/SettingsPageHeader";

export default function AdminCommissionPage() {
  return (
    <div className="pt-4">
      <div className="px-4 sm:px-6">
        <SettingsPageHeader title="Commission" />
      </div>
      <CommissionPage />
    </div>
  );
}
