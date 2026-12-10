import React, { useState } from 'react';
import { View, ImageBackground } from 'react-native';
import { FormProvider, useForm } from 'react-hook-form';
import RNText from 'ui/components/Text';
import CheckboxComponent from 'ui/components/Checkbox';
import InputField from 'ui/components/InputField';
import PressableHaptic from 'ui/components/PressableHaptic';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import { useCustomTheme } from 'resources/theme';
import { Nexo } from 'iconsax-react-native';
import { useNavigation } from '@react-navigation/native';
import type { AuthStackNavigationProps } from 'app/navigation/types/auth';
import type { TRegister } from '../../types/auth.types';
import { useAuth } from 'app/contracts/auth-context';
import { ROUTES } from 'app/navigation/constants/routes';
import styles from './styles';

function SignUpScreen() {
  const navigation = useNavigation<AuthStackNavigationProps>();
  const { colors } = useCustomTheme();
  const [isAcceptTerm, setAcceptTerm] = useState(true);
  const { appSignup } = useAuth();

  const methods = useForm({
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: TRegister) => {
    await appSignup(data);
  };

  return (
    <FormProvider {...methods}>
      <View style={styles.container}>
        <ImageBackground
          source={require('assets/images/auth/background.png')}
          style={[styles.topBlock, { backgroundColor: colors.primary }]}
        >
          <View style={styles.logoContainer}>
            <Nexo style={styles.logo} color="white" variant="Bulk" />
            <RNText color="white" preset="textSmall" style={styles.appName}>
              Quản lý chi tiêu
            </RNText>
          </View>
          <View style={styles.actionContainer}>
            <RNText color="white" fontSize={24} numberOfLines={2} style={styles.title}>
              Đăng ký tài khoản
            </RNText>
            <View style={{ flexDirection: 'row' }}>
              <RNText color="white" preset="textXSmall">
                Đã có tài khoản?
              </RNText>
              <PressableHaptic onPress={() => navigation.navigate(ROUTES.SIGN_IN)}>
                <RNText color="white" preset="textXSmall" style={styles.signup}>
                  Đăng nhập ngay
                </RNText>
              </PressableHaptic>
            </View>
          </View>
        </ImageBackground>
        <View style={[styles.bottomBlock, { backgroundColor: colors.surface }]}>
          <InputField
            name="displayName"
            label="Họ tên"
            placeholder="Điền họ tên"
            style={[styles.formInput, { backgroundColor: colors.background }]}
            autoComplete="name"
            autoCapitalize="words"
            autoCorrect={false}
            textContentType="name"
            autoFocus
            returnKeyType="next"
          />
          <InputField
            name="email"
            label="Email"
            placeholder="Điền email"
            style={[styles.formInput, { backgroundColor: colors.background }]}
            autoComplete="email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            returnKeyType="next"
          />
          <InputField
            name="password"
            label="Mật khẩu"
            placeholder="Điền mật khẩu"
            style={[styles.formInput, { backgroundColor: colors.background }]}
            secureTextEntry
            autoComplete="password"
            textContentType="newPassword"
            returnKeyType="done"
            autoCorrect={false}
            autoCapitalize="none"
          />
          <View style={styles.termAndConditions}>
            <CheckboxComponent
              type="checkbox"
              check={isAcceptTerm}
              onPress={() => setAcceptTerm(!isAcceptTerm)}
            />
            <RNText preset="subTitle" numberOfLines={2} style={{ width: '80%' }}>
              Bằng cách đăng ký, bạn đồng ý với{' '}
              <RNText
                fontSize={12}
                color={colors.primary}
                style={{ textDecorationLine: 'underline' }}
              >
                điều khoản dịch vụ
              </RNText>{' '}
              của chúng tôi.
            </RNText>
          </View>
          <TouchableHighlightComponent
            onPress={() => methods.handleSubmit(onSubmit)()}
            underlayColor={colors.primaryVariant}
            disabled={!isAcceptTerm}
            style={[
              styles.formInput,
              styles.submit,
              { backgroundColor: isAcceptTerm ? colors.primary : colors.primaryVariant },
            ]}
          >
            <RNText color="white" preset="textMedium" style={{ textAlign: 'center' }}>
              Đăng ký
            </RNText>
          </TouchableHighlightComponent>
        </View>
      </View>
    </FormProvider>
  );
}

export default SignUpScreen;
