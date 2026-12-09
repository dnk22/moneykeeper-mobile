import { createContext } from 'react';
import type { TAccount } from '../../types/account.types';

export const AccountContext = createContext<{
  onActionPress: (account: TAccount) => void;
}>({
  onActionPress: (_account: TAccount) => {},
});
