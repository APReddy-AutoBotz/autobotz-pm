// Host validation whitelist for Documents Studio
const LOCAL_WHITELIST = [
  /^localhost$/,
  /^127\.0\.0\.1$/,
  /^192\.168\.\d+\.\d+$/,
  /^10\.\d+\.\d+\.\d+$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/
];

export function isHostAllowed(hostname: string): boolean {
  return LOCAL_WHITELIST.some(rx => rx.test(hostname)) || 
         hostname.endsWith('.autobotz.local') ||
         hostname.endsWith('.localhost');
}

export function validateHost(): boolean {
  const host = window.location.hostname;
  
  if (!isHostAllowed(host)) {
    console.warn('Docs host not in whitelist:', host);
    return false;
  }
  
  return true;
}