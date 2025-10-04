import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { guardShortcut } from "../../lib/shortcuts/guard";
import { FLAGS } from "../../config/flags";
import { 
  Plus, 
  FileText, 
  GitBranch, 
  Search, 
  HelpCircle, 
  Home,
  FolderOpen,
  Settings,
  BarChart3,
  Users,
  Download,
  Upload
} from "lucide-react";

type CommandItem = {
  id: string;
  label: string;
  shortcut?: string;
  onSelect: () => void;
  group?: string;
  icon?: React.ReactNode;
  description?: string;
};

export type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items?: CommandItem[];
  placeholder?: string;
  'data-testid'?: string;
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onOpenChange,
  items = [],
  placeholder = "Type a command or search...",
  'data-testid': dataTestId,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasAutoFocusedRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();

  // Generate core command actions
  const coreCommands = useMemo((): CommandItem[] => {
    const commands: CommandItem[] = [
      // New Task
      {
        id: "new-task",
        label: "New Task",
        shortcut: "⌘T",
        icon: <Plus className="h-4 w-4" />,
        description: "Create a new task",
        group: "Create",
        onSelect: () => {
          // Navigate to projects page where tasks can be created
          navigate("/app/projects");
          // TODO: Open task creation modal when available
        }
      },
      // New Document (if AI features enabled)
      ...(FLAGS.ENABLE_DOC_GEN ? [{
        id: "new-document",
        label: "New Document",
        shortcut: "⌘D",
        icon: <FileText className="h-4 w-4" />,
        description: "Generate a new document with AI",
        group: "Create",
        onSelect: () => {
          navigate("/app/documents/studio");
        }
      }] : []),
      // Generate Flows (if AI features enabled)
      ...(FLAGS.ENABLE_FLOW_GEN ? [{
        id: "generate-flows",
        label: "Generate Flows",
        shortcut: "⌘F",
        icon: <GitBranch className="h-4 w-4" />,
        description: "Generate process flows from project data",
        group: "Create",
        onSelect: () => {
          navigate("/app/flows");
        }
      }] : []),
      // Navigation commands
      {
        id: "nav-dashboard",
        label: "Go to Dashboard",
        shortcut: "⌘H",
        icon: <Home className="h-4 w-4" />,
        description: "Navigate to dashboard",
        group: "Navigation",
        onSelect: () => {
          navigate("/app");
        }
      },
      {
        id: "nav-projects",
        label: "Go to Projects",
        shortcut: "⌘P",
        icon: <FolderOpen className="h-4 w-4" />,
        description: "Navigate to projects",
        group: "Navigation",
        onSelect: () => {
          navigate("/app/projects");
        }
      },
      {
        id: "nav-reports",
        label: "Go to Reports",
        shortcut: "⌘R",
        icon: <BarChart3 className="h-4 w-4" />,
        description: "Navigate to reports",
        group: "Navigation",
        onSelect: () => {
          navigate("/app/reports");
        }
      },
      {
        id: "nav-admin",
        label: "Go to Admin",
        shortcut: "⌘A",
        icon: <Settings className="h-4 w-4" />,
        description: "Navigate to admin panel",
        group: "Navigation",
        onSelect: () => {
          navigate("/app/admin");
        }
      },
      // Import/Export
      {
        id: "import-export",
        label: "Import/Export Data",
        shortcut: "⌘I",
        icon: <Upload className="h-4 w-4" />,
        description: "Import or export project data",
        group: "Tools",
        onSelect: () => {
          navigate("/app/import-export");
        }
      },
      // Shortcuts Help
      {
        id: "shortcuts-help",
        label: "Keyboard Shortcuts",
        shortcut: "⌘?",
        icon: <HelpCircle className="h-4 w-4" />,
        description: "View all keyboard shortcuts",
        group: "Help",
        onSelect: () => {
          // Show shortcuts help modal
          alert("Keyboard Shortcuts:\n\n⌘K - Open command palette\n⌘T - New task\n⌘D - New document\n⌘F - Generate flows\n⌘H - Dashboard\n⌘P - Projects\n⌘R - Reports\n⌘A - Admin\n⌘I - Import/Export\n⌘? - This help");
        }
      }
    ];

    return commands;
  }, [navigate]);

  // Combine core commands with custom items
  const allItems = useMemo(() => {
    return [...coreCommands, ...items];
  }, [coreCommands, items]);

  // Filter items based on search query
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) {
      return allItems;
    }
    
    const query = searchQuery.toLowerCase();
    return allItems.filter(item => 
      item.label.toLowerCase().includes(query) ||
      item.description?.toLowerCase().includes(query) ||
      item.group?.toLowerCase().includes(query)
    );
  }, [allItems, searchQuery]);

  // Close on Escape and handle keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Use the global shortcut guard - but allow some keys when palette is open
      if (!open && !guardShortcut(e)) return;
      
      // Normalize key to lowercase for consistent handling
      const key = e.key.toLowerCase();
      
      // Global shortcut: Cmd/Ctrl + K to toggle palette
      if ((e.metaKey || e.ctrlKey) && key === "k") {
        e.preventDefault();
        onOpenChange(!open);
        return;
      }

      // Handle shortcuts when palette is closed
      if (!open && guardShortcut(e)) {
        // Core shortcuts that work globally
        if ((e.metaKey || e.ctrlKey)) {
          switch (key) {
            case "t":
              e.preventDefault();
              navigate("/app/projects");
              break;
            case "d":
              if (FLAGS.ENABLE_DOC_GEN) {
                e.preventDefault();
                navigate("/app/documents/studio");
              }
              break;
            case "f":
              if (FLAGS.ENABLE_FLOW_GEN) {
                e.preventDefault();
                navigate("/app/flows");
              }
              break;
            case "h":
              e.preventDefault();
              navigate("/app");
              break;
            case "p":
              e.preventDefault();
              navigate("/app/projects");
              break;
            case "r":
              e.preventDefault();
              navigate("/app/reports");
              break;
            case "a":
              e.preventDefault();
              navigate("/app/admin");
              break;
            case "i":
              e.preventDefault();
              navigate("/app/import-export");
              break;
            case "/":
              if (e.shiftKey) { // ⌘? (shift + /)
                e.preventDefault();
                alert("Keyboard Shortcuts:\n\n⌘K - Open command palette\n⌘T - New task\n⌘D - New document\n⌘F - Generate flows\n⌘H - Dashboard\n⌘P - Projects\n⌘R - Reports\n⌘A - Admin\n⌘I - Import/Export\n⌘? - This help");
              }
              break;
          }
        }
        return;
      }

      // Handle keys when palette is open
      if (open) {
        switch (key) {
          case "escape":
            e.preventDefault();
            onOpenChange(false);
            break;
          case "arrowdown":
            e.preventDefault();
            setSelectedIndex(prev => 
              prev < filteredItems.length - 1 ? prev + 1 : 0
            );
            break;
          case "arrowup":
            e.preventDefault();
            setSelectedIndex(prev => 
              prev > 0 ? prev - 1 : filteredItems.length - 1
            );
            break;
          case "enter":
            e.preventDefault();
            if (filteredItems[selectedIndex]) {
              filteredItems[selectedIndex].onSelect();
              onOpenChange(false);
            }
            break;
        }
      }
    };
    
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange, navigate, filteredItems, selectedIndex]);

  // Focus the input and reset state when palette opens
  useEffect(() => {
    if (open && !hasAutoFocusedRef.current) {
      hasAutoFocusedRef.current = true;
      setSearchQuery("");
      setSelectedIndex(0);
      // Use setTimeout to ensure DOM is ready
      const timeoutId = setTimeout(() => {
        inputRef.current?.focus();
      }, 0);
      return () => clearTimeout(timeoutId);
    }
    // Reset the flag when palette closes
    if (!open) {
      hasAutoFocusedRef.current = false;
      setSearchQuery("");
      setSelectedIndex(0);
    }
  }, [open]);

  // Update selected index when filtered items change
  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems]);

  const grouped = useMemo(() => {
    const byGroup = new Map<string, CommandItem[]>();
    for (const it of filteredItems) {
      const g = it.group ?? "Commands";
      if (!byGroup.has(g)) byGroup.set(g, []);
      byGroup.get(g)!.push(it);
    }
    return Array.from(byGroup.entries()); // [group, items[]][]
  }, [filteredItems]);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
      data-testid={dataTestId}
      onClick={(e) => {
        // click outside card closes
        if (e.target === dialogRef.current) onOpenChange(false);
      }}
    >
      <div className="mx-auto mt-24 w-full max-w-2xl rounded-2xl bg-white p-4 shadow-elev-2">
        <div className="flex items-center gap-3 border-b border-black/10 px-2 pb-3">
          <Search className="h-4 w-4 text-black/40" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.currentTarget.value)}
            placeholder={placeholder}
            className="w-full bg-transparent text-base text-black placeholder-black/40 outline-none"
            aria-label="Command search"
            onKeyDown={(e) => {
              // Prevent arrow keys from scrolling the page - they're handled in the global handler
              if (["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(e.key)) {
                e.preventDefault();
              }
            }}
          />
          <kbd className="rounded-md border border-black/10 bg-black/5 px-2 py-1 text-xs text-black/60">
            ⌘K
          </kbd>
        </div>

        <div className="max-h-80 overflow-auto py-2">
          {grouped.map(([group, list]) => (
            <div key={group} className="px-2 py-1">
              <div className="mb-1 px-2 text-xs font-medium uppercase tracking-wide text-black/50">
                {group}
              </div>
              <ul className="divide-y divide-black/5 rounded-lg border border-black/10 bg-white">
                {list.map((it, index) => {
                  // Calculate global index for selection highlighting
                  const globalIndex = filteredItems.findIndex(item => item.id === it.id);
                  const isSelected = globalIndex === selectedIndex;
                  
                  return (
                    <li key={it.id}>
                      <button
                        type="button"
                        className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                          isSelected 
                            ? 'bg-blue-50 border-blue-200' 
                            : 'hover:bg-black/5'
                        }`}
                        onClick={() => {
                          it.onSelect();
                          onOpenChange(false);
                        }}
                        onMouseEnter={() => setSelectedIndex(globalIndex)}
                      >
                        {it.icon && (
                          <span className={`flex-shrink-0 ${isSelected ? 'text-blue-600' : 'text-black/60'}`}>
                            {it.icon}
                          </span>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className={`text-sm font-medium ${isSelected ? 'text-blue-900' : 'text-black'}`}>
                            {it.label}
                          </div>
                          {it.description && (
                            <div className={`text-xs ${isSelected ? 'text-blue-700' : 'text-black/60'}`}>
                              {it.description}
                            </div>
                          )}
                        </div>
                        {it.shortcut && (
                          <kbd className={`rounded-md border px-2 py-0.5 text-[10px] ${
                            isSelected 
                              ? 'border-blue-300 bg-blue-100 text-blue-700' 
                              : 'border-black/10 bg-black/5 text-black/60'
                          }`}>
                            {it.shortcut}
                          </kbd>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {filteredItems.length === 0 && (
            <div className="px-3 py-6 text-center text-sm text-black/60">
              {searchQuery ? `No commands found for "${searchQuery}"` : "No commands available."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;