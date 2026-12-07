import type { NextAuthOptions } from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";

async function refreshAccessToken(token: Record<string, unknown>) {
  const tenantId =
    process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID;

  const clientId =
    process.env.AUTH_MICROSOFT_ENTRA_ID_ID;

  const clientSecret =
    process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET;

  const refreshToken = token.refreshToken;

  if (
    !tenantId ||
    !clientId ||
    !clientSecret ||
    typeof refreshToken !== "string"
  ) {
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }

  const response = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: {
        "Content-Type":
          "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        scope:
          "openid profile email offline_access User.Read Sites.Read.All",
      }).toString(),
    },
  );

  const refreshedTokens = await response.json();

  if (!response.ok) {
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }

  return {
    ...token,
    accessToken: refreshedTokens.access_token,
    accessTokenExpires:
      Date.now() +
      Number(refreshedTokens.expires_in ?? 3600) * 1000,
    refreshToken:
      refreshedTokens.refresh_token ?? refreshToken,
    error: undefined,
  };
}

export const authOptions: NextAuthOptions = {
  providers: [
    AzureADProvider({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!,
      clientSecret:
        process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!,
      tenantId:
        process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID!,
      authorization: {
        params: {
          scope:
            "openid profile email offline_access User.Read Sites.Read.All",
        },
      },
    }),
  ],

  callbacks: {
    async jwt({ token, account }) {
      if (account?.access_token) {
        return {
          ...token,
          accessToken: account.access_token,
          accessTokenExpires:
            (account.expires_at ?? 0) * 1000,
          refreshToken:
            account.refresh_token ?? token.refreshToken,
          error: undefined,
        };
      }

      const accessTokenExpires = Number(
        token.accessTokenExpires ?? 0,
      );

      if (
        accessTokenExpires &&
        Date.now() < accessTokenExpires - 60_000
      ) {
        return token;
      }

      return refreshAccessToken(token);
    },

    async session({ session, token }) {
      return {
        ...session,
        accessToken: token.accessToken,
        error: token.error,
      };
    },
  },
};