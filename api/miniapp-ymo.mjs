import {handshake} from '../server/miniapp-ymo.mjs';
export default {fetch:request=>handshake(request)};
