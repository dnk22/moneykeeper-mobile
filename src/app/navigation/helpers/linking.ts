// Legacy draft; it is not wired to NavigationContainer.
import type { LinkingOptions } from '@react-navigation/native';
import type { RootStackParamList } from 'app/navigation/types';

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['moneykeeper://', 'https://moneykeeper.app'],
  config: {
    screens: {
      [MAIN]: {
        screens: {
          [DASHBOARD]: 'dashboard',
          [ACCOUNT]: 'account',
          [TRANSACTIONS]: 'transactions',
          [REPORT]: 'report',
          [SETTINGS]: 'settings',
        },
      },
      [MODAL_STACK]: {
        screens: {
          [BANK_NAVIGATION]: 'bank',
          [TRANSACTION_CATEGORY]: 'category',
          [WIDGET_SETTINGS]: 'widget-settings',
        },
      },
    },
  },
};
