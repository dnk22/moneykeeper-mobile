import Contacts from 'react-native-contacts';
import { loadDeviceContacts } from './contact.repository';

jest.mock('react-native-contacts', () => ({
  __esModule: true,
  default: {
    checkPermission: jest.fn(),
    requestPermission: jest.fn(),
    getAllWithoutPhotos: jest.fn(),
    getContactsMatchingString: jest.fn(),
  },
}));

const checkPermission = jest.mocked(Contacts.checkPermission);
const requestPermission = jest.mocked(Contacts.requestPermission);
const getAll = jest.mocked(Contacts.getAllWithoutPhotos);
const search = jest.mocked(Contacts.getContactsMatchingString);
const fixture = [{ recordID: 'contact-1', familyName: 'Test', givenName: 'Contact' }];

beforeEach(() => jest.resetAllMocks());

it('preserves name formatting when reading the complete device list', async () => {
  checkPermission.mockResolvedValueOnce('authorized');
  getAll.mockResolvedValueOnce(fixture as Awaited<ReturnType<typeof Contacts.getAllWithoutPhotos>>);

  const rows = await new Promise((resolve) => loadDeviceContacts('', resolve, jest.fn()));

  expect(rows).toEqual([{ id: 'contact-1', contactName: 'Test Contact' }]);
  expect(search).not.toHaveBeenCalled();
});

it('preserves the existing search formatting and passes the search text unchanged', async () => {
  checkPermission.mockResolvedValueOnce('authorized');
  search.mockResolvedValueOnce(fixture as Awaited<ReturnType<typeof Contacts.getContactsMatchingString>>);

  const rows = await new Promise((resolve) => loadDeviceContacts('Test', resolve, jest.fn()));

  expect(search).toHaveBeenCalledWith('Test');
  expect(rows).toEqual([{ id: 'contact-1', contactName: 'TestContact' }]);
  expect(getAll).not.toHaveBeenCalled();
});

it('delegates denied permissions to the caller without querying device contacts', async () => {
  checkPermission.mockResolvedValueOnce('denied');
  const onLoaded = jest.fn();

  await new Promise<void>((resolve) => loadDeviceContacts('', onLoaded, resolve));

  expect(onLoaded).not.toHaveBeenCalled();
  expect(getAll).not.toHaveBeenCalled();
  expect(search).not.toHaveBeenCalled();
  expect(requestPermission).not.toHaveBeenCalled();
});
