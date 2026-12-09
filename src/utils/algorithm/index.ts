export function getTotalAmount(data: any[]) {
  if (!data || !data.length) {
    return 0;
  }
  return data.reduce((total, current) => (total += current.value), 0);
}

