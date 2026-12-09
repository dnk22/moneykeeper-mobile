import React, { useEffect, useState } from 'react';
import { SectionListData, TextInput, View } from 'react-native';
import FlatListComponent from 'ui/components/FlatList';
import Empty from 'ui/components/Empty';
import RNText from 'ui/components/Text';
import type { TAccount } from 'modules/account/types';
import { Observable } from '@nozbe/watermelondb/utils/rx';
import { AccountModel } from 'core/database/models';
import { groupAccountDataByKey } from 'modules/account/utils';
import { accountLocalQuery } from 'modules/account/repositories/local';
import type { TGetAllAccountsOptions } from 'modules/account/types';
import { useCustomTheme } from 'resources/theme';
import Item from './Item';
import styles from './styles';

type AccountListProps = {
  isItemSelected?: string;
  onActionPress?: (account: TAccount) => void;
  onItemPress?: (account: TAccount) => void;
  accountsObservables?: Observable<AccountModel[]>;
  excludeId?: string;
  scrollableRef?: React.Ref<React.ComponentRef<typeof FlatListComponent>>;
};

function AccountList({ isItemSelected, onItemPress, excludeId, scrollableRef }: AccountListProps) {
  const { colors } = useCustomTheme();
  const [accounts, setAccounts] = useState<SectionListData<TAccount, any>>([]);

  useEffect(() => {
    getListAccount({ text: '', excludeId });
  }, [excludeId]);

  const getListAccount = ({ text = '', excludeId }: TGetAllAccountsOptions) => {
    accountLocalQuery.getAccounts({ text, excludeId }).then((res) => {
      const dataGroup: any[] = groupAccountDataByKey(res);
      setAccounts(dataGroup);
    });
  };

  const onInputChange = async (text: string) => {
    getListAccount({ text, excludeId });
  };

  const renderItem = ({ item }: { item: Partial<TAccount> & { title: string; accountTypeId: number } }) => {
    if (item.title) {
      // Rendering header
      return <RNText preset="subTitle" >{item.title}</RNText>;
    } else {
      // Render item
      return <Item account={item} onItemPress={onItemPress} isItemSelected={isItemSelected} />
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={{ marginBottom: 10 }}>
        <View style={[styles.inputGroup, { backgroundColor: colors.surface }]}>
          <TextInput
            placeholder="Tìm kiếm tài khoản"
            style={styles.inputSearch}
            onChangeText={onInputChange}
          />
        </View>
      </View>
      <FlatListComponent
        ref={scrollableRef}
        gap={5}
        data={accounts}
        renderItem={renderItem}
        ListEmptyComponent={<Empty title="Bạn chưa có tài khoản nào!" />}
        getItemType={(item) => {
          return item.title ? "sectionHeader" : "row";
        }}
      />
    </View>
  );
}

export default AccountList;
