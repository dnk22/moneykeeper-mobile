import React from 'react';
import { View, ImageBackground } from 'react-native';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import RNText from 'ui/components/Text';
import { useCustomTheme } from 'resources/theme';
import InputField from 'ui/components/InputField';
import PressableHaptic from 'ui/components/PressableHaptic';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import { Apple, Nexo, Messages2, Google } from 'iconsax-react-native';
import { ROUTES } from 'app/navigation/constants/routes';
import navigation from 'app/navigation/helpers/navigate';
import type { TLogin } from '../../types/auth.types';
import validation from './validation';
import { useAuth } from 'app/contracts/auth-context';
import styles from './styles';

function SignInScreen() {
  const { appLogin } = useAuth();
  const { colors } = useCustomTheme();

  const methods = useForm<TLogin>({
    resolver: yupResolver(validation),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: TLogin) => {
    await appLogin(data);
  };

  const onNavigateToForgotPassword = () => {
    navigation.navigate(ROUTES.FORGOT_PASSWORD);
  };

  const onNavigateToSignUp = () => {
    navigation.navigate(ROUTES.SIGN_UP);
  };

  const onGoogleLogin = () => {
    console.log('Login with Google');
  };

  const onAppleLogin = () => {
    console.log('Login with Apple');
  };

  const onPhoneLogin = () => {
    console.log('Login with Phone');
  };

  const Methods = [
    {
      name: 'google',
      icon: <Google style={styles.socialIcon} color={colors.primary} variant="Bulk" />,
      onPress: onGoogleLogin,
    },
    {
      name: 'apple',
      icon: <Apple style={styles.socialIcon} color={colors.primary} variant="Bulk" />,
      onPress: onAppleLogin,
    },
    {
      name: 'phone',
      icon: <Messages2 style={styles.socialIcon} color={colors.primary} variant="Bulk" />,
      onPress: onPhoneLogin,
    },
  ];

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
              Đăng nhập bằng tài khoản của bạn
            </RNText>
            <View style={{ flexDirection: 'row' }}>
              <RNText color="white" preset="textXSmall">
                Không có tài khoản?
              </RNText>
              <PressableHaptic onPress={onNavigateToSignUp}>
                <RNText color="white" preset="textXSmall" style={styles.signup}>
                  Đăng ký ngay
                </RNText>
              </PressableHaptic>
            </View>
          </View>
        </ImageBackground>
        <View style={[styles.bottomBlock, { backgroundColor: colors.surface }]}>
          <InputField
            name="email"
            label="Email"
            placeholder="Điền email"
            style={[styles.formInput, { backgroundColor: colors.background }]}
            autoComplete="email"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <InputField
            name="password"
            label="Mật khẩu"
            placeholder="Điền mật khẩu"
            style={[styles.formInput, { backgroundColor: colors.background }]}
            secureTextEntry
          />
          <View style={styles.forgotPassword}>
            <PressableHaptic onPress={onNavigateToForgotPassword}>
              <RNText color={colors.link} preset="textSmall">
                Quên mật khẩu?
              </RNText>
            </PressableHaptic>
          </View>
          <TouchableHighlightComponent
            onPress={() => methods.handleSubmit(onSubmit)()}
            underlayColor={colors.primaryVariant}
            style={[styles.formInput, styles.submit, { backgroundColor: colors.primary }]}
          >
            <RNText color="white" preset="textMedium" style={{ textAlign: 'center' }}>
              Đăng nhập
            </RNText>
          </TouchableHighlightComponent>
          <View style={styles.otherMethods}>
            <View style={[styles.divider, { backgroundColor: colors.divider }]}>
              <RNText
                style={[styles.otherMethodsText, { backgroundColor: colors.surface }]}
                color={colors.textSecondary}
                preset="textSmall"
              >
                hoặc đăng nhập bằng
              </RNText>
            </View>
            <View style={styles.socialButtonContainer}>
              {Methods.map((method) => (
                <TouchableHighlightComponent
                  key={method.name}
                  onPress={method.onPress}
                  style={[
                    styles.socialButton,
                    { backgroundColor: colors.background, borderColor: colors.divider },
                  ]}
                >
                  {method.icon}
                </TouchableHighlightComponent>
              ))}
            </View>
          </View>
        </View>
      </View>
    </FormProvider>
  );
}

export default SignInScreen;
