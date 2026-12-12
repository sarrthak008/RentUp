import * as Contacts from 'expo-contacts';
import { Contact, ContactField } from 'expo-contacts';

export type ImportedContact = {
  name: string;
  phone: string | null;
  company: string | null;
};

export async function pickContactForCustomer(): Promise<ImportedContact | null> {
  const status = await Contacts.requestPermissionsAsync();
  if (!status.granted) {
    throw new Error('Contacts permission is required to import a customer.');
  }
  const picked = await Contact.presentPicker();
  if (!picked) return null;
  const details = await picked.getDetails([
    ContactField.FULL_NAME,
    ContactField.GIVEN_NAME,
    ContactField.FAMILY_NAME,
    ContactField.PHONES,
    ContactField.COMPANY,
  ]);
  const name =
    details.fullName?.trim() ||
    [details.givenName, details.familyName].filter(Boolean).join(' ').trim();
  const phone = details.phones?.find((entry) => entry.number)?.number ?? null;
  return {
    name: name || 'New customer',
    phone: phone ? phone.replace(/\s+/g, '') : null,
    company: details.company?.trim() || null,
  };
}
