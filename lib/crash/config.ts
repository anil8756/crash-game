/**
 * Global Crash Game Configuration
 *
 * This file controls:
 *  - Round timings
 *  - Multiplier growth
 *  - House edge / RTP control
 *  - Auto-cashout scanning behavior
 *  - Maximum limits
 *
 * All server logic references these values.
 */

export const CRASH_CONFIG = {
  /**
   * How long the BETTING phase lasts, before flight begins.
   * Players may place bets only in this window.
   */
  BETTING_DURATION_MS: 6000,

  /**
   * Delay between crash event and start of next betting phase.
   */
  NEXT_ROUND_DELAY_MS: 3000,

  /**
   * Interval between multiplier ticks during flight.
   * Lower = smoother graph, more server load.
   */
  TICK_INTERVAL_MS: 50,

  /**
   * Base of the exponential multiplier curve.
   * Higher values = faster multiplier growth.
   * Production Aviator-style games often use ~1.06–1.08.
   */
  GROWTH_BASE: 1.06,

  /**
   * Additional house edge applied on top of the provably-fair crash logic.
   * 0.00 = no extra bias, pure fair curve.
   * 0.01 = 1% extra edge.
   * Note: Bustabit/aviator-style formulas already include house edge implicitly.
   */
  HOUSE_EDGE: 0.0,

  /**
   * Maximum allowed bet per round.
   * Helps avoid abuse & prevents integer overflow issues.
   */
  MAX_BET_AMOUNT: 50000,

  /**
   * Maximum auto-cashout multiplier allowed.
   * Prevents unrealistic multipliers that would break payouts.
   */
  MAX_AUTO_CASHOUT: 50,

  /**
   * When scanning for auto-cashouts during IN_PROGRESS,
   * the engine checks all active bets every X ms.
   */
  AUTO_CASHOUT_SCAN_MS: 100,

  /**
   * Minimum crash multiplier allowed.
   * Provably-fair crash formula never produces <1.00,
   * but setting this adds stronger constraints.
   */
  MIN_CRASH_POINT: 1.01,
};
