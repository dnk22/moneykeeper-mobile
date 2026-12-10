export function convertDataToFb(data: object) {
  return {
    ...data,
    _status: undefined,
    _changed: undefined,
  };
}
