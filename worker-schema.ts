import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core'
export const families=sqliteTable('families',{
 owner:text('owner').primaryKey(), code:text('code').notNull().unique(),
 revision:integer('revision').notNull().default(0), payload:text('payload').notNull().default('{"tasks":[],"goods":[]}')
})
export const accounts=sqliteTable('accounts',{email:text('email').primaryKey(),owner:text('owner').notNull(),hash:text('hash').notNull()})
export const sessions=sqliteTable('sessions',{token:text('token').primaryKey(),owner:text('owner').notNull(),expires:integer('expires').notNull()})
export const members=sqliteTable('members',{token:text('token').primaryKey(),owner:text('owner').notNull(),name:text('name').notNull(),publicId:text('public_id').notNull().default(''),device:text('device').notNull().default(''),joined:integer('joined').notNull().default(0),avatar:integer('avatar').notNull().default(0),scope:text('scope').notNull().default('both'),editing:integer('editing').notNull().default(0),deleting:integer('deleting').notNull().default(0),finish:integer('finish').notNull().default(0)})
export const attempts=sqliteTable('attempts',{id:text('id').primaryKey(),count:integer('count').notNull()})
