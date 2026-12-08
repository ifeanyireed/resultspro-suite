import { Configuration, PublicClientApplication } from "@azure/msal-browser";

export const msalConfig: Configuration = {
  auth: {
    clientId: process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID || "",
    authority: "https://login.microsoftonline.com/common",
    redirectUri: typeof window !== 'undefined' ? window.location.origin : '',
  },
  cache: {
    cacheLocation: "sessionStorage",
    storeAuthStateInCookie: false,
  },
};

function createMsalInstance(): PublicClientApplication | null {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return null;
  }
  try {
    return new PublicClientApplication(msalConfig);
  } catch (err) {
    console.warn("MSAL disabled: Web Crypto API is unavailable in this context.", err);
    return null;
  }
}

export const msalInstance = createMsalInstance();

export const loginRequest = {
  scopes: ["User.Read"],
};
