
import type { SavedSimulation } from './storage.ts';

// Re-defining minimal types needed if index.tsx doesn't export them (since it's a root file)
// In a real project, these should be in a shared `types.ts`.
// For now, I will define a structure for the Saved Simulation.

export interface SavedSimulation {
  id: string;
  userId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  business: any; // BusinessConfig
  scenarios: Record<string, any>; // Record<string, ScenarioData>
  version: number;
}

const STORAGE_KEY = 'contabile_simulations_v1';

// Helper to get all simulations globally
const getGlobalSimulations = (): SavedSimulation[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Error loading simulations', e);
    return [];
  }
};

export const StorageService = {
  // Save a simulation
  saveSimulation: (userId: string, simulation: Omit<SavedSimulation, 'createdAt' | 'updatedAt' | 'userId' | 'version'> & { id?: string }): SavedSimulation => {
    const globalAll = getGlobalSimulations();
    const now = Date.now();

    let saved: SavedSimulation;

    // Check if updating existing
    const existingIndex = globalAll.findIndex(s => s.id === simulation.id && s.userId === userId);

    if (simulation.id && existingIndex >= 0) {
      // Update existing
      saved = {
        ...globalAll[existingIndex],
        ...simulation,
        updatedAt: now,
        userId // Ensure userId is consistent
      };
      globalAll[existingIndex] = saved;
    } else {
      // Create new
      saved = {
        ...simulation,
        id: simulation.id || `sim_${now}_${Math.random().toString(36).substr(2, 9)}`,
        userId,
        createdAt: now,
        updatedAt: now,
        version: 1
      } as SavedSimulation;
      globalAll.push(saved);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(globalAll));
    return saved;
  },

  // Get all simulations for a user
  getAll: (userId: string): SavedSimulation[] => {
    const globalAll = getGlobalSimulations();
    return globalAll.filter(s => s.userId === userId).sort((a, b) => b.updatedAt - a.updatedAt);
  },

  // Get a single simulation
  get: (userId: string, id: string): SavedSimulation | null => {
    const globalAll = getGlobalSimulations();
    return globalAll.find(s => s.id === id && s.userId === userId) || null;
  },

  // Delete a simulation
  delete: (userId: string, id: string): void => {
    const globalAll = getGlobalSimulations();
    const newGlobal = globalAll.filter(s => !(s.id === id && s.userId === userId));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newGlobal));
  }
};
