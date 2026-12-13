'use client';

import { createContext, useContext } from 'react';
import type { WorkspaceRuntimeMode } from '../server/workspace-runtime-mode';

// Display copy only. The server still verifies access and feature availability.
// Unwrapped editors and local previews must retain the test-data warnings.
export const WorkspaceMode = createContext<WorkspaceRuntimeMode>('test');

export function useTestWorkspace() {
  return useContext(WorkspaceMode) !== 'production';
}
