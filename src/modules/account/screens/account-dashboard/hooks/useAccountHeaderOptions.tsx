import { useNavigation } from '@react-navigation/native';
import { useLayoutEffect } from 'react';
import AccountToolbar from '../components/AccountToolbar';
import HeaderIconButton from 'ui/navigation/HeaderIconButton';
import { Add } from 'iconsax-react-native';
import { ROUTES } from 'app/navigation/constants/routes';

export default function useAccountHeaderOptions({
  colors,
  pageIndex,
}: {
  colors: any;
  pageIndex: number;
}) {
  const navigation = useNavigation();

  const handleAddAccount = () => {
    navigation.navigate({
      name: ROUTES.ADD_ACCOUNT as any,
      params: {
        accountTypeId: Math.max(pageIndex - 1, 0), // Ensure that the accountTypeId is not negative
      },
    });
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => <AccountToolbar pageIndex={pageIndex} />,
    });
  }, [pageIndex]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderIconButton icon={<Add size={28} color={colors.text} />} onPress={handleAddAccount} />
      ),
    });
  }, [colors.text, pageIndex]);
}
