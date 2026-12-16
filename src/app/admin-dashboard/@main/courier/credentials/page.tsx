// app/admin-dashboard/@main/courier/credentials/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight, Building2, Check, ChevronLeft, Cloud, Eye, EyeOff,
  PencilLine, Plus, RefreshCw, Settings, Shield, TestTube, Trash2, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge, Button, Card, EmptyState, Field, Notice, PageTabs,
  cx, inputCls, tableCls, tdCls, thCls,
} from "@/components/payouts/ui";
import { CourierShell } from "@/components/courier/CourierShell";
import { useCourierEnvironment } from "@/components/courier/CourierEnvironment";
import {
  CourierProviderBrand,
  CourierProviderLogoField,
} from "@/components/courier/CourierProviderLogo";
import {
  useGetCourierProvidersQuery,
  useCreateCourierProviderMutation,
  useUpdateCourierProviderMutation,
  useCreateCourierCredentialsMutation,
  useUpdateCourierCredentialsMutation,
  useDeleteCourierCredentialsMutation,
  useRefreshCredentialTokenMutation,
  type CourierProvider,
  type CourierCredential,
  type CourierAuthType,
} from "@/features/courierApi";
import {
  useTestCourierConnectionMutation,
  useGetCourierConnectionChecksQuery,
  type ConnectionStep,
  type ConnectionTokenStatus,
  type ConnectionTrigger,
  type CourierConnectionCheckRow,
  type CourierConnectionHistoryPage,
  type CourierConnectionTestResult,
} from "@/features/courierHubApi";

type ProviderTemplate = {
  name: string;
  displayName: string;
  description: string;
  productionBaseUrl: string;
  sandboxBaseUrl: string;
  authType: CourierAuthType;
  supportsCOD?: boolean;
  supportsTracking?: boolean;
  supportsBulkOrder?: boolean;
  supportsWebhook?: boolean;
};

const PROVIDER_TEMPLATES: Record<string, ProviderTemplate> = {
  Pathao: {
    name: "Pathao",
    displayName: "Pathao",
    description: "Pathao Courier Service - Bangladesh's leading delivery platform",
    productionBaseUrl: "https://api.pathao.com",
    sandboxBaseUrl: "https://api-sandbox.pathao.com",
    authType: "OAUTH2",
    supportsCOD: true,
    supportsTracking: true,
    supportsBulkOrder: false,
    supportsWebhook: true,
  },
  RedX: {
    name: "RedX",
    displayName: "RedX",
    description: "RedX Courier Service - Fast and reliable delivery",
    productionBaseUrl: "https://api.redx.com.bd",
    sandboxBaseUrl: "https://api-sandbox.redx.com.bd",
    authType: "BEARER",
    supportsCOD: true,
    supportsTracking: true,
    supportsBulkOrder: false,
    supportsWebhook: true,
  },
  Steadfast: {
    name: "Steadfast",
    displayName: "Steadfast",
    description: "Steadfast Courier Service",
    // Steadfast has a single API base for both environments — there's no
    // separate sandbox host (see Steadfast's own API docs). Point both at
    // the same URL so picking "Sandbox" in the environment selector still
    // works instead of hitting an empty/broken base URL.
    productionBaseUrl: "https://portal.packzy.com/api/v1",
    sandboxBaseUrl: "https://portal.packzy.com/api/v1",
    authType: "API_KEY",
    supportsCOD: true,
    supportsTracking: true,
    // Matches courier.service.ts's real Steadfast implementation:
    // steadfastBulkCreateOrder exists, but there's no webhook (poll
    // steadfastCheckStatus instead).
    supportsBulkOrder: true,
    supportsWebhook: false,
  },
  Paperfly: {
    name: "Paperfly",
    displayName: "Paperfly",
    description: "Paperfly Courier Service",
    productionBaseUrl: "https://api.paperfly.com.bd",
    sandboxBaseUrl: "",
    authType: "API_KEY",
    supportsCOD: true,
    supportsTracking: true,
    supportsBulkOrder: false,
    supportsWebhook: false,
  },
};

const AUTH_LABEL: Record<CourierAuthType, string> = {
  OAUTH2: "OAuth 2.0",
  BEARER: "Bearer Token",
  API_KEY: "API Key",
  BASIC: "Basic Auth",
};

export default function CourierCredentialsPage() {
  const [selectedProvider, setSelectedProvider] = useState<CourierProvider | null>(null);
  const [editingCredential, setEditingCredential] = useState<CourierCredential | null>(null);
  const [activeTab, setActiveTab] = useState<string>("providers");

  const { environment, requestConfirm } = useCourierEnvironment();
  const [deleteCredentials] = useDeleteCourierCredentialsMutation();

  const { data: providersData, isLoading, refetch } = useGetCourierProvidersQuery({
    includeCredentials: true,
  });
  const providers = providersData?.data || [];

  // Auto-switch to add-provider tab if no providers exist
  useEffect(() => {
    if (!isLoading && providers.length === 0) {
      setActiveTab("add-provider");
    }
  }, [isLoading, providers.length]);

  const handleDelete = async (credential: CourierCredential) => {
    const providerName =
      credential.courier_providers?.displayName ??
      credential.courier_providers?.name ??
      "this provider";

    const confirmed = await requestConfirm({
      provider: providerName,
      action: `Delete the ${credential.environment} API credentials`,
      detail:
        "This permanently deletes the stored secret. Sync, testing and booking for this provider and environment will fail until new credentials are saved. This cannot be undone.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Delete credentials",
      destructive: true,
    });
    if (!confirmed) return;

    try {
      await deleteCredentials({ credentialId: credential.id, environment }).unwrap();
      toast.success("Credentials deleted successfully");
      refetch();
    } catch (error: any) {
      toast.error("Failed to delete credentials", {
        description: error?.data?.message || "Please try again",
      });
    }
  };

  return (
    <CourierShell
      activeTab="credentials"
      title="Courier Credentials"
      description="Add, test and manage each provider's API credentials for the selected environment. Secrets are stored encrypted and only ever shown masked."
    >
      <PageTabs
        active={activeTab}
        onChange={setActiveTab}
        items={[
          { key: "providers", label: `Providers (${providers.length})`, icon: <Building2 /> },
          { key: "add-provider", label: editingCredential ? "Edit Credentials" : "Add New", icon: <Plus /> },
          { key: "manage", label: "Manage", icon: <Settings /> },
        ]}
      />

      {activeTab === "providers" && (
        <ProvidersTab
          providers={providers}
          isLoading={isLoading}
          selectedProviderId={selectedProvider?.id}
          onManage={(provider) => {
            setSelectedProvider(provider);
            setEditingCredential(null);
            setActiveTab("manage");
          }}
          onAddCredentials={(provider) => {
            setSelectedProvider(provider);
            setEditingCredential(null);
            setActiveTab("add-provider");
          }}
          onAddProvider={() => {
            setSelectedProvider(null);
            setEditingCredential(null);
            setActiveTab("add-provider");
          }}
        />
      )}

      {activeTab === "add-provider" && (
        <AddProviderAndCredentialsTab
          selectedProvider={selectedProvider}
          editingCredential={editingCredential}
          onSuccess={() => {
            refetch();
            setSelectedProvider(null);
            setEditingCredential(null);
            setActiveTab("providers");
          }}
          onCancel={() => {
            setSelectedProvider(null);
            setEditingCredential(null);
            setActiveTab("providers");
          }}
        />
      )}

      {activeTab === "manage" &&
        (selectedProvider ? (
          <ManageProviderTab
            provider={selectedProvider}
            onBack={() => {
              setSelectedProvider(null);
              setActiveTab("providers");
            }}
            onEdit={(credential) => {
              setEditingCredential(credential);
              setActiveTab("add-provider");
            }}
            onDelete={(credential) => void handleDelete(credential)}
            onRefetch={refetch}
            onAdd={() => {
              setEditingCredential(null);
              setActiveTab("add-provider");
            }}
          />
        ) : (
          <EmptyState
            icon={<Building2 />}
            title="No provider selected"
            body="Select a provider from the Providers tab first."
            action={<Button size="sm" variant="secondary" onClick={() => setActiveTab("providers")}>Go to Providers</Button>}
          />
        ))}

    </CourierShell>
  );
}

