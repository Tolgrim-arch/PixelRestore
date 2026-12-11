import {isWorkspaceId, normalizeDockLayout} from '../docking/dockState';
import {
  ALL_WORKSPACE_IDS,
  DOCK_LAYOUT_VERSION,
  DockLayoutState,
  WorkspaceId,
  WorkspacePersistenceState,
} from '../docking/dockTypes';
import {getPlatformAdapter} from '../platform/platformAdapter';

const STORAGE_KEY = 'pixelrestore_workspace_layouts_v5';

/**
 * Platform-agnostic persistence adapter interface.
 * Decouples layout persistence from browser-exclusive storage so Web,
 * Electron, Tauri, and WebView wrappers can supply their own storage bridge.
 */
export interface LayoutStorageAdapter {
  load(): string | null;
  save(serialized: string): void;
  clear(): void;
}

interface NativeStorageBridge {
  load?: () => string | null;
  save?: (serialized: string) => void;
  clear?: () => void;
}

/**
 * Resolves the active platform storage adapter:
 * 1) Checks optional legacy native bridge `(globalThis as any).__PIXELRESTORE_STORAGE__`.
 * 2) Routes through `getPlatformAdapter().storage` (which handles `__PIXELRESTORE_NATIVE__`,
 *    browser `localStorage`, and in-memory fallback seamlessly).
 */
export function resolvePlatformStorageAdapter(
  storageKey = STORAGE_KEY,
): LayoutStorageAdapter {
  try {
    const g = globalThis as Record<string, unknown>;
    const bridge = g.__PIXELRESTORE_STORAGE__ as NativeStorageBridge | undefined;
    if (
      bridge &&
      typeof bridge.load === 'function' &&
      typeof bridge.save === 'function' &&
      typeof bridge.clear === 'function'
    ) {
      return {
        load: () => {
          try {
            return bridge.load!();
          } catch {
            return null;
          }
        },
        save: (serialized: string) => {
          try {
            bridge.save!(serialized);
          } catch {
            // Ignore native bridge write errors
          }
        },
        clear: () => {
          try {
            bridge.clear!();
          } catch {
            // Ignore native bridge clear errors
          }
        },
      };
    }
  } catch {
    // Ignore globalThis lookup errors
  }

  const platformStorage = getPlatformAdapter().storage;
  return {
    load: () => platformStorage.getItem(storageKey),
    save: (serialized: string) => platformStorage.setItem(storageKey, serialized),
    clear: () => platformStorage.removeItem(storageKey),
  };
}

/**
 * Loads, validates, and normalizes the v5 multi-workspace persistence state.
 * Guarantees EVERY ONE of the 6 workspaces has all 9 panels validly accounted for
 * and respects minimum/maximum pane dimensions.
 */
export function loadWorkspacePersistence(
  defaultState: WorkspacePersistenceState,
  adapter: LayoutStorageAdapter = resolvePlatformStorageAdapter(),
): WorkspacePersistenceState {
  try {
    const rawStr = adapter.load();
    if (!rawStr) return defaultState;
    const parsed = JSON.parse(rawStr) as Partial<WorkspacePersistenceState> | null;
    if (!parsed || typeof parsed !== 'object') return defaultState;
    if (parsed.version !== DOCK_LAYOUT_VERSION) {
      return defaultState;
    }

    const activeWorkspace: WorkspaceId = isWorkspaceId(parsed.activeWorkspace)
      ? parsed.activeWorkspace
      : defaultState.activeWorkspace;

    const rawByWs = parsed.layoutsByWorkspace as
      | Partial<Record<WorkspaceId, Partial<DockLayoutState>>>
      | undefined;

    const layoutsByWorkspace = {} as Record<WorkspaceId, DockLayoutState>;
    for (const wsId of ALL_WORKSPACE_IDS) {
      const fallbackLayout = defaultState.layoutsByWorkspace[wsId];
      const normalized = normalizeDockLayout(rawByWs?.[wsId], fallbackLayout);
      layoutsByWorkspace[wsId] = {
        ...normalized,
        version: DOCK_LAYOUT_VERSION,
        activeWorkspace: wsId,
      };
    }

    return {
      version: DOCK_LAYOUT_VERSION,
      activeWorkspace,
      layoutsByWorkspace,
    };
  } catch {
    return defaultState;
  }
}

/**
 * Persists a validated, versioned v5 WorkspacePersistenceState through the active adapter.
 */
export function saveWorkspacePersistence(
  state: WorkspacePersistenceState,
  adapter: LayoutStorageAdapter = resolvePlatformStorageAdapter(),
): void {
  try {
    const payload: WorkspacePersistenceState = {
      version: DOCK_LAYOUT_VERSION,
      activeWorkspace: state.activeWorkspace,
      layoutsByWorkspace: state.layoutsByWorkspace,
    };
    adapter.save(JSON.stringify(payload));
  } catch {
    // Ignore serialization / adapter failures
  }
}

export function clearWorkspacePersistence(
  adapter: LayoutStorageAdapter = resolvePlatformStorageAdapter(),
): void {
  try {
    adapter.clear();
  } catch {
    // Ignore adapter clear errors
  }
}
