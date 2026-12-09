create table "shopper_users" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null, "phoneNumber" text unique, "phoneNumberVerified" integer);

create table "shopper_sessions" ("id" text not null primary key, "expiresAt" date not null, "token" text not null unique, "createdAt" date not null, "updatedAt" date not null, "ipAddress" text, "userAgent" text, "userId" text not null references "shopper_users" ("id") on delete cascade);

create table "shopper_auth_accounts" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "shopper_users" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date not null, "updatedAt" date not null);

create table "shopper_verifications" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" date not null, "createdAt" date not null, "updatedAt" date not null);

create table "shopper_passkeys" ("id" text not null primary key, "name" text, "publicKey" text not null, "userId" text not null references "shopper_users" ("id") on delete cascade, "credentialID" text not null, "counter" integer not null, "deviceType" text not null, "backedUp" integer not null, "transports" text, "createdAt" date, "aaguid" text);

create index "shopper_sessions_userId_idx" on "shopper_sessions" ("userId");

create index "shopper_auth_accounts_userId_idx" on "shopper_auth_accounts" ("userId");

create index "shopper_verifications_identifier_idx" on "shopper_verifications" ("identifier");

create index "shopper_passkeys_userId_idx" on "shopper_passkeys" ("userId");

create index "shopper_passkeys_credentialID_idx" on "shopper_passkeys" ("credentialID");