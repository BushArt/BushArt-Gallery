import { setupServer } from "msw/node";
import { handlers } from "./handlers";

/** Shared MSW node server used by the jsdom component/hook project. */
export const server = setupServer(...handlers);