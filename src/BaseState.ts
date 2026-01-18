type StateChangeCallback = (path: string[], value: any, oldValue: any) => void;

export class BaseState {
  private state: any;
  private callbacks: Set<StateChangeCallback> = new Set();
  private proxyCache: WeakMap<object, any> = new WeakMap();

  constructor(initialState: any = {}) {
    this.state = this.createProxy(initialState);
  }

  private createProxy(target: any, path: string[] = []): any {
    if (typeof target !== 'object' || target === null) {
      return target;
    }

    // Check if we already have a proxy for this object
    if (this.proxyCache.has(target)) {
      return this.proxyCache.get(target);
    }

    const proxy = new Proxy(target, {
      get: (obj: any, prop: string | symbol) => {
        const value = obj[prop];
        // If the value is an object, ensure it's proxied
        if (typeof value === 'object' && value !== null) {
          const newPath = [...path, prop.toString()];
          return this.createProxy(value, newPath);
        }
        return value;
      },
      set: (obj: any, prop: string | symbol, value: any) => {
        const oldValue = obj[prop];
        const newPath = [...path, prop.toString()];
        
        // If the new value is an object, create a proxy for it
        const newValue = typeof value === 'object' && value !== null
          ? this.createProxy(value, newPath)
          : value;

        obj[prop] = newValue;
        
        // Notify all callbacks about the change
        this.callbacks.forEach(callback => {
          callback(newPath, newValue, oldValue);
        });

        return true;
      },
      deleteProperty: (obj: any, prop: string | symbol) => {
        const oldValue = obj[prop];
        const newPath = [...path, prop.toString()];
        
        delete obj[prop];
        
        // Notify all callbacks about the deletion
        this.callbacks.forEach(callback => {
          callback(newPath, undefined, oldValue);
        });

        return true;
      }
    });

    // Cache the proxy
    this.proxyCache.set(target, proxy);
    return proxy;
  }

  public subscribe(callback: StateChangeCallback): () => void {
    this.callbacks.add(callback);
    
    // Return unsubscribe function
    return () => {
      this.callbacks.delete(callback);
    };
  }

  public getState(): any {
    return this.state;
  }

  public setState(newState: any): void {
    // Clear the proxy cache when setting new state
    this.proxyCache = new WeakMap();
    // Create a new proxy for the entire state
    this.state = this.createProxy(newState);
  }
} 