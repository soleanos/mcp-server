import { pino } from "pino";
import type { Logger } from "pino";
import { PinoPretty } from "pino-pretty";
import { ConfigManager } from "../core/config.ts";

/**
 * Logger service using Pino for structured logging
 */
export class LoggerService {
  private static readonly instance: LoggerService = new LoggerService();
  private readonly logger: Logger;
  private readonly isProduction: boolean;

  private constructor() {
    this.isProduction = ConfigManager.getInstance().isProduction();
    this.logger = this.createLogger();
  }

  /**
   * Get singleton instance of LoggerService
   */
  public static getInstance(): LoggerService {
    return LoggerService.instance;
  }

  /**
   * Creates and configures the Pino logger
   */
  private createLogger(): Logger {
    const stream = this.isProduction ? undefined : PinoPretty({
      colorize: true,
    });

    // Allow LOG_LEVEL override via environment variable
    const logLevel = process.env.LOG_LEVEL ??
      (this.isProduction ? "info" : "debug");

    return pino({
      level: logLevel,
    }, stream);
  }

  /**
   * Log debug message
   */
  debug(message: string, meta?: object): void {
    this.logger.debug(meta, message);
  }

  /**
   * Log info message
   */
  info(message: string, meta?: object): void {
    this.logger.info(meta, message);
  }

  /**
   * Log warning message
   */
  warn(message: string, meta?: object): void {
    this.logger.warn(meta, message);
  }

  /**
   * Log error message
   */
  error(message: string, meta?: object): void {
    this.logger.error(meta, message);
  }

  /**
   * Get the underlying Pino logger instance
   */
  getLogger(): Logger {
    return this.logger;
  }

  /**
   * Create a child logger with additional metadata
   */
  child(meta: object): Logger {
    return this.logger.child(meta);
  }
}

// Export singleton instance for easy access
export const logger = LoggerService.getInstance();
