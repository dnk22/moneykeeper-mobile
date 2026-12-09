import { createContext } from 'react';

export const CategoryContext = createContext<{
  isEditable: boolean;
  setUpdateMode: (value: boolean) => void;
}>({ isEditable: false, setUpdateMode: () => {} });
