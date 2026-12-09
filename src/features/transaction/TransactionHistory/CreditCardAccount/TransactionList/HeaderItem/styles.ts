import { StyleSheet } from 'react-native';
import { PARENT_ITEM_TRANSACTION_HEIGHT, MARGIN_LEFT } from 'modules/transaction/constants/transaction-history.dimensions';

const styles = StyleSheet.create({
  item: {
    marginBottom: 10,
  },
  header: {
    zIndex: 3,
    width: '100%',
    padding: 5,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 10,
    borderRadius: 10,
  },
  day: {
    fontWeight: '500',
  },
  dayExpense: {
    flex: 1,
    alignItems: 'flex-end',
    paddingRight: 10,
  },
  parentLine: {
    zIndex: 2,
    position: 'absolute',
    left: MARGIN_LEFT,
    top: PARENT_ITEM_TRANSACTION_HEIGHT,
    borderStyle: 'dashed',
    borderWidth: 0.6,
    borderRadius: 1,
    borderColor: '#d3d3d3',
  },
  statementSeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
    borderRadius: 5,
    padding: 10,
  },
});

export default styles;
