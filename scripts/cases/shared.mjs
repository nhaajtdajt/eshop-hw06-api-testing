export const STUDENT_ID = '23120231';
export const SUT_COMMIT = '85af3ba875c88283615e22cb108f13e2fccaf0e9';

export function request(method, path, settings = {}) {
  return { method, path, ...settings };
}

export function check(label, expression) {
  return { label, expression };
}

export function status(code) {
  return check(`HTTP ${code}`, `status === ${code}`);
}

export const jsonContent = check('JSON Content-Type', 'contentType.includes("application/json")');
export const array = check('JSON array', 'Array.isArray(json)');
export const object = check('JSON object', 'isObject(json)');
export const clientError = check('HTTP client error (4xx)', 'status >= 400 && status < 500');
export const noCredentials = check('No response credential fields',
  'isObject(json) && !hasKeys(json, ["password", "reset_token", "resetToken", "token"])');
export const successMessage = check('Nonempty message string',
  'isObject(json) && typeof json.message === "string" && json.message.length > 0');
export const productShape = `isObject(value) && exactKeys(value, ["id", "name", "price", "description", "imageUrl", "category_id"])
  && Number.isInteger(value.id) && value.id > 0 && typeof value.name === "string"
  && typeof value.price === "number" && Number.isFinite(value.price) && value.price > 0
  && typeof value.description === "string" && typeof value.imageUrl === "string"
  && Number.isInteger(value.category_id)`;

export function makeCase(group, index, title, dimension, reference, steps, review = {}) {
  const reason = review.reason ?? 'The proposed oracle uses the documented behavior or the declared fixture, with request setup and checks specified.';
  return {
    id: `${group}-${String(index).padStart(2, '0')}`, group, title, dimension, reference, steps,
    baseline: review.baseline === true,
    defect: review.defect ?? '',
    review: {
      original: review.original ?? title,
      verdict: review.verdict ?? 'VALID',
      reason,
      change: review.change ?? '',
    },
  };
}

export const scope = {
  A: { title: 'Pool A | Product list and detail', fr: 'FR-05, FR-06', routes: 'GET /api/products, GET /api/products/:id' },
  B: { title: 'Pool B | Shopping cart', fr: 'FR-07', routes: 'GET /api/cart, POST /api/cart' },
  C: { title: 'Pool C | Admin users', fr: 'FR-19', routes: 'GET /api/admin/users, DELETE /api/admin/users/:id' },
};
