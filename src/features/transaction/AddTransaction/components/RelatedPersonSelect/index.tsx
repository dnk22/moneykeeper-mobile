import React, { useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import Contact from 'modules/contact/screens/contact-list';
import InputSelection from 'ui/components/InputSelection';
import BottomSheet, { TrueSheet } from 'ui/components/BottomSheetModal';
import type FlatListComponent from 'ui/components/FlatList';

function RelatedPersonSelect({
  title,
  fieldName,
  required,
}: {
  title: string;
  fieldName: string;
  required?: boolean;
}) {
  const { setValue, control } = useFormContext<any>();
  const bottomSheetModalRef = useRef<TrueSheet>(null);
  const scrollableRef = useRef<React.ComponentRef<typeof FlatListComponent>>(null);

  const fieldValue = useWatch({
    control,
    name: fieldName,
  });

  const handleOnSelectContact = () => {
    bottomSheetModalRef.current?.present();
  };

  const onSelectContact = (name: string) => {
    setValue(fieldName, name);
    bottomSheetModalRef.current?.dismiss();
  };

  return (
    <>
      <InputSelection
        iconName="user"
        iconSize={26}
        required={required}
        fieldName={fieldName}
        displayValue={fieldValue}
        placeholder={title}
        onSelect={handleOnSelectContact}
        onDelete={() => setValue(fieldName, '')}
      />
      <BottomSheet ref={bottomSheetModalRef} scrollableRef={scrollableRef}>
        <Contact onItemPress={onSelectContact} readOnly scrollableRef={scrollableRef} />
      </BottomSheet>
    </>
  );
}
export default RelatedPersonSelect;
