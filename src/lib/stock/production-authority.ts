import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
const productionAuthority = new AsyncLocalStorage<boolean>();
export function withProductionAuthority<T>(work: () => Promise<T>) {
  return productionAuthority.run(true, work);
}
export function hasProductionAuthority() {
  return productionAuthority.getStore() === true;
}
