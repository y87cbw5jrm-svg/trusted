import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core';
export const workspaces=sqliteTable('workspaces',{owner:text('owner').primaryKey(),data:text('data').notNull(),revision:integer('revision').notNull().default(0)});
export const circleInvitations=sqliteTable('circle_invitations',{id:text('id').primaryKey(),owner:text('owner').notNull()});
export const circleSessions=sqliteTable('circle_sessions',{tokenHash:text('token_hash').primaryKey(),owner:text('owner').notNull(),inviteId:text('invite_id').notNull(),expires:integer('expires').notNull(),authUserId:text('auth_user_id'),preview:integer('preview',{mode:'boolean'}).notNull().default(false)});
export const waitlist=sqliteTable('waitlist',{email:text('email').primaryKey(),consentAt:integer('consent_at').notNull(),source:text('source').notNull(),status:text('status').notNull().default('new')});

export const circleEnrollments=sqliteTable('circle_enrollments',{tokenHash:text('token_hash').primaryKey(),inviteId:text('invite_id').notNull().unique(),owner:text('owner').notNull(),expires:integer('expires').notNull()});
export const circleMemberships=sqliteTable('circle_memberships',{inviteId:text('invite_id').primaryKey(),owner:text('owner').notNull(),authUserId:text('auth_user_id').notNull(),createdAt:integer('created_at').notNull()});
/** Counts for lib/sign-in-limits.ts. The key is a hash; a row lasts an hour at most. */
export const signInAttempts=sqliteTable('sign_in_attempts',{key:text('key').primaryKey(),count:integer('count').notNull(),expires:integer('expires').notNull()},t=>[index('sign_in_attempts_expires').on(t.expires)]);
