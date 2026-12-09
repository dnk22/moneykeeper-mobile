import { useSettingsStore } from 'features/Settings/store/settings.store';
import { View } from 'react-native';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import CheckboxComponent from 'ui/components/Checkbox';
import SvgIcon from 'ui/components/SvgIcon';
import ModalComponent from 'ui/components/Modal';
import RNText from 'ui/components/Text';
import styles from './styles';

const displaySettings = [
  { label: 'Tổng thu trong ngày', key: 'income' },
  { label: 'Tổng chi trong ngày', key: 'expense' },
  { label: 'Số dư sau mỗi giao dịch', key: 'amount' },
  { label: 'Ghi chú', key: 'description' },
] as const;

function DisplayModal({
  isVisible,
  onToggleModal,
}: {
  isVisible: boolean;
  onToggleModal: () => void;
}) {
  const updateSettings = useSettingsStore((state) => state.updateSettings);
  const { display } = useSettingsStore((state) => state.settings.transactions);

  const updateTransactionViewConfig = (key: keyof typeof display) => {
    updateSettings({ transactions: { display: { [key]: !display[key] } } });
  };

  return (
    <ModalComponent
      style={{ justifyContent: 'center' }}
      styleDefaultContent={{
        borderRadius: 15,
        borderBottomLeftRadius: 15,
        borderBottomRightRadius: 15,
      }}
      isVisible={isVisible}
      onToggleModal={onToggleModal}
    >
      <View style={styles.header}>
        <RNText style={{ fontWeight: '500' }}>Cài đặt hiển thị</RNText>
        <TouchableHighlightComponent onPress={onToggleModal}>
          <SvgIcon name="closeCircle" />
        </TouchableHighlightComponent>
      </View>
      {displaySettings.map((item) => {
        return (
          <TouchableHighlightComponent
            onPress={() => updateTransactionViewConfig(item.key)}
            key={item.key}
          >
            <View style={[styles.item, styles.displayItem]}>
              <CheckboxComponent disabled check={display[item.key]} />
              <RNText fontSize={16}>{item.label}</RNText>
            </View>
          </TouchableHighlightComponent>
        );
      })}
    </ModalComponent>
  );
}

export default DisplayModal;
