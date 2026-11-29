const storage = new Map<string, string>();
export default {
  async getItem(key: string) {return storage.get(key) ?? null;},
  async setItem(key: string, value: string) {storage.set(key, value);},
};
