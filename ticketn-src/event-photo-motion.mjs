export const wrapPhoto = (index, length) => length ? ((index % length) + length) % length : 0;

export function photoFall(progress) {
  const travel = Math.min(1, Math.max(0, progress));
  if (travel <= .84) return -90 * (travel / .84) ** 3;
  const settling = (travel - .84) / .16;
  return -90 + 3 * Math.sin(Math.PI * settling) * (1 - settling);
}
