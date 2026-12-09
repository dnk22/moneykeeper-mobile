import { StyleSheet } from 'react-native';
import { CONTAINER_PADDING } from 'modules/transaction/constants/transaction-history.dimensions';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: CONTAINER_PADDING,
  },
  createButton: {
    zIndex: 5,
    position: 'absolute',
    bottom: 30,
    right: 15,
    height: 60,
    width: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default styles;
