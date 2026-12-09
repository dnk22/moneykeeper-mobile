import Contacts from 'react-native-contacts';
import type { TContact } from '../../types/contact.types';

export function loadDeviceContacts(
  text: string,
  onLoaded: (contacts: TContact[]) => void,
  onDenied: () => void,
): void {
  Contacts.checkPermission().then((res) => {
    switch (res) {
      case 'denied':
        onDenied();
        break;
      case 'authorized':
        if (!text) {
          Contacts.getAllWithoutPhotos().then((contacts) => {
            const contactConvert = contacts.map((item) => ({
              id: item.recordID,
              contactName: `${item.familyName} ${item.givenName}`,
            }));
            onLoaded(contactConvert);
          });
          break;
        }
        Contacts.getContactsMatchingString(text).then((contacts) => {
          const contactConvert = contacts.map((item) => ({
            id: item.recordID,
            contactName: item.familyName + item.givenName,
          }));
          onLoaded(contactConvert);
        });
        break;
      default:
        Contacts.requestPermission();
        break;
    }
  });
}
