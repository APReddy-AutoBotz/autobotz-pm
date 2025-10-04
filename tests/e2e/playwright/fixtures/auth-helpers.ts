import { Page, expect } from '@playwright/test';
import { TestUser } from './test-data';

export class AuthHelpers {
  constructor(private page: Page) {}

  async login(user: TestUser, password = 'testpassword123') {
    await this.page.goto('/auth/login');
    
    // Fill login form
    await this.page.getByLabel(/email/i).fill(user.email);
    await this.page.getByLabel(/password/i).fill(password);
    
    // Submit form
    await this.page.getByRole('button', { name: /sign in|login/i }).click();
    
    // Wait for successful login (redirect to dashboard or app)
    await expect(this.page).toHaveURL(/\/(app|dashboard)/);
  }

  async logout() {
    // Look for logout button or user menu
    const userMenu = this.page.getByRole('button', { name: /user menu|profile/i });
    if (await userMenu.isVisible()) {
      await userMenu.click();
      await this.page.getByRole('menuitem', { name: /logout|sign out/i }).click();
    } else {
      // Fallback: look for direct logout button
      await this.page.getByRole('button', { name: /logout|sign out/i }).click();
    }
    
    // Wait for redirect to login page
    await expect(this.page).toHaveURL(/\/auth\/login/);
  }

  async ensureLoggedOut() {
    // Clear any existing session
    await this.page.context().clearCookies();
    await this.page.goto('/auth/login');
  }
}