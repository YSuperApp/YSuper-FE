import { makeBff } from '../server/identity-bff.mjs';
const bff = makeBff();
export default { fetch: request => bff.auth(request) };
