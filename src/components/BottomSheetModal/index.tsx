import React, { forwardRef } from 'react';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import type { TrueSheetProps } from '@lodev09/react-native-true-sheet';
import { useCustomTheme } from 'resources/theme';
import { styles } from './styles';
import { StyleProp, View, type ViewStyle } from 'react-native';

type BottomSheetProps = {
  children: React.ReactElement;
  backgroundColor?: string;
  onDismiss?: () => void;
  modalContainerStyle?: StyleProp<ViewStyle>;
} & Partial<TrueSheetProps>;

const BottomSheetComponent = forwardRef<TrueSheet, BottomSheetProps>(
  ({ children, backgroundColor, onDismiss, modalContainerStyle, scrollableRef, style, ...rest }, ref) => {
    const { colors } = useCustomTheme();

    return (
      <TrueSheet
        ref={ref}
        cornerRadius={24}
        onDidDismiss={onDismiss}
        {...rest}
        backgroundColor={backgroundColor || colors.background}
        scrollableRef={scrollableRef}
        style={[scrollableRef && styles.scrollableSheet, style]}
      >
        <View style={[styles.modalContainer, modalContainerStyle]}>{children}</View>
      </TrueSheet>
    );
  },
);

export default BottomSheetComponent;

export type { BottomSheetProps, TrueSheet };
