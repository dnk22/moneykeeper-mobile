import { requireCurrentUid } from 'core/firebase/auth/auth.client';
// src/services/user/Categories.ts
import { FB_PATH } from 'core/firebase/database/database.paths';
import { FirebaseResponse } from 'core/firebase';
import {
  setUserData,
  updateUserData,
  removeUserData,
} from 'core/firebase/database/database.client';
import { convertDataToFb } from 'core/firebase/shared/firebase.payload';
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
    await setUserData(requireCurrentUid(), `${FB_PATH.CATEGORIES}/${category.id}`, updatedCategory);
    return { data: undefined, error: null };
  }

  public async updateCategory({
    category,
  }: {
    category: Partial<TTransactionsCategory>;
  }): Promise<FirebaseResponse<object>> {
    const updatedCategory = convertDataToFb(category);
    await updateUserData(
      requireCurrentUid(),
      `${FB_PATH.CATEGORIES}/${category.id}`,
      updatedCategory,
    );
    return { data: updatedCategory, error: null };
  }

  public async deleteCategoryById(categoryId: string): Promise<FirebaseResponse<void>> {
    await removeUserData(requireCurrentUid(), `${FB_PATH.CATEGORIES}/${categoryId}`);
    return { data: undefined, error: null };
  }

  public async setInitCategories(): Promise<FirebaseResponse<void>> {
    await setUserData(requireCurrentUid(), FB_PATH.CATEGORIES, CategoriesDataDefault);
    return { data: undefined, error: null };
  }
}

export const categoriesFb = Categories.getInstance();
