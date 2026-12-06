import { ModuleItem, ActiveModule } from "./page";
import { Trash2, PackageOpen } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface ModulesGalleryProps {
  selectedSidebarModule: ModuleItem | null;
  moduleCategories: any[];
  activeModules: ActiveModule[];
  onModuleSelect: (module: ActiveModule) => void;
  onModuleDelete: (moduleId: string) => void;
  /** Optional: highlights the row of the module currently selected on the canvas. */
  selectedModuleId?: string | null;
}

export const ModulesGallery = ({
  selectedSidebarModule,
  moduleCategories,
  activeModules,
  onModuleSelect,
  onModuleDelete,
  selectedModuleId = null,
}: ModulesGalleryProps) => {
  // Get modules that are currently in the preview area
  const getAddedModules = () => {
    return moduleCategories.map(category => ({
      ...category,
      items: category.items.filter((module: ModuleItem) =>
        activeModules.some(activeModule => activeModule.type === module.id)
      )
    })).filter(category => category.items.length > 0);
  };

  const addedCategories = getAddedModules();

  const handleModuleClick = (module: ModuleItem) => {
    const activeModule = activeModules.find(activeModule => activeModule.type === module.id);
    if (activeModule) {
      onModuleSelect(activeModule);
    }
  };

  const handleModuleDelete = (module: ModuleItem) => {
    const activeModuleToDelete = activeModules.find(activeModule => activeModule.type === module.id);
    if (activeModuleToDelete) {
      onModuleDelete(activeModuleToDelete.id);
    }
  };

  return (
    /* 384px panel (w-96) per reference §15.2; height matches the 64px top bar */
    <div className="w-96 bg-card border-l border-border h-[calc(100vh-4rem)] overflow-y-auto">
      <div className="p-4">
        <h2 className="text-lg font-semibold text-foreground mb-4">Added Modules</h2>

        {addedCategories.length > 0 ? (
          <div className="space-y-6">
            {addedCategories.map((category) => (
              <div key={category.name} className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground">
                  {category.name}
                </h4>
                <Separator />

                <div className="space-y-1">
                  {category.items.map((module: ModuleItem) => {
                    const activeModule = activeModules.find(m => m.type === module.id);
                    const isSelected = !!selectedModuleId && activeModule?.id === selectedModuleId;

                    return (
                      <div
                        key={module.id}
                        onClick={() => handleModuleClick(module)}
                        className={cn(
                          "flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border cursor-pointer transition-colors",
                          isSelected
                            ? "bg-primary-tint border-border-strong"
                            : "border-transparent hover:bg-muted"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img src={module.icon} alt={module.name} className="w-6 h-6 shrink-0" />
                          <div className="min-w-0">
                            <h5
                              className={cn(
                                "text-sm truncate",
                                isSelected
                                  ? "font-bold text-primary-hover"
                                  : "font-medium text-foreground"
                              )}
                            >
                              {module.name}
                            </h5>
                            <p className="text-xs text-muted-foreground">{module.count}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${module.name}`}
                          className="text-destructive hover:text-destructive/90 p-1 rounded-md transition-colors shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleModuleDelete(module);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <PackageOpen size={36} className="mx-auto text-muted-foreground mb-3" />
            <h3 className="text-base font-semibold text-foreground mb-1">No modules added</h3>
            <p className="text-sm text-muted-foreground">
              Add modules from the left sidebar to see them here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};