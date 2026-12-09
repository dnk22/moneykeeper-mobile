// src/services/user/Categories.ts
import { FB_PATH } from 'core/firebase/config';
import { FirebaseResponse } from 'core/firebase/types';
import { databaseService } from 'services/firebase/services/database';
import { convertDataToFb } from 'core/firebase/payload';
import { TTransactionsCategory } from '../../types/category.types';
import { CategoriesDataDefault } from '../../data/transaction-category.default';

export class Categories {
  private static instance: Categories;

  private constructor() {}

  public static getInstance(): Categories {
    if (!Categories.instance) {
      Categories.instance = new Categories();
    }
    return Categories.instance;
  }

  public async addNewCategory({
    category,
  }: {
    category: Partial<TTransactionsCategory>;
  }): Promise<FirebaseResponse<void>> {
    const updatedCategory = convertDataToFb(category);
    return await databaseService.set(`${FB_PATH.CATEGORIES}/${category.id}`, updatedCategory);
  }

  public async updateCategory({
    category,
  }: {
    category: Partial<TTransactionsCategory>;
  }): Promise<FirebaseResponse<void>> {
    const updatedCategory = convertDataToFb(category);
    return await databaseService.update(`${FB_PATH.CATEGORIES}/${category.id}`, updatedCategory);
  }

  public async deleteCategoryById(categoryId: string): Promise<FirebaseResponse<void>> {
    return await databaseService.remove(`${FB_PATH.CATEGORIES}/${categoryId}`);
  }

  public async setInitCategories(): Promise<FirebaseResponse<void>> {
    return await databaseService.set(FB_PATH.CATEGORIES, CategoriesDataDefault);
  }
}

export const categoriesFb = Categories.getInstance();
