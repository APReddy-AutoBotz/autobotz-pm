// Simple toast utility for showing notifications
export class Toast {
  private static container: HTMLElement | null = null;

  private static getContainer(): HTMLElement {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none';
      this.container.setAttribute('data-testid', 'toast-container');
      document.body.appendChild(this.container);
    }
    return this.container;
  }

  private static show(message: string, type: 'success' | 'error' | 'info' | 'warn', duration = 5000) {
    const container = this.getContainer();
    
    const toast = document.createElement('div');
    toast.className = `
      relative flex items-center gap-3 p-4 rounded-lg border shadow-lg
      bg-white backdrop-blur-sm transition-all duration-300 max-w-md w-full
      pointer-events-auto animate-slide-in-right
      ${type === 'success' ? 'border-green-200 bg-green-50' : ''}
      ${type === 'error' ? 'border-red-200 bg-red-50' : ''}
      ${type === 'info' ? 'border-blue-200 bg-blue-50' : ''}
      ${type === 'warn' ? 'border-yellow-200 bg-yellow-50' : ''}
    `.trim();
    
    toast.setAttribute('data-testid', `toast-${type}`);
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    
    const icon = type === 'success' ? '✅' : 
                 type === 'error' ? '❌' : 
                 type === 'warn' ? '⚠️' : 'ℹ️';
    
    toast.innerHTML = `
      <span class="text-lg">${icon}</span>
      <div class="flex-1 text-sm font-medium text-gray-800">${message}</div>
      <button class="text-gray-400 hover:text-gray-600 p-1" onclick="this.parentElement.remove()">
        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"></path>
        </svg>
      </button>
    `;
    
    container.appendChild(toast);
    
    // Auto-remove after duration
    setTimeout(() => {
      if (toast.parentElement) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => {
          if (toast.parentElement) {
            toast.remove();
          }
        }, 300);
      }
    }, duration);
  }

  static success(message: string, duration?: number) {
    this.show(message, 'success', duration);
  }

  static error(message: string, duration?: number) {
    this.show(message, 'error', duration);
  }

  static info(message: string, duration?: number) {
    this.show(message, 'info', duration);
  }

  static warn(message: string, duration?: number) {
    this.show(message, 'warn', duration);
  }
}

// Add CSS for animations
const style = document.createElement('style');
style.textContent = `
  @keyframes slide-in-right {
    from {
      opacity: 0;
      transform: translateX(100%);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }
  
  .animate-slide-in-right {
    animation: slide-in-right 0.3s ease-out;
  }
`;
document.head.appendChild(style);