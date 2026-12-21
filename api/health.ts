import { handleHealth, wrapVercelHandler } from './_lib/agriHandlers.js';

export default wrapVercelHandler(handleHealth);
