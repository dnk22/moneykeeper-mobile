import { Initializer } from './initializer';
import type { InitializerDataSource } from './initialization.types';

export default class AppInitService {
  static initializeApp(dataSource: InitializerDataSource, assertActive: () => void) {
    return new Initializer({ dataSource, assertActive }).initialize();
  }
}
