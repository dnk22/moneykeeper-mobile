export function convertDataToFb(data: any) {
  return {
    ...data,
    _status: undefined,
    _changed: undefined,
  };
}
