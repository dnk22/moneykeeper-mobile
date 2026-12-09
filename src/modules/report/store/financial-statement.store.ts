import { create } from 'zustand';
import type { dataLevelProps, financialStatementProps } from '../types/financial-statement.types';

type StatementStore = financialStatementProps & {
  setViewType: (isOwnedViewType: boolean) => void;
  setDataSummary: (dataSummary: dataLevelProps[]) => void;
  setDataDetail: (dataDetail: string) => void;
  setPageView: (input: { page: number; resetLv2: boolean }) => void;
  refreshStatement: () => void;
  resetStatement: () => void;
};

const initialState: financialStatementProps = {
  isOwnedViewType: true,
  dataSummary: [],
  dataDetail: '',
  pageView: 0,
  refreshData: 0,
};

export const useFinancialStatementStore = create<StatementStore>((set) => ({
  ...initialState,
  setViewType: (isOwnedViewType) => set({ isOwnedViewType, pageView: 0, dataDetail: '' }),
  setDataSummary: (dataSummary) => set({ dataSummary }),
  setDataDetail: (dataDetail) => set({ dataDetail }),
  setPageView: ({ page, resetLv2 }) =>
    set(resetLv2 ? { pageView: page, dataDetail: '' } : { pageView: page }),
  refreshStatement: () => set(({ refreshData }) => ({ refreshData: refreshData + 1 })),
  resetStatement: () => set(initialState),
}));
