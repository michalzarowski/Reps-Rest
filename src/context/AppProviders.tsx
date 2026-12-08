import type { ReactNode } from 'react';

import { BodyWeightProvider } from './BodyWeightContext';
import { RecordsProvider } from './RecordsContext';
import { SettingsProvider } from './SettingsContext';
import { ThemeProvider } from './ThemeContext';
import { WorkoutPlansProvider } from './WorkoutPlansContext';

/**
 * Root composition of app-wide providers.
 * Add new Context providers here as features need shared state.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <SettingsProvider>
      <ThemeProvider>
        <RecordsProvider>
          <BodyWeightProvider>
            <WorkoutPlansProvider>{children}</WorkoutPlansProvider>
          </BodyWeightProvider>
        </RecordsProvider>
      </ThemeProvider>
    </SettingsProvider>
  );
}
