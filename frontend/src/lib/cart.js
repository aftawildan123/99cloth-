const CART_KEY = 'cart_v1';
const CART_VERSION = 1;
const MAX_CART_ITEMS = 20;

function notifyCartChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('cart:updated'));
  }
}

function isValidCartItem(item) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    typeof item.productCode === 'string' &&
    item.productCode.trim() !== '' &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1
  );
}

export function readCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== CART_VERSION || !Array.isArray(parsed.items)) {
      return [];
    }
    return parsed.items.filter(isValidCartItem).slice(0, MAX_CART_ITEMS);
  } catch {
    return [];
  }
}

export function writeCart(items) {
  const safeItems = Array.isArray(items) ? items.filter(isValidCartItem).slice(0, MAX_CART_ITEMS) : [];
  try {
    localStorage.setItem(
      CART_KEY,
      JSON.stringify({
        version: CART_VERSION,
        items: safeItems,
      })
    );
    notifyCartChanged();
    return { ok: true, items: safeItems };
  } catch {
    return { ok: false, items: safeItems, error: 'Gagal menyimpan keranjang di browser.' };
  }
}

export function addToCart(newItem) {
  const current = readCart();
  if (current.length >= MAX_CART_ITEMS) {
    return {
      ok: false,
      items: current,
      error: `Keranjang maksimal berisi ${MAX_CART_ITEMS} item.`,
    };
  }
  const item = {
    ...newItem,
    id:
      newItem.id ||
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
  };
  return writeCart([...current, item]);
}

export function updateCartItem(itemId, updatedFields) {
  const current = readCart();
  const next = current.map((item) => (item.id === itemId ? { ...item, ...updatedFields, id: itemId } : item));
  return writeCart(next);
}

export function removeCartItem(itemId) {
  const current = readCart();
  return writeCart(current.filter((item) => item.id !== itemId));
}

export function clearCart() {
  return writeCart([]);
}

export function getCartCount() {
  return readCart().length;
}