// ==================== PROVIDERS TAB ====================
function ProvidersTab({
  providers,
  isLoading,
  selectedProviderId,
  onManage,
  onAddCredentials,
  onAddProvider,
}: {
  providers: CourierProvider[];
  isLoading: boolean;
  selectedProviderId?: string;
  onManage: (provider: CourierProvider) => void;
  onAddCredentials: (provider: CourierProvider) => void;
  onAddProvider: () => void;
}) {
  if (!isLoading && providers.length === 0) {
    return (
      <EmptyState
        icon={<Cloud />}
        title="No courier providers yet"
        body="Get started by adding your first courier provider and configuring its API credentials. We'll guide you through the process."
        action={
          <Button onClick={onAddProvider}>
            <Plus className="h-3.5 w-3.5" /> Add Your First Provider <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        }
      />
    );
  }

  const remainingTemplates = Object.entries(PROVIDER_TEMPLATES).filter(
    ([key]) => !providers.find((p) => p.name === key)
  );

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-100" />
                <div className="space-y-1.5">
                  <div className="h-3 w-24 rounded bg-slate-200" />
                  <div className="h-2.5 w-16 rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-3 h-2.5 w-40 rounded bg-slate-100" />
              <div className="mt-3 h-7 w-24 rounded-md bg-slate-100" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {providers.map((provider) => (
            <ProviderCard
              key={provider.id}
              provider={provider}
              isSelected={selectedProviderId === provider.id}
              onSelect={() => onManage(provider)}
              onAddCredentials={() => onAddCredentials(provider)}
            />
          ))}
        </div>
      )}

      {remainingTemplates.length > 0 && (
        <Card title="Add More Providers" subtitle="Pre-configured courier templates">
          <div className="flex flex-wrap gap-2">
            {remainingTemplates.slice(0, 4).map(([key, template]) => (
              <Button key={key} size="sm" variant="secondary" onClick={onAddProvider}>
                <Plus className="h-3.5 w-3.5" /> {template.displayName}
              </Button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

// ==================== PROVIDER CARD ====================
function ProviderCard({
  provider,
  isSelected,
  onSelect,
  onAddCredentials,
}: {
  provider: CourierProvider;
  isSelected: boolean;
  onSelect: () => void;
  onAddCredentials: () => void;
}) {
  const prodCredentials = provider.courier_credentials?.filter((c) => c.environment === "PRODUCTION");
  const sandboxCredentials = provider.courier_credentials?.filter((c) => c.environment === "SANDBOX");

  const envRow = (label: string, configured: boolean) => (
    <div className="flex items-center justify-between text-[12px]">
      <span className="font-medium text-slate-700">{label}</span>
      <Badge tone={configured ? "green" : "slate"} dot>
        {configured ? "Connected" : "Not connected"}
      </Badge>
    </div>
  );

  return (
    <Card className={cx("p-4", isSelected && "ring-2 ring-primary")}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <CourierProviderBrand
            name={provider.name}
            displayName={provider.displayName}
            logo={provider.logo}
            size={36}
          />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-slate-800">{provider.displayName}</p>
            <p className="truncate text-[11px] text-slate-500">{AUTH_LABEL[provider.authType]}</p>
          </div>
        </div>
        <Badge tone={provider.isActive ? "green" : "slate"} dot>
          {provider.isActive ? "Active" : "Inactive"}
        </Badge>
      </div>

      {provider.description && (
        <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-slate-500">{provider.description}</p>
      )}

      <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
        {envRow("Production", (prodCredentials?.length || 0) > 0)}
        {envRow("Sandbox", (sandboxCredentials?.length || 0) > 0)}
      </div>

      <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
        <Button size="sm" variant="secondary" className="flex-1" onClick={onSelect}>
          <Settings className="h-3.5 w-3.5" /> Manage
        </Button>
        <Button size="sm" className="flex-1" onClick={onAddCredentials}>
          <Plus className="h-3.5 w-3.5" /> Add Creds
        </Button>
      </div>
    </Card>
  );
}

// ==================== ADD PROVIDER AND CREDENTIALS TAB ====================
const EMPTY_CREDENTIALS_FORM = {
  clientId: "",
  clientSecret: "",
  username: "",
  password: "",
  apiKey: "",
  bearerToken: "",
  storeId: "",
  merchantId: "",
};

function SecretField({
  label, value, onChange, placeholder, required, hint,
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; required?: boolean; hint?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} hint={hint} error={required && value.trim() === "" ? `${label.replace(" *", "")} is required` : null}>
      <div className="relative">
        <input
          className={cx(inputCls, "pr-9")}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
        />
        <button
          type="button"
          aria-label={show ? "Hide secret" : "Show secret"}
          onClick={() => setShow(!show)}
          className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      </div>
    </Field>
  );
}

function AddProviderAndCredentialsTab({
  selectedProvider,
  editingCredential,
  onSuccess,
  onCancel,
}: {
  selectedProvider: CourierProvider | null;
  editingCredential: CourierCredential | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const isEditing = Boolean(editingCredential);
  const { environment, requestConfirm } = useCourierEnvironment();
  const [step, setStep] = useState<"provider" | "credentials">(
    selectedProvider || editingCredential ? "credentials" : "provider"
  );
  const [showSecrets, setShowSecrets] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [newProvider, setNewProvider] = useState<CourierProvider | null>(null);

  const [providerForm, setProviderForm] = useState({
    name: "",
    displayName: "",
    description: "",
    logo: "" as string | null,
    productionBaseUrl: "",
    sandboxBaseUrl: "",
    authType: "API_KEY" as CourierAuthType,
  });

  const [credentialsForm, setCredentialsForm] = useState(EMPTY_CREDENTIALS_FORM);

  const [createProvider, { isLoading: isCreatingProvider }] = useCreateCourierProviderMutation();
  const [createCredentials, { isLoading: isCreatingCredentials }] = useCreateCourierCredentialsMutation();
  const [updateCredentials, { isLoading: isUpdatingCredentials }] = useUpdateCourierCredentialsMutation();

  // Reset local form state whenever the selected provider / credential
  // identity changes — Radix-style tab switching keeps the component mounted,
  // so without this the previous provider's typed values would leak through.
  useEffect(() => {
    if (editingCredential) {
      // Edit mode: prefill non-secret fields; secrets stay blank — the backend
      // keeps the stored (encrypted) value when a secret field is left blank.
      setCredentialsForm({
        clientId: editingCredential.clientId || "",
        clientSecret: "",
        username: editingCredential.username || "",
        password: "",
        apiKey: "",
        bearerToken: "",
        storeId: editingCredential.storeId || "",
        merchantId: editingCredential.merchantId || "",
      });
      setShowSecrets(false);
      setStep("credentials");
      return;
    }

    setCredentialsForm(EMPTY_CREDENTIALS_FORM);
    setShowSecrets(false);
    setStep(selectedProvider ? "credentials" : "provider");

    if (!selectedProvider) {
      setNewProvider(null);
      setSelectedTemplate("");
      setProviderForm({
        name: "",
        displayName: "",
        description: "",
        logo: null,
        productionBaseUrl: "",
        sandboxBaseUrl: "",
        authType: "API_KEY",
      });
    }
  }, [selectedProvider?.id, editingCredential?.id]);

  const handleTemplateSelect = (templateKey: string) => {
    const template = PROVIDER_TEMPLATES[templateKey];
    if (template) {
      setSelectedTemplate(templateKey);
      setProviderForm({
        name: template.name,
        displayName: template.displayName,
        description: template.description,
        logo: null,
        productionBaseUrl: template.productionBaseUrl,
        sandboxBaseUrl: template.sandboxBaseUrl,
        authType: template.authType,
      });
    }
  };

  const handleCreateProvider = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!providerForm.name || !providerForm.displayName || !providerForm.productionBaseUrl) {
      toast.error("Validation Error", { description: "Please fill in all required fields" });
      return;
    }

    const template = PROVIDER_TEMPLATES[selectedTemplate];

    try {
      const result = await createProvider({
        name: providerForm.name,
        displayName: providerForm.displayName,
        description: providerForm.description,
        logo: providerForm.logo || undefined,
        productionBaseUrl: providerForm.productionBaseUrl,
        sandboxBaseUrl: providerForm.sandboxBaseUrl,
        authType: providerForm.authType,
        supportsCOD: template?.supportsCOD ?? true,
        supportsTracking: template?.supportsTracking ?? true,
        supportsBulkOrder: template?.supportsBulkOrder ?? false,
        supportsWebhook: template?.supportsWebhook ?? false,
        priority: 100,
        isPreferred: false,
      }).unwrap();

      toast.success("Provider created successfully");
      setNewProvider(result.data!);
      setStep("credentials");
    } catch (error: any) {
      toast.error("Failed to create provider", {
        description: error?.data?.message || "Please try again",
      });
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();

    const provider = selectedProvider || newProvider;
    if (!provider && !isEditing) {
      toast.error("No provider selected");
      return;
    }

    const isSteadfast = (provider?.name || "").toLowerCase() === "steadfast";

    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? editingCredential?.courier_providers?.displayName ?? "this provider",
      action: isEditing ? "Update the saved API credentials" : "Save a new set of API credentials",
      detail: isEditing
        ? "Blank secret fields keep the stored value. The credential is stored encrypted for this environment only."
        : "Secrets are stored encrypted (AES-256-GCM) and never sent back to the browser. This credential is used only for the selected environment.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : isEditing ? "Update credentials" : "Save credentials",
    });
    if (!confirmed) return;

    if (isEditing) {
      // Blank secret fields are omitted so the backend keeps the stored value.
      try {
        await updateCredentials({
          credentialId: editingCredential!.id,
          environment,
          clientId: credentialsForm.clientId || undefined,
          username: credentialsForm.username || undefined,
          storeId: credentialsForm.storeId || undefined,
          merchantId: credentialsForm.merchantId || undefined,
          ...(credentialsForm.clientSecret ? { clientSecret: credentialsForm.clientSecret } : {}),
          ...(credentialsForm.password ? { password: credentialsForm.password } : {}),
          ...(credentialsForm.apiKey ? { apiKey: credentialsForm.apiKey } : {}),
          ...(credentialsForm.bearerToken ? { bearerToken: credentialsForm.bearerToken } : {}),
        }).unwrap();
        toast.success("Credentials updated successfully");
        onSuccess();
      } catch (error: any) {
        toast.error("Failed to update credentials", {
          description: error?.data?.message || "Please try again",
        });
      }
      return;
    }

    if (provider!.authType === "OAUTH2") {
      if (!credentialsForm.clientId || !credentialsForm.clientSecret || !credentialsForm.username || !credentialsForm.password) {
        toast.error("Validation Error", { description: "Please fill in all OAuth2 credentials" });
        return;
      }
    } else if (provider!.authType === "BEARER") {
      if (!credentialsForm.bearerToken) {
        toast.error("Validation Error", { description: "Please enter Bearer Token" });
        return;
      }
    } else if (provider!.authType === "API_KEY") {
      if (!credentialsForm.apiKey) {
        toast.error("Validation Error", { description: "Please enter API Key" });
        return;
      }
      // Steadfast's API_KEY auth is really a KEY + SECRET pair
      // (Api-Key / Secret-Key headers) — see getSteadfastHeaders() in
      // courier.service.ts, which reads apiKey + clientSecret off this
      // same credential row.
      if (isSteadfast && !credentialsForm.clientSecret) {
        toast.error("Validation Error", { description: "Steadfast also requires a Secret Key" });
        return;
      }
    }

    try {
      await createCredentials({
        courierProviderId: provider!.id,
        environment,
        ...credentialsForm,
      }).unwrap();

      toast.success("Credentials created successfully");
      onSuccess();
    } catch (error: any) {
      toast.error("Failed to create credentials", {
        description: error?.data?.message || "Please try again",
      });
    }
  };

  const provider = selectedProvider || newProvider;
  const authType = isEditing
    ? editingCredential!.courier_providers?.authType || provider?.authType
    : provider?.authType || providerForm.authType;
  const isSteadfastProvider = isEditing
    ? editingCredential!.courier_providers?.name?.toLowerCase() === "steadfast"
    : (provider?.name || providerForm.name).toLowerCase() === "steadfast";

  if (isEditing && !editingCredential) return null;

  return (
    <div className="space-y-4">
      {!selectedProvider && !isEditing && (
        <Card>
          <div className="flex items-center justify-center gap-4 py-1">
            <div className="flex items-center gap-2">
              <span
                className={cx(
                  "grid h-7 w-7 place-items-center rounded-full text-[12px] font-semibold",
                  step === "provider" ? "bg-primary text-white" : newProvider ? "bg-[#16A36A] text-white" : "bg-slate-200 text-slate-600"
                )}
              >
                {newProvider ? <Check className="h-3.5 w-3.5" /> : "1"}
              </span>
              <span className={cx("text-[12px] font-medium", step === "provider" ? "text-primary" : "text-slate-500")}>
                Create Provider
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-300" />
            <div className="flex items-center gap-2">
              <span
                className={cx(
                  "grid h-7 w-7 place-items-center rounded-full text-[12px] font-semibold",
                  step === "credentials" ? "bg-primary text-white" : "bg-slate-200 text-slate-600"
                )}
              >
                2
              </span>
              <span className={cx("text-[12px] font-medium", step === "credentials" ? "text-primary" : "text-slate-400")}>
                Add Credentials
              </span>
            </div>
          </div>
        </Card>
      )}

      {step === "provider" && !selectedProvider && !isEditing && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card title="Quick Start Templates" subtitle="Select a pre-configured provider template">
            <div className="space-y-2">
              {Object.entries(PROVIDER_TEMPLATES).map(([key, template]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleTemplateSelect(key)}
                  className={cx(
                    "flex w-full items-center gap-2 rounded border px-3 py-2 text-left text-[12px] font-medium transition-colors",
                    selectedTemplate === key
                      ? "border-primary bg-primary-tint text-primary"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  {template.displayName}
                </button>
              ))}
            </div>
          </Card>

          <Card title="Provider Details" subtitle="Enter the courier provider information" className="lg:col-span-2">
            <form onSubmit={handleCreateProvider} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Provider Name (Internal) *" hint="Internal identifier (no spaces).">
                  <input
                    className={inputCls}
                    value={providerForm.name}
                    onChange={(e) => setProviderForm({ ...providerForm, name: e.target.value })}
                    placeholder="e.g., Pathao"
                    required
                  />
                </Field>
                <Field label="Display Name *">
                  <input
                    className={inputCls}
                    value={providerForm.displayName}
                    onChange={(e) => setProviderForm({ ...providerForm, displayName: e.target.value })}
                    placeholder="e.g., Pathao Courier"
                    required
                  />
                </Field>
              </div>

              <Field label="Description">
                <input
                  className={inputCls}
                  value={providerForm.description}
                  onChange={(e) => setProviderForm({ ...providerForm, description: e.target.value })}
                  placeholder="Brief description of the courier service"
                />
              </Field>

              <Field label="Provider Logo" hint="Shown wherever this provider appears. Optional.">
                <CourierProviderLogoField
                  value={providerForm.logo}
                  onChange={(key) => setProviderForm({ ...providerForm, logo: key })}
                  disabled={isCreatingProvider}
                />
              </Field>

              <Field
                label="Authentication Type *"
                hint={
                  providerForm.name.toLowerCase() === "steadfast" && providerForm.authType === "API_KEY"
                    ? "Steadfast's \"API Key\" auth is really a Key + Secret pair — you'll enter both in the next step."
                    : undefined
                }
              >
                <select
                  className={inputCls}
                  value={providerForm.authType}
                  onChange={(e) => setProviderForm({ ...providerForm, authType: e.target.value as CourierAuthType })}
                >
                  <option value="API_KEY">API Key</option>
                  <option value="BEARER">Bearer Token</option>
                  <option value="OAUTH2">OAuth 2.0</option>
                  <option value="BASIC">Basic Auth</option>
                </select>
              </Field>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Production Base URL *">
                  <input
                    className={inputCls}
                    value={providerForm.productionBaseUrl}
                    onChange={(e) => setProviderForm({ ...providerForm, productionBaseUrl: e.target.value })}
                    placeholder="https://api.example.com"
                    required
                  />
                </Field>
                <Field label="Sandbox Base URL (Optional)">
                  <input
                    className={inputCls}
                    value={providerForm.sandboxBaseUrl}
                    onChange={(e) => setProviderForm({ ...providerForm, sandboxBaseUrl: e.target.value })}
                    placeholder="https://api-sandbox.example.com"
                  />
                </Field>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
                <Button type="submit" loading={isCreatingProvider}>
                  {isCreatingProvider ? "Creating..." : "Create Provider & Continue"} <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {step === "credentials" && (provider || isEditing) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card
            title={isEditing ? `Edit Credentials — ${editingCredential!.environment}` : provider!.displayName}
            subtitle={isEditing ? undefined : provider!.description}
          >
            <div className="space-y-3 text-[12px]">
              {!isEditing && (
                <>
                  <div>
                    <p className="text-[11px] text-slate-500">Provider Name</p>
                    <p className="font-mono text-[12px] text-slate-800">{provider!.name}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Production URL</p>
                    <p className="truncate font-mono text-[11px] text-slate-800">{provider!.productionBaseUrl}</p>
                  </div>
                </>
              )}
              <div>
                <p className="text-[11px] text-slate-500">Auth Type</p>
                <Badge tone="blue">{AUTH_LABEL[authType as CourierAuthType] || authType}</Badge>
              </div>

              {!isEditing && (
                <div>
                  <p className="text-[11px] text-slate-500">Environment</p>
                  <p className="mt-0.5">
                    <Badge tone={environment === "PRODUCTION" ? "red" : "amber"} dot>
                      {environment === "PRODUCTION" ? "Production" : "Sandbox"}
                    </Badge>
                  </p>
                  <p className="mt-1 text-[11px] leading-4 text-slate-500">
                    Set by the environment switch at the top of this page.
                  </p>
                </div>
              )}
              {isSteadfastProvider && (
                <p className="text-[11px] leading-4 text-slate-500">
                  Steadfast has one API for both environments — Sandbox here just stores a separate
                  credential row, it doesn&apos;t hit a different host.
                </p>
              )}

              {isEditing && (
                <Notice tone="violet">
                  Secret fields are intentionally blank. Type a new value to replace the stored
                  secret — leaving a field blank keeps the existing value unchanged.
                </Notice>
              )}
            </div>
          </Card>

          <Card
            title={isEditing ? "Update API Credentials" : "API Credentials"}
            subtitle={
              isEditing
                ? `Editing ${editingCredential!.courier_providers?.displayName || "credential"} — only changed values are sent.`
                : `Enter your ${environment.toLowerCase()} environment credentials for ${provider!.displayName}.`
            }
            className="lg:col-span-2"
          >
            <form onSubmit={handleSaveCredentials} className="space-y-4">
              {authType === "OAUTH2" && (
                <>
                  <Notice tone="violet">
                    OAuth 2.0 authentication requires Client ID, Client Secret, Username, and Password.
                  </Notice>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="Client ID *">
                      <input
                        className={inputCls}
                        value={credentialsForm.clientId}
                        onChange={(e) => setCredentialsForm({ ...credentialsForm, clientId: e.target.value })}
                        placeholder="Enter Client ID"
                        required={!isEditing}
                        autoComplete="off"
                      />
                    </Field>
                    <SecretField
                      label={isEditing ? "Client Secret (blank = keep current)" : "Client Secret *"}
                      value={credentialsForm.clientSecret}
                      onChange={(v) => setCredentialsForm({ ...credentialsForm, clientSecret: v })}
                      placeholder={isEditing ? "Leave blank to keep current secret" : "Enter Client Secret"}
                      required={!isEditing}
                    />
                    <Field label="Username *">
                      <input
                        className={inputCls}
                        value={credentialsForm.username}
                        onChange={(e) => setCredentialsForm({ ...credentialsForm, username: e.target.value })}
                        placeholder="Enter Username"
                        required={!isEditing}
                        autoComplete="off"
                      />
                    </Field>
                    <SecretField
                      label={isEditing ? "Password (blank = keep current)" : "Password *"}
                      value={credentialsForm.password}
                      onChange={(v) => setCredentialsForm({ ...credentialsForm, password: v })}
                      placeholder={isEditing ? "Leave blank to keep current password" : "Enter Password"}
                      required={!isEditing}
                    />
                    <Field label="Store ID (Optional)">
                      <input
                        className={inputCls}
                        value={credentialsForm.storeId}
                        onChange={(e) => setCredentialsForm({ ...credentialsForm, storeId: e.target.value })}
                        placeholder="Enter Store ID"
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Merchant ID (Optional)">
                      <input
                        className={inputCls}
                        value={credentialsForm.merchantId}
                        onChange={(e) => setCredentialsForm({ ...credentialsForm, merchantId: e.target.value })}
                        placeholder="Enter Merchant ID"
                        autoComplete="off"
                      />
                    </Field>
                  </div>
                </>
              )}

              {authType === "BEARER" && (
                <>
                  <Notice tone="violet">Bearer Token authentication — enter your API token.</Notice>
                  <SecretField
                    label={isEditing ? "Bearer Token (blank = keep current)" : "Bearer Token *"}
                    value={credentialsForm.bearerToken}
                    onChange={(v) => setCredentialsForm({ ...credentialsForm, bearerToken: v })}
                    placeholder={isEditing ? "Leave blank to keep current token" : "Enter your API bearer token"}
                    required={!isEditing}
                  />
                </>
              )}

              {authType === "API_KEY" && (
                <>
                  <Notice tone="violet">
                    {isSteadfastProvider
                      ? "Steadfast authenticates with an Api-Key and Secret-Key pair, sent as headers on every request."
                      : "API Key authentication — enter your API key."}
                  </Notice>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <SecretField
                      label={isEditing ? "Api-Key (blank = keep current)" : isSteadfastProvider ? "Api-Key *" : "API Key *"}
                      value={credentialsForm.apiKey}
                      onChange={(v) => setCredentialsForm({ ...credentialsForm, apiKey: v })}
                      placeholder={isEditing ? "Leave blank to keep current key" : isSteadfastProvider ? "Enter your Steadfast Api-Key" : "Enter your API key"}
                      required={!isEditing}
                    />
                    {isSteadfastProvider && (
                      <SecretField
                        label={isEditing ? "Secret-Key (blank = keep current)" : "Secret-Key *"}
                        value={credentialsForm.clientSecret}
                        onChange={(v) => setCredentialsForm({ ...credentialsForm, clientSecret: v })}
                        placeholder={isEditing ? "Leave blank to keep current secret" : "Enter your Steadfast Secret-Key"}
                        required={!isEditing}
                        hint={"Stored in the credential's Client Secret column — there's no separate secretKey field on the backend."}
                      />
                    )}
                  </div>
                </>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                {!isEditing ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowSecrets(!showSecrets)}>
                    {showSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showSecrets ? "Hide Secrets" : "Show Secrets"}
                  </Button>
                ) : <span />}
                <div className="flex gap-2">
                  {!selectedProvider && !isEditing && (
                    <Button type="button" variant="ghost" onClick={() => setStep("provider")}>
                      <ChevronLeft className="h-3.5 w-3.5" /> Back
                    </Button>
                  )}
                  <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
                  <Button
                    type="submit"
                    loading={isCreatingCredentials || isUpdatingCredentials}
                    disabled={showSecrets ? false : undefined}
                  >
                    {isCreatingCredentials || isUpdatingCredentials
                      ? "Saving..."
                      : isEditing ? "Update Credentials" : "Save Credentials"}
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

// ==================== CONNECTION TEST HELPERS ====================
type ConnectionState = "working" | "failing" | "never";

interface ConnectionSummary {
  state: ConnectionState;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  checkedCount: number;
  /** Plain-language cause of the latest failure, shown next to the chip. */
  reason: string | null;
}

const STEP_ORDER: ConnectionStep[] = ["TOKEN", "READ_ONLY_CALL", "HOST_CHECK"];
const STEP_TITLE: Record<ConnectionStep, string> = {
  TOKEN: "Token",
  READ_ONLY_CALL: "Read-only call",
  HOST_CHECK: "Host check",
};
const TRIGGER_LABEL: Record<ConnectionTrigger, string> = {
  MANUAL_TEST: "Manual test",
  SYNC: "Sync run",
  BOOKING: "Booking",
  QUOTE: "Quote",
};
const TRIGGER_TONE: Record<ConnectionTrigger, "violet" | "blue" | "amber" | "slate"> = {
  MANUAL_TEST: "violet",
  SYNC: "blue",
  BOOKING: "amber",
  QUOTE: "slate",
};

const formatWhen = (value: string | null) =>
  value ? new Date(value).toLocaleString() : "—";

function newerOf(existing: string | null, candidate: string): string {
  return !existing || candidate > existing ? candidate : existing;
}

/** One manual test persists one row per executed step, all sharing checkedAt. */
function groupByCheck(rows: CourierConnectionCheckRow[]): CourierConnectionCheckRow[][] {
  const sorted = [...rows].sort((a, b) =>
    a.checkedAt < b.checkedAt ? 1 : a.checkedAt > b.checkedAt ? -1 : 0,
  );
  const groups: CourierConnectionCheckRow[][] = [];
  let current: CourierConnectionCheckRow[] | null = null;
  let currentKey = "";
  for (const row of sorted) {
    if (!current || row.checkedAt !== currentKey) {
      current = [];
      groups.push(current);
      currentKey = row.checkedAt;
    }
    current.push(row);
  }
  return groups;
}

function summarizeConnection(
  rows: CourierConnectionCheckRow[],
  fallback?: CourierConnectionTestResult | null,
): ConnectionSummary {
  const groups = groupByCheck(rows);
  let lastSuccessAt: string | null = null;
  let lastFailureAt: string | null = null;
  let state: ConnectionState = "never";
  let reason: string | null = null;

  if (groups.length > 0) {
    // A check group passed only when every persisted step passed.
    state = groups[0].every((row) => row.ok) ? "working" : "failing";
    if (state === "failing") reason = groups[0].find((row) => !row.ok)?.message ?? null;
    for (const group of groups) {
      const ok = group.every((row) => row.ok);
      if (ok && !lastSuccessAt) lastSuccessAt = group[0].checkedAt;
      if (!ok && !lastFailureAt) lastFailureAt = group[0].checkedAt;
      if (lastSuccessAt && lastFailureAt) break;
    }
  }

  // The just-returned result is authoritative even before history refetches
  // (or when the history table is not created yet).
  if (fallback) {
    state = fallback.ok ? "working" : "failing";
    if (fallback.ok) {
      lastSuccessAt = newerOf(lastSuccessAt, fallback.checkedAt);
      reason = null;
    } else {
      lastFailureAt = newerOf(lastFailureAt, fallback.checkedAt);
      reason = fallback.steps.find((step) => !step.ok && !step.skipped)?.message ?? fallback.message;
    }
  }

  return { state, lastSuccessAt, lastFailureAt, checkedCount: groups.length, reason };
}

function tokenStatusLine(token: ConnectionTokenStatus): string {
  if (token.state === "issued") {
    return token.expiresAt
      ? `Token issued, expires ${new Date(token.expiresAt).toLocaleString()}`
      : "Token issued.";
  }
  if (token.state === "not_issued") {
    return `Token not issued${token.reason ? `: ${token.reason}` : "."}`;
  }
  return token.reason ?? "Not applicable, uses a saved token/key.";
}

function ConnectionStatusCard({
  environment,
  summary,
  lastResult,
  testing,
  noCredentials,
  historyAvailable,
  onTest,
}: {
  environment: string;
  summary: ConnectionSummary;
  lastResult: CourierConnectionTestResult | null;
  testing: boolean;
  noCredentials: boolean;
  historyAvailable: boolean;
  onTest: () => void;
}) {
  return (
    <Card
      title="Connection test"
      action={
        <Button size="sm" onClick={onTest} loading={testing} disabled={noCredentials}>
          <TestTube className="h-3.5 w-3.5" /> Test connection
        </Button>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {summary.state === "working" ? (
            <Badge tone="green" dot>Working</Badge>
          ) : summary.state === "failing" ? (
            <Badge tone="red" dot>Failing</Badge>
          ) : (
            <Badge tone="slate" dot>Never tested</Badge>
          )}
          {summary.state === "failing" && summary.reason && (
            <span className="text-[12px] font-medium text-rose-700">{summary.reason}</span>
          )}
          <span className="text-[12px] text-slate-600">
            <span className="font-medium text-slate-700">{environment}</span> ·{" "}
            {summary.checkedCount > 0
              ? `${summary.checkedCount} check(s) recorded`
              : "No checks recorded yet"}
          </span>
          <span className="text-[11px] text-slate-500">
            Last success:{" "}
            <span className="text-slate-700">{formatWhen(summary.lastSuccessAt)}</span>
          </span>
          <span className="text-[11px] text-slate-500">
            Last failure:{" "}
            <span className="text-slate-700">{formatWhen(summary.lastFailureAt)}</span>
          </span>
        </div>

        <p className="text-[12px] leading-5 text-slate-500">
          This checks that the saved credentials can log in and read data. It does not create orders.
        </p>

        {noCredentials && (
          <Notice tone="amber">
            No {environment.toLowerCase()} credentials are saved for this provider yet. Add them below
            first.
          </Notice>
        )}

        {!historyAvailable && (
          <Notice tone="amber">
            Connection history is not stored yet — the <code>courier_connection_checks</code> table is
            missing. Results still appear here for this visit.
          </Notice>
        )}

        {lastResult && <ConnectionResultPanel result={lastResult} />}
      </div>
    </Card>
  );
}

function ConnectionResultPanel({ result }: { result: CourierConnectionTestResult }) {
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
      <Notice tone={result.ok ? "green" : "red"}>{result.message}</Notice>
      <p className="text-[12px] text-slate-600">{tokenStatusLine(result.tokenStatus)}</p>
      {result.steps.length === 0 ? (
        <p className="text-[12px] text-slate-500">No steps ran.</p>
      ) : (
        <ol className="space-y-1.5">
          {result.steps.map((step) => (
            <li key={step.step} className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={step.skipped ? "slate" : step.ok ? "green" : "red"} dot>
                  {step.skipped ? "Skipped" : step.ok ? "Passed" : "Failed"}
                </Badge>
                <span className="text-[12px] font-medium text-slate-800">
                  Step {STEP_ORDER.indexOf(step.step) + 1} · {STEP_TITLE[step.step]}
                </span>
                {step.httpStatus != null && (
                  <span className="text-[11px] text-slate-500">HTTP {step.httpStatus}</span>
                )}
                {step.latencyMs != null && (
                  <span className="text-[11px] text-slate-500">{step.latencyMs} ms</span>
                )}
                {step.hostCalled && (
                  <span className="font-mono text-[11px] text-slate-400">{step.hostCalled}</span>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-4 text-slate-600">{step.message}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function ConnectionHistoryCard({
  history,
  environment,
  loading,
  onRefresh,
}: {
  history?: CourierConnectionHistoryPage;
  environment: string;
  loading: boolean;
  onRefresh: () => void;
}) {
  const rows = history?.rows ?? [];
  return (
    <Card
      title="Connection history"
      action={
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500">
            {history ? `${rows.length} of ${history.total}` : environment}
          </span>
          <Button size="sm" variant="secondary" onClick={onRefresh} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      }
      flush
    >
      {history && !history.historyAvailable ? (
        <div className="p-3">
          <Notice tone="amber">
            History is unavailable because the <code>courier_connection_checks</code> table is not
            created yet. Test results still appear above.
          </Notice>
        </div>
      ) : rows.length === 0 ? (
        <div className="p-3">
          <EmptyState
            icon={<TestTube />}
            title={`No ${environment.toLowerCase()} connection checks yet`}
            body="Run Test connection above. Every manual test and every sync run is recorded here."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className={tableCls}>
            <thead>
              <tr>
                <th className={thCls}>Time</th>
                <th className={thCls}>Trigger</th>
                <th className={thCls}>Step</th>
                <th className={thCls}>Result</th>
                <th className={thCls}>Reason</th>
                <th className={thCls}>Response</th>
                <th className={thCls}>Who</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-primary-tint/40">
                  <td className={`${tdCls} whitespace-nowrap text-[12px]`}>
                    <div>{new Date(row.checkedAt).toLocaleDateString()}</div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(row.checkedAt).toLocaleTimeString()}
                    </div>
                  </td>
                  <td className={tdCls}>
                    <Badge tone={TRIGGER_TONE[row.trigger] ?? "slate"}>
                      {TRIGGER_LABEL[row.trigger] ?? row.trigger}
                    </Badge>
                  </td>
                  <td className={`${tdCls} whitespace-nowrap text-[12px] text-slate-700`}>
                    {row.step
                      ? `${STEP_ORDER.indexOf(row.step) + 1} · ${STEP_TITLE[row.step]}`
                      : "Overall"}
                  </td>
                  <td className={tdCls}>
                    <Badge tone={row.ok ? "green" : "red"} dot>
                      {row.ok ? "Passed" : "Failed"}
                    </Badge>
                    {!row.ok && (
                      <div className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-400">
                        {row.category.replace("_", " ")}
                      </div>
                    )}
                  </td>
                  <td className={`${tdCls} max-w-[340px] text-[12px] text-slate-600`}>{row.message}</td>
                  <td className={`${tdCls} whitespace-nowrap text-[12px] text-slate-700`}>
                    {row.latencyMs != null ? `${row.latencyMs} ms` : "—"}
                    {row.httpStatus != null && (
                      <div className="text-[11px] text-slate-400">HTTP {row.httpStatus}</div>
                    )}
                  </td>
                  <td
                    className={`${tdCls} text-[11px] text-slate-500`}
                    title={row.adminUserId ?? undefined}
                  >
                    {row.adminUserId
                      ? row.adminUserId.length > 12
                        ? `${row.adminUserId.slice(0, 12)}…`
                        : row.adminUserId
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ==================== MANAGE PROVIDER TAB ====================
function ManageProviderTab({
  provider,
  onBack,
  onEdit,
  onDelete,
  onRefetch,
  onAdd,
}: {
  provider: CourierProvider;
  onBack: () => void;
  onEdit: (credential: CourierCredential) => void;
  onDelete: (credential: CourierCredential) => void;
  onRefetch: () => void;
  onAdd: () => void;
}) {
  const { environment, requestConfirm } = useCourierEnvironment();
  const [testConnection, { isLoading: isTestingConnection }] = useTestCourierConnectionMutation();
  const [refreshToken] = useRefreshCredentialTokenMutation();
  const [updateProvider, { isLoading: isSavingLogo }] = useUpdateCourierProviderMutation();
  const [logoKey, setLogoKey] = useState<string | null>(provider.logo ?? null);
  useEffect(() => {
    setLogoKey(provider.logo ?? null);
  }, [provider.id, provider.logo]);

  const handleLogoChange = async (key: string | null) => {
    try {
      await updateProvider({ providerId: provider.id, logo: key }).unwrap();
      setLogoKey(key);
      onRefetch();
      toast.success(key ? "Provider logo updated" : "Provider logo removed");
    } catch (error: any) {
      toast.error("Could not save logo", {
        description: error?.data?.message || "Please try again.",
      });
    }
  };
  const {
    data: historyData,
    isFetching: historyFetching,
    refetch: refetchHistory,
  } = useGetCourierConnectionChecksQuery({ providerId: provider.id, environment, take: 50 });
  const [testingId, setTestingId] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<CourierConnectionTestResult | null>(null);
  const credTab = environment === "PRODUCTION" ? "production" : "sandbox";

  const isSteadfast = provider.name.toLowerCase() === "steadfast";

  // A connection test only logs in and reads a small list — no order, booking
  // or pickup is created. On Pathao the login POST does refresh the stored
  // OAuth token, encrypted in place, so the modal says so.
  const handleTest = async (credential?: CourierCredential) => {
    const confirmed = await requestConfirm({
      provider: provider.displayName || provider.name,
      action: `test that the saved ${environment.toLowerCase()} credentials can log in and read data`,
      detail:
        "This checks that the saved credentials can log in and read data. It does not create orders." +
        (provider.authType === "OAUTH2"
          ? " On Pathao the login step also refreshes the stored OAuth token."
          : ""),
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Test connection",
    });
    if (!confirmed) return;
    setTestingId(credential?.id ?? "provider");
    try {
      const response = await testConnection({
        providerId: provider.id,
        environment,
        credentialId: credential?.id ?? null,
        confirmProduction: environment === "PRODUCTION",
      }).unwrap();
      const result = response.data ?? null;
      if (result) setLastResult(result);
      if (result?.ok) {
        toast.success("Connection works", { description: result.message });
      } else {
        toast.error("Connection failing", {
          description: result?.message || response.message || "The connection test did not pass.",
        });
      }
      // A Pathao token test updates tokenExpiresAt on the credential row.
      onRefetch();
    } catch (error: any) {
      toast.error("Test failed", {
        description: error?.data?.message || error?.data?.error || "Connection test failed",
      });
    } finally {
      setTestingId(null);
    }
  };

  const handleRefreshToken = async (credential: CourierCredential) => {
    if (credential.courier_providers?.authType !== "OAUTH2") {
      toast.error("Not supported", {
        description: "Token refresh is only available for OAuth2 providers",
      });
      return;
    }

    const confirmed = await requestConfirm({
      provider: provider.displayName || provider.name,
      action: "Refresh the OAuth access token",
      detail: "Requests a new access token from the provider and stores it encrypted in place of the old one.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Refresh token",
    });
    if (!confirmed) return;

    setRefreshingId(credential.id);
    try {
      await refreshToken({ credentialId: credential.id, environment }).unwrap();
      toast.success("Token refreshed successfully");
      onRefetch();
    } catch (error: any) {
      toast.error("Refresh failed", {
        description: error?.data?.message || "Failed to refresh token",
      });
    } finally {
      setRefreshingId(null);
    }
  };

  const prodCredentials = provider.courier_credentials?.filter((c) => c.environment === "PRODUCTION") || [];
  const sandboxCredentials = provider.courier_credentials?.filter((c) => c.environment === "SANDBOX") || [];
  const activeCredentials = credTab === "production" ? prodCredentials : sandboxCredentials;

  const historyRows = historyData?.data?.rows ?? [];
  const historyAvailable = historyData ? historyData.data?.historyAvailable !== false : true;
  const providerSummary = summarizeConnection(historyRows, lastResult);
  const summaryFor = (credential: CourierCredential) =>
    summarizeConnection(
      historyRows.filter((row) => row.credentialId === credential.id),
      lastResult && lastResult.credentialId === credential.id ? lastResult : null,
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={onBack}>
            <ChevronLeft className="h-3.5 w-3.5" /> Back
          </Button>
          <CourierProviderBrand
            name={provider.name}
            displayName={provider.displayName}
            logo={logoKey}
            size={32}
          />
          <h2 className="text-[16px] font-semibold text-slate-900">{provider.displayName}</h2>
          <Badge tone={provider.isActive ? "green" : "slate"} dot>
            {provider.isActive ? "Active" : "Inactive"}
          </Badge>
        </div>
        <Badge tone="blue">{AUTH_LABEL[provider.authType]}</Badge>
      </div>

      <ConnectionStatusCard
        environment={environment}
        summary={providerSummary}
        lastResult={lastResult}
        testing={isTestingConnection}
        noCredentials={activeCredentials.length === 0}
        historyAvailable={historyAvailable}
        onTest={() => handleTest()}
      />

      {isSteadfast && (
        <Notice tone="violet">
          Steadfast doesn&apos;t have a city/zone/area API like Pathao or RedX — pricing comes from
          a flat-rate pricing rule instead. See the{" "}
          <Link href="/admin-dashboard/courier" className="font-semibold underline">Courier Management</Link>{" "}
          page to check balance, look up a consignment&apos;s status, or place a bulk order.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card title="Provider Details">
          <dl className="space-y-2 text-[12px]">
            <div>
              <dt className="text-[11px] text-slate-500">Internal Name</dt>
              <dd className="font-mono text-[12px] text-slate-800">{provider.name}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Production URL</dt>
              <dd className="truncate font-mono text-[11px] text-slate-800">{provider.productionBaseUrl}</dd>
            </div>
            {provider.sandboxBaseUrl && (
              <div>
                <dt className="text-[11px] text-slate-500">Sandbox URL</dt>
                <dd className="truncate font-mono text-[11px] text-slate-800">{provider.sandboxBaseUrl}</dd>
              </div>
            )}
          </dl>
          <div className="mt-3 border-t border-slate-100 pt-3">
            <p className="mb-2 text-[11px] font-medium text-slate-500">Logo</p>
            <CourierProviderLogoField
              value={logoKey}
              onChange={(key) => void handleLogoChange(key)}
              disabled={isSavingLogo}
            />
          </div>
        </Card>

        <Card title="Credentials Summary">
          <div className="space-y-2">
            {[
              { label: "Production", rows: prodCredentials.length, tone: "text-[#12805A] bg-[#E9F8F0]" },
              { label: "Sandbox", rows: sandboxCredentials.length, tone: "text-sky-600 bg-sky-50" },
            ].map((env) => (
              <div key={env.label} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className={cx("grid h-7 w-7 place-items-center rounded-md [&>svg]:h-3.5 [&>svg]:w-3.5", env.tone)}>
                    <Shield />
                  </span>
                  <div>
                    <p className="text-[12px] font-medium text-slate-800">{env.label}</p>
                    <p className="text-[10px] text-slate-500">{env.rows} credential(s)</p>
                  </div>
                </div>
                {env.rows > 0
                  ? <Check className="h-4 w-4 text-[#12805A]" />
                  : <XCircle className="h-4 w-4 text-slate-300" />}
              </div>
            ))}
          </div>
        </Card>

        <Card title="Statistics">
          <dl className="space-y-2 text-[12px]">
            <div className="flex justify-between">
              <dt className="text-slate-500">Total Orders</dt>
              <dd className="font-semibold tabular-nums text-slate-800">{provider._count?.courier_orders || 0}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Serviceable Areas</dt>
              <dd className="font-semibold tabular-nums text-slate-800">
                {isSteadfast ? "N/A (flat-rate)" : provider._count?.courier_serviceable_areas || 0}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Priority</dt>
              <dd><Badge tone="slate">{provider.priority}</Badge></dd>
            </div>
          </dl>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <p className="text-[13px] font-medium text-slate-800">
          {credTab === "production" ? "Production credentials" : "Sandbox credentials"}{" "}
          <span className="font-normal text-slate-500">({activeCredentials.length})</span>
        </p>
        <p className="text-[11px] text-slate-500">Switch environment at the top of this page to see the other set.</p>
      </div>

      <CredentialsTable
        credentials={activeCredentials}
        environmentLabel={credTab === "production" ? "Production" : "Sandbox"}
        providerName={provider.displayName || provider.name}
        onAdd={onAdd}
        onEdit={onEdit}
        onDelete={onDelete}
        onTest={handleTest}
        onRefreshToken={handleRefreshToken}
        summaryFor={summaryFor}
        testingId={testingId}
        refreshingId={refreshingId}
      />

      <ConnectionHistoryCard
        history={historyData?.data}
        environment={environment}
        loading={historyFetching}
        onRefresh={() => refetchHistory()}
      />
    </div>
  );
}

// ==================== CREDENTIALS TABLE ====================
function CredentialsTable({
  credentials,
  environmentLabel,
  providerName,
  onAdd,
  onEdit,
  onDelete,
  onTest,
  onRefreshToken,
  summaryFor,
  testingId,
  refreshingId,
}: {
  credentials: CourierCredential[];
  environmentLabel: string;
  providerName: string;
  onAdd: () => void;
  onEdit: (credential: CourierCredential) => void;
  onDelete: (credential: CourierCredential) => void;
  onTest: (credential?: CourierCredential) => void;
  onRefreshToken: (credential: CourierCredential) => void;
  summaryFor: (credential: CourierCredential) => ConnectionSummary;
  testingId: string | null;
  refreshingId: string | null;
}) {
  if (credentials.length === 0) {
    return (
      <EmptyState
        icon={<Shield />}
        title={`No ${environmentLabel.toLowerCase()} credentials for ${providerName} yet`}
        body={`Sync and booking calls will fail for ${providerName} until ${environmentLabel.toLowerCase()} credentials are saved. Add them now — secrets are stored encrypted.`}
        action={
          <Button size="sm" onClick={onAdd}>
            <Plus className="h-3.5 w-3.5" /> Add {environmentLabel} credentials
          </Button>
        }
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className={tableCls}>
        <thead>
          <tr>
            <th className={thCls}>Status</th>
            <th className={thCls}>Credentials</th>
            <th className={thCls}>Token Status</th>
            <th className={thCls}>Last Updated</th>
            <th className={`${thCls} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {credentials.map((credential) => {
            const isSteadfastCred = credential.courier_providers?.name?.toLowerCase() === "steadfast";
            return (
              <tr key={credential.id} className="transition-colors hover:bg-primary-tint/40">
                <td className={tdCls}>
                  <Badge tone={credential.isActive ? "green" : "slate"} dot>
                    {credential.isActive ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className={tdCls}>
                  <div className="space-y-0.5">
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                      {credential.clientId || credential.apiKey || "••••••••"}
                    </code>
                    <p className="text-[11px] text-slate-500">
                      {isSteadfastCred
                        ? credential.clientSecret
                          ? "Secret-Key: configured"
                          : "Secret-Key: missing"
                        : credential.username
                          ? `User: ${credential.username}`
                          : "No username"}
                    </p>
                  </div>
                </td>
                <td className={tdCls}>
                  {(() => {
                    const connection = summaryFor(credential);
                    return (
                      <div className="space-y-1">
                        {isSteadfastCred ? (
                          <span className="flex items-center gap-1.5 text-[12px] text-slate-600">
                            <span aria-hidden className="h-2 w-2 rounded-full bg-sky-500" /> Static key — no token
                          </span>
                        ) : credential.accessToken ? (
                          <span className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-600">
                            <span aria-hidden className="h-2 w-2 rounded-full bg-[#16A36A]" /> Token present
                            {credential.tokenExpiresAt && (
                              <span className="text-[11px] text-slate-400">
                                expires {new Date(credential.tokenExpiresAt).toLocaleDateString()}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-[12px] text-slate-600">
                            <span aria-hidden className="h-2 w-2 rounded-full bg-slate-400" /> Token not stored yet
                          </span>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {connection.state === "working" ? (
                            <Badge tone="green" dot>Working</Badge>
                          ) : connection.state === "failing" ? (
                            <Badge tone="red" dot>Failing</Badge>
                          ) : (
                            <Badge tone="slate" dot>Never tested</Badge>
                          )}
                          {connection.lastSuccessAt && (
                            <span className="text-[10px] text-slate-400">
                              ok {new Date(connection.lastSuccessAt).toLocaleDateString()}
                            </span>
                          )}
                          {connection.lastFailureAt && (
                            <span className="text-[10px] text-slate-400">
                              failed {new Date(connection.lastFailureAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </td>
                <td className={`${tdCls} text-[12px]`}>
                  <div>{new Date(credential.updatedAt).toLocaleDateString()}</div>
                  <div className="text-[11px] text-slate-400">
                    {new Date(credential.updatedAt).toLocaleTimeString()}
                  </div>
                </td>
                <td className={tdCls}>
                  <div className="flex justify-end gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      title={isSteadfastCred ? "Test by checking balance" : "Test credentials"}
                      onClick={() => onTest(credential)}
                      loading={testingId === credential.id}
                    >
                      <TestTube className="h-3.5 w-3.5" />
                    </Button>
                    {credential.courier_providers?.authType === "OAUTH2" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Refresh OAuth token"
                        onClick={() => onRefreshToken(credential)}
                        loading={refreshingId === credential.id}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" title="Edit credentials" onClick={() => onEdit(credential)}>
                      <PencilLine className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="danger" title="Delete credentials" onClick={() => onDelete(credential)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
