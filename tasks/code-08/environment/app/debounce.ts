export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  wait: number,
  _options: { leading?: boolean; trailing?: boolean } = {},
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}
