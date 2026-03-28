export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

export function formatPrice(value) {
  return value.toFixed(4);
}
