import { createContext, useContext, useMemo } from "react";
import type { ReactElement, ReactNode } from "react";

import { DEFAULT_APP_LABELS } from "./labels";
import type { AppLabels } from "./labels";

const AppLabelsContext = createContext<AppLabels>(DEFAULT_APP_LABELS);

export type AppLabelsProviderProps = {
  children: ReactNode;
  /** The strings to change; the rest keep the Turkish defaults. Keep the object stable. */
  labels: Partial<AppLabels>;
};

/** Changes the strings of the error and update screens, like ui-native's `LabelsProvider`. */
export const AppLabelsProvider = ({
  children,
  labels,
}: AppLabelsProviderProps): ReactElement => {
  const merged = useMemo(
    () => ({ ...DEFAULT_APP_LABELS, ...labels }),
    [labels]
  );
  return (
    <AppLabelsContext.Provider value={merged}>
      {children}
    </AppLabelsContext.Provider>
  );
};

/** The strings in effect. */
export const useAppLabels = (): AppLabels => useContext(AppLabelsContext);
