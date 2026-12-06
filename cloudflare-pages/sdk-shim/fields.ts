function makeEmptyFieldProxy(): any {
  const target = {};
  const proxy: any = new Proxy(target, {
    get(_t, prop) {
      if (typeof prop === "symbol" || prop === "then" || prop === "toJSON") {
        return undefined;
      }
      return proxy;
    },
    ownKeys() {
      return [];
    },
    getOwnPropertyDescriptor() {
      return undefined;
    },
  });
  return proxy;
}

export function actionFields<T = unknown>(): any {
  return makeEmptyFieldProxy();
}
