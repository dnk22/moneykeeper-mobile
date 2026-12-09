import { normalize } from 'ui/utils/dimensions';

// begin system icon scale
export const DIMENSIONS = {
  home: {
    navbarHeight: normalize(40),
    title: normalize(16),
    viewReminderItemPadding: normalize(16),
    reminderItem: {
      fontSizeDateTimeCount: normalize(30),
      itemMarginBottom: normalize(10),
      itemBorderRadius: normalize(10),
      heightPin: normalize(120),
      height: normalize(80),
      reminderName: normalize(16),
      details: normalize(14),
    },
  },
};
