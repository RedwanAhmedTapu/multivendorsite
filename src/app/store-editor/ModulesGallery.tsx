import { ModuleItem, ActiveModule } from "./page";
import { Trash2, PackageOpen, LayoutGrid, GripVertical } from "lucide-react";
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
  const addedCount = activeModules.length;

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
    /* Width is owned by the parent (lg:w-96 column / Sheet) — fluid inside */
    <div className="w-full bg-card h-full overflow-y-auto">
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary-tint text-primary flex items-center justify-center">
              <LayoutGrid size={14} />
            </div>
            <h2 className="text-sm font-bold text-foreground">Added Modules</h2>
          </div>
          <span className="text-[10.5px] font-semibold text-muted-foreground bg-muted rounded-full px-2 py-0.5">
            {addedCount}
          </span>
        </div>

        {addedCategories.length > 0 ? (
          <div className="space-y-5">
            {addedCategories.map((category) => (
              <div key={category.name} className="space-y-1.5">
                <h4 className="text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider px-1">
                  {category.name}
                </h4>
                <Separator />

                <div className="space-y-1">
                  {category.items.map((module: ModuleItem) => {
                    const activeModule = activeModules.find(m => m.type === module.id);
                    const isSelected = !!selectedModuleId && activeModule?.id === selectedModuleId;
                    const isLocked = activeModules[0]?.id === activeModule?.id;

                    return (
                      <div
                        key={module.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleModuleClick(module)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleModuleClick(module); } }}
                        className={cn(
                          "flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border cursor-pointer transition-colors",
                          isSelected
                            ? "bg-primary-tint border-border-strong"
                            : "border-transparent hover:bg-muted"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {!isLocked && (
                            <GripVertical size={12} className="text-muted-foreground/50 shrink-0" aria-hidden="true" />
                          )}
                          <img src={module.icon} alt="" aria-hidden="true" className="w-5 h-5 shrink-0" />
                          <div className="min-w-0">
                            <h5
                              className={cn(
                                "text-xs truncate",
                                isSelected
                                  ? "font-bold text-primary-hover"
                                  : "font-semibold text-foreground"
                              )}
                            >
                              {module.name}
                              {isLocked && <span className="ml-1.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">pinned</span>}
                            </h5>
                            <p className="text-[10px] text-muted-foreground">{module.count} layout{module.count === 1 ? "" : "s"}</p>
                          </div>
                        </div>
                        {!isLocked && (
                          <button
                            type="button"
                            aria-label={`Remove ${module.name}`}
                            className="text-destructive/70 hover:text-destructive p-1 rounded-md transition-colors shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleModuleDelete(module);
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-14">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-3">
              <PackageOpen size={22} className="text-muted-foreground" />
            </div>
            <h3 className="text-sm font-bold text-foreground mb-1">No modules added</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Add modules from the palette to start building your storefront.
            </p>
            {selectedSidebarModule && (
              <p className="text-[11px] text-primary mt-2 font-medium">
                Tip: drag &ldquo;{selectedSidebarModule.name}&rdquo; onto the canvas.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
