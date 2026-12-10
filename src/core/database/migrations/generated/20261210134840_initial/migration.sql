CREATE TABLE `account` (
	`id` text PRIMARY KEY,
	`_changed` text DEFAULT '' NOT NULL,
	`_status` text DEFAULT 'created' NOT NULL,
	`remoteId` text,
	`accountName` text DEFAULT '' NOT NULL,
	`accountLogo` text DEFAULT '' NOT NULL,
	`initialAmount` blob DEFAULT 0 NOT NULL,
	`accountTypeId` blob DEFAULT 0 NOT NULL,
	`bankId` text,
	`currency` text,
	`descriptions` text,
	`isActive` integer DEFAULT false NOT NULL,
	`excludeReport` integer,
	`sortOrder` blob,
	`termType` blob,
	`termMonth` blob,
	`interestRate` blob,
	`interestPaymentType` blob,
	`dueType` blob,
	`startDate` blob,
	`endDate` blob,
	`interestPaymentToAccount` text,
	`savingFromAccountId` text,
	`numberDayOfYear` blob,
	`isCCReminder` integer DEFAULT false NOT NULL,
	`creditCardReminderList` text DEFAULT '' NOT NULL,
	`creditCardStatementDay` blob DEFAULT 0 NOT NULL,
	`creditCardDayAfterStatement` blob DEFAULT 0 NOT NULL,
	`created_at` blob DEFAULT 0 NOT NULL,
	`updated_at` blob DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `balance` (
	`id` text PRIMARY KEY,
	`_changed` text DEFAULT '' NOT NULL,
	`_status` text DEFAULT 'created' NOT NULL,
	`remoteId` text,
	`_id` blob DEFAULT 0 NOT NULL,
	`transactionId` text,
	`accountId` text,
	`openAmount` blob DEFAULT 0 NOT NULL,
	`movementAmount` blob DEFAULT 0 NOT NULL,
	`closingAmount` blob DEFAULT 0 NOT NULL,
	`dateRecord` blob
);
--> statement-breakpoint
CREATE TABLE `bank` (
	`id` text PRIMARY KEY,
	`_changed` text DEFAULT '' NOT NULL,
	`_status` text DEFAULT 'created' NOT NULL,
	`remoteId` text,
	`bankCode` text DEFAULT '' NOT NULL,
	`bankName` text DEFAULT '' NOT NULL,
	`shortName` text DEFAULT '' NOT NULL,
	`icon` text DEFAULT '' NOT NULL,
	`isSystem` integer DEFAULT false NOT NULL,
	`type` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transaction_category` (
	`id` text PRIMARY KEY,
	`_changed` text DEFAULT '' NOT NULL,
	`_status` text DEFAULT 'created' NOT NULL,
	`remoteId` text,
	`categoryName` text DEFAULT '' NOT NULL,
	`categoryType` blob DEFAULT 0 NOT NULL,
	`dictionaryKey` blob DEFAULT 0 NOT NULL,
	`parentId` text,
	`description` text,
	`icon` text,
	`isSystem` integer,
	`useCount` blob,
	`sortOrder` blob,
	`lastUseAt` blob
);
--> statement-breakpoint
CREATE TABLE `contact` (
	`id` text PRIMARY KEY,
	`_changed` text DEFAULT '' NOT NULL,
	`_status` text DEFAULT 'created' NOT NULL,
	`contactName` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_queue` (
	`id` text PRIMARY KEY,
	`_changed` text DEFAULT '' NOT NULL,
	`_status` text DEFAULT 'created' NOT NULL,
	`recordId` text DEFAULT '' NOT NULL,
	`tableName` text DEFAULT '' NOT NULL,
	`payload` text DEFAULT '' NOT NULL,
	`action` blob DEFAULT 0 NOT NULL,
	`created_at` blob DEFAULT 0 NOT NULL,
	`updated_at` blob DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `finance_transaction` (
	`id` text PRIMARY KEY,
	`_changed` text DEFAULT '' NOT NULL,
	`_status` text DEFAULT 'created' NOT NULL,
	`remoteId` text,
	`amount` blob DEFAULT 0 NOT NULL,
	`toAmount` blob DEFAULT 0 NOT NULL,
	`transactionType` blob DEFAULT 0 NOT NULL,
	`categoryId` text DEFAULT '' NOT NULL,
	`descriptions` text,
	`recordAt` blob DEFAULT 0 NOT NULL,
	`accountId` text,
	`location` text,
	`eventName` text,
	`fee` blob,
	`feeType` text,
	`excludeReport` integer,
	`attachment` text,
	`giver` text,
	`payee` text,
	`closingAmount` blob DEFAULT 0 NOT NULL,
	`relatedPerson` text,
	`toAccountId` text,
	`created_at` blob DEFAULT 0 NOT NULL,
	`updated_at` blob DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `__moneykeeper_database_identity` (
	`id` integer PRIMARY KEY,
	`generation` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `account__status` ON `account` (`_status`);--> statement-breakpoint
CREATE INDEX `account_remoteId` ON `account` (`remoteId`);--> statement-breakpoint
CREATE INDEX `balance__status` ON `balance` (`_status`);--> statement-breakpoint
CREATE INDEX `balance_remoteId` ON `balance` (`remoteId`);--> statement-breakpoint
CREATE INDEX `bank__status` ON `bank` (`_status`);--> statement-breakpoint
CREATE INDEX `bank_remoteId` ON `bank` (`remoteId`);--> statement-breakpoint
CREATE INDEX `transaction_category__status` ON `transaction_category` (`_status`);--> statement-breakpoint
CREATE INDEX `transaction_category_remoteId` ON `transaction_category` (`remoteId`);--> statement-breakpoint
CREATE INDEX `contact__status` ON `contact` (`_status`);--> statement-breakpoint
CREATE INDEX `sync_queue__status` ON `sync_queue` (`_status`);--> statement-breakpoint
CREATE INDEX `finance_transaction__status` ON `finance_transaction` (`_status`);--> statement-breakpoint
CREATE INDEX `finance_transaction_remoteId` ON `finance_transaction` (`remoteId`);
--> statement-breakpoint
INSERT INTO "__moneykeeper_database_identity" ("id", "generation")
VALUES (1, lower(hex(randomblob(16))));
