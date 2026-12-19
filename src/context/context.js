import { createContext } from "react";

// Separado de StoreContext.jsx para que ese archivo solo exporte componentes (Fast Refresh)
export const StoreContext = createContext(null);
