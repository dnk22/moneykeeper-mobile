import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from 'modules/auth/store';
import { useSettingsStore } from 'modules/settings/store';
import React, { useState } from 'react';
import { View } from 'react-native';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import CheckboxComponent from 'ui/components/Checkbox';
import PressableHaptic from 'ui/components/PressableHaptic';
import ModalComponent from 'ui/components/Modal';
import RNText from 'ui/components/Text';
import Switch from 'ui/components/Switch';

import { appSettingsFb } from 'modules/settings/repositories/remote/settings.repository';
import { FB_PATH } from 'core/firebase/database/database.paths';
import { syncQueueLocalQuery } from 'core/sync/repositories/local/sync-queue.repository';
import { SyncQueueAction } from 'core/database/models/syncQueue.model';
import { Autobrightness, Link, Setting4, Sort } from 'iconsax-react-native';
import { useCustomTheme } from 'resources/theme';
import styles from './styles';

function Toolbar({ pageIndex }: { pageIndex: number }) {
  const { colors } = useCustomTheme();
  const { groupByType, sortByName } = useSettingsStore(
    useShallow((state) => ({
      groupByType: state.settings.accounts.groupByType,
      sortByName: state.settings.accounts.sortByName,
    })),
  );
  const updateSettings = useSettingsStore((state) => state.updateSettings);

  const [isShowModal, setIsShowModal] = useState(false);

  const onToggleModal = () => {
    setIsShowModal(!isShowModal);
  };

  const updateAccountSettings = async (value: { [key: string]: boolean }) => {
    const session = useAuthStore.getState();
    updateSettings({ accounts: value });
    await appSettingsFb
      .updateSettings({
        path: FB_PATH.SETTINGS_CHILD.ACCOUNTS,
        newSettings: value,
      })
      .catch(async () => {
        if (session !== useAuthStore.getState()) return;
        await syncQueueLocalQuery.updateSyncQueueItem({
          tableName: `${FB_PATH.SETTINGS}/${FB_PATH.SETTINGS_CHILD.ACCOUNTS}`,
          payload: value,
          action: SyncQueueAction.UPDATE,
        });
      });
  };

  const onGroupChange = (value: boolean) => {
    void updateAccountSettings({ groupByType: value });
  };

  const onSortChange = async (value: boolean) => {
    await updateAccountSettings({ sortByName: value });
    onToggleModal();
  };

  return (
    <>
      <ModalComponent animationType="slide" isVisible={isShowModal} onToggleModal={onToggleModal}>
        <View style={styles.container}>
          {!pageIndex && (
            <View>
              <RNText style={styles.groupHeader} preset="textXSmall">
                Nhóm
              </RNText>
              <View style={styles.groupContent}>
                <View style={styles.groupItem}>
                  <Link size={18} color={colors.primaryVariant} />
                  <RNText numberOfLines={undefined} preset="textMedium">
                    Nhóm theo loại tài khoản
                  </RNText>
                </View>
                <Switch
                  style={[{ marginTop: 10 }]}
                  value={groupByType}
                  onValueChange={onGroupChange}
                />
              </View>
              <View style={styles.divider} />
            </View>
          )}
          <View style={styles.group}>
            <RNText style={styles.groupHeader} preset="textXSmall">
              Sắp xếp theo
            </RNText>
            <TouchableHighlightComponent disabled={groupByType} onPress={() => onSortChange(true)}>
              <View style={styles.groupContent}>
                <View style={styles.groupItem}>
                  <Autobrightness size={18} color={colors.primaryVariant} />
                  <RNText preset="textMedium">Tên tài khoản</RNText>
                </View>
                {sortByName && <CheckboxComponent check />}
              </View>
            </TouchableHighlightComponent>
            <TouchableHighlightComponent disabled={groupByType} onPress={() => onSortChange(false)}>
              <View style={styles.groupContent}>
                <View style={styles.groupItem}>
                  <Sort size={18} color={colors.primaryVariant} />
                  <RNText preset="textMedium">Tự chọn</RNText>
                </View>
                {!sortByName && <CheckboxComponent check />}
              </View>
            </TouchableHighlightComponent>
          </View>
        </View>
      </ModalComponent>
      <PressableHaptic onPress={onToggleModal}>
        <Setting4 size="26" color={colors.text} />
      </PressableHaptic>
    </>
  );
}

export default Toolbar;
